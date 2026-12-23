import { PROGRAM, type Day } from './data/program'
import type { Work } from './analysis'

export interface SessionSet {
  reps: number
  kg: number
  done: boolean
}
export interface Session {
  id: string
  dayId: string
  dayName: string
  start: number
  end?: number
  items: { exerciseId: string; sets: SessionSet[] }[]
}
export interface State {
  sessions: Session[]
  active: Session | null
}

const KEY = 'gym-programmer-v1'

export function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (s && Array.isArray(s.sessions)) return { sessions: s.sessions, active: s.active ?? null }
  } catch {
    /* fall through to empty state */
  }
  return { sessions: [], active: null }
}

export const save = (s: State) => localStorage.setItem(KEY, JSON.stringify(s))

/** The day after the most recently finished one, wrapping around the rotation. */
export function nextDay(sessions: Session[]): Day {
  const last = sessions[sessions.length - 1]
  const i = last ? PROGRAM.findIndex((d) => d.id === last.dayId) : -1
  return PROGRAM[(i + 1) % PROGRAM.length]
}

/** New session for a day, pre-filled with what was actually done last time. */
export function startSession(day: Day, sessions: Session[]): Session {
  const prev = [...sessions].reverse().find((s) => s.dayId === day.id)
  return {
    id: Date.now().toString(36),
    dayId: day.id,
    dayName: day.name,
    start: Date.now(),
    items: day.items.map((it) => {
      const before = prev?.items.find((p) => p.exerciseId === it.exerciseId)
      return {
        exerciseId: it.exerciseId,
        sets: it.sets.map((s, i) => {
          const b = before?.sets[i]
          return b?.done ? { reps: b.reps, kg: b.kg, done: false } : { ...s, done: false }
        }),
      }
    }),
  }
}

export const sessionWork = (s: Session): Work[] =>
  s.items.map((it) => ({ exerciseId: it.exerciseId, sets: it.sets.filter((x) => x.done).length }))

export function sessionStats(s: Session) {
  const done = s.items.flatMap((it) => it.sets.filter((x) => x.done))
  return {
    sets: done.length,
    volume: done.reduce((n, x) => n + x.reps * x.kg, 0),
    minutes: Math.round(((s.end ?? Date.now()) - s.start) / 60000),
  }
}
