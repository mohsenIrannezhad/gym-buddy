// Food diary engine: foods and recipes, the diary, targets, and reading nutrition tables.

/** Nutrients; per 100 g on a food, absolute amounts on a diary entry. */
export interface Nutr {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre?: number
  sugar?: number
  satFat?: number
  salt?: number
  /** Milligrams. */
  caffeine?: number
  /** Grams of pure alcohol. */
  alcohol?: number
}
export const NUTR_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sugar', 'satFat', 'salt', 'caffeine', 'alcohol'] as const
export type NutrKey = (typeof NUTR_KEYS)[number]
export const NUTR_LABEL: Record<NutrKey, string> = { kcal: 'Energy', protein: 'Protein', carbs: 'Carbohydrate', fat: 'Fat', fibre: 'Fibre', sugar: 'of which sugars', satFat: 'of which saturated', salt: 'Salt', caffeine: 'Caffeine', alcohol: 'Alcohol' }
export const NUTR_UNIT = (k: NutrKey) => (k === 'kcal' ? 'kcal' : k === 'caffeine' ? 'mg' : 'g')

export interface Food {
  id: string
  name: string
  brand?: string
  barcode?: string
  per100: Nutr
  /** One serving or piece in grams, with what to call it ("slice", "scoop", "can"). */
  servingG?: number
  servingName?: string
  source: 'off' | 'photo' | 'custom' | 'builtin' | 'recipe'
  /** A recipe is a food made of other foods. */
  ingredients?: { foodId: string; name: string; grams: number; per100?: Nutr }[]
  /** Weight of the finished dish, when cooking changed it. */
  cookedG?: number
  portions?: number
  fav?: boolean
  image?: string
  created: number
}

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Meal = (typeof MEALS)[number]
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' }

export interface FoodEntry {
  id: string
  t: number
  meal: Meal
  foodId?: string
  name: string
  grams: number
  /** What this entry contained, fixed at the time of logging. */
  n: Nutr
  /** Set on drinks: the volume in millilitres. */
  ml?: number
  note?: string
}

export interface Profile {
  sex?: 'm' | 'f' | 'x'
  age?: number
  heightCm?: number
  /** Multiplier on resting energy use. */
  activity: number
  goal: 'lose' | 'maintain' | 'gain'
  /** Set by hand instead of calculated. */
  manual?: { kcal: number; protein: number; carbs: number; fat: number }
}
export const ACTIVITY: [number, string, string][] = [
  [1.2, 'Sedentary', 'Desk job, little walking'],
  [1.375, 'Lightly active', 'Some walking, 1 to 3 workouts a week'],
  [1.55, 'Moderately active', 'On your feet a fair amount, 3 to 5 workouts a week'],
  [1.725, 'Very active', 'Physical job or daily hard training'],
]

export const ZERO: Nutr = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0, satFat: 0, salt: 0, caffeine: 0, alcohol: 0 }
export const scale = (n: Nutr, f: number): Nutr => Object.fromEntries(NUTR_KEYS.filter((k) => n[k] !== undefined).map((k) => [k, n[k]! * f])) as unknown as Nutr
export const sum = (list: Nutr[]): Nutr => list.reduce<Nutr>((a, n) => Object.fromEntries(NUTR_KEYS.map((k) => [k, (a[k] ?? 0) + (n[k] ?? 0)])) as unknown as Nutr, { ...ZERO })
export const forGrams = (f: Pick<Food, 'per100'>, grams: number) => scale(f.per100, grams / 100)
export const r0 = (n: number | undefined) => Math.round(n ?? 0)
export const r1 = (n: number | undefined) => Math.round((n ?? 0) * 10) / 10
/** Energy implied by the macros; a large gap from the stated energy points to a typing or reading error. */
export const macroKcal = (n: Nutr) => n.protein * 4 + n.carbs * 4 + n.fat * 9 + (n.alcohol ?? 0) * 7

/** Per-100 g values of a recipe from its ingredients and the weight of the finished dish. */
export function recipeNutr(ingredients: { grams: number; per100: Nutr }[], cookedG?: number): { per100: Nutr; total: Nutr; weight: number } {
  const total = sum(ingredients.map((i) => scale(i.per100, i.grams / 100)))
  const raw = ingredients.reduce((a, i) => a + i.grams, 0)
  const weight = cookedG && cookedG > 0 ? cookedG : raw
  return { per100: weight > 0 ? scale(total, 100 / weight) : { ...ZERO }, total, weight }
}

export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  /** Resting and total daily energy use behind the numbers, when calculated. */
  bmr?: number
  tdee?: number
  basis: 'calculated' | 'manual' | 'default'
}
/** Daily targets: Mifflin-St Jeor resting energy, times activity, adjusted for the goal. */
export function targets(p: Profile, kg: number): Targets {
  if (p.manual) return { ...p.manual, fibre: Math.round((p.manual.kcal / 1000) * 14), basis: 'manual' }
  if (!kg || !p.age || !p.heightCm || !p.sex) return { kcal: 2200, protein: kg ? Math.round(kg * 1.8) : 120, carbs: 260, fat: 70, fibre: 30, basis: 'default' }
  const bmr = 10 * kg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : p.sex === 'f' ? -161 : -78)
  const tdee = bmr * p.activity
  const kcal = Math.round((p.goal === 'lose' ? tdee * 0.82 : p.goal === 'gain' ? tdee * 1.1 : tdee) / 10) * 10
  const protein = Math.round(kg * (p.goal === 'lose' ? 2.0 : 1.8))
  const fat = Math.round(Math.max(kg * 0.8, (kcal * 0.25) / 9))
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat, fibre: Math.round((kcal / 1000) * 14), bmr: Math.round(bmr), tdee: Math.round(tdee), basis: 'calculated' }
}

// ---- reading a nutrition table from text (photo OCR) ----

const WORDS: [NutrKey | 'kj' | 'sodium', RegExp][] = [
  // Order matters: "of which" lines are tested before the nutrient they belong to.
  ['satFat', /.aturat|satur|m.ttat|m.ttede|ges.ttig|satur[ée]s|saturi|verzadigd|tyydytt/i],
  ['sugar', /sugar|socker|sukker|zucker|sucres|zuccher|az[uú]car|suiker|sokeri/i],
  ['fibre', /fib(re|er)|ballaststoff|fibra|vezel|kuitu/i],
  ['carbs', /carbohydrate|kolhydrat|kulhydrat|karbohydrat|kohlenhydrat|glucides|carboidrat|hidratos|koolhydrat|hiilihydraat/i],
  ['protein', /protein|eiwei|prot[ée]ine|eiwit|valkuai/i],
  ['fat', /\b(fat|fett|fedt|vet|rasva|grassi|grasas)\b|mati.res grasses|lipides/i],
  ['sodium', /sodium|natrium/i],
  ['salt', /\b(salt|salz|sel|sale|sal|zout|suola)\b/i],
]
/** Numbers as OCR tends to return them: comma decimals, letter O for zero, "g" read as "¢". */
const clean = (s: string) =>
  s
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2')
    .replace(/[¢€]/g, 'g')
    .replace(/(?<=\d)[oO](?=\d|\s*(g|mg|kcal|kj)\b)|(?<=\b)[oO](?=[.,]\d)/g, '0')
const NUM = /(\d+)(?:\.(\d+))?\s*(mg|g|µg|mcg)?/i
const firstNumber = (s: string) => {
  const m = NUM.exec(s)
  if (!m) return undefined
  let [, whole, dec = ''] = m
  // With no unit after it, a trailing 9 is usually the letter g misread: "6.59" is "6.5 g".
  if (!m[3] && dec.length >= 2 && dec.endsWith('9')) dec = dec.slice(0, -1)
  else if (!m[3] && !dec && whole.length >= 3 && whole.endsWith('9')) whole = whole.slice(0, -1)
  const v = Number(dec ? `${whole}.${dec}` : whole)
  return m[3]?.toLowerCase() === 'mg' ? v / 1000 : v
}
/** Energy in kcal from the energy row, which usually reads "1548 kJ / 367 kcal". */
function energy(lines: string[]): number | undefined {
  const at = lines.findIndex((l) => /energ|kcal|\bkj\b|calor|brennwert/i.test(l))
  if (at < 0) return undefined
  const line = `${lines[at]} ${lines[at + 1] ?? ''}`
  const nums = [...line.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
  // A kJ and kcal pair is recognisable by its ratio of about 4.2.
  for (let i = 0; i + 1 < Math.min(nums.length, 3); i++) {
    const [big, small] = [Math.max(nums[i], nums[i + 1]), Math.min(nums[i], nums[i + 1])]
    if (small > 0 && big / small > 3.8 && big / small < 4.6) return small
  }
  const slash = /\/\s*(\d+(?:\.\d+)?)/.exec(line)
  if (slash) return Number(slash[1])
  const kcal = /(\d+(?:\.\d+)?)\s*k?cal/i.exec(line)
  if (kcal) return Number(kcal[1])
  const kj = /(\d+(?:\.\d+)?)\s*k[jd]\b/i.exec(line)
  return kj ? Math.round(Number(kj[1]) / 4.184) : undefined
}

/**
 * Pull the per-100 g values out of the text of a nutrition table. Tables normally list the
 * per-100 g column first, so the first number after each nutrient name is taken.
 */
export function parseLabel(text: string): { n: Partial<Nutr>; found: NutrKey[] } {
  const lines = clean(text).split(/\n+/).map((l) => l.trim()).filter(Boolean)
  const n: Partial<Nutr> = {}
  const kcal = energy(lines)
  if (kcal !== undefined) n.kcal = kcal
  lines.forEach((line, i) => {
    const hit = WORDS.find(([, re]) => re.test(line))
    if (!hit) return
    const [key, re] = hit
    const after = line.slice(line.search(re)).replace(re, '').replace(/^[a-z]+/i, '')
    const v = firstNumber(after) ?? firstNumber(lines[i + 1] && !WORDS.some(([, r]) => r.test(lines[i + 1])) ? lines[i + 1] : '')
    if (v === undefined) return
    if (key === 'sodium') n.salt ??= Math.round(v * 2.5 * 100) / 100
    else if (key !== 'kj' && n[key] === undefined) n[key] = v
  })
  repair(n)
  return { n, found: NUTR_KEYS.filter((k) => n[k] !== undefined) }
}

/**
 * A lost decimal comma turns "7,0 g" into 70. The stated energy shows when that happened: try each
 * macro at a tenth of its value and keep the combination that matches the energy, if one does.
 */
function repair(n: Partial<Nutr>) {
  for (const k of ['protein', 'carbs', 'fat', 'fibre', 'sugar', 'satFat'] as const) if ((n[k] ?? 0) > 100) n[k] = n[k]! / 10
  const kcal = n.kcal
  const implied = (p = n.protein ?? 0, c = n.carbs ?? 0, f = n.fat ?? 0) => p * 4 + c * 4 + f * 9 + (n.fibre ?? 0) * 2
  if (kcal && Math.abs(implied() - kcal) > kcal * 0.2) {
    let best: { err: number; changes: number; v: [number, number, number] } | null = null
    for (const p of [1, 10])
      for (const c of [1, 10])
        for (const f of [1, 10]) {
          const v: [number, number, number] = [(n.protein ?? 0) / p, (n.carbs ?? 0) / c, (n.fat ?? 0) / f]
          const err = Math.abs(implied(...v) - kcal) / kcal
          const changes = (p > 1 ? 1 : 0) + (c > 1 ? 1 : 0) + (f > 1 ? 1 : 0)
          if (err <= 0.12 && (!best || changes < best.changes || (changes === best.changes && err < best.err))) best = { err, changes, v }
        }
    if (best) {
      if (n.protein !== undefined) n.protein = best.v[0]
      if (n.carbs !== undefined) n.carbs = best.v[1]
      if (n.fat !== undefined) n.fat = best.v[2]
    }
  }
  // A part cannot be larger than the whole it belongs to.
  if (n.sugar !== undefined && n.carbs !== undefined && n.sugar > n.carbs) n.sugar = n.sugar / 10
  if (n.satFat !== undefined && n.fat !== undefined && n.satFat > n.fat) n.satFat = n.satFat / 10
}

// ---- Open Food Facts ----

export interface FoodHit {
  code: string
  name: string
  brand: string
  detail?: string
  image?: string
  /** Sold in Sweden according to the database. */
  sweden?: boolean
  /** Filled when the search result already carries nutrition values. */
  food?: Omit<Food, 'id'>
}
const tidy = (s: string) => s.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')
const get = async (url: string) => {
  const r = await fetch(url)
  if (r.status === 404) throw new Error('That barcode is not in the database. Add the product by photo or by hand; it is saved for next time.')
  if (!r.ok) throw new Error(`The product database answered with an error (${r.status}). Try again in a moment.`)
  return r.json()
}
/** Open Food Facts search with products sold in Sweden first, then the rest of the world. Nothing is left out. */
export async function offSearch(query: string, fields: string, size: number): Promise<{ hit: any; sweden: boolean }[]> {
  const url = (q: string) => `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=${size}&fields=${fields}`
  const [se, world] = await Promise.all([get(url(`${query} countries:"en:sweden"`)).catch(() => null), get(url(query))])
  const seen = new Set<string>()
  const out: { hit: any; sweden: boolean }[] = []
  for (const [list, sweden] of [
    [se?.hits ?? [], true],
    [world.hits ?? [], false],
  ] as const)
    for (const hit of list) {
      if (!hit.product_name || seen.has(hit.code)) continue
      seen.add(hit.code)
      out.push({ hit, sweden })
    }
  return out
}
export async function searchFoods(query: string): Promise<FoodHit[]> {
  const found = await offSearch(query, 'code,product_name,brands,quantity,serving_quantity,nutriments,image_front_small_url', 25)
  return found
    .map(({ hit: h, sweden }): FoodHit => {
      const brand = [h.brands].flat().filter(Boolean).map(tidy).join(', ')
      const food = fromOff({ ...h, brands: brand }, h.code)
      return { code: h.code, name: h.product_name, brand, detail: h.quantity, image: h.image_front_small_url, sweden, food: emptyNutr(food.per100) ? undefined : food }
    })
    .filter((h: FoodHit) => h.food)
}
export async function loadFood(code: string): Promise<Omit<Food, 'id'>> {
  const j = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,brands,quantity,serving_size,serving_quantity,nutriments,image_front_small_url`)
  if (!j.product) throw new Error('That barcode is not in the database. Add the product by photo or by hand; it is saved for next time.')
  return fromOff(j.product, code)
}
function fromOff(p: any, code: string): Omit<Food, 'id'> {
  const nm = p.nutriments ?? {}
  const v = (k: string) => (typeof nm[`${k}_100g`] === 'number' ? (nm[`${k}_100g`] as number) : undefined)
  const kcal = v('energy-kcal') ?? (v('energy-kj') !== undefined ? v('energy-kj')! / 4.184 : v('energy') !== undefined ? v('energy')! / 4.184 : undefined)
  const serving = Number(p.serving_quantity)
  return {
    name: p.product_name || 'Unnamed product',
    brand: String(p.brands ?? '').split(',')[0].trim() || undefined,
    barcode: String(p.code ?? code),
    per100: { kcal: kcal ?? Math.round((v('proteins') ?? 0) * 4 + (v('carbohydrates') ?? 0) * 4 + (v('fat') ?? 0) * 9), protein: v('proteins') ?? 0, carbs: v('carbohydrates') ?? 0, fat: v('fat') ?? 0, fibre: v('fiber'), sugar: v('sugars'), satFat: v('saturated-fat'), salt: v('salt'), caffeine: v('caffeine') !== undefined ? v('caffeine')! * 1000 : undefined, alcohol: v('alcohol') !== undefined ? v('alcohol')! * 0.789 : undefined },
    servingG: serving > 0 ? serving : undefined,
    servingName: serving > 0 ? 'serving' : undefined,
    source: 'off',
    image: p.image_front_small_url,
    created: Date.now(),
  }
}
/** True when the database entry has no usable nutrition values. */
export const emptyNutr = (n: Nutr) => !n.kcal && !n.protein && !n.carbs && !n.fat

// ---- common foods, typical values per 100 g ----

const B = (name: string, kcal: number, protein: number, carbs: number, fat: number, fibre = 0, servingG?: number, servingName?: string): Food => ({
  id: 'b_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
  name,
  per100: { kcal, protein, carbs, fat, fibre },
  servingG,
  servingName,
  source: 'builtin',
  created: 0,
})
export const BUILTIN: Food[] = [
  B('Chicken breast, cooked', 165, 31, 0, 3.6),
  B('Chicken thigh, cooked', 209, 26, 0, 11),
  B('Minced beef 10% fat, cooked', 217, 26, 0, 12),
  B('Beef steak, lean, cooked', 190, 29, 0, 8),
  B('Pork loin, cooked', 195, 27, 0, 9),
  B('Salmon, cooked', 206, 22, 0, 13),
  B('Cod, cooked', 105, 23, 0, 0.9),
  B('Tuna in water, drained', 116, 26, 0, 1, 0, 120, 'can'),
  B('Prawns, cooked', 99, 24, 0.2, 0.3),
  B('Egg, whole', 143, 12.6, 0.7, 9.5, 0, 55, 'egg'),
  B('Egg white', 52, 11, 0.7, 0.2, 0, 33, 'egg white'),
  B('Tofu, firm', 144, 15, 3, 8.7, 2),
  B('Lentils, cooked', 116, 9, 20, 0.4, 8),
  B('Chickpeas, cooked', 164, 8.9, 27, 2.6, 7.6),
  B('Kidney beans, cooked', 127, 8.7, 22.8, 0.5, 6.4),
  B('Milk, semi-skimmed', 47, 3.5, 4.8, 1.6, 0, 250, 'glass'),
  B('Milk, whole', 64, 3.4, 4.7, 3.6, 0, 250, 'glass'),
  B('Greek yoghurt, 2%', 73, 9.9, 3.9, 2, 0, 170, 'pot'),
  B('Yoghurt, plain', 61, 3.5, 4.7, 3.3, 0, 150, 'pot'),
  B('Quark or skyr, plain', 63, 11, 4, 0.2, 0, 170, 'pot'),
  B('Cottage cheese', 98, 11, 3.4, 4.3),
  B('Cheese, hard', 380, 26, 1, 30, 0, 15, 'slice'),
  B('Mozzarella', 280, 22, 2.2, 21),
  B('Butter', 717, 0.9, 0.1, 81, 0, 10, 'pat'),
  B('Olive oil', 884, 0, 0, 100, 0, 14, 'tablespoon'),
  B('Rice, white, cooked', 130, 2.7, 28, 0.3, 0.4),
  B('Rice, brown, cooked', 123, 2.7, 25.6, 1, 1.6),
  B('Pasta, cooked', 158, 5.8, 31, 0.9, 1.8),
  B('Potato, boiled', 87, 1.9, 20, 0.1, 1.8),
  B('Sweet potato, baked', 90, 2, 21, 0.2, 3.3),
  B('Oats, rolled, dry', 379, 13, 60, 7, 10, 40, 'portion'),
  B('Bread, wholemeal', 247, 13, 41, 3.4, 7, 35, 'slice'),
  B('Bread, white', 265, 9, 49, 3.2, 2.7, 30, 'slice'),
  B('Crispbread, rye', 334, 9, 64, 1.5, 16, 12, 'piece'),
  B('Tortilla wrap', 310, 8, 52, 7.5, 3, 60, 'wrap'),
  B('Quinoa, cooked', 120, 4.4, 21, 1.9, 2.8),
  B('Couscous, cooked', 112, 3.8, 23, 0.2, 1.4),
  B('Muesli, no added sugar', 360, 10, 62, 6.5, 8, 50, 'portion'),
  B('Banana', 89, 1.1, 23, 0.3, 2.6, 120, 'banana'),
  B('Apple', 52, 0.3, 14, 0.2, 2.4, 180, 'apple'),
  B('Orange', 47, 0.9, 12, 0.1, 2.4, 150, 'orange'),
  B('Berries, mixed', 50, 0.9, 11, 0.4, 4),
  B('Grapes', 69, 0.7, 18, 0.2, 0.9),
  B('Avocado', 160, 2, 8.5, 14.7, 6.7, 150, 'avocado'),
  B('Broccoli, cooked', 35, 2.4, 7, 0.4, 3.3),
  B('Spinach', 23, 2.9, 3.6, 0.4, 2.2),
  B('Carrot', 41, 0.9, 10, 0.2, 2.8, 70, 'carrot'),
  B('Tomato', 18, 0.9, 3.9, 0.2, 1.2, 120, 'tomato'),
  B('Cucumber', 15, 0.7, 3.6, 0.1, 0.5),
  B('Bell pepper', 31, 1, 6, 0.3, 2.1, 150, 'pepper'),
  B('Onion', 40, 1.1, 9.3, 0.1, 1.7, 110, 'onion'),
  B('Mixed salad leaves', 17, 1.3, 3, 0.2, 1.5),
  B('Green peas', 81, 5.4, 14, 0.4, 5.7),
  B('Sweetcorn', 96, 3.4, 21, 1.5, 2.4),
  B('Almonds', 579, 21, 22, 50, 12.5, 30, 'handful'),
  B('Walnuts', 654, 15, 14, 65, 6.7, 30, 'handful'),
  B('Peanuts', 567, 26, 16, 49, 8.5, 30, 'handful'),
  B('Peanut butter', 588, 25, 20, 50, 6, 16, 'tablespoon'),
  B('Honey', 304, 0.3, 82, 0, 0, 21, 'tablespoon'),
  B('Sugar', 400, 0, 100, 0, 0, 4, 'teaspoon'),
  B('Dark chocolate 70%', 598, 7.8, 46, 43, 11, 10, 'square'),
  B('Milk chocolate', 535, 7.6, 59, 30, 3.4, 10, 'square'),
  B('Crisps', 536, 7, 53, 34, 4.4, 30, 'small bag'),
  B('Pizza, margherita', 266, 11, 33, 10, 2.3, 110, 'slice'),
  B('Burger with bun', 254, 13, 24, 12, 1.3, 220, 'burger'),
  B('French fries', 312, 3.4, 41, 15, 3.8),
  B('Orange juice', 45, 0.7, 10.4, 0.2, 0.2, 250, 'glass'),
  B('Cola, sugared', 42, 0, 10.6, 0, 0, 330, 'can'),
  B('Beer, lager', 43, 0.5, 3.6, 0, 0, 330, 'bottle'),
  B('Wine, red', 85, 0.1, 2.6, 0, 0, 150, 'glass'),
  B('Coffee, black', 1, 0.1, 0, 0, 0, 200, 'cup'),
  B('Oat drink', 46, 1, 6.7, 1.5, 0.8, 250, 'glass'),
  B('Whey protein powder', 390, 78, 7, 6, 0, 30, 'scoop'),
  B('Protein bar', 360, 33, 33, 12, 8, 60, 'bar'),
  B('Hummus', 166, 8, 14, 9.6, 6, 30, 'tablespoon'),
  B('Ketchup', 101, 1, 25, 0.1, 0.3, 15, 'tablespoon'),
  B('Mayonnaise', 680, 1, 0.6, 75, 0, 14, 'tablespoon'),
]
