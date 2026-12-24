import { useState, type ReactNode } from 'react'
import {
  ALCOHOL_GROUPS,
  BASE_LABEL,
  buildFrom,
  CAF,
  coffeeNutr,
  COFFEES,
  drinkNutr,
  DRINKS,
  glasses,
  GROUP_NAME,
  MILKS,
  sizesOf,
  SOFT_GROUPS,
  type Base,
  type CoffeeBuild,
  type Drink,
  type Group,
} from './drinks'
import { MEAL_LABEL, MEALS, NUTR_KEYS, NUTR_LABEL, NUTR_UNIT, r0, r1, scale, type Food, type Meal, type Nutr } from './nutrition'
import { NumInput } from './shared'
import { ShopLinks } from './ShopLinks'
import { uid, useStore } from './store'
import { dayKey } from './Supplements'

const noon = (day: string) => new Date(day + 'T12:00').getTime()
const show = (k: (typeof NUTR_KEYS)[number], v: number | undefined) => (k === 'kcal' || k === 'caffeine' ? r0(v) : r1(v))

function Row({ label, sub, unit, children }: { label: string; sub?: string; unit?: string; children: ReactNode }) {
  return (
    <label className="crow">
      <span className="grow">
        {label}
        {sub && <span className="muted small block">{sub}</span>}
      </span>
      {children}
      {unit !== undefined && <span className="cunit">{unit}</span>}
    </label>
  )
}
function Chips<T extends string | number>({ options, value, onPick }: { options: [string, T][]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="chips wrap">
      {options.map(([label, v]) => (
        <button key={label} className={value === v ? 'chip on' : 'chip'} onClick={() => onPick(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

/** The last step for every drink: name, how many, adjustable values, and the button that logs it. */
function Finish({ name: name0, n: one, ml: oneMl, meal: m0, day, onDone, children }: { name: string; n: Nutr; ml: number; meal: Meal; day: string; onDone: () => void; children?: ReactNode }) {
  const { set } = useStore()
  const [name, setName] = useState('')
  const [count, setCount] = useState(1)
  const [over, setOver] = useState<Partial<Nutr>>({})
  const [meal, setMeal] = useState(m0)
  const [keep, setKeep] = useState(false)
  // Hand-made changes belong to one amount of one drink; a different base starts clean.
  const sig = [oneMl, one.kcal, one.protein, one.caffeine, one.alcohol].join('|')
  const [seen, setSeen] = useState(sig)
  if (sig !== seen) {
    setSeen(sig)
    setOver({})
  }
  const base = scale(one, count)
  const n: Nutr = { ...base, ...over }
  const ml = Math.round(oneMl * count)
  const title = name.trim() || name0
  return (
    <>
      <Row label="How many" sub={`${oneMl} ml each`}>
        <NumInput decimal value={count} onChange={(v) => (setCount(Math.max(0, v)), setOver({}))} />
        <span className="cunit">×</span>
      </Row>
      {children}
      <table className="facts">
        <tbody>
          {NUTR_KEYS.filter((k) => (n[k] ?? 0) > 0 || k === 'kcal' || k === 'protein' || k === 'carbs' || k === 'fat').map((k) => (
            <tr key={k} className={k === 'sugar' || k === 'satFat' ? 'sub' : ''}>
              <td>{NUTR_LABEL[k]}</td>
              <td>
                {show(k, n[k])} {NUTR_UNIT(k)}
                {over[k] !== undefined && ' (changed)'}
              </td>
            </tr>
          ))}
          {(n.alcohol ?? 0) > 0 && (
            <tr>
              <td>Standard glasses (12 g)</td>
              <td>{r1(glasses(n.alcohol))}</td>
            </tr>
          )}
        </tbody>
      </table>
      <details className="fold">
        <summary>Adjust or add nutrients</summary>
        <p className="muted small">The numbers are typical values. Change any of them to match the pack or the menu, for the whole amount of {ml} ml.</p>
        <Row label="Name">
          <input className="longtext" value={name} onChange={(e) => setName(e.target.value)} placeholder={name0} />
        </Row>
        <div className="grid2">
          {NUTR_KEYS.map((k) => (
            <label key={k} className="nfield">
              <span>
                {NUTR_LABEL[k]}, {NUTR_UNIT(k)}
              </span>
              <NumInput decimal value={k === 'kcal' || k === 'caffeine' ? r0(n[k]) : r1(n[k])} onChange={(v) => setOver((o) => ({ ...o, [k]: Math.max(0, v) }))} />
            </label>
          ))}
        </div>
        {Object.keys(over).length > 0 && (
          <button className="ghost small" onClick={() => setOver({})}>
            Back to the typical values
          </button>
        )}
        <label className="row gap check">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          <span>Also save it in My foods, to find it by search next time</span>
        </label>
      </details>
      <span className="lab">Meal</span>
      <div className="chips wrap">
        {MEALS.map((m) => (
          <button key={m} className={meal === m ? 'chip on' : 'chip'} onClick={() => setMeal(m)}>
            {MEAL_LABEL[m]}
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={count <= 0 || ml <= 0}
        onClick={() => {
          const t = day === dayKey() ? Date.now() : noon(day)
          const food: Food | null = keep ? { id: uid(), name: title, per100: scale(n, 100 / ml), servingG: oneMl, servingName: 'drink', source: 'custom', created: Date.now() } : null
          set((s) => ({ ...s, foods: food ? [food, ...s.foods] : s.foods, diary: [...s.diary, { id: uid(), t, meal, foodId: food?.id, name: title, grams: ml, ml, n }] }))
          onDone()
        }}
      >
        Add {ml} ml · {r0(n.kcal)} kcal
        {(n.caffeine ?? 0) >= 1 ? ` · ${r0(n.caffeine)} mg caffeine` : ''}
      </button>
    </>
  )
}

/** Coffee built from its parts: the coffee, the milk, and what goes in it. */
export function CoffeeView({ meal, day, onDone }: { meal: Meal; day: string; onDone: () => void }) {
  const { state } = useStore()
  const [id, setId] = useState('cappuccino')
  const [b, setB] = useState<CoffeeBuild>(() => buildFrom(COFFEES.find((c) => c.id === 'cappuccino')!, 'mellan'))
  const coffee = COFFEES.find((c) => c.id === id)!
  const change = (c: Partial<CoffeeBuild>) => setB((x) => ({ ...x, ...c }))
  const pick = (cid: string) => {
    setId(cid)
    setB((x) => ({ ...buildFrom(COFFEES.find((c) => c.id === cid)!, x.milk), decaf: x.decaf, powderG: x.powderG }))
  }
  const { n, ml } = coffeeNutr(b)
  const milk = MILKS.find((m) => m.id === b.milk)!
  const name = `${coffee.name}${b.decaf ? ', decaf' : ''}${b.milkMl > 0 && coffee.id !== 'irish' ? `, ${milk.name.replace(/ \(.*/, '').toLowerCase()}` : ''}${b.powderG > 0 ? ' + milk powder' : ''}`
  const num = (k: keyof CoffeeBuild) => <NumInput decimal value={b[k] as number} onChange={(v) => change({ [k]: Math.max(0, v) })} />
  return (
    <>
      <Row label="Coffee">
        <select className="widesel" value={id} onChange={(e) => pick(e.target.value)}>
          {COFFEES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Row>
      {coffee.note && <p className="muted small">{coffee.note}</p>}
      <Row label="Made from" sub={b.base === 'shot' ? `about ${CAF.shot} mg caffeine a shot` : `about ${CAF[b.base]} mg caffeine per 100 ml`}>
        <select value={b.base} onChange={(e) => change({ base: e.target.value as Base, shots: e.target.value === 'shot' ? b.shots || 1 : 0, coffeeMl: e.target.value === 'shot' ? 0 : b.coffeeMl || 200 })}>
          {(Object.keys(BASE_LABEL) as Base[]).map((k) => (
            <option key={k} value={k}>
              {BASE_LABEL[k]}
            </option>
          ))}
        </select>
      </Row>
      {b.base === 'shot' ? (
        <Row label="Espresso shots" unit="×">
          {num('shots')}
        </Row>
      ) : (
        <Row label="Coffee" unit="ml">
          {num('coffeeMl')}
        </Row>
      )}
      <Row label="Decaf">
        <input type="checkbox" checked={b.decaf} onChange={(e) => change({ decaf: e.target.checked })} />
      </Row>
      <Row label="Milk" sub={`${milk.kcal} kcal, ${milk.protein} g protein per 100 ml`}>
        <select className="widesel" value={b.milk} onChange={(e) => change({ milk: e.target.value })}>
          {MILKS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Milk amount" unit="ml">
        {num('milkMl')}
      </Row>
      <Chips
        options={[
          ['none', 0],
          ['splash', 15],
          ['30', 30],
          ['60', 60],
          ['120', 120],
          ['200', 200],
          ['240', 240],
        ]}
        value={b.milkMl}
        onPick={(v) => change({ milkMl: v })}
      />
      <Row label="Skimmed milk powder" sub="about 35% protein: 10 g adds 3.5 g" unit="g">
        {num('powderG')}
      </Row>
      <Chips
        options={[
          ['none', 0],
          ['5 g', 5],
          ['10 g', 10],
          ['15 g', 15],
          ['20 g', 20],
          ['30 g', 30],
        ]}
        value={b.powderG}
        onPick={(v) => change({ powderG: v })}
      />
      <details className="fold">
        <summary>More: protein powder, sugar, syrup, water</summary>
        <Row label="Protein powder (whey)" sub="about 78% protein" unit="g">
          {num('wheyG')}
        </Row>
        <Row label="Sugar" sub="teaspoons or cubes, 4 g each" unit="tsp">
          {num('sugarTsp')}
        </Row>
        <Row label="Flavoured syrup" sub="pumps, about 6 g sugar each" unit="×">
          {num('syrupPumps')}
        </Row>
        <Row label="Chocolate sauce or cocoa mix" unit="g">
          {num('cocoaG')}
        </Row>
        <Row label="Spirit, 40%" unit="ml">
          {num('spiritMl')}
        </Row>
        <Row label="Water or ice" sub="only changes the volume" unit="ml">
          {num('waterMl')}
        </Row>
      </details>
      <Finish key={id} name={name} n={n} ml={Math.max(1, ml)} meal={meal} day={day} onDone={onDone} />
      <p className="muted small">
        Caffeine in coffee varies with the beans and how it is brewed; a cup of filter coffee can hold anything from 60 to 140 mg. {state.bodyKg > 0 && `For you, 3 mg per kg before training would be about ${r0(state.bodyKg * 3)} mg.`}
      </p>
    </>
  )
}

/** Ready-made drinks from the list: soft, energy, juice and so on, or alcohol. */
export function DrinkList({ alcohol, meal, day, onDone }: { alcohol: boolean; meal: Meal; day: string; onDone: () => void }) {
  const groups = alcohol ? ALCOHOL_GROUPS : SOFT_GROUPS
  const [group, setGroup] = useState<Group | 'all'>('all')
  const [q, setQ] = useState('')
  const [d, setD] = useState<Drink | null>(null)
  const [ml, setMl] = useState(0)
  const [abv, setAbv] = useState(0)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = DRINKS.filter((x) => groups.includes(x.group) && (group === 'all' || x.group === group) && words.every((w) => `${x.name} ${GROUP_NAME[x.group]}`.toLowerCase().includes(w)))

  if (d) {
    const n = drinkNutr(d, ml, alcohol ? abv : 0)
    return (
      <>
        <button className="ghost small" onClick={() => setD(null)}>
          ‹ Choose another drink
        </button>
        <div className="product-head">
          <strong>{d.name}</strong>
          <span className="muted small block">{GROUP_NAME[d.group]} · typical values</span>
        </div>
        <Row label="Amount" unit="ml">
          <NumInput decimal value={ml} onChange={(v) => setMl(Math.max(0, v))} />
        </Row>
        <Chips options={sizesOf(d.group).map(([label, v]): [string, number] => [`${label} ${v >= 1000 ? `${v / 1000} l` : `${v} ml`}`, v])} value={ml} onPick={setMl} />
        {alcohol && (
          <Row label="Strength" sub="percent alcohol by volume, as on the bottle" unit="%">
            <NumInput decimal value={abv} onChange={(v) => setAbv(Math.min(96, Math.max(0, v)))} />
          </Row>
        )}
        <Finish key={d.id} name={alcohol && abv !== d.abv ? d.name.replace(/\s*[\d.]+%$/, '') + ` ${abv}%` : d.name} n={n} ml={Math.max(1, ml)} meal={meal} day={day} onDone={onDone} />
        {alcohol && (
          <p className="muted small">
            Alcohol in grams is volume × strength × 0.789. Energy is 7 kcal per gram of alcohol plus the sugar left in the drink. One Swedish standard glass is 12 g.
          </p>
        )}
        <ShopLinks query={d.name.replace(/\s*[\d.]+%$/, '').replace(/ \(.*\)/, '')} groups={alcohol ? ['alcohol'] : ['grocery']} />
      </>
    )
  }
  return (
    <>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={alcohol ? 'Search beer, wine, spirits, cocktails' : 'Search soda, energy drink, juice, tea'} />
      <div className="chips wrap">
        <button className={group === 'all' ? 'chip on' : 'chip'} onClick={() => setGroup('all')}>
          All
        </button>
        {groups.map((g) => (
          <button key={g} className={group === g ? 'chip on' : 'chip'} onClick={() => setGroup(g)}>
            {GROUP_NAME[g].replace(/ and .*|,.*/, '')}
          </button>
        ))}
      </div>
      {groups
        .filter((g) => list.some((x) => x.group === g))
        .map((g) => (
          <div key={g}>
            <span className="lab">{GROUP_NAME[g]}</span>
            <div className="card list flat">
              {list
                .filter((x) => x.group === g)
                .map((x) => {
                  const n = drinkNutr(x, x.ml)
                  return (
                    <button
                      className="row link"
                      key={x.id}
                      onClick={() => {
                        setD(x)
                        setMl(x.ml)
                        setAbv(x.abv ?? 0)
                      }}
                    >
                      <span className="grow">
                        {x.name}
                        <span className="muted small block">
                          {x.ml} ml · {r0(n.kcal)} kcal
                          {(n.sugar ?? 0) >= 0.5 ? ` · ${r0(n.sugar)} g sugar` : ''}
                          {(n.caffeine ?? 0) >= 1 ? ` · ${r0(n.caffeine)} mg caffeine` : ''}
                          {(n.alcohol ?? 0) > 0 ? ` · ${r1(glasses(n.alcohol))} std glass` : ''}
                        </span>
                      </span>
                    </button>
                  )
                })}
            </div>
          </div>
        ))}
      {list.length === 0 && <p className="muted small">Not in the list. Use Search for the product database, scan the barcode, or pick the closest drink and adjust its values.</p>}
      <ShopLinks query={q} groups={alcohol ? ['alcohol'] : ['grocery']} />
      <p className="muted small">
        Typical values per serving; branded drinks follow their Swedish labels where the product database had them. Recipes change, so check the can and adjust. For an exact product, use Search or Scan barcode.
      </p>
    </>
  )
}
