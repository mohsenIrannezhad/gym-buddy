import type { MuscleId } from './muscles'

export interface Exercise {
  name: string
  primary: MuscleId[]
  secondary: MuscleId[]
  involved: MuscleId[]
  note?: string
}

const ex = (
  name: string,
  primary: MuscleId[],
  secondary: MuscleId[] = [],
  involved: MuscleId[] = [],
  note?: string,
): Exercise => ({ name, primary, secondary, involved, note })

export const EXERCISES = {
  // Back
  row_cable_close: ex('Cable seated row, close grip', ['lats', 'mid_back'], ['rear_delt', 'biceps'], ['forearms', 'erectors']),
  row_cable_wide: ex('Cable seated row, wide grip', ['mid_back', 'rear_delt'], ['lats', 'biceps'], ['forearms', 'erectors', 'rotator_cuff']),
  lat_pulldown_wide: ex('Wide grip lat pulldown', ['lats'], ['biceps', 'mid_back', 'rear_delt'], ['forearms']),
  row_db_one_arm: ex('One arm dumbbell row', ['lats', 'mid_back'], ['rear_delt', 'biceps'], ['forearms', 'erectors', 'obliques']),
  row_machine_single: ex('Machine seated row, single handed', ['lats', 'mid_back'], ['rear_delt', 'biceps'], ['forearms']),
  pullover_machine: ex('Pullover machine', ['lats'], ['triceps', 'chest_lower'], ['abs']),
  row_tbar_lying: ex('Machine lying T-bar row', ['mid_back', 'lats'], ['rear_delt', 'biceps'], ['forearms', 'traps_upper']),
  lat_pushdown_straight: ex('Standing cable straight-arm lat pushdown', ['lats'], ['triceps', 'rear_delt'], ['abs']),
  triceps_pushdown: ex('Cable bar triceps pushdown', ['triceps'], [], ['forearms']),

  // Shoulders
  press_db_seated: ex('Seated dumbbell shoulder press', ['front_delt'], ['side_delt', 'triceps'], ['traps_upper', 'chest_upper']),
  press_db_incline45: ex('Dumbbell incline bench press, 45°', ['chest_upper', 'front_delt'], ['chest_lower', 'triceps']),
  raise_lateral_db: ex('Dumbbell side lateral raise', ['side_delt'], ['traps_upper'], ['front_delt', 'rotator_cuff']),
  raise_front_db: ex('Front dumbbell raise', ['front_delt'], ['chest_upper', 'side_delt'], ['traps_upper']),
  shrug: ex('Shrug with weights', ['traps_upper'], [], ['forearms', 'mid_back']),
  press_machine_single: ex('Machine shoulder press, single handed', ['front_delt'], ['side_delt', 'triceps'], ['traps_upper', 'obliques']),
  reverse_fly_machine: ex('Machine seated reverse fly (slow)', ['rear_delt'], ['mid_back'], ['rotator_cuff']),
  raise_lateral_machine: ex('Machine lateral raise', ['side_delt'], ['traps_upper'], ['rotator_cuff']),
  press_barbell: ex('Barbell shoulder press', ['front_delt'], ['side_delt', 'triceps', 'chest_upper'], ['traps_upper', 'abs']),
  raise_bentover_cable: ex('Cable bent-over one arm lateral raise', ['rear_delt'], ['mid_back'], ['rotator_cuff', 'erectors']),
  external_rotation: ex('Cable external rotation', ['rotator_cuff'], ['rear_delt']),
  face_pull: ex('Cable standing face pull', ['rear_delt', 'mid_back'], ['rotator_cuff', 'traps_upper'], ['biceps']),

  // Chest
  bench_barbell: ex('Barbell bench press', ['chest_lower'], ['chest_upper', 'front_delt', 'triceps']),
  press_db_incline30: ex('Dumbbell incline bench press, 30°', ['chest_upper'], ['chest_lower', 'front_delt', 'triceps']),
  fly_db_incline30: ex('Dumbbell incline fly, 30°', ['chest_upper'], ['chest_lower', 'front_delt'], ['biceps']),
  bench_db_flat: ex('Dumbbell bench press, flat', ['chest_lower'], ['chest_upper', 'front_delt', 'triceps']),
  chest_press_machine_single: ex('Machine chest press, single handed', ['chest_lower'], ['chest_upper', 'front_delt', 'triceps'], ['obliques']),
  hyperextension: ex('Hyperextension, no weight', ['erectors'], ['glutes', 'hamstrings']),
  incline_press_machine: ex('Incline bench press machine', ['chest_upper'], ['chest_lower', 'front_delt', 'triceps']),
  chest_fly_machine: ex('Chest fly machine', ['chest_lower'], ['chest_upper', 'front_delt']),
  chest_press_circular: ex('Chest press, vertical circular machine', ['chest_lower'], ['chest_upper', 'front_delt', 'triceps']),
  cable_crossover: ex('Cable standing crossover', ['chest_lower'], ['chest_upper', 'front_delt']),
  curl_cable_close: ex('Cable close grip biceps curl', ['biceps'], ['forearms']),

  // Legs
  leg_extension: ex('Machine leg extension', ['quads'], [], [], 'First three sets single leg, last two both legs.'),
  leg_curl_seated: ex('Machine seated leg curl', ['hamstrings'], [], ['calves']),
  leg_press_horizontal: ex('Horizontal leg press machine', ['quads'], ['glutes', 'adductors', 'hamstrings'], ['calves'], 'First two sets single leg, last three both legs.'),
  lower_back_machine: ex('Seated lower back machine', ['erectors'], ['glutes'], ['hamstrings']),
  squat_smith: ex('Smith machine squat', ['quads', 'glutes'], ['adductors'], ['hamstrings', 'erectors', 'abs']),
  leg_curl_lying: ex('Machine lying leg curl', ['hamstrings'], [], ['calves'], 'First two sets single leg, last two both legs.'),
  hack_squat: ex('Hack squat', ['quads'], ['glutes', 'adductors'], ['hamstrings']),
  calf_raise_standing: ex('Machine standing calf raise', ['calves']),
} satisfies Record<string, Exercise>

export type ExerciseId = keyof typeof EXERCISES
export const exercise = (id: string): Exercise => (EXERCISES as Record<string, Exercise>)[id]
