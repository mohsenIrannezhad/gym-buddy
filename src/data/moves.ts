// Movement previews: every exercise is two poses of a jointed figure, drawn and animated by Move.tsx.
//
// Side view (the figure faces right). Angles are in degrees.
//   t        torso lean from upright, forward positive
//   ua, fa   upper arm and forearm direction: 0 hangs down, 90 points forward, 180 points up
//   px, py   instead of ua/fa: where the hand is relative to the shoulder (the elbow is worked out)
//   al, fl   arm / forearm length factor, for arms that swing towards the viewer
//   th, sn   thigh and shin direction, same convention; th2/sn2 and ua2/fa2 pose the far limb separately
//   ft       extra foot angle (pointing the toes)
// Front view: ab/fb are the arm and forearm angles out from the side, sh lifts the shoulders,
// kx/ky place the knees.
export type Pose = Record<string, number>
type Joint = 'hand' | 'ankle' | 'hip' | 'neck' | 'knee'
export interface Prop {
  k: 'bar' | 'db' | 'handle' | 'pad' | 'plate' | 'wheel'
  at: Joint
}
export interface Move {
  view?: 'front'
  a: Pose
  b: Pose
  /** Keeps a joint in place while the rest of the body moves (feet on the floor, hands on a bar). */
  pin?: [Joint, number, number]
  /** Which way the elbow bends when the hand position is given. */
  eb?: 'down' | 'up' | 'back'
  props?: Prop[]
  /** Cable from a fixed pulley to a joint. */
  cable?: [number, number, Joint]
  /** Fixed equipment: benches, pads and frames as lines [x1, y1, x2, y2, width]. */
  lines?: number[][]
  arms?: false
  ground?: false
}

const STAND: Pose = { hx: 50, hy: 50, t: 0, ua: 0, fa: 0, th: 0, sn: 0 }
const SIT: Pose = { hx: 40, hy: 70, t: 0, ua: 0, fa: 0, th: 90, sn: 0 }
const P = (base: Pose, more: Pose): Pose => ({ ...base, ...more })
const SEAT = [[30, 75, 52, 75, 3], [41, 75, 41, 92, 2]]
const BACKREST = [...SEAT, [31, 75, 29, 40, 3]]
const post = (x: number, top = 6) => [x, top, x, 92, 2]
const prop = (k: Prop['k'], at: Joint = 'hand'): Prop[] => [{ k, at }]
const FLAT = [[20, 69, 68, 69, 4], [28, 69, 28, 92, 2], [62, 69, 62, 92, 2]]
const LYING: Pose = { hx: 58, hy: 64, t: -90, th: 75, sn: 5 }
const incline = (deg: number): { pose: Pose; lines: number[][] } => {
  const t = deg - 90
  const r = (t * Math.PI) / 180
  return {
    pose: { hx: 46, hy: 70, t, th: 80, sn: 0 },
    lines: [[40, 75, 56, 75, 3], [44 + 4 * Math.cos(r), 74 + 4 * Math.sin(r), 44 + 34 * Math.sin(r) - 4, 74 - 34 * Math.cos(r), 4], [47, 75, 47, 92, 2]],
  }
}

function press(deg: number, load: Prop['k']): Move {
  if (deg === 0) return { a: P(LYING, { px: 2, py: -5 }), b: P(LYING, { px: 0, py: -26 }), eb: 'down', props: prop(load), lines: FLAT }
  const i = incline(deg)
  return { a: P(i.pose, { px: 6, py: -3 }), b: P(i.pose, { px: 2, py: -26 }), eb: 'down', props: prop(load), lines: i.lines }
}
const overhead = (seated: boolean, load: Prop['k']): Move => {
  const base = seated ? P(SIT, { t: -4 }) : STAND
  return { a: P(base, { px: 5, py: -2 }), b: P(base, { px: 2, py: -26.5 }), eb: 'down', props: prop(load), lines: seated ? BACKREST : undefined }
}
const curl = (load: Prop['k'], cable?: Move['cable']): Move => ({ a: P(STAND, { ua: 0, fa: 6 }), b: P(STAND, { ua: 8, fa: 150 }), props: prop(load), cable, lines: cable ? [post(cable[0] + 4, 60)] : undefined })
const squat = (lines?: number[][]): Move => ({
  a: P(STAND, { t: 4, ua: -25, fa: 150 }),
  b: P(STAND, { t: 38, th: 88, sn: -28, ua: -25, fa: 150 }),
  pin: ['ankle', 48, 90],
  props: prop('bar', 'neck'),
  lines,
})
const frontStand: Pose = { hy: 50, sh: 0, ab: 6, fb: 4, kx: 6, ky: 20 }
const frontSit: Pose = { hy: 66, sh: 0, ab: 12, fb: -10, kx: 6, ky: 5 }

export const MOVES: Record<string, Move> = {
  // pulls
  rowSeated: {
    a: { hx: 36, hy: 70, t: 8, ua: 75, fa: 82, th: 78, sn: 62 },
    b: { hx: 36, hy: 70, t: -6, ua: -35, fa: 78, th: 78, sn: 62 },
    cable: [94, 52, 'hand'],
    props: prop('handle'),
    lines: [[26, 75, 48, 75, 3], [37, 75, 37, 92, 2], [78, 64, 78, 92, 3], post(94, 46)],
  },
  rowMachine: {
    a: P(SIT, { hx: 38, t: 4, ua: 78, fa: 84 }),
    b: P(SIT, { hx: 38, t: 4, ua: -35, fa: 75 }),
    props: prop('handle'),
    lines: [...SEAT, [47, 42, 47, 62, 4], [47, 62, 47, 92, 2]],
  },
  pulldown: {
    a: P(SIT, { hx: 44, t: -4, ua: 172, fa: 178 }),
    b: P(SIT, { hx: 44, t: -10, ua: 35, fa: 172 }),
    cable: [46, -2, 'hand'],
    props: prop('bar'),
    lines: [[34, 75, 56, 75, 3], [45, 75, 45, 92, 2], [54, 64, 64, 64, 3]],
  },
  pullup: {
    a: { hx: 50, hy: 50, t: 0, ua: 180, fa: 180, th: 5, sn: -80 },
    b: { hx: 50, hy: 50, t: -4, ua: 20, fa: 175, th: 8, sn: -80 },
    pin: ['hand', 52, 16],
    lines: [[42, 16, 62, 16, 2.5]],
    ground: false,
  },
  dbRow: {
    a: { hx: 36, hy: 52, t: 72, ua: 0, fa: 0, ua2: 25, fa2: 10, th: 8, sn: -4 },
    b: { hx: 36, hy: 52, t: 72, ua: -50, fa: 18, ua2: 25, fa2: 10, th: 8, sn: -4 },
    props: prop('db'),
    lines: [[52, 70, 88, 70, 3], [56, 70, 56, 92, 2], [84, 70, 84, 92, 2]],
  },
  chestRow: {
    a: { hx: 34, hy: 56, t: 55, ua: 0, fa: 0, th: 10, sn: -40 },
    b: { hx: 34, hy: 56, t: 55, ua: -55, fa: 25, th: 10, sn: -40 },
    props: prop('bar'),
    lines: [[40, 60, 60, 46, 5], [50, 54, 50, 92, 2]],
  },
  bbRow: { a: { hx: 40, hy: 52, t: 62, ua: 0, fa: 0, th: 14, sn: -12 }, b: { hx: 40, hy: 52, t: 62, ua: -48, fa: 14, th: 14, sn: -12 }, props: prop('bar') },
  straightArm: {
    a: P(STAND, { hx: 42, t: 14, ua: 140, fa: 140 }),
    b: P(STAND, { hx: 42, t: 20, ua: 12, fa: 12 }),
    cable: [90, 6, 'hand'],
    props: prop('handle'),
    lines: [post(94)],
  },
  pulloverMachine: { a: P(SIT, { t: -8, ua: 165, fa: 150 }), b: P(SIT, { t: -8, ua: 25, fa: 60 }), props: prop('handle'), lines: BACKREST },
  facePull: { a: P(STAND, { t: -4, px: 24, py: 2 }), b: P(STAND, { t: -6, px: 5, py: -4 }), eb: 'up', cable: [92, 22, 'hand'], props: prop('handle'), lines: [post(96)] },
  // presses and flyes
  bench: press(0, 'bar'),
  benchDb: press(0, 'db'),
  incline30: press(30, 'db'),
  incline45: press(45, 'db'),
  inclineBar: press(35, 'bar'),
  inclineFly: { a: P(incline(30).pose, { ua: 178, fa: 178, al: 0.22 }), b: P(incline(30).pose, { ua: 178, fa: 178, al: 1 }), props: prop('db'), lines: incline(30).lines },
  chestPress: { a: P(SIT, { t: -6, px: 5, py: 2 }), b: P(SIT, { t: -6, px: 26, py: 1 }), eb: 'down', props: prop('handle'), lines: BACKREST },
  inclinePressMachine: { a: P(SIT, { t: -22, px: 6, py: -2 }), b: P(SIT, { t: -22, px: 19, py: -18 }), eb: 'down', props: prop('handle'), lines: [...SEAT, [32, 75, 22, 44, 3]] },
  flyMachine: { a: P(SIT, { t: -4, ua: 88, fa: 88, al: 0.28 }), b: P(SIT, { t: -4, ua: 88, fa: 88, al: 1 }), props: prop('handle'), lines: BACKREST },
  reverseFly: { a: P(SIT, { hx: 38, t: 4, ua: 88, fa: 88, al: 1 }), b: P(SIT, { hx: 38, t: 4, ua: 88, fa: 88, al: 0.28 }), props: prop('handle'), lines: [...SEAT, [47, 42, 47, 62, 4], [47, 62, 47, 92, 2]] },
  crossover: { view: 'front', a: P(frontStand, { ab: 100, fb: 96 }), b: P(frontStand, { ab: 28, fb: -22 }), cable: [6, 12, 'hand'], props: prop('handle') },
  overheadDb: overhead(true, 'db'),
  overheadBar: overhead(false, 'bar'),
  overheadMachine: overhead(true, 'handle'),
  pushup: {
    a: { hx: 50, hy: 50, t: 66, th: -66, sn: -66, ua: 0, fa: 0 },
    b: { hx: 50, hy: 50, t: 72.7, th: -72.7, sn: -72.7, ua: -50, fa: 35 },
    pin: ['ankle', 14, 86],
  },
  dips: {
    a: { hx: 50, hy: 50, t: 5, ua: -3, fa: 0, th: 5, sn: -70 },
    b: { hx: 50, hy: 50, t: 18, ua: -75, fa: 0, th: 5, sn: -70 },
    pin: ['hand', 50, 52],
    lines: [[42, 54, 60, 54, 3], [57, 54, 57, 92, 2]],
  },
  // shoulders
  lateral: { view: 'front', a: frontStand, b: P(frontStand, { ab: 88, fb: 86 }), props: prop('db') },
  lateralSeated: { view: 'front', a: P(frontSit, { ab: 8, fb: 6 }), b: P(frontSit, { ab: 88, fb: 86 }), props: prop('handle'), lines: [[38, 71, 62, 71, 3]] },
  frontRaise: { a: STAND, b: P(STAND, { ua: 92, fa: 92 }), props: prop('db') },
  shrug: { view: 'front', a: P(frontStand, { ab: 5, fb: 2 }), b: P(frontStand, { ab: 5, fb: 2, sh: 5 }), props: prop('db') },
  uprightRow: { view: 'front', a: P(frontStand, { ab: 8, fb: -8 }), b: P(frontStand, { ab: 85, fb: -75 }), props: prop('bar') },
  bentLateral: { a: { hx: 40, hy: 52, t: 70, ua: 0, fa: 0, al: 1, th: 12, sn: -10 }, b: { hx: 40, hy: 52, t: 70, ua: 0, fa: 0, al: 0.3, th: 12, sn: -10 }, props: prop('handle') },
  extRotation: { a: P(STAND, { ua: 2, fa: 88, fl: 1 }), b: P(STAND, { ua: 2, fa: 88, fl: 0.3 }), cable: [92, 40, 'hand'], props: prop('handle'), lines: [post(96, 30)] },
  // arms
  curlDb: curl('db'),
  curlBar: curl('bar'),
  curlCable: curl('handle', [66, 90, 'hand']),
  curlIncline: { a: P(incline(55).pose, { ua: -30, fa: -25 }), b: P(incline(55).pose, { ua: -30, fa: 140 }), props: prop('db'), lines: incline(55).lines },
  curlPreacher: { a: P(SIT, { hx: 36, t: 20, ua: 45, fa: 55 }), b: P(SIT, { hx: 36, t: 20, ua: 45, fa: 175 }), props: prop('bar'), lines: [[26, 75, 48, 75, 3], [50, 50, 62, 62, 5], [58, 60, 58, 92, 2]] },
  wristCurl: { a: P(SIT, { t: 25, ua: 35, fa: 96 }), b: P(SIT, { t: 25, ua: 35, fa: 70 }), props: prop('db'), lines: SEAT },
  pushdown: { a: P(STAND, { hx: 44, t: 8, ua: 8, fa: 140 }), b: P(STAND, { hx: 44, t: 8, ua: 8, fa: 8 }), cable: [66, 6, 'hand'], props: prop('handle'), lines: [post(70)] },
  overheadTri: { a: { hx: 52, hy: 54, t: 16, ua: 160, fa: 255, th: 12, sn: -12 }, b: { hx: 52, hy: 54, t: 16, ua: 160, fa: 160, th: 12, sn: -12 }, cable: [8, 36, 'hand'], props: prop('handle'), lines: [post(4, 30)] },
  skull: { a: P(LYING, { ua: 175, fa: 262 }), b: P(LYING, { ua: 175, fa: 178 }), props: prop('bar'), lines: FLAT },
  // legs
  squat: squat(),
  squatSmith: squat([[58, 6, 58, 92, 1.5]]),
  hackSquat: {
    a: { hx: 50, hy: 50, t: -28, th: 28, sn: 28, ua: 20, fa: 150 },
    b: { hx: 50, hy: 50, t: -28, th: 105, sn: -20, ua: 20, fa: 150 },
    pin: ['ankle', 62, 86],
    lines: [[24, 28, 56, 90, 2], [56, 90, 72, 90, 3]],
  },
  legPress45: {
    a: { hx: 36, hy: 78, t: -50, th: 128, sn: 128, ua: 20, fa: 60 },
    b: { hx: 36, hy: 78, t: -50, th: 150, sn: 95, ua: 20, fa: 60 },
    props: prop('plate', 'ankle'),
    lines: [[38, 82, 18, 58, 5], [30, 84, 30, 92, 2]],
  },
  legPressH: {
    a: { hx: 30, hy: 72, t: -15, th: 95, sn: 95, ua: 15, fa: 40 },
    b: { hx: 30, hy: 72, t: -15, th: 140, sn: 50, ua: 15, fa: 40 },
    props: prop('plate', 'ankle'),
    lines: [[22, 77, 38, 77, 3], [22, 77, 14, 46, 3]],
  },
  calfLegPress: {
    a: { hx: 30, hy: 72, t: -15, th: 95, sn: 95, ua: 15, fa: 40, ft: 0 },
    b: { hx: 30, hy: 72, t: -15, th: 95, sn: 95, ua: 15, fa: 40, ft: 32 },
    props: prop('plate', 'ankle'),
    lines: [[22, 77, 38, 77, 3], [22, 77, 14, 46, 3]],
  },
  legExt: { a: P(SIT, { hx: 38, hy: 68, t: -12, sn: -8, ua: -10, fa: 30 }), b: P(SIT, { hx: 38, hy: 68, t: -12, sn: 84, ua: -10, fa: 30 }), props: prop('pad', 'ankle'), lines: [[28, 73, 58, 73, 3], [28, 73, 24, 40, 3], [44, 73, 44, 92, 2]] },
  legCurlSeated: { a: P(SIT, { hx: 38, hy: 68, t: -12, sn: 70, ua: -10, fa: 30 }), b: P(SIT, { hx: 38, hy: 68, t: -12, sn: -25, ua: -10, fa: 30 }), props: prop('pad', 'ankle'), lines: [[28, 73, 58, 73, 3], [28, 73, 24, 40, 3], [44, 73, 44, 92, 2]] },
  legCurlLying: {
    a: { hx: 44, hy: 62, t: 88, th: -88, sn: -88, ua: 60, fa: 10 },
    b: { hx: 44, hy: 62, t: 88, th: -88, sn: -172, ua: 60, fa: 10 },
    props: prop('pad', 'ankle'),
    lines: [[22, 67, 80, 67, 4], [30, 67, 30, 92, 2], [72, 67, 72, 92, 2]],
  },
  calfStanding: { a: P(STAND, { ua: -20, fa: 150 }), b: P(STAND, { hy: 46.5, ft: 30, ua: -20, fa: 150 }), props: prop('pad', 'neck') },
  calfSeated: { a: P(SIT, { hx: 38, ua: 30, fa: 80 }), b: P(SIT, { hx: 38, th: 97, ft: 30, ua: 30, fa: 80 }), props: prop('pad', 'knee'), lines: SEAT },
  deadlift: { a: P(STAND, { t: 58, th: 70, sn: -14 }), b: STAND, pin: ['ankle', 50, 90], props: prop('bar') },
  rdl: { a: STAND, b: P(STAND, { t: 68, th: 14, sn: -6 }), pin: ['ankle', 50, 90], props: prop('bar') },
  hipThrust: {
    a: { hx: 50, hy: 50, t: -62, th: 125, sn: 8, ua: 100, fa: 100 },
    b: { hx: 50, hy: 50, t: -90, th: 90, sn: 0, ua: 90, fa: 90 },
    pin: ['ankle', 72, 90],
    props: prop('bar', 'hip'),
    lines: [[12, 76, 30, 76, 6], [21, 76, 21, 92, 3]],
  },
  lunge: {
    a: { hx: 48, hy: 52, t: 2, th: 22, sn: -4, th2: -24, sn2: -30, ua: 0, fa: 0 },
    b: { hx: 44, hy: 66, t: 2, th: 82, sn: -2, th2: -8, sn2: -88, ua: 0, fa: 0 },
    props: prop('db'),
  },
  bulgarian: {
    a: { hx: 50, hy: 52, t: 4, th: 15, sn: 0, th2: -30, sn2: -75, ua: 0, fa: 0 },
    b: { hx: 50, hy: 66, t: 10, th: 80, sn: -5, th2: -5, sn2: -100, ua: 0, fa: 0 },
    props: prop('db'),
    lines: [[10, 82, 30, 82, 4], [20, 82, 20, 92, 2]],
  },
  kickback: {
    a: { hx: 44, hy: 52, t: 48, ua: 60, fa: 60, th: 5, sn: -5, th2: 0, sn2: 0 },
    b: { hx: 44, hy: 52, t: 48, ua: 60, fa: 60, th: -55, sn: -70, th2: 0, sn2: 0 },
    cable: [84, 88, 'ankle'],
    lines: [post(88, 44)],
  },
  abductor: { view: 'front', a: frontSit, b: P(frontSit, { kx: 17 }), props: prop('pad', 'knee'), lines: [[36, 71, 64, 71, 3]] },
  adductor: { view: 'front', a: P(frontSit, { kx: 17 }), b: frontSit, props: prop('pad', 'knee'), lines: [[36, 71, 64, 71, 3]] },
  // trunk
  hyperext: { a: { hx: 46, hy: 56, t: 112, th: -42, sn: -42 }, b: { hx: 46, hy: 56, t: 44, th: -42, sn: -42 }, arms: false, lines: [[38, 62, 52, 52, 6], [44, 60, 40, 92, 2], [14, 92, 22, 82, 3]] },
  lowerBackMachine: { a: P(SIT, { t: 38 }), b: P(SIT, { t: -22 }), arms: false, props: prop('pad', 'neck'), lines: SEAT },
  cableCrunch: {
    a: { hx: 44, hy: 70, t: 8, th: 0, sn: -90, ua: 165, fa: 215 },
    b: { hx: 44, hy: 70, t: 78, th: 0, sn: -90, ua: 30, fa: 160 },
    cable: [50, 2, 'hand'],
    props: prop('handle'),
  },
  crunchMachine: { a: P(SIT, { t: -10, ua: 150, fa: 200 }), b: P(SIT, { t: 40, ua: 110, fa: 165 }), props: prop('handle'), lines: BACKREST },
  legRaise: {
    a: { hx: 50, hy: 50, t: 0, ua: 180, fa: 180, th: 0, sn: 0 },
    b: { hx: 50, hy: 50, t: -6, ua: 180, fa: 180, th: 92, sn: 92 },
    pin: ['hand', 52, 6],
    lines: [[42, 6, 62, 6, 2.5]],
    ground: false,
  },
  abWheel: {
    a: { hx: 50, hy: 50, t: 65, th: 30, sn: -90, ua: 10, fa: 10 },
    b: { hx: 50, hy: 50, t: 85, th: -30, sn: -90, ua: 49, fa: 49 },
    pin: ['knee', 30, 88],
    props: prop('wheel'),
  },
  plank: { a: { hx: 50, hy: 50, t: 77.8, th: -77.8, sn: -77.8, ua: 0, fa: 90 }, b: { hx: 50, hy: 50, t: 77.8, th: -77.8, sn: -77.8, ua: 0, fa: 90 }, pin: ['ankle', 14, 86] },
  woodchop: { a: P(STAND, { t: -4, ua: 150, fa: 150 }), b: P(STAND, { t: 14, ua: 35, fa: 35 }), cable: [90, 6, 'hand'], props: prop('handle'), lines: [post(94)] },
}

/** Library exercises by id. */
const BY_ID: Record<string, string> = {
  row_cable_close: 'rowSeated', row_cable_wide: 'rowSeated', lat_pulldown_wide: 'pulldown', lat_pulldown_close: 'pulldown', row_db_one_arm: 'dbRow',
  row_machine_single: 'rowMachine', pullover_machine: 'pulloverMachine', row_tbar_lying: 'chestRow', lat_pushdown_straight: 'straightArm',
  triceps_pushdown: 'pushdown', triceps_rope_pushdown: 'pushdown', press_db_seated: 'overheadDb', press_db_incline45: 'incline45',
  raise_lateral_db: 'lateral', raise_front_db: 'frontRaise', shrug: 'shrug', press_machine_single: 'overheadMachine', reverse_fly_machine: 'reverseFly',
  raise_lateral_machine: 'lateralSeated', press_barbell: 'overheadBar', raise_bentover_cable: 'bentLateral', external_rotation: 'extRotation',
  face_pull: 'facePull', bench_barbell: 'bench', press_db_incline30: 'incline30', fly_db_incline30: 'inclineFly', bench_db_flat: 'benchDb',
  chest_press_machine_single: 'chestPress', hyperextension: 'hyperext', incline_press_machine: 'inclinePressMachine', chest_fly_machine: 'flyMachine',
  chest_press_circular: 'chestPress', cable_crossover: 'crossover', curl_cable_close: 'curlCable', leg_extension: 'legExt', leg_curl_seated: 'legCurlSeated',
  leg_press_horizontal: 'legPressH', lower_back_machine: 'lowerBackMachine', squat_smith: 'squatSmith', leg_curl_lying: 'legCurlLying', hack_squat: 'hackSquat',
  calf_raise_standing: 'calfStanding', pull_up: 'pullup', chin_up: 'pullup', row_barbell: 'bbRow', deadlift: 'deadlift', rdl: 'rdl', hip_thrust: 'hipThrust',
  glute_kickback_cable: 'kickback', abductor_machine: 'abductor', adductor_machine: 'adductor', squat_barbell: 'squat', lunge_db: 'lunge',
  split_squat_bulgarian: 'bulgarian', leg_press_45: 'legPress45', calf_raise_seated: 'calfSeated', calf_raise_leg_press: 'calfLegPress', cable_crunch: 'cableCrunch',
  crunch_machine: 'crunchMachine', leg_raise_hanging: 'legRaise', ab_wheel: 'abWheel', plank: 'plank', woodchop_cable: 'woodchop', side_plank: 'plank',
  curl_db: 'curlDb', curl_hammer: 'curlDb', curl_incline_db: 'curlIncline', curl_preacher: 'curlPreacher', curl_barbell: 'curlBar',
  triceps_overhead_cable: 'overheadTri', skull_crusher: 'skull', dips: 'dips', bench_close_grip: 'bench', bench_incline_barbell: 'inclineBar', push_up: 'pushup',
  raise_lateral_cable: 'lateral', rear_delt_fly_cable: 'bentLateral', upright_row: 'uprightRow', wrist_curl: 'wristCurl',
}

/** Own and imported exercises are matched on their name; the first rule that fits wins. */
const BY_NAME: [RegExp, string][] = [
  [/pull.?up|chin.?up/, 'pullup'], [/pull.?down/, 'pulldown'], [/pull.?over/, 'pulloverMachine'], [/straight.?arm/, 'straightArm'], [/face.?pull/, 'facePull'],
  [/t.?bar|chest.?support/, 'chestRow'], [/(one|single).?arm.*row|dumbbell.*row/, 'dbRow'], [/bent.?over.*row|barbell.*row|pendlay/, 'bbRow'], [/machine.*row/, 'rowMachine'], [/row/, 'rowSeated'],
  [/push.?up|press.?up/, 'pushup'], [/dip/, 'dips'], [/skull|lying.*(tricep|extension)/, 'skull'], [/overhead.*(tricep|extension)/, 'overheadTri'], [/push.?down|tricep/, 'pushdown'],
  [/cross.?over/, 'crossover'], [/incline.*fly/, 'inclineFly'], [/reverse.*fly|rear.?delt/, 'reverseFly'], [/fly|pec.?deck/, 'flyMachine'],
  [/incline.*(barbell|bar )/, 'inclineBar'], [/incline.*machine/, 'inclinePressMachine'], [/incline.*(press|bench)/, 'incline30'],
  [/(shoulder|overhead|military|arnold).*press|ohp/, 'overheadDb'], [/chest.*press.*machine|machine.*chest/, 'chestPress'], [/dumbbell.*(bench|press)/, 'benchDb'], [/bench|chest.*press|floor.*press/, 'bench'],
  [/lateral|side.*raise/, 'lateral'], [/front.*raise/, 'frontRaise'], [/shrug/, 'shrug'], [/upright/, 'uprightRow'], [/rotation/, 'extRotation'],
  [/preacher/, 'curlPreacher'], [/incline.*curl/, 'curlIncline'], [/wrist/, 'wristCurl'], [/leg.*curl|hamstring.*curl/, 'legCurlSeated'], [/cable.*curl/, 'curlCable'], [/barbell.*curl|ez.*curl/, 'curlBar'], [/curl/, 'curlDb'],
  [/hack/, 'hackSquat'], [/smith.*squat/, 'squatSmith'], [/bulgarian|split.?squat/, 'bulgarian'], [/lunge|step.?up/, 'lunge'], [/squat/, 'squat'],
  [/calf.*(seat|sit)|seated.*calf/, 'calfSeated'], [/calf/, 'calfStanding'], [/leg.*press/, 'legPress45'], [/leg.*ext/, 'legExt'],
  [/romanian|rdl|stiff|good.?morning/, 'rdl'], [/deadlift/, 'deadlift'], [/hip.*thrust|glute.*bridge/, 'hipThrust'], [/kick.?back/, 'kickback'], [/abduct/, 'abductor'], [/adduct/, 'adductor'],
  [/hyper|back.*ext/, 'hyperext'], [/leg.*raise|knee.*raise/, 'legRaise'], [/wheel|roll.?out/, 'abWheel'], [/plank/, 'plank'], [/wood.?chop|twist/, 'woodchop'], [/crunch|sit.?up/, 'cableCrunch'],
]

/** The movement drawn for an exercise, or undefined when none fits. */
export function moveFor(id: string, name: string): Move | undefined {
  const key = BY_ID[id] ?? BY_NAME.find(([re]) => re.test(name.toLowerCase()))?.[1]
  return key ? MOVES[key] : undefined
}
