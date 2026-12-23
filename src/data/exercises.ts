import { MUSCLES, type MuscleId } from './muscles'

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

  // Library: not in the original program, available to add
  pull_up: ex('Pull-up', ['lats'], ['biceps', 'mid_back', 'rear_delt'], ['forearms', 'abs']),
  chin_up: ex('Chin-up', ['lats', 'biceps'], ['mid_back', 'rear_delt'], ['forearms', 'abs']),
  lat_pulldown_close: ex('Close grip lat pulldown', ['lats'], ['biceps', 'mid_back'], ['forearms', 'rear_delt']),
  row_barbell: ex('Barbell bent-over row', ['lats', 'mid_back'], ['rear_delt', 'biceps', 'erectors'], ['forearms', 'hamstrings', 'glutes']),
  deadlift: ex('Deadlift', ['erectors', 'glutes', 'hamstrings'], ['quads', 'traps_upper', 'lats'], ['forearms', 'mid_back', 'abs']),
  rdl: ex('Romanian deadlift', ['hamstrings', 'glutes'], ['erectors'], ['forearms', 'lats', 'adductors']),
  hip_thrust: ex('Hip thrust', ['glutes'], ['hamstrings'], ['quads', 'abs', 'abductors']),
  glute_kickback_cable: ex('Cable glute kickback', ['glutes'], ['hamstrings'], ['erectors']),
  abductor_machine: ex('Hip abductor machine', ['abductors'], ['glutes']),
  adductor_machine: ex('Hip adductor machine', ['adductors']),
  squat_barbell: ex('Barbell back squat', ['quads', 'glutes'], ['adductors', 'erectors'], ['hamstrings', 'abs', 'calves']),
  lunge_db: ex('Dumbbell lunge', ['quads', 'glutes'], ['adductors', 'hamstrings'], ['abductors', 'calves', 'abs']),
  split_squat_bulgarian: ex('Bulgarian split squat', ['quads', 'glutes'], ['adductors', 'hamstrings'], ['abductors', 'calves']),
  leg_press_45: ex('45° leg press', ['quads'], ['glutes', 'adductors', 'hamstrings'], ['calves']),
  calf_raise_seated: ex('Seated calf raise', ['calves']),
  calf_raise_leg_press: ex('Leg press calf raise', ['calves']),
  cable_crunch: ex('Cable crunch', ['abs'], ['obliques']),
  crunch_machine: ex('Ab crunch machine', ['abs'], ['obliques']),
  leg_raise_hanging: ex('Hanging leg raise', ['abs'], ['obliques'], ['forearms', 'quads']),
  ab_wheel: ex('Ab wheel rollout', ['abs'], ['obliques', 'lats'], ['triceps', 'erectors']),
  plank: ex('Plank', ['abs'], ['obliques'], ['erectors', 'glutes', 'front_delt'], 'Enter seconds held as reps.'),
  woodchop_cable: ex('Cable woodchop', ['obliques'], ['abs'], ['front_delt', 'glutes']),
  side_plank: ex('Side plank', ['obliques'], ['abs', 'abductors'], ['glutes'], 'Enter seconds held as reps.'),
  curl_db: ex('Dumbbell biceps curl', ['biceps'], ['forearms']),
  curl_hammer: ex('Hammer curl', ['biceps', 'forearms']),
  curl_incline_db: ex('Incline dumbbell curl', ['biceps'], ['forearms']),
  curl_preacher: ex('Preacher curl', ['biceps'], ['forearms']),
  curl_barbell: ex('Barbell curl', ['biceps'], ['forearms']),
  triceps_overhead_cable: ex('Cable overhead triceps extension', ['triceps'], [], ['abs', 'forearms']),
  triceps_rope_pushdown: ex('Cable rope triceps pushdown', ['triceps'], [], ['forearms']),
  skull_crusher: ex('Lying triceps extension (skull crusher)', ['triceps'], [], ['forearms']),
  dips: ex('Dips', ['triceps', 'chest_lower'], ['front_delt'], ['abs']),
  bench_close_grip: ex('Close grip bench press', ['triceps'], ['chest_lower', 'front_delt'], ['chest_upper']),
  bench_incline_barbell: ex('Barbell incline bench press', ['chest_upper'], ['chest_lower', 'front_delt', 'triceps']),
  push_up: ex('Push-up', ['chest_lower'], ['chest_upper', 'front_delt', 'triceps'], ['abs']),
  raise_lateral_cable: ex('Cable lateral raise', ['side_delt'], ['traps_upper'], ['rotator_cuff']),
  rear_delt_fly_cable: ex('Cable rear delt fly', ['rear_delt'], ['mid_back'], ['rotator_cuff']),
  upright_row: ex('Upright row', ['side_delt', 'traps_upper'], ['front_delt', 'biceps'], ['forearms']),
  wrist_curl: ex('Wrist curl', ['forearms']),
  farmer_carry: ex("Farmer's carry", ['forearms', 'traps_upper'], ['abs', 'obliques'], ['glutes', 'calves'], 'Enter metres or seconds as reps.'),
} satisfies Record<string, Exercise>

export type ExerciseId = keyof typeof EXERCISES

const UNKNOWN: Exercise = { name: 'Unknown exercise', primary: [], secondary: [], involved: [] }
let custom: Record<string, Exercise> = {}

/** Exercises the user created or renamed; kept in app state and registered here on every render. They override the built-in ones. */
export const setCustomExercises = (c: Record<string, Exercise>) => {
  custom = c
}
export const exercise = (id: string): Exercise =>
  custom[id] ?? (EXERCISES as Record<string, Exercise>)[id] ?? UNKNOWN

export const allExercises = (): [string, Exercise][] =>
  Object.entries({ ...(EXERCISES as Record<string, Exercise>), ...custom }).sort((a, b) =>
    a[1].name.localeCompare(b[1].name),
  )

export const groupOf = (e: Exercise): string => (e.primary[0] ? MUSCLES[e.primary[0]].group : 'Other')
