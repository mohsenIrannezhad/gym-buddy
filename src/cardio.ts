// Cardio and sports: the list of activities and a rough estimate of the energy they use.
//
// Energy = MET x body weight (kg) x hours. MET values are typical figures from the Compendium of
// Physical Activities for an easy, moderate and hard effort. Real use varies by about 20% either
// way with fitness, technique and how much of the time was actually spent moving.
import type { Cardio } from './data/program'
import type { MuscleId } from './data/muscles'
import { activeMs, type Session } from './store'

export type Intensity = 'easy' | 'moderate' | 'hard'
export const INTENSITY: [Intensity, string][] = [
  ['easy', 'Easy'],
  ['moderate', 'Moderate'],
  ['hard', 'Hard'],
]
/** Body weight assumed when none has been entered. */
export const DEFAULT_KG = 75

interface Sport {
  name: string
  met: [easy: number, moderate: number, hard: number]
  /** How pace turns into effort when a distance is logged. */
  pace?: 'run' | 'walk' | 'cycle'
}
export const SPORTS: [group: string, sports: Sport[]][] = [
  [
    'Gym machines',
    [
      { name: 'Bike', met: [3.5, 6.8, 10] },
      { name: 'Treadmill', met: [6, 9, 11.5], pace: 'run' },
      { name: 'Treadmill walk', met: [2.8, 3.8, 5.3], pace: 'walk' },
      { name: 'Rowing', met: [4.8, 7, 11] },
      { name: 'Elliptical', met: [4, 5.5, 8] },
      { name: 'Stairs', met: [4, 6.8, 9] },
      { name: 'Ski machine', met: [5, 7, 10] },
      { name: 'Assault bike', met: [5, 8.5, 12] },
      { name: 'Spinning class', met: [6.8, 8.8, 11] },
    ],
  ],
  [
    'Outdoors',
    [
      { name: 'Run', met: [7, 9.8, 12.3], pace: 'run' },
      { name: 'Trail run', met: [7.5, 10, 12.5], pace: 'run' },
      { name: 'Walk', met: [2.8, 3.5, 5], pace: 'walk' },
      { name: 'Hike', met: [4.5, 6, 7.8] },
      { name: 'Cycling', met: [4, 7.5, 11], pace: 'cycle' },
      { name: 'Mountain biking', met: [6, 8.5, 12] },
      { name: 'Climbing', met: [5, 6.5, 8] },
      { name: 'Golf, walking', met: [3.5, 4.3, 5.3] },
      { name: 'Skateboarding', met: [4, 5, 6] },
    ],
  ],
  [
    'Classes and conditioning',
    [
      { name: 'HIIT', met: [6, 8, 11] },
      { name: 'Circuit training', met: [4.3, 6.5, 8] },
      { name: 'CrossFit', met: [5.5, 8, 11] },
      { name: 'Jump rope', met: [8.8, 11, 12.3] },
      { name: 'Aerobics', met: [5, 6.5, 7.3] },
      { name: 'Dancing', met: [3, 5, 7.3] },
      { name: 'Boxing', met: [5.5, 7.8, 12] },
      { name: 'Martial arts', met: [5.3, 7.5, 10.3] },
      { name: 'Kettlebells', met: [5, 8, 10] },
    ],
  ],
  [
    'Racket sports',
    [
      { name: 'Tennis', met: [4.5, 6, 8] },
      { name: 'Padel', met: [4, 6, 8] },
      { name: 'Badminton', met: [4.5, 5.5, 7] },
      { name: 'Squash', met: [7.3, 9, 12] },
      { name: 'Table tennis', met: [3, 4, 5] },
    ],
  ],
  [
    'Team sports',
    [
      { name: 'Football', met: [5, 7, 10] },
      { name: 'Futsal', met: [5.5, 8, 10.5] },
      { name: 'Basketball', met: [4.5, 6.5, 8] },
      { name: 'Handball', met: [6, 8, 12] },
      { name: 'Floorball', met: [5, 7, 9] },
      { name: 'Volleyball', met: [3, 4, 6] },
      { name: 'Ice hockey', met: [6, 8, 10] },
      { name: 'Rugby', met: [6.3, 8.3, 10] },
    ],
  ],
  [
    'Water and winter',
    [
      { name: 'Swim', met: [5.8, 8, 9.8] },
      { name: 'Kayak', met: [3, 5, 8] },
      { name: 'Paddleboard', met: [3, 4.5, 6] },
      { name: 'Surfing', met: [3, 4, 5] },
      { name: 'Cross-country skiing', met: [6.8, 9, 12.5] },
      { name: 'Downhill skiing', met: [4.3, 5.3, 8] },
      { name: 'Snowboarding', met: [4.3, 5.3, 8] },
      { name: 'Ice skating', met: [5.5, 7, 9] },
    ],
  ],
  [
    'Mobility',
    [
      { name: 'Yoga', met: [2, 2.8, 4] },
      { name: 'Pilates', met: [2.3, 3, 3.8] },
      { name: 'Stretching', met: [2, 2.3, 2.8] },
      { name: 'Other', met: [3, 5, 8] },
    ],
  ],
]
const sport = (kind: string) => SPORTS.flatMap(([, list]) => list).find((s) => s.name === kind)
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** The effort of a cardio entry in METs: from the pace when a distance is known, otherwise from the intensity. */
export function metOf(c: Cardio): number {
  const base = sport(c.kind) ?? { name: c.kind, met: [3, 5, 8] as [number, number, number] }
  const s = { ...base, met: styleOf(c)?.met ?? base.met }
  const kmh = c.km > 0 && c.minutes > 0 ? c.km / (c.minutes / 60) : 0
  if (kmh > 0 && s.pace === 'run' && kmh >= 6) return clamp(kmh * 1.0, 6, 18)
  if (kmh > 0 && s.pace === 'walk' && kmh <= 8) return clamp(1 + 0.55 * kmh, 2, 7)
  if (kmh > 0 && s.pace === 'cycle') return clamp(0.6 * kmh - 5.5, 3.5, 16)
  return s.met[c.intensity === 'easy' ? 0 : c.intensity === 'hard' ? 2 : 1]
}
/** Rough energy used by a cardio entry, or the value the user typed. */
export const cardioKcal = (c: Cardio, kg: number) => c.kcal ?? Math.round(metOf(c) * (kg || DEFAULT_KG) * (c.minutes / 60))
/** Whether the pace, rather than the intensity setting, decided the estimate. */
export const usesPace = (c: Cardio) => !!sport(c.kind)?.pace && c.km > 0 && c.minutes > 0

/** Rough energy used by the lifting part of a session: about 3.5 METs over the active time, rests included. */
export const strengthKcal = (s: Session, kg: number) => (s.items.some((it) => it.sets.some((x) => x.done)) ? Math.round(3.5 * (kg || DEFAULT_KG) * (liftMs(s) / 36e5)) : 0)
const liftMs = (s: Session) => Math.max(0, activeMs(s) - (s.cardio ?? []).reduce((n, c) => n + c.minutes, 0) * 6e4)
export const sessionKcal = (s: Session, kg: number) => strengthKcal(s, kg) + (s.cardio ?? []).reduce((n, c) => n + cardioKcal(c, kg), 0)

// ---- muscles an activity works ----
// [doing most of the work, also working]. A general picture of the activity, not a measurement:
// technique, terrain and playing position shift the load.
type Worked = [main: MuscleId[], also: MuscleId[]]
const PEDAL: Worked = [['quads', 'glutes'], ['hamstrings', 'calves']]
const RUN: Worked = [['quads', 'hamstrings', 'glutes', 'calves'], ['abductors', 'abs', 'erectors']]
const WALK: Worked = [['glutes', 'calves'], ['quads', 'hamstrings', 'abductors']]
const POLE: Worked = [['lats', 'triceps', 'abs'], ['quads', 'glutes', 'rear_delt', 'obliques', 'calves']]
const MIXED: Worked = [['quads', 'glutes'], ['hamstrings', 'calves', 'abs', 'front_delt', 'chest_lower', 'lats', 'erectors']]
const STRIKE: Worked = [['front_delt', 'obliques', 'abs'], ['triceps', 'chest_lower', 'lats', 'rotator_cuff', 'quads', 'calves']]
const RACKET: Worked = [['quads', 'glutes', 'calves'], ['front_delt', 'forearms', 'obliques', 'rotator_cuff', 'abductors', 'adductors']]
const FIELD: Worked = [['quads', 'hamstrings', 'glutes', 'calves'], ['adductors', 'abductors', 'abs']]
const COURT: Worked = [['quads', 'glutes', 'calves'], ['hamstrings', 'front_delt', 'triceps', 'rotator_cuff', 'abs']]
const SLIDE: Worked = [['quads', 'glutes'], ['adductors', 'hamstrings', 'calves', 'abs', 'obliques']]
const WORKED: Record<string, Worked> = {
  Bike: PEDAL,
  Treadmill: RUN,
  'Treadmill walk': WALK,
  Rowing: [['lats', 'mid_back', 'quads', 'glutes'], ['hamstrings', 'biceps', 'rear_delt', 'erectors', 'forearms', 'abs']],
  Elliptical: [['quads', 'glutes'], ['hamstrings', 'calves', 'lats', 'triceps']],
  Stairs: [['quads', 'glutes'], ['calves', 'hamstrings']],
  'Ski machine': POLE,
  'Assault bike': [['quads', 'glutes'], ['hamstrings', 'calves', 'triceps', 'lats', 'chest_lower']],
  'Spinning class': PEDAL,
  Run: RUN,
  'Trail run': RUN,
  Walk: WALK,
  Hike: [['glutes', 'quads', 'calves'], ['hamstrings', 'abductors', 'erectors']],
  Cycling: PEDAL,
  'Mountain biking': [['quads', 'glutes'], ['hamstrings', 'calves', 'forearms', 'abs', 'triceps']],
  Climbing: [['lats', 'forearms', 'biceps'], ['mid_back', 'rear_delt', 'abs', 'quads', 'calves']],
  'Golf, walking': [['obliques', 'glutes'], ['erectors', 'forearms', 'lats', 'calves']],
  Skateboarding: [['quads', 'calves'], ['glutes', 'abductors', 'abs']],
  HIIT: MIXED,
  'Circuit training': MIXED,
  CrossFit: MIXED,
  'Jump rope': [['calves'], ['quads', 'forearms', 'front_delt', 'abs']],
  Aerobics: [['quads', 'glutes', 'calves'], ['hamstrings', 'abs', 'abductors', 'front_delt']],
  Dancing: [['quads', 'glutes', 'calves'], ['hamstrings', 'abs', 'abductors']],
  Boxing: STRIKE,
  'Martial arts': [['abs', 'obliques', 'glutes'], ['quads', 'front_delt', 'triceps', 'lats', 'adductors', 'forearms']],
  Kettlebells: [['glutes', 'hamstrings'], ['erectors', 'quads', 'forearms', 'abs', 'front_delt', 'traps_upper']],
  Tennis: RACKET,
  Padel: RACKET,
  Badminton: RACKET,
  Squash: RACKET,
  'Table tennis': [['forearms', 'front_delt'], ['obliques', 'quads', 'calves', 'rotator_cuff']],
  Football: FIELD,
  Futsal: FIELD,
  Basketball: COURT,
  Handball: COURT,
  Floorball: [['quads', 'hamstrings', 'glutes', 'calves'], ['adductors', 'obliques', 'forearms', 'erectors']],
  Volleyball: COURT,
  'Ice hockey': [['quads', 'glutes', 'adductors'], ['abductors', 'obliques', 'forearms', 'erectors']],
  Rugby: [['quads', 'hamstrings', 'glutes', 'calves'], ['traps_upper', 'front_delt', 'abs', 'erectors', 'adductors']],
  Swim: [['lats', 'front_delt', 'triceps'], ['chest_lower', 'rear_delt', 'rotator_cuff', 'abs', 'glutes', 'quads']],
  Kayak: [['lats', 'obliques'], ['mid_back', 'rear_delt', 'biceps', 'forearms', 'abs']],
  Paddleboard: [['lats', 'abs'], ['obliques', 'front_delt', 'triceps', 'erectors', 'calves']],
  Surfing: [['lats', 'front_delt'], ['triceps', 'erectors', 'abs', 'quads']],
  'Cross-country skiing': POLE,
  'Downhill skiing': SLIDE,
  Snowboarding: SLIDE,
  'Ice skating': [['quads', 'glutes', 'abductors'], ['adductors', 'calves', 'erectors']],
  Yoga: [['abs', 'erectors'], ['front_delt', 'glutes', 'quads', 'obliques', 'hamstrings']],
  Pilates: [['abs', 'obliques'], ['glutes', 'erectors', 'adductors', 'abductors']],
}
/** Variants of an activity that change which muscles work and how hard it is. The first is the default. */
interface Style {
  name: string
  met?: [number, number, number]
  worked?: Worked
}
export const STYLES: Record<string, { label: string; list: Style[] }> = {
  Swim: {
    label: 'Stroke',
    list: [
      { name: 'Freestyle (crawl)', met: [5.8, 8.3, 9.8] },
      { name: 'Breaststroke', met: [5.3, 7.5, 10.3], worked: [['chest_lower', 'lats', 'adductors', 'quads'], ['glutes', 'hamstrings', 'triceps', 'front_delt', 'abs']] },
      { name: 'Backstroke', met: [4.8, 7, 9.5], worked: [['lats', 'rear_delt', 'triceps'], ['mid_back', 'rotator_cuff', 'abs', 'glutes', 'quads', 'hamstrings']] },
      { name: 'Butterfly', met: [8, 11, 13.8], worked: [['lats', 'chest_lower', 'front_delt', 'abs'], ['triceps', 'erectors', 'rotator_cuff', 'glutes', 'quads']] },
      { name: 'Mixed strokes', worked: [['lats', 'front_delt', 'triceps', 'chest_lower'], ['rear_delt', 'rotator_cuff', 'abs', 'glutes', 'quads', 'adductors']] },
      { name: 'Kick board, legs only', met: [4, 6, 8], worked: [['quads', 'glutes', 'hamstrings'], ['calves', 'abs', 'erectors']] },
      { name: 'Pull buoy, arms only', met: [4.5, 6.5, 8.5], worked: [['lats', 'front_delt', 'triceps'], ['chest_lower', 'rear_delt', 'rotator_cuff', 'abs', 'obliques']] },
    ],
  },
  'Cross-country skiing': {
    label: 'Technique',
    list: [
      { name: 'Classic' },
      { name: 'Skate', worked: [['glutes', 'abductors', 'quads', 'lats', 'triceps'], ['adductors', 'abs', 'obliques', 'calves']] },
      { name: 'Double poling', worked: [['lats', 'triceps', 'abs'], ['obliques', 'rear_delt', 'chest_lower', 'erectors']] },
    ],
  },
  Cycling: {
    label: 'Riding',
    list: [{ name: 'Seated' }, { name: 'Climbing, out of the saddle', worked: [['quads', 'glutes'], ['hamstrings', 'calves', 'abs', 'triceps', 'forearms', 'erectors']] }],
  },
  Climbing: {
    label: 'Type',
    list: [
      { name: 'Rope or wall' },
      { name: 'Bouldering', worked: [['lats', 'forearms', 'biceps'], ['mid_back', 'rear_delt', 'abs', 'obliques', 'glutes', 'quads']] },
    ],
  },
  Boxing: {
    label: 'Type',
    list: [
      { name: 'Bag or pad work' },
      { name: 'Sparring', met: [6.5, 9, 12.8] },
      { name: 'Kickboxing', worked: [['abs', 'obliques', 'glutes', 'front_delt'], ['quads', 'adductors', 'abductors', 'triceps', 'calves', 'lats']] },
    ],
  },
  Yoga: {
    label: 'Type',
    list: [{ name: 'Hatha or gentle' }, { name: 'Vinyasa or power', met: [3, 4, 6], worked: [['abs', 'front_delt', 'triceps'], ['erectors', 'glutes', 'quads', 'obliques', 'chest_lower', 'hamstrings']] }],
  },
}
const styleOf = (c: Pick<Cardio, 'kind' | 'style'>) => STYLES[c.kind]?.list.find((s) => s.name === c.style)
/** Name for lists and logs: the activity with its variant when one was chosen. */
export const cardioName = (c: Pick<Cardio, 'kind' | 'style'>) => (c.style && styleOf(c) ? `${c.kind}, ${c.style.toLowerCase()}` : c.kind)

/** The muscles an activity works, in the shape the figure's role colouring expects; null when not known. */
export function cardioMuscles(c: Pick<Cardio, 'kind' | 'style'>): { primary: MuscleId[]; secondary: MuscleId[]; involved: MuscleId[] } | null {
  const w = styleOf(c)?.worked ?? WORKED[c.kind]
  return w ? { primary: w[0], secondary: w[1], involved: [] } : null
}
