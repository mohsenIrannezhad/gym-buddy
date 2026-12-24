import { figure } from './data/bodyShapes'
import { exercise } from './data/exercises'
import { MUSCLES, MUSCLE_IDS, type MuscleId } from './data/muscles'
import type { Day, ProgramItem } from './data/program'

/** Sets a muscle received, split by its role in the exercise. */
export interface Load {
  p: number
  s: number
  i: number
}
export type Tally = Record<MuscleId, Load>
export interface Work {
  exerciseId: string
  sets: number
}

export const ROLE_COLOR = { primary: '#ef4444', secondary: '#f59e0b', involved: '#fde68a' }
/**
 * The three roles a muscle can have in an exercise, in standard kinesiology terms.
 * (The data keys stay primary / secondary / involved.)
 */
export const ROLE_LABEL = { primary: 'Prime mover', secondary: 'Synergist', involved: 'Stabiliser' }
export const ROLE_HELP = {
  primary: 'Agonists: the muscles that produce most of the force.',
  secondary: 'Assist the prime movers through part or all of the movement.',
  involved: 'Hold joints and posture steady; worked isometrically.',
}

export function tally(work: Work[]): Tally {
  const t = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { p: 0, s: 0, i: 0 }])) as Tally
  for (const w of work) {
    const e = exercise(w.exerciseId)
    e.primary.forEach((m) => (t[m].p += w.sets))
    e.secondary.forEach((m) => (t[m].s += w.sets))
    e.involved.forEach((m) => (t[m].i += w.sets))
  }
  return t
}

/** Effective sets: a set counts 1 for its prime movers and 0.5 for its synergists; stabilisers are not counted. */
export const eff = (l: Load) => l.p + 0.5 * l.s

/** Heat value also gives involved muscles a faint tint. */
const heat = (l: Load) => eff(l) + 0.15 * l.i

export function heatFill(t: Tally): (m: MuscleId) => string | undefined {
  const max = Math.max(1, ...MUSCLE_IDS.map((m) => heat(t[m])))
  // Least-trained colour: close to the idle muscle colour of the figure style in use.
  const lo = figure().style === 'shaded' ? [238, 206, 200] : [92, 84, 96]
  const hi = [255, 64, 70]
  return (m) => {
    const v = heat(t[m])
    if (v <= 0) return undefined
    const k = 0.15 + 0.85 * (v / max)
    return `rgb(${lo.map((c, i) => Math.round(c + (hi[i] - c) * k)).join(',')})`
  }
}

export function roleFill(e: { primary: MuscleId[]; secondary: MuscleId[]; involved: MuscleId[] }) {
  return (m: MuscleId) =>
    e.primary.includes(m)
      ? ROLE_COLOR.primary
      : e.secondary.includes(m)
        ? ROLE_COLOR.secondary
        : e.involved.includes(m)
          ? ROLE_COLOR.involved
          : undefined
}

/** Working (non warm-up) sets of a program item. */
export const working = (it: ProgramItem) => it.sets.filter((s) => !s.warm).length
export const dayWork = (d: Day): Work[] => d.items.map((x) => ({ exerciseId: x.exerciseId, sets: working(x) }))
export const daySets = (d: Day) => d.items.reduce((n, x) => n + working(x), 0)

export interface Rec {
  level: 'warn' | 'info' | 'good'
  title: string
  detail: string
  actions?: { label: string; apply: (p: Day[]) => Day[] }[]
}

const DIRECT_WORK: MuscleId[] = ['biceps', 'triceps', 'calves', 'abs', 'glutes', 'hamstrings', 'side_delt', 'rear_delt']
/** Exercise suggested when a muscle needs more direct work. */
const PICK: Partial<Record<MuscleId, string>> = {
  abs: 'cable_crunch',
  biceps: 'curl_db',
  triceps: 'triceps_overhead_cable',
  calves: 'calf_raise_seated',
  glutes: 'hip_thrust',
  hamstrings: 'rdl',
  side_delt: 'raise_lateral_cable',
  rear_delt: 'rear_delt_fly_cable',
}
const short = (m: MuscleId) => MUSCLES[m].name.replace(/ \(.*\)/, '')
const dayShort = (d: Day) => d.name

// Program edits used by the one-tap actions. Each returns a new program.
const mapDay = (p: Day[], dayId: string, fn: (d: Day) => Day) => p.map((d) => (d.id === dayId ? fn(d) : d))
const removeEx = (dayId: string, exId: string) => (p: Day[]) =>
  mapDay(p, dayId, (d) => ({ ...d, items: d.items.filter((x) => x.exerciseId !== exId) }))
const addEx = (dayId: string, exId: string) => (p: Day[]) =>
  mapDay(p, dayId, (d) => ({
    ...d,
    items: [...d.items, { exerciseId: exId, sets: [1, 2, 3].map(() => ({ reps: 12, kg: 0 })) }],
  }))
const addSets = (dayId: string, exId: string, n: number) => (p: Day[]) =>
  mapDay(p, dayId, (d) => ({
    ...d,
    items: d.items.map((x) =>
      x.exerciseId !== exId ? x : { ...x, sets: [...x.sets, ...Array(n).fill({ ...x.sets[x.sets.length - 1], warm: false })] },
    ),
  }))
/** Keeps warm-ups plus the n heaviest working sets of every exercise, in their original order. */
const capSets = (dayId: string, n: number) => (p: Day[]) =>
  mapDay(p, dayId, (d) => ({
    ...d,
    items: d.items.map((x) => {
      const keep = new Set(
        x.sets
          .map((s, i) => ({ s, i }))
          .filter((o) => !o.s.warm)
          .sort((a, b) => b.s.kg - a.s.kg || b.i - a.i)
          .slice(0, n)
          .map((o) => o.i),
      )
      return { ...x, sets: x.sets.filter((s, i) => s.warm || keep.has(i)) }
    }),
  }))

/**
 * Rule-based review of a program.
 * sessionsPerWeek converts "sets per rotation" into "sets per week".
 */
export function recommend(program: Day[], sessionsPerWeek: number): Rec[] {
  const recs: Rec[] = []
  const perWeek = sessionsPerWeek / program.length
  const total = tally(program.flatMap(dayWork))
  const inProgram = (exId: string) => program.some((d) => d.items.some((x) => x.exerciseId === exId))
  const name = (exId: string) => exercise(exId).name

  for (const d of program) {
    const sets = daySets(d)
    if (sets > 24) {
      const trimmed = daySets(capSets(d.id, 3)([d])[0])
      recs.push({
        level: 'warn',
        title: `${dayShort(d)}: ${sets} working sets in one session`,
        detail:
          'Beyond roughly 20–25 hard sets a session mostly adds fatigue. Drop redundant exercises, trim the lighter ramp-up sets, or mark them as warm-ups (tap “tag” on the set) so they stop counting.',
        actions:
          trimmed < sets
            ? [{ label: `Keep the 3 heaviest sets per exercise (${sets} → ${trimmed} sets)`, apply: capSets(d.id, 3) }]
            : undefined,
      })
    }
    for (const m of MUSCLE_IDS) {
      const hits = d.items.filter((x) => exercise(x.exerciseId).primary.includes(m))
      if (hits.length < 4) continue
      // Suggest dropping the surplus: fewest sets first, later in the session first.
      const drop = hits
        .map((x, i) => ({ x, i }))
        .sort((a, b) => working(a.x) - working(b.x) || b.i - a.i)
        .slice(0, hits.length - 3)
      recs.push({
        level: 'warn',
        title: `${dayShort(d)}: ${hits.length} exercises target ${short(m)}`,
        detail: `${hits.map((x) => name(x.exerciseId)).join('; ')}. Two or three well-chosen ones give the same stimulus in less time.`,
        actions: drop.map(({ x }) => ({ label: `Remove ${name(x.exerciseId)}`, apply: removeEx(d.id, x.exerciseId) })),
      })
    }
  }

  // Where to put new direct work: core goes to a day named for it, otherwise the shortest day.
  const targetDay = (m: MuscleId): Day => {
    const named = MUSCLES[m].group === 'Core' && program.find((d) => /core|abs/i.test(d.name))
    const trained = [...program].sort((a, b) => eff(tally(dayWork(b))[m]) - eff(tally(dayWork(a))[m]))[0]
    const shortest = [...program].sort((a, b) => daySets(a) - daySets(b))[0]
    return named || (eff(tally(dayWork(trained))[m]) > 0 ? trained : shortest)
  }

  const none = MUSCLE_IDS.filter((m) => total[m].p === 0 && DIRECT_WORK.includes(m))
  if (none.length)
    recs.push({
      level: 'warn',
      title: `No direct exercise for: ${none.map(short).join(', ')}`,
      detail: 'Nothing in the program trains these as a prime mover. Add at least one exercise for each.',
      actions: none.flatMap((m) => {
        const pick = PICK[m]
        const d = targetDay(m)
        return pick ? [{ label: `Add ${name(pick)} to ${dayShort(d)}`, apply: addEx(d.id, pick) }] : []
      }),
    })

  const little = MUSCLE_IDS.filter((m) => DIRECT_WORK.includes(m) && total[m].p > 0 && total[m].p <= 3)
  if (little.length)
    recs.push({
      level: 'info',
      title: `Little direct work: ${little.map((m) => `${short(m)} (${total[m].p} sets)`).join(', ')}`,
      detail: 'These get three or fewer direct sets per rotation. A couple of extra sets or one more exercise would balance them.',
      actions: little.flatMap((m) => {
        const out: NonNullable<Rec['actions']> = []
        const d = program.find((day) => day.items.some((x) => exercise(x.exerciseId).primary.includes(m)))!
        const existing = d.items.find((x) => exercise(x.exerciseId).primary.includes(m))!
        out.push({ label: `+2 sets of ${name(existing.exerciseId)}`, apply: addSets(d.id, existing.exerciseId, 2) })
        const pick = PICK[m]
        if (pick && !inProgram(pick)) out.push({ label: `Add ${name(pick)} to ${dayShort(d)}`, apply: addEx(d.id, pick) })
        return out
      }),
    })

  const high = MUSCLE_IDS.filter((m) => eff(total[m]) * perWeek > 20)
  if (high.length)
    recs.push({
      level: 'info',
      title: `High weekly volume: ${high.map((m) => `${short(m)} (${(eff(total[m]) * perWeek).toFixed(0)})`).join(', ')}`,
      detail: 'More than about 20 effective sets a week rarely adds growth. This volume could be moved to muscles that get less.',
      actions: high.flatMap((m) => {
        // Among exercises that train only this muscle as primary, the lightest one is the isolation move.
        const solo = program
          .flatMap((d) => d.items.map((x) => ({ d, x })))
          .filter(({ x }) => {
            const e = exercise(x.exerciseId)
            return e.primary.length === 1 && e.primary[0] === m
          })
          .sort((a, b) => Math.max(...a.x.sets.map((s) => s.kg)) - Math.max(...b.x.sets.map((s) => s.kg)))
        return solo.length >= 2
          ? [{ label: `Remove ${name(solo[0].x.exerciseId)} from ${dayShort(solo[0].d)}`, apply: removeEx(solo[0].d.id, solo[0].x.exerciseId) }]
          : []
      }),
    })

  if (perWeek < 1)
    recs.push({
      level: 'info',
      title: `Each muscle is trained about every ${(7 / perWeek).toFixed(0)} days`,
      detail: `At ${sessionsPerWeek.toFixed(1)} sessions a week, a ${program.length}-day rotation comes around slowly. Training each muscle about twice a week (for example an upper/lower split) usually works better at this attendance.`,
    })

  if (!recs.some((r) => r.level === 'warn'))
    recs.unshift({ level: 'good', title: 'No major issues', detail: 'Session length, exercise overlap and direct work all look reasonable.' })

  return recs
}
