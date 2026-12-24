import type { MuscleId } from './muscles'

/**
 * The one body figure used everywhere: the in-app muscle map and the app icon
 * (scripts/make-icon.ts) both draw from these shapes.
 *
 * All paths describe the right half of a 200-wide figure; the left half is a mirror image.
 * Muscle shapes are clipped to the silhouette, so they may run up to its edge.
 */
export type Shape = [muscle: MuscleId, path: string, name: string]

export const VIEWBOX = '26 2 148 400'

export const HEAD = 'M99.4,7 C111,7 117.5,15 117.5,27 C117.5,33 116.8,38 115.2,42.5 C113,50 107.5,56.5 99.4,56.5 Z'

/** Neck, torso, arm with hand, and leg with foot, as one outline. */
export const SILHOUETTE =
  'M99.4,48 L109,48 C109,57 110.5,61 115,63.5 C122,66.5 130,68.5 140.5,71 C149,72.5 155,79 155.5,89 ' +
  'C156,98 156.5,105 157.5,112 C159.5,124 160.5,136 162,147 C166.5,160 170,180 170.5,198 L171,211 ' +
  'C174,219 175,229 172.5,237 C170.5,243 165,243.5 163,238 C161,230 160.5,221 160.5,211 ' +
  'C157.5,192 154,173 150.5,157 C147,141 143.5,123 140.5,105 L133.5,99 ' +
  'C133.5,112 131.5,124 128.5,136 C125.5,146 124.5,152 125.5,160 C126.5,172 132,182 135,196 ' +
  'C138,212 138.5,232 135.5,252 C132.5,270 128.5,280 127.5,292 C127.5,300 129.5,310 130.5,322 ' +
  'C130.5,340 124.5,360 121.5,380 C121.5,386 125.5,391 127,395 C127.5,398 126,399 124,399 L109.5,399 ' +
  'C107.5,399 107.5,396 108.5,392 C109.5,388 110,384 110,380 C108,362 103.5,344 104,326 ' +
  'C104,312 107,304 107,294 C107,270 104,240 101.2,209 L99.4,207 Z'

/** Non-muscle detail drawn a shade lighter than the body: neck, serratus, knee, shin. */
export const DETAIL_FRONT = [
  'M101,58 C104,57 106.5,54 108,50 C108.5,56 110,60.5 113,63 C109,66 105,68.5 101,70 Z',
  'M117,111 C122,110 127,107.5 132,103.5 C132.3,106 132.2,108.5 131.8,110.5 C127,114 122,116 117.5,116.5 Z',
  'M117.5,119 C122,118.5 127,116.5 131.5,113.5 C131.3,115.5 131,117 130.8,118 C126.5,121.5 122,123.5 117.5,124.5 Z',
  'M112,292.5 C112,288.5 122.5,288.5 122.5,292.5 C122.5,298 120.5,301.5 117.2,301.5 C114,301.5 112,298 112,292.5 Z',
  'M114,305 C117.5,303.8 121,304.3 123,306 C122.6,322 121.6,342 119.8,362 C118.5,368 117,372 116,374 C115,352 114,328 114,305 Z',
]
export const DETAIL_BACK = [
  'M113,293 C113,290 122,290 122,293 C122,297 120,299.5 117.5,299.5 C115,299.5 113,297 113,293 Z',
  'M112.5,362 C114.5,363.5 117,363.5 119,362 C119.5,368 119.5,374 119,380 L113,380 C112.5,374 112.3,368 112.5,362 Z',
]

const FOREARM_OUT: [string, string] = [
  'M157.5,151 C159.5,150.5 161.5,149.5 162.5,148 C166.5,160 170,180 170.5,198 L170.8,209.5 L166.5,210.5 C165.5,190 162.5,170 157.5,151 Z',
  'Forearm extensors',
]
const FOREARM_IN: [string, string] = [
  'M149.5,153 C151.5,153.6 154,153.3 155.6,152.4 C160,170 163.5,190 164.6,210.6 L160.8,211 C157.8,192 154,173 149.5,153 Z',
  'Forearm flexors',
]

export const FRONT: Shape[] = [
  ['traps_upper', 'M109.5,53 C110,59 112,62.5 116,64.5 C122,66.5 130,68.2 138,70.8 C129,72.3 119.5,71.6 113.5,69.6 C110.8,66 109.5,60 109.5,53 Z', 'Upper trapezius'],
  ['chest_upper', 'M101,72.5 C110,71.5 121,72.8 131,75.8 C133,77.8 134,80.2 134,82.7 C123,80.2 111,82.2 101,86.2 Z', 'Pectoralis major, clavicular head'],
  ['chest_lower', 'M101,88.7 C111,84.7 123,82.7 134.5,85.2 C135.5,90 134.5,97 132,101.5 C126,108.5 113,110 101,107 Z', 'Pectoralis major, sternal head'],
  ['front_delt', 'M133.5,73.5 C139.5,71.5 145,72.2 148.5,74.5 C147,84 145,94 143.5,105 C140,99 137.5,92.5 137,86 C136.8,81 135.5,77 133.5,73.5 Z', 'Anterior deltoid'],
  ['side_delt', 'M150.3,75.8 C154.5,79.5 155.8,85 155.5,91 C155.8,98 154.5,104.5 151.5,110 C149,108.3 146.8,106.5 145.4,104.4 C147.2,95 149,85.5 150.3,75.8 Z', 'Lateral deltoid'],
  ['biceps', 'M142,108.5 C144.5,110.5 147.5,112 150,112 C151.3,120 153.5,132 155.3,145 C153.3,148.5 150.3,150 147.8,149.5 C145.3,137 143,123 142,108.5 Z', 'Biceps brachii'],
  ['triceps', 'M152.2,112.5 C154.2,111.5 156,109.5 157.2,107.5 C159,119 160.5,133 161.8,145 C160.8,147 159.3,148.5 157.6,149.3 C156.6,135 154.7,123 152.2,112.5 Z', 'Triceps, lateral head'],
  ['forearms', ...FOREARM_OUT],
  ['forearms', ...FOREARM_IN],
  ['abs', 'M101.3,111 C106,112 110,111.5 114,109.5 C115,113.5 115,118.5 114.5,122.5 L101.3,123 Z', 'Rectus abdominis'],
  ['abs', 'M101.3,125.5 L114.5,125 C115,129.5 115,133.5 114.5,137.5 L101.3,138 Z', 'Rectus abdominis'],
  ['abs', 'M101.3,140.5 L114.5,140 C115,144.5 114.5,149.5 114,153.5 L101.3,154 Z', 'Rectus abdominis'],
  ['abs', 'M101.3,156.5 L114,156 C114,169 111,187 101.3,202 Z', 'Rectus abdominis'],
  ['obliques', 'M117.5,127.5 C122,126.5 127,124 131,120.5 C130,128 128,136 126,143 C124.5,150 124.5,157 127,166 C124,174 121,181 117.3,187.5 Z', 'External oblique'],
  ['abductors', 'M127.2,169.5 C129.5,177 132,184 134.5,192 C136.5,200 137.5,209 137.2,217 C133,208 128.8,199 125,191 C126.3,185 127,178 127.2,169.5 Z', 'Tensor fasciae latae and gluteus medius'],
  ['adductors', 'M102,210 C107,207 113,204 118.5,200.5 C115,217 112.5,235 112,248 C110,258 108.5,268 108,277 C106,258 103.5,233 102,210 Z', 'Adductors'],
  ['quads', 'M121,205 C123,202 125,199 126,197 C129,205 130.5,217 130,235 C129.5,253 126.5,269 123,282 C120.5,284 118,284 116,282 C114.5,263 115.5,233 121,205 Z', 'Rectus femoris'],
  ['quads', 'M132,214 C135,218 137.3,224 137.5,232 C137.5,247 134.5,262 131,274 C129.5,280 128,285 127,288.5 C125.8,287.5 124.8,286 124.3,284.5 C128.3,268.5 131.5,250 131.5,234 C131.5,226 131.8,220 132,214 Z', 'Vastus lateralis'],
  ['quads', 'M113,251 C111,259 109.5,269 109,279 C109,285 111,289.5 114,290 C116.5,290 118.5,288.5 119.5,286 C116,278 113.5,265 113,251 Z', 'Vastus medialis'],
  ['calves', 'M105.5,308 C104.8,318 104.8,330 106.2,342 C107.2,350 108.6,358 110,365 C111,352 111.6,336 110.6,320 C109.6,315 108,311 105.5,308 Z', 'Gastrocnemius, medial head'],
  ['calves', 'M128.3,306 C130.3,314 130.6,324 130,334 C129,346 126,358 123.6,367 C123,354 123.6,338 124.8,324 C125.4,317 126.6,311 128.3,306 Z', 'Soleus and peroneals'],
]

export const BACK: Shape[] = [
  ['traps_upper', 'M100,49 L108.5,50 C109,58 111,62 115,64 C122,66.5 129,68.5 136.5,71 C129,74.5 121,76.5 112,77.5 L100,78.5 Z', 'Upper trapezius'],
  ['mid_back', 'M100,81 L112,80 C119,79 125,77.5 130,76 C127,84.5 122,92.5 116,100.5 C110,112.5 105,124.5 100,137 Z', 'Middle and lower trapezius, rhomboids beneath'],
  ['rear_delt', 'M138.5,73 C144,72 148.5,73.5 151,76.3 C150,84.5 147.5,93.5 143.3,103 C139.5,98 135.5,92 132,87 C135,83 137.5,78.5 138.5,73 Z', 'Posterior deltoid'],
  ['side_delt', 'M153.2,77.8 C155.5,82.5 155.9,88 155.6,93 C155.4,99.5 154,105 151.8,109.8 C149.6,108.2 147.4,106.2 145.8,104 C149.4,95.5 152.2,86.5 153.2,77.8 Z', 'Lateral deltoid'],
  ['rotator_cuff', 'M128.8,80.5 C130.4,84.5 133,89.5 136,94.5 C137.2,97.5 138.2,100.5 138.8,103.5 C132.6,105.5 126.4,107 120.8,107 C119.3,103.5 118.8,101.5 118.8,100.5 C122.8,94.5 126.4,87.5 128.8,80.5 Z', 'Infraspinatus, teres minor and teres major'],
  ['lats', 'M119.3,110 C124.8,110 130.3,108.5 134.5,106 C133.5,110.5 131.5,118.5 129.9,126.5 C128,134.5 125.2,142.5 124,150.5 C123.8,155.5 124.2,160.5 125,164.5 C119.2,160.5 113.2,155.5 106.7,152.5 C104.7,147.5 103.2,142.5 102.7,138.5 C107.2,127.5 113.3,117.5 119.3,110 Z', 'Latissimus dorsi'],
  ['erectors', 'M101.3,142 C104,147 106,151.5 108,155.5 C110.5,158 112.5,159.5 114,161 L114,190.5 C110,194.5 105.5,197.5 101.3,199 Z', 'Erector spinae'],
  ['obliques', 'M116.5,162.5 C119.5,164 122.5,166 125.3,168.5 C126.8,174 129.2,181 131.7,187 C126.7,189.5 121.5,191 116.5,191.5 Z', 'External oblique'],
  ['triceps', 'M142,107.5 C144.5,110 147.5,112 149.8,113 C151.8,125 153.1,137 153.4,149.5 C151.4,150 149.4,149.5 147.9,148.5 C145.4,135 143,121 142,107.5 Z', 'Triceps, long head'],
  ['triceps', 'M152,112.5 C154,111 156,109 157.2,107 C159,119 160.5,131 161.8,144 C160.3,147 158.3,149 156,150 C155.4,137.5 154.2,124.5 152,112.5 Z', 'Triceps, lateral head'],
  ['forearms', ...FOREARM_OUT],
  ['forearms', ...FOREARM_IN],
  ['abductors', 'M116,194.5 C121.5,194 127,192 132.2,189.5 C133.8,193 135.3,198 136.2,203 C129.7,199.5 122.5,196.5 116,194.5 Z', 'Gluteus medius'],
  ['glutes', 'M101.3,202 C105.5,200.5 109.5,198.5 113.5,197 C121.5,199 129.5,202.5 136.8,207 C138.5,215 138.5,225 137,233 C131.5,241 121,245 111,244.5 C106.5,243 103,240 101.3,236 Z', 'Gluteus maximus'],
  ['adductors', 'M101.6,240 C103.3,243 104.8,245 106.3,246.5 C106.6,259 107.3,273 108.3,285 C105.3,271 102.8,256 101.6,240 Z', 'Adductor magnus'],
  ['hamstrings', 'M108.5,247.5 C112,248.5 115.5,249 119,248.5 C120,261 120,275 119,289 C116,290.5 113,290.5 110.5,289 C109.5,275 108.5,261 108.5,247.5 Z', 'Semitendinosus and semimembranosus'],
  ['hamstrings', 'M121.5,248 C126.5,247 131.5,244 135.5,239.5 C136,249 134.5,261 132,271 C130.5,278 129,284 128,289 C126,290 123.5,290 121.5,289 C122.5,275 122.5,261 121.5,248 Z', 'Biceps femoris'],
  ['quads', 'M138,237 C138.5,247 137,259 134.5,269 C133,275 131.5,281 130.5,285 C131.9,275 133.9,263 134.9,253 C135.9,247 137.2,242 138,237 Z', 'Vastus lateralis'],
  ['calves', 'M105.5,307 C108.5,304.5 113,304.5 116.5,306 L116.5,330 C116.5,340 115.5,350 113.5,357 C110,354 106.5,347 105,338 C104,328 104.3,316 105.5,307 Z', 'Gastrocnemius, medial head'],
  ['calves', 'M118.5,306 C122,304.5 126.5,305 129,307 C130.8,316 130.8,328 128.6,338 C127,345 124.2,350 121,353 C119.5,347 118.5,338 118.5,330 Z', 'Gastrocnemius, lateral head'],
  ['calves', 'M106.5,348 C109,355 111.5,359 114.5,361 C116.5,359.5 119,357.5 122,356 C124.5,354 126.6,350 127.6,347 C126.6,358 124,370 122,378 L120.5,378 C120.5,372 120,366 119.5,361.5 C117,363 114.5,363 112,361.5 C111.8,366 111.8,372 112,378 L110.3,378 C109.5,368 107.5,358 106.5,348 Z', 'Soleus'],
]

/** The layer under the surface muscles. Shown by the Surface / Deep switch on the body map. */
export const DEEP_FRONT: Shape[] = [
  ['rotator_cuff', 'M118,80 C124,79 130,79.5 135.5,82 C137.5,86 139,91 139.5,96 C133,100 125.5,102.5 119,103 C117.5,96 117.3,88 118,80 Z', 'Subscapularis'],
  ['abs', 'M101.3,112 C106,113 110,112.5 113.5,111 C114.5,125 113,150 110,172 C107.5,184 104.5,194 101.3,201 Z', 'Transversus abdominis'],
  ['obliques', 'M116,128 C121,127 126,125 130.5,122 C129.5,132 127,142 125.5,150 C125,156 125.5,161 126.8,166 C122,176 115,186 106.5,194 C110.5,178 114.5,150 116,128 Z', 'Internal oblique'],
  ['biceps', 'M144.5,124 C147.5,123 151.5,123 155,124.5 C156.5,132 158,141 159,148 C155.5,150 151.5,150 148.3,149 C147,141 145.7,132 144.5,124 Z', 'Brachialis'],
  ['forearms', 'M152,154.5 C155.5,153.5 159,152.5 161.8,150.5 C165.8,166 168.6,184 169.2,206 L162.5,209 C161,190 157.5,172 152,154.5 Z', 'Deep forearm flexors'],
  ['abductors', 'M127.2,170 C129.5,178 132.5,186 134.8,194 C131.8,196.5 128.6,197 126,196.5 C126.6,188 127,179 127.2,170 Z', 'Gluteus minimus'],
  ['adductors', 'M102,208 C108,206 114,204 119,201 C120,213 118.5,227 116,241 C113.5,257 111,271 109,283 C106,259 103.5,233 102,208 Z', 'Adductor longus, brevis and magnus'],
  ['quads', 'M121.5,207 C125.5,205 129,204 131.5,204 C134.5,217 135,235 133,253 C131.5,265 128.5,277 125.5,285 C122.5,286 119.5,285.5 117.5,284 C116.5,259 118,231 121.5,207 Z', 'Vastus intermedius'],
  ['calves', 'M105.5,310 C104.8,320 104.8,332 106.2,344 C107.2,352 108.6,360 110,367 C111.5,352 112,334 110.6,318 C109.4,314.5 107.5,312 105.5,310 Z', 'Soleus'],
  ['calves', 'M128.3,308 C130.3,316 130.6,326 130,336 C129,348 126,360 123.6,369 C122.6,354 123,338 124.6,322 C125.4,317 126.8,312 128.3,308 Z', 'Soleus'],
]

export const DEEP_BACK: Shape[] = [
  ['erectors', 'M101.3,58 C104,58 106,59.5 107,62 C108.5,90 110.5,120 112,150 C112.8,165 112.5,182 111,196 C108,198.5 104.5,199.5 101.3,200 Z', 'Erector spinae: spinalis and longissimus'],
  ['erectors', 'M113.2,108 C115.2,108 117,109 118,111 C119.5,128 120,148 119.2,168 C118.6,178 117,187 115,193 C115.6,166 115.6,136 113.2,108 Z', 'Erector spinae: iliocostalis'],
  ['mid_back', 'M108.6,66 L116.2,79 L116.2,105 L110.8,95 Z', 'Rhomboids'],
  ['rotator_cuff', 'M118,70.8 C122.5,70.8 129,72 135.5,74 C135,76.5 134,78.5 132.5,80 C127,78.5 122.5,77.7 118.3,77.6 Z', 'Supraspinatus'],
  ['rotator_cuff', 'M118.5,80.5 C123,80.5 127.5,81.5 133,83.5 C136,86.5 138.5,90 140.5,93.5 C133,97.5 126,101.5 121,106 C119.3,98.5 118.5,89.5 118.5,80.5 Z', 'Infraspinatus'],
  ['rotator_cuff', 'M121.5,108.5 C127.5,103.5 134.5,99.3 141.5,96.2 C142,98.2 142.3,100.2 142.3,101.8 C135.8,104.8 129,108.8 123.3,113.3 Z', 'Teres minor'],
  ['triceps', 'M146,124 C149,123 152.8,123 156,124.5 C157.2,132 158.4,140 159,147.5 C155,149.5 151.2,149.5 148.4,148.5 C147.8,140 147,132 146,124 Z', 'Triceps, medial head'],
  ['forearms', 'M152,154.5 C155.5,153.5 159,152.5 161.8,150.5 C165.8,166 168.6,184 169.2,206 L162.5,209 C161,190 157.5,172 152,154.5 Z', 'Deep forearm extensors'],
  ['obliques', 'M121,152 C122.4,158 123.8,163 125.3,168 C126.5,174 128.4,180 130.5,186 C126.5,189 122.3,191 118.3,192 C120,180 121,166 121,152 Z', 'Internal oblique and quadratus lumborum'],
  ['abductors', 'M114.5,197 C120,191 127,188 133.2,188 C135.2,194 136.8,201 137.4,209 C134.8,213 131.7,216 128.6,217.5 C124,210 119,203 114.5,197 Z', 'Gluteus medius and minimus'],
  ['glutes', 'M103,203 C107,201 110,199.5 112.5,199 C117.5,205 122.5,212 126.5,219 C120,222.5 112,223 105,220 C103.5,215 103,209 103,203 Z', 'Deep hip rotators (piriformis group)'],
  ['adductors', 'M101.6,226 C105,230 108,233 111,236 C114,250 116,268 116,286 C112.5,288 109.3,286.5 108.4,283 C105.6,265 103,246 101.6,226 Z', 'Adductor magnus'],
  ['hamstrings', 'M119,236 C123,236.5 127.5,234.5 131,231 C132.5,247 131.3,268 127.6,289 C124.6,290 122,290 120,289 C120.5,272 120.3,254 119,236 Z', 'Biceps femoris, short head, and semimembranosus'],
  ['calves', 'M106,318 C112,313.5 122.5,313.5 128.5,318 C129.6,332 127.5,348 123.3,364 C122.4,369 122,374 122,378 L110.4,378 C110,372 109,364 107.5,356 C105.3,344 105,330 106,318 Z', 'Soleus'],
]

// ---- the same figure in female proportions ----
// Made by reshaping every path of the figure above, so both figures stay one drawing:
// narrower shoulders and waist, wider hips, slightly slimmer arms and lower legs.

const STOPS: [y: number, k: number][] = [
  [0, 0.94], [56, 0.9], [70, 0.87], [105, 0.88], [128, 0.84], [156, 0.8], [182, 0.96], [208, 1.09], [240, 1.07], [275, 1.0], [300, 0.95], [400, 0.93],
]
function widthAt(y: number): number {
  for (let i = 1; i < STOPS.length; i++)
    if (y <= STOPS[i][0]) {
      const [y0, k0] = STOPS[i - 1]
      const [y1, k1] = STOPS[i]
      const t = (y - y0) / (y1 - y0)
      const s = t * t * (3 - 2 * t)
      return k0 + (k1 - k0) * s
    }
  return STOPS[STOPS.length - 1][1]
}
/** Torso and legs scale about the centre line; the hanging arm moves in with the shoulder instead. */
function reshape(x: number, y: number): number {
  const dx = x - 100
  const body = dx * widthAt(y)
  if (y < 96 || y > 250 || dx < 37) return 100 + body
  const arm = 53 + (dx - 53) * 0.9 - 6.5
  const w = Math.min(1, (dx - 37) / 3)
  return 100 + body + (arm - body) * w
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }
const r1 = (n: number) => Math.round(n * 10) / 10
/** Rewrites a path with absolute commands and every point passed through `reshape`. */
function warp(d: string): string {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? []
  const out: string[] = []
  let i = 0
  let cmd = ''
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++]
    const up = cmd.toUpperCase()
    const rel = cmd !== up
    const n = ARGS[up]
    if (up === 'Z') {
      out.push('Z')
      x = sx
      y = sy
      continue
    }
    const a = tok.slice(i, i + n).map(Number)
    i += n
    const pt = (px: number, py: number) => {
      const ax = rel ? x + px : px
      const ay = rel ? y + py : py
      return [ax, ay] as const
    }
    const fmt = (p: readonly [number, number]) => `${r1(reshape(p[0], p[1]))},${r1(p[1])}`
    if (up === 'H' || up === 'V') {
      const p: [number, number] = up === 'H' ? [rel ? x + a[0] : a[0], y] : [x, rel ? y + a[0] : a[0]]
      out.push('L' + fmt(p))
      ;[x, y] = p
    } else if (up === 'A') {
      const p = pt(a[5], a[6])
      const k = widthAt((y + p[1]) / 2)
      out.push(`A${r1(a[0] * k)},${a[1]} ${a[2]} ${a[3]} ${a[4]} ${fmt(p)}`)
      ;[x, y] = p
    } else {
      const pts: (readonly [number, number])[] = []
      for (let j = 0; j < n; j += 2) pts.push(pt(a[j], a[j + 1]))
      out.push(up + pts.map(fmt).join(' '))
      ;[x, y] = pts[pts.length - 1]
      if (up === 'M') {
        sx = x
        sy = y
        // Further pairs after a move are lines.
        cmd = rel ? 'l' : 'L'
      }
    }
  }
  return out.join(' ')
}

export interface Figure {
  HEAD: string
  SILHOUETTE: string
  DETAIL_FRONT: string[]
  DETAIL_BACK: string[]
  FRONT: Shape[]
  BACK: Shape[]
  DEEP_FRONT: Shape[]
  DEEP_BACK: Shape[]
}
export const MALE: Figure = { HEAD, SILHOUETTE, DETAIL_FRONT, DETAIL_BACK, FRONT, BACK, DEEP_FRONT, DEEP_BACK }
const shapes = (l: Shape[]): Shape[] => l.map(([m, d, name]) => [m, warp(d), name])
let female: Figure | undefined
export const femaleFigure = (): Figure =>
  (female ??= {
    HEAD: warp(HEAD),
    SILHOUETTE: warp(SILHOUETTE),
    DETAIL_FRONT: DETAIL_FRONT.map(warp),
    DETAIL_BACK: DETAIL_BACK.map(warp),
    FRONT: shapes(FRONT),
    BACK: shapes(BACK),
    DEEP_FRONT: shapes(DEEP_FRONT),
    DEEP_BACK: shapes(DEEP_BACK),
  })

/** Which figure and drawing style the app shows; set from the settings on every render. */
export type FigureStyle = 'classic' | 'shaded'
let current: { fig: Figure; style: FigureStyle; female: boolean } = { fig: MALE, style: 'classic', female: false }
export const setFigure = (style: FigureStyle, isFemale: boolean) => {
  current = { fig: isFemale ? femaleFigure() : MALE, style, female: isFemale }
}
export const figure = () => current
