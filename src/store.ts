import type { How, Preset } from './intake'
import type { Food, FoodEntry, Meal, Profile } from './nutrition'
import type { Product } from './products'
import type { NicEntry } from './nicotine'
import { createContext, useContext } from 'react'
import type { Work } from './analysis'
import type { Exercise } from './data/exercises'
import { DEFAULT_PROGRAM, type Cardio, type Day } from './data/program'
import { toU, unitName, type DistUnit, type Unit } from './units'
import type { FigureStyle } from './data/bodyShapes'

export interface SessionSet {
  reps: number
  kg: number
  done: boolean
  warm?: boolean
  tag?: 'drop' | 'fail'
  /** Done with one arm, leg or side at a time; weight and reps are then per side. */
  side?: 'single'
}
export interface SessionItem {
  exerciseId: string
  note?: string
  /** What the progression model changed against last time, shown while logging. */
  hint?: string
  sets: SessionSet[]
}
export interface Session {
  id: string
  dayId: string
  dayName: string
  start: number
  end?: number
  note?: string
  items: SessionItem[]
  cardio?: Cardio[]
  /** Time spent paused so far, and when the current pause began. Paused time does not count as workout time. */
  pausedMs?: number
  pausedAt?: number
}

/** Time actually spent working out: from start to end (or now), minus pauses. */
export const activeMs = (s: Session, now = Date.now()) => Math.max(0, (s.end ?? now) - s.start - (s.pausedMs ?? 0) - (s.pausedAt && !s.end ? now - s.pausedAt : 0))
/**
 * How the next workout is made harder than the last one.
 * double: add a rep per set until the top of the rep range, then add weight and drop to the bottom.
 * linear: add weight every time all sets of the exercise were completed.
 */
export interface Progression {
  model: 'none' | 'double' | 'linear'
  min: number
  max: number
  /** Weight step in kg. */
  inc: number
}
export interface Supplement {
  id: string
  /** Library key, so the advice can recognise common supplements. */
  kind?: string
  name: string
  brand?: string
  /** Default amount logged by one tap, in `unit`. */
  amount: number
  unit: string
  when: 'daily' | 'pre' | 'post' | 'bed'
  /** Label data, when the supplement was picked from a product database. */
  product?: Product
  /** Ids of testing programmes the user has confirmed for this product. */
  certs?: string[]
  /** Powder, capsule, bar and so on. */
  form?: string
  /** The usual way it is taken; copied to each new entry and adjustable there. */
  how?: How
  /** Named ways of taking it, for one-tap reuse. */
  presets?: Preset[]
  /** The pack in use, to estimate when it runs out and what a serving costs. */
  pack?: { servings: number; opened: number; price?: number }
}

/** One logged intake of a supplement. */
export interface Dose {
  id: string
  suppId: string
  t: number
  amount: number
  how?: How
  effects?: string[]
  note?: string
}

export interface State {
  program: Day[]
  custom: Record<string, Exercise>
  sessions: Session[]
  active: Session | null
  restSec: number
  /** Where a new workout's sets come from: the last session of any workout, of the same workout, or the plan. */
  prefill: 'any' | 'same' | 'template'
  unit: Unit
  /** Unit distances are shown and typed in; they are stored in km. */
  dist: DistUnit
  /** How the body figure is drawn. Its shape follows the sex in the profile. */
  figure: FigureStyle
  progression: Progression
  supplements: Supplement[]
  doses: Dose[]
  /** Body weight in kg, 0 when not entered. */
  bodyKg: number
  /** Saved products, own foods and recipes. */
  foods: Food[]
  diary: FoodEntry[]
  /** Millilitres of water per local day, keyed YYYY-MM-DD. */
  water: Record<string, number>
  weights: { t: number; kg: number }[]
  profile: Profile
  /** Whether the page can be zoomed with two fingers or a double tap. */
  zoom: boolean
  /** Smoking and nicotine use. */
  nicotine: NicEntry[]
  /** Most uses a day the user wants to stay under; 0 when not set. */
  nicLimit: number
}

const KEY = 'gym-programmer-v1'
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5)

/** Accepts anything shaped like a saved state (including older versions and backups). */
export function normalise(s: Partial<State> | null): State {
  // Earlier saves kept the dose as text ("5 g") and one tick per day instead of timed entries.
  const old = s as { supplements?: (Supplement & { dose?: string })[]; intake?: Record<string, string[]> } | null
  const supplements: Supplement[] = (Array.isArray(old?.supplements) ? old.supplements : []).map(({ dose, ...x }) => {
    if (typeof x.amount === 'number') return x
    const m = /^\s*([\d.,]+)\s*(.*)$/.exec(dose ?? '')
    return { ...x, amount: m ? Number(m[1].replace(',', '.')) || 1 : 1, unit: m?.[2].trim() || 'serving' }
  })
  const doses: Dose[] = Array.isArray(s?.doses)
    ? s.doses
    : Object.entries(old?.intake ?? {}).flatMap(([day, ids]) =>
        ids.map((suppId) => ({ id: uid(), suppId, t: new Date(day + 'T12:00').getTime(), amount: supplements.find((x) => x.id === suppId)?.amount ?? 1 })),
      )
  return {
    program: Array.isArray(s?.program) && s.program.length ? s.program : clone(DEFAULT_PROGRAM),
    custom: s?.custom ?? {},
    sessions: Array.isArray(s?.sessions) ? s.sessions : [],
    active: s?.active ?? null,
    restSec: typeof s?.restSec === 'number' ? s.restSec : 90,
    prefill: s?.prefill ?? 'same',
    unit: s?.unit === 'lb' ? 'lb' : 'kg',
    dist: s?.dist === 'km' || s?.dist === 'mi' || s?.dist === 'm' ? s.dist : s?.unit === 'lb' ? 'mi' : 'm',
    figure: s?.figure === 'classic' ? 'classic' : 'shaded',
    progression: { model: 'none', min: 8, max: 12, inc: 2.5, ...s?.progression },
    supplements,
    doses,
    bodyKg: typeof s?.bodyKg === 'number' ? s.bodyKg : 0,
    foods: Array.isArray(s?.foods) ? s.foods : [],
    diary: Array.isArray(s?.diary) ? s.diary : [],
    water: s?.water ?? {},
    weights: Array.isArray(s?.weights) ? s.weights : [],
    profile: { activity: 1.375, goal: 'maintain', ...s?.profile },
    zoom: s?.zoom === true,
    nicotine: Array.isArray(s?.nicotine) ? s.nicotine : [],
    nicLimit: typeof s?.nicLimit === 'number' ? s.nicLimit : 0,
  }
}

export function load(): State {
  try {
    return normalise(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return normalise(null)
  }
}
export const save = (s: State) => localStorage.setItem(KEY, JSON.stringify(s))
export const defaultProgram = () => clone(DEFAULT_PROGRAM)

/** The day after the most recently finished one, wrapping around the rotation. */
export function nextDay(program: Day[], sessions: Session[]): Day {
  // Cardio-only and imported sessions are not part of the rotation, so look past them.
  const last = [...sessions].reverse().find((s) => program.some((d) => d.id === s.dayId))
  const i = last ? program.findIndex((d) => d.id === last.dayId) : -1
  return program[(i + 1) % program.length]
}

/** New session for a day, pre-filled according to the prefill setting and then advanced by the progression model. */
export function startSession(day: Day, st: Pick<State, 'sessions' | 'prefill' | 'progression'>): Session {
  const { sessions, prefill } = st
  const { model, min, max, inc } = st.progression
  const back = [...sessions].reverse()
  return {
    id: uid(),
    dayId: day.id,
    dayName: day.name,
    start: Date.now(),
    cardio: day.cardio?.map((c) => ({ ...c })),
    items: day.items.map((it) => {
      const used = (p: SessionItem) => p.exerciseId === it.exerciseId && p.sets.some((x) => x.done)
      const from =
        prefill === 'template' ? undefined : prefill === 'same' ? back.find((s) => s.dayId === day.id) : back.find((s) => s.items.some(used))
      const before = from?.items.find(used)
      const allDone = !!before && before.sets.every((x) => x.done || x.warm)
      let heavier = 0
      let longer = 0
      const sets = it.sets.map((s, i) => {
        const b = before?.sets[i]
        let reps = b?.done ? b.reps : s.reps
        let kg = b?.done ? b.kg : s.kg
        if (b?.done && !s.warm && kg > 0) {
          if (model === 'linear' && allDone) (kg += inc), heavier++
          else if (model === 'double' && reps >= max) (kg += inc), (reps = min), heavier++
          else if (model === 'double') reps++, longer++
        }
        return { reps, kg, warm: s.warm, tag: s.tag, side: s.side, done: false }
      })
      const parts = [
        heavier && `+${Math.round(toU(inc) * 10) / 10} ${unitName()} on ${heavier} set${heavier > 1 ? 's' : ''}`,
        longer && `+1 rep on ${longer} set${longer > 1 ? 's' : ''}`,
      ].filter(Boolean)
      return { exerciseId: it.exerciseId, note: it.note, hint: parts.length ? `Progression: ${parts.join(', ')}` : undefined, sets }
    }),
  }
}

export const sessionWork = (s: Session): Work[] =>
  s.items.map((it) => ({ exerciseId: it.exerciseId, sets: it.sets.filter((x) => x.done && !x.warm).length }))

export function sessionStats(s: Session) {
  const done = s.items.flatMap((it) => it.sets.filter((x) => x.done))
  return {
    sets: done.length,
    volume: done.reduce((n, x) => n + x.reps * x.kg, 0),
    minutes: Math.round(activeMs(s) / 60000),
  }
}

/** Estimated one-rep max (Epley). */
export const e1rm = (x: { reps: number; kg: number }) => x.kg * (1 + x.reps / 30)

const bestSet = (it: SessionItem) =>
  it.sets.filter((x) => x.done && !x.warm && x.kg > 0).sort((a, b) => e1rm(b) - e1rm(a))[0]

export interface HistoryPoint {
  t: number
  name: string
  kg: number
  reps: number
  e1rm: number
  sets: SessionSet[]
}
/** One point per workout in which the exercise was done, oldest first. */
export function exerciseHistory(sessions: Session[], exerciseId: string): HistoryPoint[] {
  const out: HistoryPoint[] = []
  for (const s of sessions)
    for (const it of s.items) {
      if (it.exerciseId !== exerciseId) continue
      const done = it.sets.filter((x) => x.done)
      if (!done.length) continue
      const b = bestSet(it)
      out.push({ t: s.start, name: s.dayName, kg: b?.kg ?? 0, reps: b?.reps ?? 0, e1rm: b ? e1rm(b) : 0, sets: done })
    }
  return out
}

/** Exercises where this session beat every earlier session's best estimated 1RM. */
export function records(s: Session, all: Session[]) {
  const earlier = all.filter((x) => x.start < s.start)
  return s.items.flatMap((it) => {
    const b = bestSet(it)
    if (!b) return []
    const prev = exerciseHistory(earlier, it.exerciseId).filter((h) => h.e1rm > 0)
    if (!prev.length || e1rm(b) <= Math.max(...prev.map((h) => h.e1rm)) + 1e-9) return []
    return [{ exerciseId: it.exerciseId, kg: b.kg, reps: b.reps }]
  })
}

export type Sheet =
  | { k: 'exercise'; id: string; at?: { dayId: string; index: number }; first?: 'history' | 'muscles' | 'howto' }
  | { k: 'picker'; title: string; onPick: (id: string) => void }
  | { k: 'custom'; onDone: (id: string) => void }
  | { k: 'settings' }
  | { k: 'suppAdd' }
  | { k: 'foodAdd'; meal: Meal; day: string; first?: 'find' | 'scan' | 'photo' | 'new' | 'quick' | 'coffee' | 'drinks' | 'alcohol' }
  | { k: 'nicotine'; day: string }
  | { k: 'foodEntry'; id: string }
  | { k: 'foodEdit'; id: string }
  | { k: 'recipe'; id?: string }
  | { k: 'foods' }
  | { k: 'targets' }
  | { k: 'supp'; id: string; first?: 'log' | 'product' | 'settings' }
  | { k: 'cardio' }
  | { k: 'import' }

export interface Store {
  state: State
  set: (fn: (s: State) => State) => void
  /** Change the program; with a message, shows a toast that can undo the change. */
  edit: (fn: (p: Day[]) => Day[], msg?: string) => void
  open: (sheet: Sheet | null) => void
  /** Sessions per week used for weekly estimates, and whether it comes from real logs. */
  perWeek: number
  perWeekLogged: boolean
  restEnd: number
  setRestEnd: (t: number) => void
}
export const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)
