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

function parseCsv(text: string, sep = ','): string[][] {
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
    else if (c === sep) (row.push(cell), (cell = ''))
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

// ---------- sessions from an Ironotes CSV export ----------

const num = (s: string | undefined) => {
  const m = (s ?? '').replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/)
  return m ? Number(m[0].replace(',', '.')) : 0
}
/**
 * A cell may hold one value or one per set ("12, 12, 10" or "40/45/50"). A lone comma between digits
 * in a weight is a decimal comma ("42,5"), so there only ", " or several commas split the cell.
 */
const list = (s: string | undefined, whole: boolean) => {
  const v = (s ?? '').trim()
  const commas = whole || (v.match(/,/g) ?? []).length > 1 ? /,\s*/ : /,\s+/
  return v
    .split(/[/|;]\s*|\s+-\s+/)
    .flatMap((x) => x.split(commas))
    .map((x) => x.trim())
    .filter((x) => /\d/.test(x))
}
/** Dates as apps and spreadsheets write them: ISO, 23/12/2026, 23.12.2026, "23 Dec 2026", with or without a time. */
function parseAnyDate(raw: string, time = ''): { t: number; timed: boolean } {
  const s = raw.trim()
  const clock = (time || s).match(/(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap]m)?\s*$/i)
  let h = 12
  let min = 0
  const timed = !!clock && (!!time || /[ T,]\s*\d{1,2}[:.]\d{2}/.test(s))
  if (clock && timed) {
    h = Number(clock[1]) % (clock[3] ? 12 : 24)
    if (clock[3]?.toLowerCase() === 'pm') h += 12
    min = Number(clock[2])
  }
  const at = (y: number, mo: number, d: number) => ({ t: new Date(y, mo - 1, d, h, min).getTime(), timed })
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return at(Number(m[1]), Number(m[2]), Number(m[3]))
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)
  if (m) {
    let d = Number(m[1])
    let mo = Number(m[2])
    // Day first, as in Europe, unless only month-first makes sense.
    if (mo > 12 && d <= 12) [d, mo] = [mo, d]
    const y = Number(m[3])
    return at(y < 100 ? 2000 + y : y, mo, d)
  }
  m = s.match(/(\d{1,2})\.? ([A-Za-z]{3})[a-z]*\.?,? (\d{4})/)
  if (m && MONTHS.includes(m[2].toLowerCase())) return at(Number(m[3]), MONTHS.indexOf(m[2].toLowerCase()) + 1, Number(m[1]))
  m = s.match(/([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/)
  if (m && MONTHS.includes(m[1].toLowerCase())) return at(Number(m[3]), MONTHS.indexOf(m[1].toLowerCase()) + 1, Number(m[2]))
  if (/^\d{10}(\d{3})?$/.test(s)) return { t: Number(s) * (s.length === 10 ? 1000 : 1), timed: true }
  return { t: Date.parse(s), timed: true }
}

/**
 * Reads a workout history CSV from Ironotes. The columns are found by their names, in any order,
 * so the same reader also takes similar exports (one row per set, or one row per exercise with the sets listed).
 */
export function parseIronotes(text: string, program: Day[], lbDefault: boolean): HevyImport {
  if (text.startsWith('bplist'))
    throw new Error(
      'This file is only an iCloud link to the export, not the export itself. In Ironotes, export again and choose “Save to Files” (On My iPhone), or open the CSV and share it from there, then pick that file.',
    )
  text = text.replace(/^\uFEFF/, '')
  const first = text.slice(0, text.search(/\r?\n/) >>> 0 || text.length)
  const count = (ch: string) => first.split(ch).length - 1
  const sep = count('\t') > count(',') && count('\t') >= count(';') ? '\t' : count(';') > count(',') ? ';' : ','
  const rows = parseCsv(text, sep)
  const h = rows.slice(0, 6).findIndex((r) => r.some((c) => /exercise|övning|ovning|movement/i.test(c)))
  const head = (rows[Math.max(h, 0)] ?? []).map((c) => c.trim().toLowerCase())
  const find = (yes: RegExp, no?: RegExp) => head.findIndex((c) => yes.test(c) && !(no && no.test(c)))
  const c = {
    ex: find(/exercise|övning|ovning|movement/, /note|comment|type|categor|muscle|group|order|index|id$/),
    date: find(/date|datum|^day$|start|performed|created|timestamp|^time$|^when$/, /end|finish|updat/),
    time: find(/^time$|start.?time|^clock$|^tid$/),
    end: find(/end|finish/),
    dur: find(/duration|length|elapsed/),
    title: find(/workout|routine|session|title|template|program|^pass$|^name$/, /exercise|note|comment|date|time|duration|id$|start|end/),
    reps: find(/^reps?\b|repetition|\breps?$/),
    w: find(/weight|load|vikt|^kg$|^lbs?$|\(kg\)|\(lbs?\)/, /body/),
    unit: find(/unit|enhet/),
    sets: find(/^sets$|set.?count|number of sets/),
    type: find(/set.?type|^type$|warm/),
    note: find(/note|comment|anteckning/),
  }
  if (h < 0 || c.ex < 0 || c.date < 0 || c.reps < 0)
    throw new Error(
      `Could not find the needed columns (a date, an exercise name and reps) in this file. Columns found: ${head.filter(Boolean).join(', ').slice(0, 300) || 'none'}.`,
    )
  if (c.time === c.date) c.time = -1
  const headLb = c.w >= 0 && /lb|pound/.test(head[c.w])
  const headKg = c.w >= 0 && /kg|kilo/.test(head[c.w])

  const r = new Resolver()
  const byKey = new Map<string, Session>()
  let last = { date: '', time: '', title: '', ex: '' }
  for (const row of rows.slice(h + 1)) {
    const cell = (i: number) => (i >= 0 ? (row[i] ?? '').trim() : '')
    // Some exports fill the date, workout and exercise only on the first row of a group.
    const date = cell(c.date) || last.date
    const time = cell(c.date) ? cell(c.time) : cell(c.time) || last.time
    const title = cell(c.title) || (cell(c.date) ? '' : last.title)
    const ex = cell(c.ex) || last.ex
    last = { date, time, title, ex }
    if (!date || !ex) continue
    const when = parseAnyDate(date, time)
    if (!Number.isFinite(when.t)) continue

    const repList = list(cell(c.reps), true)
    const wList = list(cell(c.w), false)
    const n = Math.max(repList.length, c.sets >= 0 && repList.length <= 1 ? Math.min(num(cell(c.sets)), 20) : 0, repList.length ? 1 : 0)
    if (!n) continue

    const name = title || 'Ironotes workout'
    const key = name + '|' + (when.timed ? when.t : new Date(when.t).toDateString())
    let s = byKey.get(key)
    if (!s) {
      const day = program.find((d) => d.name.trim().toLowerCase() === name.trim().toLowerCase())
      const end = c.end >= 0 ? parseAnyDate(cell(c.end)).t : NaN
      const d = cell(c.dur)
      const p = d.split(':').map(Number)
      const mins = !d ? 0 : p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p.length === 2 ? p[0] + p[1] / 60 : /h/i.test(d) ? num(d) * 60 : /s(ec)?/i.test(d) && !/min/i.test(d) ? num(d) / 60 : num(d)
      s = {
        id: 'iron_' + uid(),
        dayId: day?.id ?? 'ironotes:' + name,
        dayName: name,
        start: when.t,
        end: Number.isFinite(end) && end > when.t ? end : when.t + Math.round((mins || 0) * 60000),
        items: [],
      }
      byKey.set(key, s)
    }
    const exerciseId = r.resolve(ex)
    let item = s.items[s.items.length - 1]
    if (!item || item.exerciseId !== exerciseId) {
      item = { exerciseId, sets: [] }
      s.items.push(item)
    }
    const note = cell(c.note)
    if (note && !item.note) item.note = note
    const type = cell(c.type).toLowerCase()
    for (let i = 0; i < n; i++) {
      const wCell = wList[Math.min(i, wList.length - 1)] ?? ''
      const u = (cell(c.unit) + ' ' + wCell).toLowerCase()
      const lb = /lb|pound/.test(u) ? true : /kg|kilo/.test(u) ? false : headLb ? true : headKg ? false : lbDefault
      const w = num(wCell)
      const set: SessionSet = { reps: Math.round(num(repList[Math.min(i, repList.length - 1)])), kg: Math.round((lb ? w / 2.2046226 : w) * 100) / 100, done: true }
      if (type.startsWith('warm') || type === 'w' || type === 'true') set.warm = true
      else if (type.startsWith('drop')) set.tag = 'drop'
      else if (type.startsWith('fail')) set.tag = 'fail'
      item.sets.push(set)
    }
  }
  return { sessions: [...byKey.values()].sort((a, b) => a.start - b.start), created: r.created }
}
