import { allExercises, type Exercise } from './data/exercises'
import type { Day, SetPlan } from './data/program'
import type { Session, SessionSet } from './store'

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// ---------- matching imported exercise names to the library ----------

const STOP = new Set(['the', 'with', 'a', 'an', 'on', 'of', 'and', 'machine', 'weights', 'weight', 'degrees', 'degree'])
const SYNONYM: Record<string, string> = { db: 'dumbbell', bb: 'barbell', inclined: 'incline', handed: 'arm', hand: 'arm', single: 'one', lateral: 'lateral', pull: 'pull', push: 'push' }
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/pull[\s-]?down/g, 'pulldown')
      .replace(/push[\s-]?down/g, 'pushdown')
      .replace(/pull[\s-]?over/g, 'pullover')
      .replace(/t[\s-]?bar/g, 'tbar')
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((t) => t && !STOP.has(t))
      .map((t) => SYNONYM[t] ?? (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t)),
  )
const similarity = (a: Set<string>, b: Set<string>) => {
  const both = [...a].filter((t) => b.has(t)).length
  return both / (a.size + b.size - both || 1)
}

/**
 * Turns imported exercise names into exercise ids. A close match reuses a library exercise;
 * otherwise a custom exercise is created, borrowing the muscles of the nearest one when it is similar enough.
 */
export class Resolver {
  created: Record<string, Exercise> = {}
  private seen = new Map<string, string>()
  private pool = allExercises().map(([id, e]) => ({ id, e, t: tokens(e.name) }))

  resolve(name: string): string {
    const key = name.trim().toLowerCase()
    const known = this.seen.get(key)
    if (known) return known
    const t = tokens(name)
    const best = this.pool.map((p) => ({ ...p, score: similarity(t, p.t) })).sort((a, b) => b.score - a.score)[0]
    let id: string
    if (best && best.score >= 0.6) id = best.id
    else {
      id = 'c_' + uid()
      const like = best && best.score >= 0.3 ? best.e : undefined
      this.created[id] = {
        name: name.trim(),
        primary: like?.primary ?? [],
        secondary: like?.secondary ?? [],
        involved: like?.involved ?? [],
        note: like ? `Imported. Muscles copied from “${like.name}” — check them.` : 'Imported. Muscles not set yet.',
      }
    }
    this.seen.set(key, id)
    return id
  }
}

// ---------- workouts from pasted text ----------

const numbers = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(',', '.')))

/** One exercise line → name and sets, or null when the line is not an exercise. Weights are in the given unit. */
function parseExercise(line: string, lb: boolean): { name: string; sets: SetPlan[] } | null {
  const kg = (w: number) => (lb ? w / 2.2046226 : w)
  // "Name, 4 sets, 13, 13, 12, 8 reps - 40, 45, 50, 55 kg"   (also tolerates "stes")
  let m = line.match(/^(.*?)[,:]?\s*(\d+)\s*s[et]{2}s?\b(.*)$/i)
  if (m && m[1].trim()) {
    const count = Number(m[2])
    const [repPart, weightPart = ''] = m[3].split(/reps?/i)
    const reps = numbers(repPart.replace(/\b\d+\s*sets?\b/gi, ''))
    const weights = numbers(weightPart)
    if (!reps.length) return null
    const n = Math.max(1, Math.min(count || reps.length, 12))
    return {
      name: m[1].trim(),
      sets: Array.from({ length: n }, (_, i) => ({ reps: reps[Math.min(i, reps.length - 1)], kg: kg(weights[Math.min(i, weights.length - 1)] ?? 0) })),
    }
  }
  // "Name: 3x12 @ 40"   "Name 4 x 10 60kg"
  m = line.match(/^(.*?)[:,\-–]?\s*(\d+)\s*[x×]\s*(\d+)(?:\s*(?:@|at)?\s*(\d+(?:[.,]\d+)?))?\s*(?:kg|lbs?)?\s*$/i)
  if (m && m[1].trim()) {
    const n = Math.max(1, Math.min(Number(m[2]), 12))
    const w = kg(Number((m[4] ?? '0').replace(',', '.')))
    return { name: m[1].trim(), sets: Array.from({ length: n }, () => ({ reps: Number(m![3]), kg: w })) }
  }
  return null
}

export interface TextImport {
  days: Day[]
  created: Record<string, Exercise>
  skipped: string[]
}

/** Parses a pasted program: workout titles on their own lines, one exercise per line. */
export function parseProgramText(text: string, lb: boolean): TextImport {
  const r = new Resolver()
  const days: Day[] = []
  const skipped: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^[-*•]\s*/, '').replace(/^\d+[.)]?\s+(?=\D)/, '')
    if (!line) continue
    const ex = parseExercise(line, lb)
    if (ex) {
      if (!days.length) days.push({ id: uid(), name: 'Imported workout', items: [] })
      days[days.length - 1].items.push({ exerciseId: r.resolve(ex.name), sets: ex.sets })
    } else if (line.length <= 60 && !/\d+\s*[x×]\s*\d+/.test(line)) {
      days.push({ id: uid(), name: line.replace(/:$/, '').trim(), items: [] })
    } else skipped.push(line)
  }
  return { days: days.filter((d) => d.items.length), created: r.created, skipped }
}

// ---------- sessions from a Hevy CSV export ----------

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') (row.push(cell), (cell = ''))
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      if (row.length > 1 || row[0]) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  row.push(cell)
  if (row.length > 1 || row[0]) rows.push(row)
  return rows
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
/** Hevy writes dates like "23 Dec 2026, 18:47"; anything else is left to the browser's parser. */
function parseDate(s: string): number {
  const m = s.match(/^(\d{1,2}) (\w{3})\w* (\d{4}),? (\d{1,2}):(\d{2})/)
  if (m) return new Date(Number(m[3]), MONTHS.indexOf(m[2].toLowerCase()), Number(m[1]), Number(m[4]), Number(m[5])).getTime()
  return Date.parse(s)
}

export interface HevyImport {
  sessions: Session[]
  created: Record<string, Exercise>
}

/** Reads Hevy's workout export (Settings → Export & Import Data → Export Workouts). */
export function parseHevy(csv: string, program: Day[]): HevyImport {
  const rows = parseCsv(csv)
  const head = rows[0]?.map((h) => h.trim().toLowerCase()) ?? []
  const col = (name: string) => head.indexOf(name)
  const c = {
    title: col('title'),
    start: col('start_time'),
    end: col('end_time'),
    note: col('description'),
    ex: col('exercise_title'),
    exNote: col('exercise_notes'),
    type: col('set_type'),
    kg: col('weight_kg'),
    lb: col('weight_lbs'),
    reps: col('reps'),
  }
  if (c.title < 0 || c.start < 0 || c.ex < 0 || c.reps < 0 || (c.kg < 0 && c.lb < 0))
    throw new Error('This does not look like a Hevy workout export (expected columns such as title, start_time, exercise_title, reps, weight_kg).')

  const r = new Resolver()
  const byKey = new Map<string, Session>()
  for (const row of rows.slice(1)) {
    const start = parseDate(row[c.start])
    if (!Number.isFinite(start) || !row[c.ex]) continue
    const key = row[c.title] + '|' + row[c.start]
    let s = byKey.get(key)
    if (!s) {
      const title = row[c.title] || 'Hevy workout'
      const day = program.find((d) => d.name.trim().toLowerCase() === title.trim().toLowerCase())
      const end = c.end >= 0 ? parseDate(row[c.end]) : NaN
      s = { id: 'hevy_' + uid(), dayId: day?.id ?? 'hevy:' + title, dayName: title, start, end: Number.isFinite(end) ? end : start, note: (c.note >= 0 && row[c.note]) || undefined, items: [] }
      byKey.set(key, s)
    }
    const exerciseId = r.resolve(row[c.ex])
    let item = s.items[s.items.length - 1]
    if (!item || item.exerciseId !== exerciseId) {
      item = { exerciseId, note: (c.exNote >= 0 && row[c.exNote]) || undefined, sets: [] }
      s.items.push(item)
    }
    const type = c.type >= 0 ? row[c.type].toLowerCase() : ''
    const kg = c.kg >= 0 ? Number(row[c.kg]) || 0 : (Number(row[c.lb]) || 0) / 2.2046226
    const set: SessionSet = { reps: Number(row[c.reps]) || 0, kg: Math.round(kg * 100) / 100, done: true }
    if (type.startsWith('warm')) set.warm = true
    else if (type.startsWith('drop')) set.tag = 'drop'
    else if (type.startsWith('fail')) set.tag = 'fail'
    item.sets.push(set)
  }
  return { sessions: [...byKey.values()].sort((a, b) => a.start - b.start), created: r.created }
}
