// Cardio and sports: the list of activities and a rough estimate of the energy they use.
//
// Energy = MET x body weight (kg) x hours. MET values are typical figures from the Compendium of
// Physical Activities for an easy, moderate and hard effort. Real use varies by about 20% either
// way with fitness, technique and how much of the time was actually spent moving.
import type { Cardio } from './data/program'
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
  const s = sport(c.kind) ?? { name: c.kind, met: [3, 5, 8] as [number, number, number] }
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
