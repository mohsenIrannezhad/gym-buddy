// Drinks: coffee built from its parts, soft and energy drinks, juice, and alcohol by strength.
//
// Values are typical ones per 100 ml. Branded drinks follow the Swedish labels in Open Food Facts where
// the database had them (checked December 2026); recipes change, so every value can be adjusted before
// it is logged. Caffeine is in milligrams and comes from producers' stated amounts or common references.

import type { Nutr } from './nutrition'

/** Density of ethanol in g/ml: millilitres of drink × strength × this = grams of pure alcohol. */
export const ETHANOL = 0.789
/** One Swedish standard glass (standardglas) is 12 g of pure alcohol. */
export const STD_GLASS = 12
/** EFSA: up to 400 mg of caffeine a day and 200 mg at once raise no safety concern for healthy adults. */
export const CAFFEINE_DAY = 400
/** Socialstyrelsen (2023): 10 or more standard glasses a week, or 4 or more on one occasion, counts as risky use. */
export const RISK_WEEK = 10
export const RISK_OCCASION = 4

// ---- milk and milk alternatives, per 100 ml ----

export interface Milk {
  id: string
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  sugar: number
}
const M = (id: string, name: string, kcal: number, protein: number, carbs: number, fat: number, sugar = carbs): Milk => ({ id, name, kcal, protein, carbs, fat, sugar })
export const MILKS: Milk[] = [
  M('mellan', 'Milk 1.5% (mellanmjölk)', 46, 3.5, 4.8, 1.5),
  M('standard', 'Milk 3% (standardmjölk)', 60, 3.4, 4.8, 3),
  M('latt', 'Milk 0.5% (lättmjölk)', 38, 3.6, 4.7, 0.5),
  M('minimjolk', 'Skimmed milk 0.1% (minimjölk)', 34, 3.5, 4.9, 0.1),
  M('laktosfri', 'Lactose-free milk 1.5%', 39, 3.5, 3.1, 1.5),
  M('barista', 'Barista milk 2.6%', 55, 3.6, 4.8, 2.6),
  M('protein', 'Protein milk', 50, 6, 4.5, 0.5),
  M('havre', 'Oat drink (havredryck)', 46, 1, 7, 1.5, 4),
  M('ikaffe', 'Oat drink, barista (iKaffe type)', 59, 1.1, 6.6, 3, 4),
  M('soja', 'Soy drink, unsweetened', 33, 3.3, 0.2, 1.8, 0),
  M('sojabarista', 'Soy drink, barista', 44, 3.3, 2.7, 2, 2.5),
  M('mandel', 'Almond drink, unsweetened', 13, 0.4, 0, 1.1, 0),
  M('kokos', 'Coconut drink', 20, 0.1, 2.7, 0.9, 1.9),
  M('art', 'Pea drink', 41, 2, 3.5, 2, 2),
  M('kaffegradde', 'Coffee cream 12% (kaffegrädde)', 135, 3, 4, 12),
  M('matlagning', 'Cooking cream 15%', 160, 3, 4, 15),
  M('visp', 'Whipping cream 36–40%', 360, 2.1, 3, 38),
  M('kondenserad', 'Condensed milk, sweetened', 325, 8, 55, 8),
]
/** Skimmed milk powder (skummjölkspulver), per 100 g: about 35% protein. */
export const MILK_POWDER = { kcal: 360, protein: 35, carbs: 52, fat: 1, sugar: 52 }
/** Typical whey protein powder, per 100 g. */
export const WHEY = { kcal: 380, protein: 78, carbs: 6, fat: 6, sugar: 5 }
/** One pump of flavoured syrup is about 10 ml with 6 g of sugar. */
export const SYRUP_PUMP_SUGAR = 6
/** One teaspoon or cube of sugar. */
export const SUGAR_TSP = 4

// ---- coffee ----

/** Caffeine in mg: per espresso shot, and per 100 ml of the other kinds. */
export const CAF = { shot: 65, brew: 50, instant: 30, cold: 65, moka: 110, turkish: 100 }
export type Base = keyof typeof CAF
export const BASE_LABEL: Record<Base, string> = { shot: 'Espresso', brew: 'Brewed (filter)', instant: 'Instant', cold: 'Cold brew', moka: 'Moka pot', turkish: 'Turkish / boiled' }

export interface Coffee {
  id: string
  name: string
  base: Base
  /** Espresso shots of 30 ml, when espresso based. */
  shots: number
  /** Millilitres of coffee, for the other bases. */
  coffeeMl: number
  milkMl: number
  /** Water or ice on top, only for the total volume. */
  waterMl?: number
  /** Extras the standard recipe includes. */
  sugarG?: number
  cocoaG?: number
  spiritMl?: number
  note?: string
}
const C = (id: string, name: string, base: Base, shots: number, coffeeMl: number, milkMl: number, extra: Partial<Coffee> = {}): Coffee => ({ id, name, base, shots, coffeeMl, milkMl, ...extra })
export const COFFEES: Coffee[] = [
  C('brew', 'Brewed coffee, black', 'brew', 0, 200, 0),
  C('brewmilk', 'Brewed coffee with milk', 'brew', 0, 200, 30),
  C('espresso', 'Espresso', 'shot', 1, 0, 0),
  C('doppio', 'Double espresso', 'shot', 2, 0, 0),
  C('americano', 'Americano', 'shot', 2, 0, 0, { waterMl: 150 }),
  C('macchiato', 'Espresso macchiato', 'shot', 1, 0, 15),
  C('cortado', 'Cortado', 'shot', 2, 0, 60),
  C('cappuccino', 'Cappuccino', 'shot', 1, 0, 120),
  C('flatwhite', 'Flat white', 'shot', 2, 0, 120),
  C('latte', 'Caffè latte', 'shot', 1, 0, 240),
  C('lattemacchiato', 'Latte macchiato', 'shot', 1, 0, 220),
  C('mocha', 'Caffè mocha', 'shot', 1, 0, 200, { cocoaG: 20, note: 'Includes 20 g of chocolate sauce or sweetened cocoa.' }),
  C('icedlatte', 'Iced latte', 'shot', 2, 0, 200, { waterMl: 80, note: 'Ice counted as 80 ml.' }),
  C('icedcoffee', 'Iced coffee', 'brew', 0, 200, 50, { waterMl: 80, note: 'Ice counted as 80 ml.' }),
  C('icedamericano', 'Iced americano', 'shot', 2, 0, 0, { waterMl: 200 }),
  C('coldbrew', 'Cold brew', 'cold', 0, 250, 0),
  C('frappe', 'Frappé / blended iced coffee', 'shot', 2, 0, 150, { sugarG: 20, waterMl: 100, note: 'Includes 20 g of sugar, as cafés usually make it.' }),
  C('affogato', 'Affogato', 'shot', 1, 0, 0, { cocoaG: 0, sugarG: 14, note: 'Add the scoop of ice cream as a food; 14 g sugar counted here is a rough stand-in.' }),
  C('instant', 'Instant coffee', 'instant', 0, 200, 0),
  C('moka', 'Moka pot coffee', 'moka', 0, 60, 0),
  C('turkish', 'Turkish or boiled coffee (kokkaffe)', 'turkish', 0, 70, 0),
  C('irish', 'Irish coffee', 'brew', 0, 150, 0, { sugarG: 8, spiritMl: 40, note: 'Includes 4 cl of whiskey, 8 g of sugar; add 30 ml whipping cream as the milk.' }),
]

export interface CoffeeBuild {
  base: Base
  shots: number
  coffeeMl: number
  decaf: boolean
  milk: string
  milkMl: number
  waterMl: number
  powderG: number
  wheyG: number
  sugarTsp: number
  syrupPumps: number
  cocoaG: number
  spiritMl: number
}
export const buildFrom = (c: Coffee, milk: string): CoffeeBuild => ({
  base: c.base,
  shots: c.shots,
  coffeeMl: c.coffeeMl,
  decaf: false,
  milk: c.id === 'irish' ? 'visp' : milk,
  milkMl: c.id === 'irish' ? 30 : c.milkMl,
  waterMl: c.waterMl ?? 0,
  powderG: 0,
  wheyG: 0,
  sugarTsp: (c.sugarG ?? 0) / SUGAR_TSP,
  syrupPumps: 0,
  cocoaG: c.cocoaG ?? 0,
  spiritMl: c.spiritMl ?? 0,
})
/** What a built coffee contains, and its volume. */
export function coffeeNutr(b: CoffeeBuild): { n: Nutr; ml: number } {
  const milk = MILKS.find((m) => m.id === b.milk) ?? MILKS[0]
  const coffeeMl = b.base === 'shot' ? b.shots * 30 : b.coffeeMl
  const caffeine = (b.base === 'shot' ? b.shots * CAF.shot : (b.coffeeMl / 100) * CAF[b.base]) * (b.decaf ? 0.03 : 1) + b.cocoaG * 0.2
  const sugarAdded = b.sugarTsp * SUGAR_TSP + b.syrupPumps * SYRUP_PUMP_SUGAR
  const alcohol = b.spiritMl * 0.4 * ETHANOL
  const part = (per100: { kcal: number; protein: number; carbs: number; fat: number; sugar: number }, amount: number) => ({
    kcal: (per100.kcal * amount) / 100,
    protein: (per100.protein * amount) / 100,
    carbs: (per100.carbs * amount) / 100,
    fat: (per100.fat * amount) / 100,
    sugar: (per100.sugar * amount) / 100,
  })
  const parts = [
    part(milk, b.milkMl),
    part(MILK_POWDER, b.powderG),
    part(WHEY, b.wheyG),
    // Chocolate sauce or sweetened cocoa powder.
    part({ kcal: 330, protein: 4, carbs: 70, fat: 3, sugar: 60 }, b.cocoaG),
    { kcal: sugarAdded * 4 + coffeeMl * 0.01 + alcohol * 7, protein: 0, carbs: sugarAdded, fat: 0, sugar: sugarAdded },
  ]
  const tot = parts.reduce((a, p) => ({ kcal: a.kcal + p.kcal, protein: a.protein + p.protein, carbs: a.carbs + p.carbs, fat: a.fat + p.fat, sugar: a.sugar + p.sugar }))
  return { n: { ...tot, caffeine, alcohol: alcohol || undefined }, ml: Math.round(coffeeMl + b.milkMl + b.waterMl + b.syrupPumps * 10 + b.spiritMl) }
}

// ---- ready-made drinks ----

export type Group = 'soft' | 'energy' | 'juice' | 'milk' | 'tea' | 'sport' | 'beer' | 'cider' | 'wine' | 'sparkling' | 'fortified' | 'spirit' | 'liqueur' | 'cocktail'
export const GROUP_NAME: Record<Group, string> = {
  soft: 'Soft drinks',
  energy: 'Energy drinks',
  juice: 'Juice and fruit drinks',
  milk: 'Milk, chocolate and protein drinks',
  tea: 'Tea and ready coffee',
  sport: 'Sports and vitamin drinks, water',
  beer: 'Beer',
  cider: 'Cider and mixed drinks',
  wine: 'Wine',
  sparkling: 'Sparkling wine',
  fortified: 'Fortified and mulled wine',
  spirit: 'Spirits',
  liqueur: 'Liqueurs',
  cocktail: 'Cocktails and long drinks',
}
export const SOFT_GROUPS: Group[] = ['soft', 'energy', 'juice', 'milk', 'tea', 'sport']
export const ALCOHOL_GROUPS: Group[] = ['beer', 'cider', 'wine', 'sparkling', 'fortified', 'spirit', 'liqueur', 'cocktail']

export interface Drink {
  id: string
  name: string
  group: Group
  /** Per 100 ml. For alcoholic drinks the energy is worked out from strength and carbohydrate. */
  kcal?: number
  carbs: number
  sugar?: number
  protein?: number
  fat?: number
  /** mg per 100 ml. */
  caffeine?: number
  /** Percent alcohol by volume. */
  abv?: number
  /** Usual serving in ml, used as the starting amount. */
  ml: number
}
const SIZES: Record<Group, [string, number][]> = {
  soft: [['Glass', 200], ['Can', 330], ['Bottle', 500], ['Large', 1000], ['1.5 l', 1500]],
  energy: [['Small can', 250], ['Can', 330], ['355 ml', 355], ['Large can', 500]],
  juice: [['Small glass', 150], ['Glass', 200], ['Bottle', 250], ['Large', 330]],
  milk: [['Glass', 200], ['Bottle', 250], ['330 ml', 330], ['500 ml', 500]],
  tea: [['Cup', 200], ['Mug', 300], ['Can', 250], ['Bottle', 500]],
  sport: [['Glass', 200], ['Can', 330], ['Bottle', 500], ['750 ml', 750]],
  beer: [['Small', 250], ['Bottle', 330], ['Stor stark', 400], ['Can', 500], ['Pint', 568]],
  cider: [['Small', 250], ['Bottle', 330], ['Can', 500]],
  wine: [['Small glass', 120], ['Glass', 150], ['Large glass', 200], ['Half bottle', 375], ['Bottle', 750]],
  sparkling: [['Flute', 100], ['Glass', 125], ['Large', 150], ['Bottle', 750]],
  fortified: [['Small', 50], ['Glass', 80], ['Mug of glögg', 100], ['Large', 150]],
  spirit: [['2 cl', 20], ['3 cl', 30], ['4 cl', 40], ['6 cl', 60], ['Hip flask', 200]],
  liqueur: [['2 cl', 20], ['4 cl', 40], ['6 cl', 60]],
  cocktail: [['Short', 100], ['Standard', 150], ['Long', 250], ['Large', 330]],
}
export const sizesOf = (g: Group) => SIZES[g]

let seq = 0
const D = (group: Group, name: string, ml: number, v: Partial<Drink> & { carbs: number }): Drink => ({ id: `d${++seq}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, name, group, ml, ...v })
const soft = (name: string, kcal: number, sugar: number, caffeine = 0, ml = 330) => D('soft', name, ml, { kcal, carbs: sugar, sugar, caffeine })
const energy = (name: string, kcal: number, sugar: number, caffeine: number, ml: number, protein = 0) => D('energy', name, ml, { kcal, carbs: sugar, sugar, caffeine, protein })
const juice = (name: string, kcal: number, carbs: number, sugar = carbs, protein = 0.4, ml = 200) => D('juice', name, ml, { kcal, carbs, sugar, protein })
const alc = (group: Group, name: string, abv: number, carbs: number, ml: number, extra: Partial<Drink> = {}) => D(group, name, ml, { abv, carbs, sugar: carbs, ...extra })

export const DRINKS: Drink[] = [
  // Soft drinks. Swedish recipes; several have less sugar here than abroad.
  soft('Coca-Cola Original Taste', 42, 10.6, 10),
  soft('Coca-Cola Zero Sugar', 0.3, 0, 10),
  soft('Coca-Cola Light (Diet Coke)', 0.3, 0, 13),
  soft('Coca-Cola Zero, caffeine free', 0.3, 0, 0),
  soft('Pepsi', 18, 4.6, 11),
  soft('Pepsi Max', 0.5, 0, 13),
  soft('Fanta Orange', 19, 4, 0),
  soft('Fanta Zero', 3, 0.4, 0),
  soft('Sprite', 37, 9, 0),
  soft('Sprite Zero', 1.2, 0, 0),
  soft('7UP Zero / Free', 1, 0, 0),
  soft('Zingo Apelsin', 47, 11, 0),
  soft('Trocadero', 42, 10, 8),
  soft('Trocadero Zero', 2, 0, 8),
  soft('Julmust / Påskmust', 40, 9.7, 0),
  soft('Julmust, sugar free', 2, 0.1, 0),
  soft('Champis / Pommac', 38, 9.5, 0),
  soft('Loka Crush / flavoured soda with sugar', 22, 5, 0),
  soft('Tonic water', 38, 9, 0, 200),
  soft('Ginger beer / ginger ale', 40, 10, 0, 200),
  soft('Lemonade (läsk), generic', 40, 10, 0),
  soft('Lemonade, sugar free, generic', 1, 0, 0),
  soft('Cordial, mixed (saft)', 32, 8, 0, 200),
  soft('Cordial, sugar free, mixed', 2, 0.3, 0, 200),
  soft('Svagdricka', 25, 6, 0),
  // Energy drinks.
  energy('Red Bull', 45, 11, 32, 250),
  energy('Red Bull Sugarfree / Zero', 3, 0, 32, 250),
  energy('Monster Energy', 47, 11, 32, 500),
  energy('Monster Ultra (sugar free)', 3, 0, 30, 500),
  energy('Nocco BCAA', 4, 0, 55, 330, 0.9),
  energy('Nocco BCAA, caffeine free', 4, 0, 0, 330, 0.9),
  energy('Celsius', 3, 0, 56, 355),
  energy('Clean Drink', 2, 0, 55, 330),
  energy('Powerking', 44, 10, 32, 250),
  energy('Hype Energy MFP', 46, 11, 32, 250),
  energy('Burn', 50, 12, 32, 250),
  energy('Battery', 46, 11, 32, 330),
  energy('Rockstar', 46, 11, 32, 500),
  energy('Energy drink with sugar, generic', 46, 11, 32, 250),
  energy('Energy drink, sugar free, generic', 3, 0, 32, 250),
  energy('Functional energy drink (180 mg can), generic', 3, 0, 55, 330),
  energy('Energy shot (60 ml)', 20, 4, 130, 60),
  energy('Pre-workout drink, generic', 5, 0.5, 60, 330),
  // Juice and fruit drinks.
  juice('Orange juice', 45, 9.5, 9),
  juice('Apple juice', 45, 10.5, 10, 0.1),
  juice('Multi-fruit juice', 48, 11, 10.5),
  juice('Grapefruit juice', 38, 8, 7.5),
  juice('Pineapple juice', 50, 12, 11),
  juice('Grape juice', 65, 15.5, 15),
  juice('Cranberry or lingonberry drink', 46, 11, 11, 0),
  juice('Tomato juice', 18, 3.3, 3, 0.8),
  juice('Carrot juice', 35, 7.5, 6.5, 0.6),
  juice('Smoothie, fruit', 55, 12, 11, 0.4, 250),
  juice('ProViva fruit drink', 40, 9, 8.3, 0.3, 250),
  juice('Rosehip soup (nyponsoppa)', 50, 12, 11, 0, 250),
  juice('Bilberry soup (blåbärssoppa)', 55, 13, 11, 0.2, 250),
  juice('Coconut water', 19, 4, 3.7, 0.2, 330),
  juice('Ginger or vitamin shot (60 ml)', 45, 10, 9, 0.3, 60),
  // Milk, chocolate and protein drinks.
  D('milk', 'Milk 1.5% (mellanmjölk)', 200, { kcal: 46, carbs: 4.8, sugar: 4.8, protein: 3.5, fat: 1.5 }),
  D('milk', 'Milk 3% (standardmjölk)', 200, { kcal: 60, carbs: 4.8, sugar: 4.8, protein: 3.4, fat: 3 }),
  D('milk', 'Milk 0.5% (lättmjölk)', 200, { kcal: 38, carbs: 4.7, sugar: 4.7, protein: 3.6, fat: 0.5 }),
  D('milk', 'Oat drink (havredryck)', 200, { kcal: 46, carbs: 7, sugar: 4, protein: 1, fat: 1.5 }),
  D('milk', 'Soy drink, unsweetened', 200, { kcal: 33, carbs: 0.2, sugar: 0, protein: 3.3, fat: 1.8 }),
  D('milk', 'Chocolate milk (Pucko type)', 250, { kcal: 68, carbs: 9.5, sugar: 9.4, protein: 3.5, fat: 1.6, caffeine: 1 }),
  D('milk', 'Hot chocolate made with milk (O’boy)', 250, { kcal: 78, carbs: 11.5, sugar: 11, protein: 3.6, fat: 1.7, caffeine: 1 }),
  D('milk', 'Protein milkshake, ready to drink', 330, { kcal: 58, carbs: 3.9, sugar: 3.8, protein: 7.4, fat: 1.4 }),
  D('milk', 'Drinking yoghurt', 250, { kcal: 48, carbs: 7.2, sugar: 6.8, protein: 3, fat: 0.4 }),
  D('milk', 'Kefir / filmjölk, plain', 250, { kcal: 45, carbs: 4.5, sugar: 4.5, protein: 3.4, fat: 1.5 }),
  D('milk', 'Milkshake, café', 400, { kcal: 110, carbs: 17, sugar: 16, protein: 3.3, fat: 3.3 }),
  // Tea and ready coffee.
  D('tea', 'Tea, black', 200, { kcal: 1, carbs: 0.2, caffeine: 22 }),
  D('tea', 'Tea, green', 200, { kcal: 1, carbs: 0.2, caffeine: 15 }),
  D('tea', 'Tea, herbal or rooibos', 200, { kcal: 1, carbs: 0.2, caffeine: 0 }),
  D('tea', 'Matcha latte', 300, { kcal: 45, carbs: 5, sugar: 5, protein: 2.8, fat: 1.4, caffeine: 23 }),
  D('tea', 'Chai latte, sweetened', 300, { kcal: 65, carbs: 10.5, sugar: 10, protein: 2.5, fat: 1.5, caffeine: 12 }),
  D('tea', 'Yerba mate', 200, { kcal: 2, carbs: 0.3, caffeine: 35 }),
  D('tea', 'Iced tea with sugar', 500, { kcal: 30, carbs: 7.2, sugar: 7, caffeine: 5 }),
  D('tea', 'Iced tea, sugar free', 500, { kcal: 1, carbs: 0, caffeine: 5 }),
  D('tea', 'Kombucha', 330, { kcal: 16, carbs: 3.2, sugar: 2.5, caffeine: 3 }),
  D('tea', 'Iced coffee with milk, ready to drink', 250, { kcal: 60, carbs: 8.5, sugar: 8, protein: 2.5, fat: 1.6, caffeine: 30 }),
  D('tea', 'Espresso and milk can (Löfbergs ICE type)', 230, { kcal: 83, carbs: 9.9, sugar: 8.8, protein: 1.9, fat: 3.9, caffeine: 50 }),
  D('tea', 'Protein iced coffee, ready to drink', 330, { kcal: 55, carbs: 3.5, sugar: 3.3, protein: 7, fat: 1.2, caffeine: 30 }),
  // Sports and vitamin drinks, water.
  D('sport', 'Sports drink (Powerade type)', 500, { kcal: 18, carbs: 4.1, sugar: 4.1 }),
  D('sport', 'Sports drink, isotonic with full sugar', 500, { kcal: 26, carbs: 6.4, sugar: 4 }),
  D('sport', 'Vitamin Well', 500, { kcal: 17, carbs: 4.2, sugar: 4.2 }),
  D('sport', 'Vitamin Well Reload / with caffeine', 500, { kcal: 17, carbs: 4.2, sugar: 4.2, caffeine: 15 }),
  D('sport', 'Electrolyte tablet in water', 500, { kcal: 2, carbs: 0.2 }),
  D('sport', 'BCAA / EAA drink mixed from powder', 500, { kcal: 8, carbs: 0.2, protein: 1.8 }),
  D('sport', 'Sparkling water (Loka, Ramlösa)', 330, { kcal: 0, carbs: 0 }),
  D('sport', 'Alcohol-free wine', 150, { kcal: 20, carbs: 4.5, sugar: 4 }),
  D('sport', 'Alcohol-free glögg', 100, { kcal: 60, carbs: 14.5, sugar: 14 }),

  // Beer. Carbohydrate left after fermentation, per 100 ml.
  alc('beer', 'Alcohol-free beer 0.5%', 0.5, 4.5, 330, { protein: 0.3 }),
  alc('beer', 'Light beer (lättöl) 2.2%', 2.2, 2.6, 330, { protein: 0.3 }),
  alc('beer', 'Folköl 3.5%', 3.5, 3, 330, { protein: 0.4 }),
  alc('beer', 'Lager, mellanöl 4.5%', 4.5, 3.2, 330, { protein: 0.4 }),
  alc('beer', 'Lager, strong (starköl) 5.2%', 5.2, 3.5, 500, { protein: 0.4 }),
  alc('beer', 'Strong lager 7.2%', 7.2, 4.5, 500, { protein: 0.5 }),
  alc('beer', 'IPA 6.2%', 6.2, 4.5, 330, { protein: 0.5 }),
  alc('beer', 'Session IPA / pale ale 4.7%', 4.7, 3.8, 330, { protein: 0.4 }),
  alc('beer', 'Wheat beer 5.3%', 5.3, 4.2, 500, { protein: 0.5 }),
  alc('beer', 'Stout or porter 4.5%', 4.5, 3.8, 440, { protein: 0.4 }),
  alc('beer', 'Imperial stout 9%', 9, 8, 330, { protein: 0.8 }),
  alc('beer', 'Sour beer 4.5%', 4.5, 3.5, 330, { protein: 0.3 }),
  alc('beer', 'Low-carb lager 4.5%', 4.5, 0.8, 330, { protein: 0.3 }),
  alc('beer', 'Christmas beer (julöl) 5.5%', 5.5, 4.5, 330, { protein: 0.5 }),
  // Cider and mixed drinks.
  alc('cider', 'Cider, sweet fruit 4.5%', 4.5, 8.5, 330),
  alc('cider', 'Cider, dry apple 5%', 5, 2.5, 330),
  alc('cider', 'Cider, strong sweet 7%', 7, 9, 500),
  alc('cider', 'Cider, low alcohol 2.2%', 2.2, 8, 330),
  alc('cider', 'Alcopop / ready-mixed drink 4.5%', 4.5, 8, 275),
  alc('cider', 'Hard seltzer 4.5%', 4.5, 0.6, 330),
  alc('cider', 'Canned gin and tonic 5%', 5, 6, 330),
  // Wine.
  alc('wine', 'Red wine 13.5%', 13.5, 0.5, 150),
  alc('wine', 'Red wine, light 12%', 12, 0.4, 150),
  alc('wine', 'Red wine, full bodied 14.5%', 14.5, 0.7, 150),
  alc('wine', 'White wine, dry 12.5%', 12.5, 0.6, 150),
  alc('wine', 'White wine, off-dry 11.5%', 11.5, 2.2, 150),
  alc('wine', 'White wine, sweet 10%', 10, 6, 150),
  alc('wine', 'Rosé wine 12.5%', 12.5, 1.2, 150),
  alc('wine', 'Orange wine 12.5%', 12.5, 0.5, 150),
  alc('wine', 'Dessert wine 13%', 13, 13, 80),
  alc('wine', 'Sake 15%', 15, 4.5, 100, { protein: 0.4 }),
  alc('wine', 'Low-alcohol wine 5.5%', 5.5, 5, 150),
  // Sparkling.
  alc('sparkling', 'Cava, brut 11.5%', 11.5, 0.8, 125),
  alc('sparkling', 'Champagne, brut 12%', 12, 0.9, 125),
  alc('sparkling', 'Prosecco 11%', 11, 1.3, 125),
  alc('sparkling', 'Crémant / sparkling wine, dry 12%', 12, 1, 125),
  alc('sparkling', 'Sparkling wine, semi-sweet 11%', 11, 4, 125),
  alc('sparkling', 'Asti / sweet sparkling 7.5%', 7.5, 9.5, 125),
  alc('sparkling', 'Sparkling rosé 11.5%', 11.5, 1.2, 125),
  // Fortified and mulled.
  alc('fortified', 'Glögg, wine based 10%', 10, 14, 100),
  alc('fortified', 'Glögg, strong (starkvinsglögg) 15%', 15, 16, 80),
  alc('fortified', 'Port 19.5%', 19.5, 10, 60),
  alc('fortified', 'Sherry, dry 15%', 15, 1, 60),
  alc('fortified', 'Sherry, sweet 17%', 17, 12, 60),
  alc('fortified', 'Madeira 19%', 19, 8, 60),
  alc('fortified', 'Vermouth, dry 18%', 18, 3, 60),
  alc('fortified', 'Vermouth, sweet 15%', 15, 15, 60),
  // Spirits.
  alc('spirit', 'Whisky / whiskey 40%', 40, 0, 40),
  alc('spirit', 'Whisky, cask strength 55%', 55, 0, 40),
  alc('spirit', 'Vodka 40%', 40, 0, 40),
  alc('spirit', 'Vodka 37.5%', 37.5, 0, 40),
  alc('spirit', 'Rum, white or dark 40%', 40, 0, 40),
  alc('spirit', 'Rum, spiced 35%', 35, 1.5, 40),
  alc('spirit', 'Rum, overproof 60%', 60, 0, 20),
  alc('spirit', 'Gin 40%', 40, 0, 40),
  alc('spirit', 'Tequila / mezcal 38%', 38, 0, 40),
  alc('spirit', 'Cognac / brandy 40%', 40, 0.5, 40),
  alc('spirit', 'Snaps / akvavit 40%', 40, 0.5, 30),
  alc('spirit', 'Snaps, spiced (kryddat brännvin) 38%', 38, 1, 30),
  alc('spirit', 'Brännvin 30%', 30, 0, 40),
  alc('spirit', 'Grappa / calvados 40%', 40, 0, 40),
  alc('spirit', 'Ouzo / raki / arak 40%', 40, 1, 40),
  alc('spirit', 'Absinthe 60%', 60, 0, 20),
  alc('spirit', 'Soju 17%', 17, 2, 50),
  alc('spirit', 'Shot, flavoured (fisk, lakrits) 30%', 30, 12, 40),
  alc('spirit', 'Other distilled spirit, set the strength', 40, 0, 40),
  // Liqueurs.
  alc('liqueur', 'Cream liqueur (Baileys type) 17%', 17, 21, 40, { fat: 13, protein: 3 }),
  alc('liqueur', 'Punsch 26%', 26, 30, 40),
  alc('liqueur', 'Jägermeister 35%', 35, 13, 40),
  alc('liqueur', 'Bitter (Fernet, Gammel Dansk) 38%', 38, 3, 40),
  alc('liqueur', 'Coffee liqueur 20%', 20, 40, 40, { caffeine: 25 }),
  alc('liqueur', 'Orange liqueur (triple sec) 40%', 40, 25, 20),
  alc('liqueur', 'Amaretto 28%', 28, 30, 40),
  alc('liqueur', 'Limoncello 28%', 28, 26, 40),
  alc('liqueur', 'Aperol 11%', 11, 25, 60),
  alc('liqueur', 'Campari 25%', 25, 24, 40),
  alc('liqueur', 'Sambuca / liquorice liqueur 38%', 38, 33, 20),
  // Cocktails and long drinks, as usually mixed.
  alc('cocktail', 'Gin and tonic', 8.4, 6.7, 200),
  alc('cocktail', 'Rum and cola', 8, 8.3, 200, { caffeine: 8 }),
  alc('cocktail', 'Vodka and energy drink', 6.5, 9.2, 250, { caffeine: 27 }),
  alc('cocktail', 'Vodka soda with lime', 8, 0.3, 200),
  alc('cocktail', 'Whisky highball', 8, 0, 200),
  alc('cocktail', 'Aperol spritz', 8.5, 7.5, 200),
  alc('cocktail', 'Mojito', 10, 8, 200),
  alc('cocktail', 'Margarita', 22, 9, 110),
  alc('cocktail', 'Daiquiri', 20, 8, 100),
  alc('cocktail', 'Piña colada', 10, 15, 250, { fat: 3 }),
  alc('cocktail', 'Cosmopolitan', 20, 9, 110),
  alc('cocktail', 'Espresso martini', 17, 12, 110, { caffeine: 60 }),
  alc('cocktail', 'Dry martini', 30, 0.5, 80),
  alc('cocktail', 'Negroni', 24, 10, 90),
  alc('cocktail', 'Old fashioned', 32, 5, 70),
  alc('cocktail', 'Whisky sour', 16, 9, 120),
  alc('cocktail', 'Moscow mule', 9, 8, 220),
  alc('cocktail', 'Mimosa', 6.5, 5, 150),
  alc('cocktail', 'Bloody Mary', 10, 2.5, 200),
  alc('cocktail', 'Long Island iced tea', 17, 8, 250, { caffeine: 3 }),
  alc('cocktail', 'Sangria', 8, 9, 200),
  alc('cocktail', 'White wine spritzer', 7, 0.4, 200),
]

/** What an amount of a drink contains. `abv` overrides the listed strength. */
export function drinkNutr(d: Drink, ml: number, abv = d.abv ?? 0): Nutr {
  const f = ml / 100
  const alcohol = ml * (abv / 100) * ETHANOL
  const protein = (d.protein ?? 0) * f
  const fat = (d.fat ?? 0) * f
  const carbs = d.carbs * f
  const base = d.abv !== undefined || d.kcal === undefined ? carbs * 4 + protein * 4 + fat * 9 : d.kcal * f
  return { kcal: base + alcohol * 7, protein, carbs, fat, sugar: (d.sugar ?? 0) * f, caffeine: d.caffeine ? d.caffeine * f : undefined, alcohol: abv > 0 ? alcohol : undefined }
}
export const glasses = (alcoholG: number | undefined) => (alcoholG ?? 0) / STD_GLASS
