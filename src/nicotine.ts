// Smoking and nicotine: what was used, how much nicotine it carried, and what it cost.
//
// "Content" is the nicotine in the product (what a snus can or e-liquid bottle states). "Absorbed" is a
// rough midpoint from published studies of how much reaches the blood; it varies a lot between people
// and with how the product is used, so it is shown as an estimate only. Pack prices are typical Swedish
// shop prices and can be changed when logging.

export type NicGroup = 'smoked' | 'vaped' | 'oral' | 'nrt'
export const NIC_GROUP: Record<NicGroup, string> = { smoked: 'Smoked', vaped: 'Vapes and heated', oral: 'Snus and pouches', nrt: 'Nicotine medicines' }

export interface NicProduct {
  id: string
  name: string
  group: NicGroup
  /** What one use is called. */
  unit: string
  /** Nicotine content of one unit, mg. */
  mg: number
  /** Other strengths sold, mg per unit. */
  strengths?: number[]
  /** Share of the content that is absorbed, roughly. */
  absorb: number
  /** Units in a pack and what the pack costs, SEK. */
  pack: number
  price: number
  /** How many to suggest logging at once. */
  step?: number
  note?: string
}
const P = (id: string, group: NicGroup, name: string, unit: string, mg: number, absorb: number, pack: number, price: number, extra: Partial<NicProduct> = {}): NicProduct => ({ id, group, name, unit, mg, absorb, pack, price, ...extra })

export const NIC_PRODUCTS: NicProduct[] = [
  P('cigarette', 'smoked', 'Cigarette', 'cigarette', 12, 0.1, 20, 75, { note: 'A cigarette holds about 10 to 14 mg of nicotine; a smoker takes up about 1 to 1.5 mg of it.' }),
  P('rolled', 'smoked', 'Rolling tobacco cigarette (hand-rolled)', 'cigarette', 10, 0.12, 50, 190, { strengths: [6, 8, 10, 12], note: 'A 40 g pouch of rolling tobacco gives about 50 cigarettes of 0.8 g; a thin one holds less nicotine, a thick one more. Rolled without a filter, more of it is taken up.' }),
  P('rolled_filter', 'smoked', 'Rolling tobacco cigarette with filter', 'cigarette', 10, 0.1, 50, 215, { strengths: [6, 8, 10, 12], note: 'Pack price here is a 40 g pouch plus papers and filters for about 50 cigarettes.' }),
  P('rolling_g', 'smoked', 'Rolling tobacco, by weight', 'g of tobacco', 13, 0.11, 40, 190, { note: 'For logging by how much of the pouch was used. Rolling tobacco holds about 13 mg of nicotine per gram.' }),
  P('cigarillo', 'smoked', 'Cigarillo', 'cigarillo', 30, 0.06, 10, 60),
  P('cigar', 'smoked', 'Cigar', 'cigar', 120, 0.03, 1, 90, { note: 'Cigar smoke is mostly not inhaled, so far less is taken up than the cigar contains.' }),
  P('pipe', 'smoked', 'Pipe', 'bowl', 30, 0.07, 15, 150),
  P('shisha', 'smoked', 'Shisha / water pipe', 'session', 60, 0.05, 1, 150, { note: 'One session of 45 to 60 minutes. The smoke volume is many times that of a cigarette and carries carbon monoxide from the charcoal.' }),
  P('shisha_free', 'smoked', 'Shisha, tobacco-free herbal', 'session', 0, 0, 1, 150, { note: 'No nicotine, but the charcoal smoke still carries carbon monoxide and tar.' }),
  P('vape', 'vaped', 'E-cigarette, refillable', 'ml of liquid', 12, 0.5, 10, 55, { strengths: [0, 3, 6, 12, 18, 20], note: 'Strength is mg per ml of liquid; 20 mg/ml is the legal maximum in the EU.' }),
  P('pod', 'vaped', 'Pod (prefilled, 2 ml)', 'pod', 40, 0.5, 2, 90, { strengths: [0, 20, 36, 40], note: 'A 2 ml pod at 20 mg/ml holds 40 mg. Log parts of a pod as 0.25 or 0.5.' }),
  P('disposable', 'vaped', 'Disposable vape / e-cigar', 'puff', 0.067, 0.5, 600, 80, { step: 10, note: 'A 2 ml disposable at 20 mg/ml gives about 600 puffs, so one puff is about 0.07 mg.' }),
  P('heated', 'vaped', 'Heated tobacco stick', 'stick', 4.5, 0.2, 20, 65),
  P('snus', 'oral', 'Snus, portion', 'portion', 8, 0.2, 24, 55, { strengths: [4, 6, 8, 11, 14, 17, 22], note: 'A regular 1 g portion holds about 8 mg; strong and extra strong 11 to 22 mg.' }),
  P('snus_mini', 'oral', 'Snus, mini portion', 'portion', 4, 0.2, 20, 50, { strengths: [2, 4, 6] }),
  P('lossnus', 'oral', 'Loose snus (lössnus)', 'pinch', 16, 0.2, 21, 60, { strengths: [12, 16, 24], note: 'A pinch of about 2 g; a 42 g can gives about 21.' }),
  P('pouch', 'oral', 'Nicotine pouch (white snus)', 'pouch', 6, 0.4, 20, 50, { strengths: [1.5, 3, 4, 6, 8, 9, 11, 14, 16, 20], note: 'The can states mg per pouch. Tobacco-free pouches release a larger share of their nicotine than snus does.' }),
  P('chew', 'oral', 'Chewing tobacco', 'piece', 8, 0.2, 20, 60),
  P('gum', 'nrt', 'Nicotine gum', 'gum', 2, 0.5, 105, 260, { strengths: [2, 4] }),
  P('lozenge', 'nrt', 'Nicotine lozenge', 'lozenge', 2, 0.6, 96, 260, { strengths: [1, 1.5, 2, 4] }),
  P('spray', 'nrt', 'Nicotine mouth spray', 'spray', 1, 0.6, 150, 270),
  P('patch', 'nrt', 'Nicotine patch', 'patch', 21, 1, 7, 260, { strengths: [7, 10, 14, 15, 21, 25], note: 'The stated strength is what the patch delivers over 16 or 24 hours.' }),
  P('inhaler', 'nrt', 'Nicotine inhaler', 'cartridge', 15, 0.3, 20, 260, { strengths: [10, 15] }),
]

export interface NicEntry {
  id: string
  t: number
  productId: string
  name: string
  group: NicGroup
  unit: string
  count: number
  /** Nicotine content of one unit, mg. */
  mg: number
  absorb: number
  /** SEK for one unit. */
  cost: number
}
export const nicProduct = (id: string) => NIC_PRODUCTS.find((p) => p.id === id)
export const content = (e: NicEntry) => e.count * e.mg
export const absorbed = (e: NicEntry) => e.count * e.mg * e.absorb
export const spent = (e: NicEntry) => e.count * e.cost
/** Puffs are counted in tens so that one disposable does not dwarf everything else in "uses". */
export const uses = (e: NicEntry) => (e.unit === 'puff' ? e.count / 10 : e.count)
export const plural = (unit: string, n: number) => (n === 1 || /^(ml|g) /.test(unit) ? unit : unit.endsWith('ch') ? unit + 'es' : unit + 's')
