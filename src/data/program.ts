import type { ExerciseId } from './exercises'

export interface SetPlan {
  reps: number
  kg: number
  /** Warm-up sets are logged but do not count towards muscle volume. */
  warm?: boolean
  tag?: 'drop' | 'fail'
  /** Done with one arm, leg or side at a time; weight and reps are then per side. */
  side?: 'single'
}
export interface ProgramItem {
  exerciseId: string
  note?: string
  sets: SetPlan[]
}
/** A bout of cardio; distance is stored in km and is 0 when not recorded. */
export interface Cardio {
  kind: string
  /** Variant of the activity, where it changes the muscles and effort (for example the swimming stroke). */
  style?: string
  minutes: number
  km: number
  /** How hard it was; used for the energy estimate when no distance gives the pace. */
  intensity?: 'easy' | 'moderate' | 'hard'
  /** Energy in kcal typed by the user (for example from a watch), replacing the estimate. */
  kcal?: number
}
export interface Day {
  id: string
  name: string
  items: ProgramItem[]
  cardio?: Cardio[]
}

const it = (exerciseId: ExerciseId, reps: number[], kg: number[]): ProgramItem => ({
  exerciseId,
  sets: reps.map((r, i) => ({ reps: r, kg: kg[i] ?? 0 })),
})

/** The program as first entered; the editable copy lives in app state. */
export const DEFAULT_PROGRAM: Day[] = [
  {
    id: 'back',
    name: 'Day 1 · Back',
    items: [
      it('row_cable_close', [13, 13, 13, 8], [35, 40, 45, 55]),
      it('row_cable_wide', [13, 13, 10], [35, 40, 45]),
      it('lat_pulldown_wide', [13, 13, 12, 8], [40, 45, 50, 55]),
      it('row_db_one_arm', [13, 13, 13, 10, 8], [18, 18, 20, 24, 26]),
      it('row_machine_single', [13, 13, 10], [45, 55, 65]),
      it('pullover_machine', [13, 13, 10], [30, 35, 40]),
      it('row_tbar_lying', [10, 10, 10], [25, 25, 25]),
      it('lat_pushdown_straight', [15, 13, 13], [17.5, 21.25, 21.25]),
      it('triceps_pushdown', [13, 13, 10], [25, 25, 28]),
    ],
  },
  {
    id: 'shoulders',
    name: 'Day 2 · Shoulders',
    items: [
      it('press_db_seated', [13, 13, 12, 10], [14, 16, 18, 20]),
      it('press_db_incline45', [13, 13, 13, 10], [16, 18, 20, 20]),
      it('raise_lateral_db', [13, 13, 13, 13], [7, 7, 7, 7]),
      it('raise_front_db', [13, 13, 13, 13], [7, 7, 8, 8]),
      it('shrug', [20, 20, 20], [20, 20, 20]),
      it('press_machine_single', [13, 13, 12], [35, 40, 45]),
      it('reverse_fly_machine', [13, 13], [5, 5]),
      it('raise_lateral_machine', [13, 13], [25, 25]),
      it('press_barbell', [13, 10], [20, 25]),
      it('raise_bentover_cable', [13, 8], [2.5, 5]),
      it('external_rotation', [6, 6], [2.5, 2.5]),
      it('face_pull', [15, 13, 13, 13], [17.5, 21.25, 21.25, 21.25]),
    ],
  },
  {
    id: 'chest',
    name: 'Day 3 · Chest',
    items: [
      it('bench_barbell', [13, 13, 12, 10, 8], [10, 15, 17.5, 20, 22.5]),
      it('press_db_incline30', [13, 13, 13, 10], [16, 18, 18, 20]),
      it('fly_db_incline30', [13, 13], [7, 7]),
      it('bench_db_flat', [13, 12, 8], [18, 20, 24]),
      it('chest_press_machine_single', [13, 13, 13], [40, 50, 60]),
      it('hyperextension', [25, 25], [0, 0]),
      it('incline_press_machine', [13, 13], [30, 30]),
      it('chest_fly_machine', [13, 13, 13], [20, 25, 25]),
      it('chest_press_circular', [13, 13], [30, 35]),
      it('cable_crossover', [12, 12], [5, 5]),
      it('curl_cable_close', [13, 12], [17.5, 21.25]),
    ],
  },
  {
    id: 'legs',
    name: 'Day 4 · Legs & core',
    items: [
      it('leg_extension', [13, 13, 13, 13, 12], [15, 15, 20, 40, 45]),
      it('leg_curl_seated', [13, 13, 13, 12], [35, 40, 45, 50]),
      it('leg_press_horizontal', [13, 13, 13, 13, 10], [30, 40, 70, 80, 90]),
      it('lower_back_machine', [13, 13, 13, 12], [30, 35, 35, 40]),
      it('squat_smith', [13, 13, 13, 10], [5, 10, 10, 10]),
      it('leg_curl_lying', [13, 13, 13, 10], [10, 10, 25, 27.5]),
      it('hack_squat', [13, 13, 12, 12], [20, 20, 30, 30]),
      it('calf_raise_standing', [13, 13], [25, 30]),
    ],
  },
]
