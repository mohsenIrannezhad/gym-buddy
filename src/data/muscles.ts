export const MUSCLES = {
  traps_upper: { name: 'Upper trapezius', group: 'Back' },
  mid_back: { name: 'Rhomboids & mid/lower trapezius', group: 'Back' },
  lats: { name: 'Latissimus dorsi (lats)', group: 'Back' },
  erectors: { name: 'Lower back (erector spinae)', group: 'Back' },
  rotator_cuff: { name: 'Rotator cuff', group: 'Shoulders' },
  front_delt: { name: 'Front deltoid', group: 'Shoulders' },
  side_delt: { name: 'Side deltoid', group: 'Shoulders' },
  rear_delt: { name: 'Rear deltoid', group: 'Shoulders' },
  chest_upper: { name: 'Upper chest (clavicular pectoralis)', group: 'Chest' },
  chest_lower: { name: 'Mid/lower chest (sternal pectoralis)', group: 'Chest' },
  biceps: { name: 'Biceps & brachialis', group: 'Arms' },
  triceps: { name: 'Triceps', group: 'Arms' },
  forearms: { name: 'Forearms', group: 'Arms' },
  abs: { name: 'Abs (rectus abdominis)', group: 'Core' },
  obliques: { name: 'Obliques', group: 'Core' },
  glutes: { name: 'Glutes', group: 'Legs' },
  abductors: { name: 'Hip abductors (gluteus medius)', group: 'Legs' },
  quads: { name: 'Quadriceps', group: 'Legs' },
  hamstrings: { name: 'Hamstrings', group: 'Legs' },
  adductors: { name: 'Adductors (inner thigh)', group: 'Legs' },
  calves: { name: 'Calves', group: 'Legs' },
} as const

export type MuscleId = keyof typeof MUSCLES
export const MUSCLE_IDS = Object.keys(MUSCLES) as MuscleId[]
export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Legs'] as const
