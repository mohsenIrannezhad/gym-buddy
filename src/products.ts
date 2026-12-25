// Product lookup for supplements.
//
// A browser app cannot read brand websites directly (they do not allow it), so label data comes from
// two public databases that do: Open Food Facts (worldwide, community-entered from the pack) and the
// NIH Dietary Supplement Label Database (labels sold in the USA). Each product keeps a link to its
// source page and to the brand's own site so the numbers can be checked.

import { offSearch } from './nutrition'

export interface Fact {
  name: string
  perServing?: string
  per100?: string
}

export interface Product {
  source: 'off' | 'dsld' | 'se'
  /** Barcode (Open Food Facts), label id (NIH) or product page name (Swedish catalogue). */
  ref: string
  brand: string
  name: string
  image?: string
  /** Pack size as printed, for example "900 g" or "120 Capsule(s)". */
  quantity?: string
  serving?: string
  servingG?: number
  facts: Fact[]
  /** Per serving, used for the daily totals. */
  protein?: number
  kcal?: number
  caffeineMg?: number
  ingredients?: string
  /** How the maker says to take it, in the label's own language. */
  directions?: string
  allergens: string[]
  /** Labels and certificates as recorded in the database. */
  labels: string[]
  url: string
  fetched: number
}

export interface Hit {
  source: Product['source']
  ref: string
  brand: string
  name: string
  detail?: string
  image?: string
}

/** Well-known brands with their official sites. */
export const BRANDS: [name: string, site: string][] = [
  ['Myprotein', 'https://www.myprotein.com'],
  ['Optimum Nutrition', 'https://www.optimumnutrition.com'],
  ['Body Science', 'https://www.bodyscience.se'],
  ['Svenskt Kosttillskott', 'https://www.svensktkosttillskott.se'],
  ['Bodylab', 'https://www.bodylab.se'],
  ['Elexir Pharma', 'https://www.elexirpharma.se'],
  ['Bio-Salma', 'https://www.biosalma.se'],
  ['Pharbio', 'https://www.pharbio.se'],
  ['Bulk', 'https://www.bulk.com'],
  ['ESN', 'https://www.esn.com'],
  ['Dymatize', 'https://www.dymatize.com'],
  ['MuscleTech', 'https://www.muscletech.com'],
  ['Applied Nutrition', 'https://www.appliednutrition.uk'],
  ['Scitec Nutrition', 'https://www.scitecnutrition.com'],
  ['NOW Foods', 'https://www.nowfoods.com'],
  ['Thorne', 'https://www.thorne.com'],
  ['Transparent Labs', 'https://www.transparentlabs.com'],
  ['Legion', 'https://www.legionathletics.com'],
  ['Momentous', 'https://www.livemomentous.com'],
  ['Klean Athlete', 'https://www.kleanathlete.com'],
  ['Ghost', 'https://www.ghostlifestyle.com'],
  ['Nutricost', 'https://www.nutricost.com'],
  ['Garden of Life', 'https://www.gardenoflife.com'],
  ['Solgar', 'https://www.solgar.com'],
  ['Tyngre', 'https://www.tyngre.se'],
  ['Star Nutrition', 'https://www.gymgrossisten.com'],
  ['Chained Nutrition', 'https://www.gymgrossisten.com'],
  ['Healthwell', 'https://www.svensktkosttillskott.se'],
  ['Core', 'https://www.svensktkosttillskott.se'],
  ['Viterna', 'https://www.mmsports.se'],
  ['Fairing', 'https://www.fairing.se'],
  ['Self Omninutrition', 'https://www.self.se'],
  ['Swedish Supplements', 'https://www.swedishsupplements.com'],
  ['Nutramino', 'https://www.nutramino.com'],
  ['Barebells', 'https://www.barebells.com'],
  ['Nocco', 'https://www.nocco.com'],
  ['Great Earth', 'https://www.greatearth.se'],
  ['Holistic', 'https://www.holistic.se'],
  ['Helhetshälsa', 'https://www.helhetshalsa.se'],
  ['New Nordic', 'https://www.newnordic.se'],
  ['Möller’s', 'https://www.mollers.se'],
  ['Friggs', 'https://www.friggs.se'],
]
export const brandSite = (brand: string) => {
  const b = brand.toLowerCase()
  return BRANDS.find(([n]) => b.includes(n.toLowerCase()) || n.toLowerCase().includes(b))?.[1]
}

/** Independent testing programmes. Each one publishes a searchable list of certified products and batches. */
export const CERTS: { id: string; name: string; what: string; url: string; match: RegExp }[] = [
  { id: 'informed-sport', name: 'Informed Sport', what: 'Every batch tested for substances banned in sport.', url: 'https://sport.wetestyoutrust.com', match: /informed[\s-]?sport/i },
  { id: 'nsf-sport', name: 'NSF Certified for Sport', what: 'Tested for banned substances, contaminants and label accuracy.', url: 'https://www.nsfsport.com', match: /nsf|certified for sport/i },
  { id: 'cologne', name: 'Cologne List', what: 'Tested for doping substances by a German accredited lab.', url: 'https://www.koelnerliste.com', match: /cologne list|k(ö|oe)lner liste/i },
  { id: 'informed-choice', name: 'Informed Choice', what: 'Monthly retail testing for banned substances.', url: 'https://choice.wetestyoutrust.com', match: /informed[\s-]?choice/i },
  { id: 'bscg', name: 'BSCG Certified Drug Free', what: 'Tested for drugs and banned substances.', url: 'https://www.bscg.org', match: /bscg/i },
  { id: 'usp', name: 'USP Verified', what: 'Verified for identity, strength and purity (not a doping test).', url: 'https://www.quality-supplements.org', match: /usp verified/i },
]
/** Certificates the database text mentions for this product. */
export const mentionedCerts = (p: Product) => CERTS.filter((c) => p.labels.some((l) => c.match.test(l))).map((c) => c.id)

const get = async (url: string) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`The product database answered with an error (${r.status}). Try again in a moment.`)
  return r.json()
}
const tidy = (s: string) => s.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const n2 = (n: number) => String(Math.round(n * 100) / 100)

// ---- Open Food Facts ----

const OFF_FIELDS = 'code,product_name,brands,quantity,serving_size,serving_quantity,nutriments,ingredients_text,ingredients_text_en,allergens_tags,labels_tags,image_front_small_url'
const SKIP = /^(nova-group|nutrition-score|fruits-|carbon-footprint|energy$|sodium$)/
const ORDER = ['energy-kcal', 'energy-kj', 'proteins', 'carbohydrates', 'sugars', 'fat', 'saturated-fat', 'fiber', 'salt', 'caffeine', 'creatine']
const NAMES: Record<string, string> = { 'energy-kcal': 'Energy', 'energy-kj': 'Energy', proteins: 'Protein', carbohydrates: 'Carbohydrate', sugars: 'of which sugars', 'saturated-fat': 'of which saturated', fiber: 'Fibre' }
/** Open Food Facts stores masses in grams; show them in the unit printed on the pack. */
const inUnit = (v: unknown, unit: string) => {
  if (typeof v !== 'number') return undefined
  const u = unit.toLowerCase()
  const x = u === 'mg' ? v * 1000 : u === 'µg' || u === 'mcg' || u === 'μg' ? v * 1e6 : v
  return `${n2(x)} ${unit}`
}

export async function searchOff(query: string): Promise<Hit[]> {
  const found = await offSearch(query, 'code,product_name,brands,quantity,image_front_small_url', 20)
  return found.map(({ hit: h, sweden }): Hit => ({ source: 'off', ref: h.code, brand: [h.brands].flat().filter(Boolean).map(tidy).join(', '), name: h.product_name, detail: [h.quantity, sweden ? 'sold in Sweden' : ''].filter(Boolean).join(' · ') || undefined, image: h.image_front_small_url }))
}

export async function loadOff(code: string): Promise<Product> {
  const j = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`)
  const p = j.product
  if (!p) throw new Error('No product with that barcode in the database.')
  const nm = p.nutriments ?? {}
  const keys = [...new Set(Object.keys(nm).map((k) => k.replace(/_(100g|serving|unit|value|modifier|label|prepared.*)$/, '')))].filter((k) => !SKIP.test(k))
  keys.sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99))
  const facts: Fact[] = keys
    .map((k) => {
      const unit = nm[`${k}_unit`] ?? (k === 'energy-kcal' ? 'kcal' : k === 'energy-kj' ? 'kJ' : 'g')
      return { name: NAMES[k] ?? cap(tidy(k)), perServing: inUnit(nm[`${k}_serving`], unit), per100: inUnit(nm[`${k}_100g`], unit) }
    })
    .filter((f) => f.perServing || f.per100)
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
  return {
    source: 'off',
    ref: String(p.code ?? code),
    brand: String(p.brands ?? '').split(',')[0].trim(),
    name: p.product_name || 'Unnamed product',
    image: p.image_front_small_url,
    quantity: p.quantity || undefined,
    serving: p.serving_size || undefined,
    servingG: num(Number(p.serving_quantity)) && Number(p.serving_quantity) > 0 ? Number(p.serving_quantity) : undefined,
    facts,
    protein: num(nm.proteins_serving),
    kcal: num(nm['energy-kcal_serving']),
    caffeineMg: num(nm.caffeine_serving) !== undefined ? nm.caffeine_serving * 1000 : undefined,
    ingredients: p.ingredients_text_en || p.ingredients_text || undefined,
    allergens: (p.allergens_tags ?? []).filter((t: string) => t.startsWith('en:')).map((t: string) => cap(tidy(t))),
    labels: (p.labels_tags ?? []).map((t: string) => cap(tidy(t))),
    url: `https://world.openfoodfacts.org/product/${p.code ?? code}`,
    fetched: Date.now(),
  }
}

// ---- NIH Dietary Supplement Label Database ----

const DSLD = 'https://api.ods.od.nih.gov/dsld/v9'
const unitShort = (u: string) => u.replace(/\(s\)$/i, '').replace(/^Gram$/i, 'g').replace(/^Milligram$/i, 'mg').replace(/^Microgram$/i, 'mcg').replace(/^Calorie$/i, 'kcal').replace(/^International Unit$/i, 'IU')

export async function searchDsld(query: string): Promise<Hit[]> {
  const j = await get(`${DSLD}/search-filter?q=${encodeURIComponent(query)}&size=20`)
  return (j.hits ?? []).map((h: any): Hit => ({
    source: 'dsld',
    ref: String(h._id),
    brand: h._source?.brandName ?? '',
    name: h._source?.fullName ?? 'Unnamed label',
    detail: [h._source?.netContents?.[0]?.display, h._source?.offMarket ? 'no longer sold' : ''].filter(Boolean).join(' · '),
  }))
}

export async function loadDsld(id: string): Promise<Product> {
  const l = await get(`${DSLD}/label/${encodeURIComponent(id)}`)
  const facts: Fact[] = []
  const amount: Record<string, number> = {}
  const walk = (rows: any[], indent: string) => {
    for (const r of rows ?? []) {
      const q = r.quantity?.[0]
      const unit = q?.unit ? unitShort(q.unit) : ''
      facts.push({ name: indent + r.name, perServing: q?.quantity != null ? `${q.operator && q.operator !== '=' ? q.operator + ' ' : ''}${n2(q.quantity)} ${unit}`.trim() : undefined })
      if (q?.quantity != null) amount[String(r.name).toLowerCase()] = unit === 'mg' ? q.quantity / 1000 : q.quantity
      walk(r.nestedRows, indent + '· ')
    }
  }
  walk(l.ingredientRows, '')
  const s = l.servingSizes?.[0]
  const servingUnit = s?.unit ? unitShort(s.unit) : ''
  const statements: string[] = (l.statements ?? []).map((x: any) => String(x.notes ?? ''))
  const text = statements.join(' ')
  const labels = [
    ...CERTS.filter((c) => c.match.test(text)).map((c) => c.name),
    ...[/\bGMP\b/i, /vegan/i, /vegetarian/i, /gluten[\s-]free/i, /non[\s-]gmo/i, /kosher/i, /halal/i].flatMap((re) => text.match(re)?.[0] ?? []),
  ]
  return {
    source: 'dsld',
    ref: String(l.id ?? id),
    brand: l.brandName ?? '',
    name: l.fullName ?? 'Unnamed label',
    quantity: l.netContents?.[0]?.display,
    serving: s ? `${s.minQuantity} ${servingUnit}`.trim() : undefined,
    servingG: s && /^g$/i.test(servingUnit) ? s.minQuantity : undefined,
    facts,
    protein: amount.protein,
    kcal: amount.calories,
    caffeineMg: amount.caffeine != null ? amount.caffeine * 1000 : undefined,
    ingredients: (l.otheringredients?.ingredients ?? []).map((i: any) => i.name).join(', ') || l.otheringredients?.text || undefined,
    allergens: statements.filter((x) => /^contains[: ]|allergen/i.test(x.trim())).map((x) => x.trim()).slice(0, 3),
    labels: [...new Set(labels)],
    url: `https://dsld.od.nih.gov/label/${l.id ?? id}`,
    fetched: Date.now(),
  }
}

// ---- Swedish catalogue ----
//
// Content tables of supplements sold in Sweden, collected once from the public product pages of the
// pharmacy Meds (meds.se) and shipped with the app as a file. Only what the label states is kept:
// amounts per dose, ingredients and directions, in Swedish as printed.

interface SeItem {
  /** Brand, name, product page, dose the amounts are for, [nutrient, amount] rows, ingredients, directions. */
  b: string
  n: string
  u: string
  s?: string
  f: [string, string][]
  i?: string
  d?: string
}
let catalogue: Promise<SeItem[]> | null = null
const seAll = (): Promise<SeItem[]> =>
  (catalogue ??= fetch('./se-products.json')
    .then((r): Promise<SeItem[]> => (r.ok ? r.json() : Promise.reject()))
    .catch((): SeItem[] => ((catalogue = null), [])))
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** A brand name reduced to its letters and digits, so "Bio-Salma", "BioSalma" and "bio salma" are the same. */
const squash = (s: string) => fold(s).replace(/[^a-z0-9]/g, '')
/** True when the product's brand is the chosen brand, not merely a brand sharing a word with it. */
export const isBrand = (h: Pick<Hit, 'brand' | 'name'>, brand: string) => {
  const want = squash(brand)
  return !want || h.brand.split(',').some((b) => squash(b) === want || squash(b).startsWith(want)) || squash(h.name).startsWith(want)
}

export async function searchSe(query: string, brand = ''): Promise<Hit[]> {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length && !brand) return []
  return (await seAll())
    .filter((p) => {
      const text = fold(`${p.b} ${p.n}`)
      return isBrand({ brand: p.b, name: p.n }, brand) && words.every((w) => text.includes(w))
    })
    .slice(0, 40)
    .map((p): Hit => ({ source: 'se', ref: p.u, brand: p.b, name: p.n, detail: `Swedish label${p.s ? `, ${p.s}` : ''}` }))
}
async function loadSe(ref: string): Promise<Product> {
  const p = (await seAll()).find((x) => x.u === ref)
  if (!p) throw new Error('That product is no longer in the Swedish catalogue.')
  const amount = (re: RegExp, unit: RegExp) => {
    const row = p.f.find(([name]) => re.test(name))
    const m = row && unit.exec(row[1])
    return m ? Number(m[1].replace(/\s/g, '').replace(',', '.')) : undefined
  }
  const pack = /(\d[\d,.]*\s*(?:tabletter|kapslar|tuggtabletter|brustabletter|sugtabletter|portioner|påsar|kg|g|ml|st))\s*$/i.exec(p.n)
  return {
    source: 'se',
    ref,
    brand: p.b,
    name: p.n,
    quantity: pack?.[1],
    serving: p.s?.replace(/^per /, ''),
    facts: p.f.map(([name, perServing]) => ({ name, perServing })),
    protein: amount(/^protein/i, /([\d\s.,]+)\s*g\b/),
    kcal: amount(/^(energi|energy)/i, /([\d\s.,]+)\s*kcal/i),
    caffeineMg: amount(/koffein/i, /([\d\s.,]+)\s*mg/i),
    ingredients: p.i,
    directions: p.d,
    allergens: [],
    labels: [],
    url: `https://www.meds.se/${p.u}`,
    fetched: Date.now(),
  }
}

/** Open Food Facts searches also look in the Swedish catalogue, whose hits come first. */
export const search = async (source: Product['source'], q: string, brand = ''): Promise<Hit[]> => {
  const text = `${brand} ${q}`.trim()
  if (source === 'dsld') return (await searchDsld(text)).filter((h) => isBrand(h, brand))
  const [se, off] = await Promise.all([searchSe(q, brand), searchOff(text).catch((e) => e as Error)])
  if (off instanceof Error && !se.length) throw off
  return [...se, ...(off instanceof Error ? [] : off.filter((h) => isBrand(h, brand)))]
}
export const loadProduct = (h: Pick<Hit, 'source' | 'ref'>) => (h.source === 'off' ? loadOff(h.ref) : h.source === 'se' ? loadSe(h.ref) : loadDsld(h.ref))
