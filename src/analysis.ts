import { exercise } from './data/exercises'
import { MUSCLES, MUSCLE_IDS, type MuscleId } from './data/muscles'
import type { Day } from './data/program'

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

export function tally(work: Work[]): Tally {
  const t = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { p: 0, s: 0, i: 0 }])) as Tally
  for (const w of work) {
    const e = exercise(w.exerciseId)
    if (!e) continue
    e.primary.forEach((m) => (t[m].p += w.sets))
    e.secondary.forEach((m) => (t[m].s += w.sets))
    e.involved.forEach((m) => (t[m].i += w.sets))
  }
  return t
}

/** Effective sets: a primary set counts 1, a secondary set 0.5. */
export const eff = (l: Load) => l.p + 0.5 * l.s

/** Heat value also gives involved muscles a faint tint. */
const heat = (l: Load) => eff(l) + 0.15 * l.i

export function heatFill(t: Tally): (m: MuscleId) => string | undefined {
  const max = Math.max(1, ...MUSCLE_IDS.map((m) => heat(t[m])))
  const lo = [92, 84, 96]
  const hi = [255, 64, 70]
  return (m) => {
    const v = heat(t[m])
    if (v <= 0) return undefined
    const k = 0.15 + 0.85 * (v / max)
    return `rgb(${lo.map((c, i) => Math.round(c + (hi[i] - c) * k)).join(',')})`
  }
}

export function roleFill(exerciseId: string): (m: MuscleId) => string | undefined {
  const e = exercise(exerciseId)
  return (m) =>
    e.primary.includes(m)
      ? ROLE_COLOR.primary
      : e.secondary.includes(m)
        ? ROLE_COLOR.secondary
        : e.involved.includes(m)
          ? ROLE_COLOR.involved
          : undefined
}

export const dayWork = (d: Day): Work[] => d.items.map((x) => ({ exerciseId: x.exerciseId, sets: x.sets.length }))

export interface Rec {
  level: 'warn' | 'info'
  title: string
  detail: string
}

const DIRECT_WORK: MuscleId[] = ['biceps', 'triceps', 'calves', 'abs', 'glutes', 'hamstrings', 'side_delt', 'rear_delt']
const short = (m: MuscleId) => MUSCLES[m].name.replace(/ \(.*\)/, '')

/**
 * Rule-based review of a program.
 * sessionsPerWeek converts "sets per rotation" into "sets per week".
 */
export function recommend(program: Day[], sessionsPerWeek: number): Rec[] {
  const recs: Rec[] = []
  const perWeek = sessionsPerWeek / program.length
  const total = tally(program.flatMap(dayWork))

  for (const d of program) {
    const sets = d.items.reduce((n, x) => n + x.sets.length, 0)
    if (sets > 24)
      recs.push({
        level: 'warn',
        title: `${d.name}: ${sets} sets in one session`,
        detail:
          'Beyond roughly 20–25 hard sets a session mostly adds fatigue. Drop the most redundant exercises and push the remaining sets closer to failure.',
      })
    for (const m of MUSCLE_IDS) {
      const hits = d.items.filter((x) => exercise(x.exerciseId).primary.includes(m))
      if (hits.length >= 4)
        recs.push({
          level: 'warn',
          title: `${d.name}: ${hits.length} exercises target ${short(m)}`,
          detail: `${hits.map((x) => exercise(x.exerciseId).name).join('; ')}. Two or three well-chosen ones give the same stimulus in less time.`,
        })
    }
  }

  const none = MUSCLE_IDS.filter((m) => total[m].p === 0 && DIRECT_WORK.includes(m))
  if (none.length)
    recs.push({
      level: 'warn',
      title: `No direct exercise for: ${none.map(short).join(', ')}`,
      detail: 'Nothing in the program trains these as a primary muscle. Add at least one exercise for each.',
    })

  const little = MUSCLE_IDS.filter((m) => DIRECT_WORK.includes(m) && total[m].p > 0 && total[m].p <= 3)
  if (little.length)
    recs.push({
      level: 'info',
      title: `Little direct work: ${little.map((m) => `${short(m)} (${total[m].p} sets)`).join(', ')}`,
      detail: 'These get three or fewer direct sets per rotation. One more exercise or a couple of extra sets would balance them.',
    })

  const high = MUSCLE_IDS.filter((m) => eff(total[m]) * perWeek > 20)
  if (high.length)
    recs.push({
      level: 'info',
      title: `High weekly volume: ${high.map((m) => `${short(m)} (${(eff(total[m]) * perWeek).toFixed(0)})`).join(', ')}`,
      detail: 'More than about 20 effective sets a week rarely adds growth. This volume could be moved to muscles that get less.',
    })

  if (perWeek < 1)
    recs.push({
      level: 'info',
      title: `Each muscle is trained about every ${(7 / perWeek).toFixed(0)} days`,
      detail: `At ${sessionsPerWeek.toFixed(1)} sessions a week, a ${program.length}-day rotation comes around slowly. Training each muscle about twice a week (for example an upper/lower split) usually works better at this attendance.`,
    })

  return recs
}
