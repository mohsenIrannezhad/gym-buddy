import { useEffect, useMemo, useRef, useState } from 'react'
import { BarChart, DotGrid, LineChart } from './Chart'
import {
  ACTIVITY,
  BUILTIN,
  emptyNutr,
  forGrams,
  loadFood,
  macroKcal,
  MEAL_LABEL,
  MEALS,
  NUTR_KEYS,
  NUTR_LABEL,
  NUTR_UNIT,
  parseLabel,
  r0,
  r1,
  recipeNutr,
  scale,
  searchFoods,
  sum,
  targets,
  ZERO,
  type Food,
  type FoodEntry,
  type FoodHit,
  type Meal,
  type Nutr,
  type NutrKey,
  type Targets,
} from './nutrition'
import { decodeImage, readText, scanLive } from './scan'
import { CAFFEINE_DAY, glasses, RISK_OCCASION, RISK_WEEK } from './drinks'
import { CoffeeView, DrinkList } from './DrinkViews'
import { NicotineCard } from './NicotineViews'
import { ShopLinks } from './ShopLinks'
import { sessionKcal } from './cardio'
import { PersonalDetails, Shell } from './Settings'
import { NumInput } from './shared'
import { uid, useStore, type State } from './store'
import { dayKey, dayTotals } from './Supplements'
import { fromU, toU, unitName } from './units'

const DAY = 864e5
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (t: number) => `${dayKey(t)}T${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}`
const noon = (day: string) => new Date(day + 'T12:00').getTime()
const dayLabel = (day: string) => {
  const d = Math.round((noon(dayKey()) - noon(day)) / DAY)
  const text = new Date(noon(day)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  return d === 0 ? `Today, ${text}` : d === 1 ? `Yesterday, ${text}` : text
}
/** The meal that fits the time of day, for new entries. */
const mealNow = (): Meal => {
  const h = new Date().getHours()
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
}
const entriesOn = (st: Pick<State, 'diary'>, day: string) => st.diary.filter((e) => dayKey(e.t) === day)
const allFoods = (st: Pick<State, 'foods'>) => [...st.foods, ...BUILTIN]
const findFood = (st: Pick<State, 'foods'>, id?: string) => allFoods(st).find((f) => f.id === id)
const matches = (f: Food, q: string) => {
  const text = `${f.name} ${f.brand ?? ''} ${f.barcode ?? ''}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w))
}
const macroLine = (n: Nutr) => `${r0(n.kcal)} kcal · P ${r0(n.protein)} · C ${r0(n.carbs)} · F ${r0(n.fat)}`

/** Food and supplement nutrition of one day together. */
export function dayNutrition(st: State, day: string) {
  const food = sum(entriesOn(st, day).map((e) => e.n))
  const supp = dayTotals(st, day)
  return { food, supp, total: { ...food, kcal: food.kcal + supp.kcal, protein: food.protein + supp.protein } }
}
/** Days that have food entries, oldest first, with their totals. Today is left out because it is usually incomplete. */
function loggedDays(st: State, n: number) {
  const today = dayKey()
  const days = [...new Set(st.diary.map((e) => dayKey(e.t)))].filter((d) => d !== today && noon(d) > Date.now() - n * DAY).sort()
  return days.map((d) => ({ day: d, ...dayNutrition(st, d), entries: entriesOn(st, d) }))
}
/** Body-weight change in kg per week over the last four weeks, by least squares. */
function weightTrend(st: State) {
  const w = st.weights.filter((x) => x.t > Date.now() - 28 * DAY)
  if (w.length < 2 || w[w.length - 1].t - w[0].t < 6 * DAY) return null
  const mx = w.reduce((a, x) => a + x.t, 0) / w.length
  const my = w.reduce((a, x) => a + x.kg, 0) / w.length
  const slope = w.reduce((a, x) => a + (x.t - mx) * (x.kg - my), 0) / w.reduce((a, x) => a + (x.t - mx) ** 2, 0)
  return slope * 7 * DAY
}

interface Advice {
  level: 'warn' | 'info' | 'good'
  title: string
  detail: string
}
function adviseFood(st: State, tg: Targets): Advice[] {
  const out: Advice[] = []
  const days = loggedDays(st, 14).slice(-7)
  const kg = st.bodyKg
  if (tg.basis === 'default')
    out.push({ level: 'info', title: 'Set your targets', detail: 'The targets shown are placeholders. Open Targets and enter your sex, age, height, weight, activity and goal to get numbers calculated for you.' })
  if (days.length < 3) {
    out.push({ level: 'info', title: 'Log a few full days', detail: `Advice needs at least three complete days from the last two weeks; there ${days.length === 1 ? 'is 1' : `are ${days.length}`} so far. Today is not counted until it is over.` })
    return out
  }
  const avg = scale(sum(days.map((d) => d.total)), 1 / days.length)
  const n = days.length
  const pct = (a: number, b: number) => Math.round((a / b) * 100)

  if (avg.protein < tg.protein * 0.85)
    out.push({
      level: 'warn',
      title: `Protein is low: ${r0(avg.protein)} g a day against ${tg.protein} g`,
      detail: `Over your last ${n} logged days you reached ${pct(avg.protein, tg.protein)}% of the target. About ${r0(tg.protein - avg.protein)} g more a day would close it: for example 150 g of chicken or fish (about 35 g), a pot of quark or skyr (about 18 g) or a scoop of protein powder (about 23 g).`,
    })
  else out.push({ level: 'good', title: `Protein is on target: ${r0(avg.protein)} g a day`, detail: `That is ${pct(avg.protein, tg.protein)}% of your ${tg.protein} g target${kg ? `, or ${r1(avg.protein / kg)} g per kg of body weight` : ''}.` })

  const diff = avg.kcal - tg.kcal
  if (Math.abs(diff) <= tg.kcal * 0.08) out.push({ level: 'good', title: `Energy is on target: ${r0(avg.kcal)} kcal a day`, detail: `Within ${Math.abs(r0(diff))} kcal of your ${tg.kcal} kcal target over ${n} days.` })
  else if (diff > 0)
    out.push({
      level: st.profile.goal === 'gain' ? 'info' : 'warn',
      title: `Energy is ${r0(diff)} kcal above target`,
      detail: `You averaged ${r0(avg.kcal)} kcal against ${tg.kcal}.${st.profile.goal === 'lose' ? ' For weight loss that removes most of the planned deficit. Look at the highest-energy items in your log first; drinks, oils, nuts and snacks are the usual places.' : ' A small surplus builds muscle; a large one mostly adds fat.'}`,
    })
  else
    out.push({
      level: st.profile.goal === 'lose' ? 'info' : 'warn',
      title: `Energy is ${r0(-diff)} kcal below target`,
      detail: `You averaged ${r0(avg.kcal)} kcal against ${tg.kcal}.${st.profile.goal === 'gain' ? ' You cannot gain muscle at a good rate without a surplus. Add an extra meal or energy-dense foods such as nuts, oats, olive oil and milk.' : ' A deficit much larger than planned costs training quality and muscle. Check that nothing went unlogged.'}`,
    })

  const trend = weightTrend(st)
  if (trend !== null && kg) {
    const per = `${trend > 0 ? '+' : ''}${r1(toU(trend))} ${unitName()} a week`
    if (st.profile.goal === 'lose' && trend > -0.1)
      out.push({ level: 'warn', title: `Weight is not dropping (${per})`, detail: 'Your goal is to lose weight but the four-week trend is flat. Either intake is higher than logged, or your real energy use is lower than calculated. Lower the target by 150 to 200 kcal and review in two weeks.' })
    else if (st.profile.goal === 'lose' && trend < -kg * 0.01)
      out.push({ level: 'warn', title: `Weight is dropping fast (${per})`, detail: 'Losing more than about 1% of body weight a week raises the risk of losing muscle and strength. Eat 200 to 300 kcal more and keep protein high.' })
    else if (st.profile.goal === 'gain' && trend < 0.05)
      out.push({ level: 'warn', title: `Weight is not rising (${per})`, detail: 'Your goal is to gain but the four-week trend is flat. Raise the target by 150 to 250 kcal and review in two weeks.' })
    else if (st.profile.goal === 'gain' && trend > kg * 0.005)
      out.push({ level: 'info', title: `Weight is rising fast (${per})`, detail: 'More than about 0.5% of body weight a week is mostly fat for a trained person. A smaller surplus builds the same muscle.' })
    else if (st.profile.goal === 'maintain' && Math.abs(trend) > kg * 0.004)
      out.push({ level: 'info', title: `Weight is drifting (${per})`, detail: 'Your goal is to maintain. Adjust the target by about 150 kcal in the opposite direction.' })
    else out.push({ level: 'good', title: `Weight trend matches your goal (${per})`, detail: 'The four-week trend is in the range that fits your goal. Keep going.' })
  } else if (st.profile.goal !== 'maintain')
    out.push({ level: 'info', title: 'Weigh in regularly', detail: 'Two or more weigh-ins a week, in the morning, let the app compare your weight trend with your intake and tell you whether the target needs adjusting.' })

  if ((avg.fibre ?? 0) < tg.fibre * 0.7)
    out.push({ level: 'info', title: `Fibre is low: ${r0(avg.fibre)} g a day against ${tg.fibre} g`, detail: 'Wholegrain bread, oats, beans, lentils, berries and vegetables raise it quickly. Values missing from product labels can make this read lower than it is.' })
  if (kg && avg.fat < kg * 0.6)
    out.push({ level: 'warn', title: `Fat is very low: ${r0(avg.fat)} g a day`, detail: `Below about 0.6 g per kg (${r0(kg * 0.6)} g for you) for long periods can affect hormones and vitamin absorption. Add oily fish, nuts, olive oil or eggs.` })
  if ((avg.satFat ?? 0) * 9 > avg.kcal * 0.11)
    out.push({ level: 'info', title: `Saturated fat is ${pct((avg.satFat ?? 0) * 9, avg.kcal)}% of your energy`, detail: 'Guidelines suggest under 10%. The main sources are butter, cheese, fatty meat, pastries and chocolate.' })
  if ((avg.salt ?? 0) > 6.5) out.push({ level: 'info', title: `Salt averages ${r1(avg.salt)} g a day`, detail: 'Guidelines suggest about 6 g or less. Ready meals, bread, cheese, cured meat and sauces carry most of it.' })

  if ((avg.caffeine ?? 0) > CAFFEINE_DAY)
    out.push({ level: 'warn', title: `Caffeine averages ${r0(avg.caffeine)} mg a day`, detail: `Up to ${CAFFEINE_DAY} mg a day, and 200 mg at once, is the amount the European food safety authority considers of no concern for healthy adults (200 mg a day in pregnancy). More than that tends to cost sleep, which costs recovery.` })
  else if (kg && (avg.caffeine ?? 0) >= 100)
    out.push({ level: 'info', title: `Caffeine averages ${r0(avg.caffeine)} mg a day`, detail: `Within the ${CAFFEINE_DAY} mg guide. For training, 3 to 6 mg per kg (${r0(kg * 3)} to ${r0(kg * 6)} mg for you) about an hour before is the range studied for performance; keep the last cup at least six hours before bed.` })
  const weekG = glasses(st.diary.filter((e) => e.t > Date.now() - 7 * DAY).reduce((a, e) => a + (e.n.alcohol ?? 0), 0))
  const heavy = days.filter((d) => glasses(d.total.alcohol) >= RISK_OCCASION).length
  if (weekG >= RISK_WEEK)
    out.push({ level: 'warn', title: `Alcohol: ${r1(weekG)} standard glasses in the last 7 days`, detail: `Swedish guidance (Socialstyrelsen) counts ${RISK_WEEK} or more standard glasses a week as risky use. Support is free and anonymous at Alkohollinjen, 020-84 44 48.` })
  else if (heavy > 0)
    out.push({ level: 'info', title: `Alcohol: ${RISK_OCCASION} or more glasses on ${heavy === 1 ? 'one day' : `${heavy} days`}`, detail: `${RISK_OCCASION} or more standard glasses on one occasion counts as risky use in Swedish guidance. For training it also means poorer sleep and slower muscle repair for a day or two.` })
  if ((avg.alcohol ?? 0) * 7 > avg.kcal * 0.1)
    out.push({ level: 'info', title: `Alcohol is ${pct((avg.alcohol ?? 0) * 7, avg.kcal)}% of your energy`, detail: `About ${r0((avg.alcohol ?? 0) * 7)} kcal a day comes from alcohol, which carries 7 kcal per gram and no protein. ${st.profile.goal === 'lose' ? 'It is one of the easier places to find a deficit.' : 'It takes room that food could use.'}` })
  const drankAfter = days.filter((d) => glasses(d.total.alcohol) >= 2 && st.sessions.some((s) => dayKey(s.start) === d.day && s.items.length)).length
  if (drankAfter >= 2) out.push({ level: 'info', title: `Alcohol on ${drankAfter} training days`, detail: 'Alcohol in the hours after a workout lowers muscle protein synthesis and sleep quality. If you drink, eating a protein-rich meal first and keeping it to a glass or two limits the effect.' })

  const meal = (m: Meal) => days.map((d) => sum(d.entries.filter((e) => e.meal === m).map((e) => e.n)).protein)
  const breakfasts = meal('breakfast').filter((p) => p > 0)
  if (breakfasts.length >= 3 && breakfasts.reduce((a, b) => a + b, 0) / breakfasts.length < 20)
    out.push({ level: 'info', title: 'Breakfast is light on protein', detail: `It averages ${r0(breakfasts.reduce((a, b) => a + b, 0) / breakfasts.length)} g. Around 25 to 40 g at each of three or four meals uses protein better than one large dinner. Eggs, quark, skyr or a shake are easy ways.` })

  const trainDays = days.filter((d) => st.sessions.some((s) => dayKey(s.start) === d.day && s.items.length))
  const restDays = days.filter((d) => !trainDays.includes(d))
  if (trainDays.length >= 2 && restDays.length >= 2) {
    const t = trainDays.reduce((a, d) => a + d.total.carbs, 0) / trainDays.length
    const r = restDays.reduce((a, d) => a + d.total.carbs, 0) / restDays.length
    if (t < r * 0.9) out.push({ level: 'info', title: 'Fewer carbohydrates on training days', detail: `You average ${r0(t)} g on training days and ${r0(r)} g on rest days. Carbohydrate fuels hard sets, so the reverse usually works better.` })
  }
  const water = days.map((d) => st.water[d.day] ?? 0).filter((x) => x > 0)
  if (water.length >= 3 && water.reduce((a, b) => a + b, 0) / water.length < 1500)
    out.push({ level: 'info', title: `Water averages ${r1(water.reduce((a, b) => a + b, 0) / water.length / 1000)} litres`, detail: 'About 2 to 3 litres a day from drinks suits most people who train, more in heat or long sessions. Pale yellow urine is the simple check.' })
  return out
}

function Meter({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const f = target > 0 ? value / target : 0
  return (
    <div className="meter">
      <div className="row">
        <span className="grow">{label}</span>
        <span className="muted small">
          <strong>{r0(value)}</strong> / {r0(target)} {unit}
        </span>
      </div>
      <div className="track" role="img" aria-label={`${label}: ${r0(value)} of ${r0(target)} ${unit}`}>
        <i className={f > 1.1 ? 'over' : ''} style={{ width: `${Math.min(100, f * 100)}%` }} />
      </div>
    </div>
  )
}

function NutrTable({ n, per100 }: { n: Nutr; per100?: Nutr }) {
  return (
    <table className="facts">
      {per100 && (
        <thead>
          <tr>
            <th />
            <th>this amount</th>
            <th>per 100 g</th>
          </tr>
        </thead>
      )}
      <tbody>
        {NUTR_KEYS.filter((k) => n[k] !== undefined && ((k !== 'caffeine' && k !== 'alcohol') || n[k]! > 0)).map((k) => (
          <tr key={k} className={k === 'sugar' || k === 'satFat' ? 'sub' : ''}>
            <td>{NUTR_LABEL[k]}</td>
            <td>
              {k === 'kcal' || k === 'caffeine' ? r0(n[k]) : r1(n[k])} {NUTR_UNIT(k)}
            </td>
            {per100 && (
              <td>
                {k === 'kcal' ? r0(per100[k]) : r1(per100[k])} {NUTR_UNIT(k)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Search the saved, built-in and online foods and hand back the one chosen. */
function FoodPicker({ onPick, onMissing }: { onPick: (f: Food) => void; onMissing?: (barcode: string) => void }) {
  const { state, set } = useStore()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<FoodHit[] | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const query = q.trim()

  const run = async (what: string, job: () => Promise<void>) => {
    setBusy(what)
    setError('')
    try {
      await job()
    } catch (e) {
      setError(navigator.onLine === false ? 'You are offline. Online search needs an internet connection.' : (e as Error).message || 'Could not reach the product database.')
    }
    setBusy('')
  }
  /** Fetch a product by barcode, keep it in the saved foods, and return it. */
  const fetchCode = (code: string) =>
    run('Loading product…', async () => {
      const have = state.foods.find((f) => f.barcode === code)
      if (have) return onPick(have)
      try {
        const f: Food = { ...(await loadFood(code)), id: uid() }
        if (emptyNutr(f.per100)) throw new Error('The database has this product but without nutrition values. Add them from the pack by photo or by hand.')
        set((s) => ({ ...s, foods: [f, ...s.foods] }))
        onPick(f)
      } catch (e) {
        if (onMissing && /not in the database|without nutrition/.test((e as Error).message)) onMissing(code)
        throw e
      }
    })
  const online = () => (/^\d{8,14}$/.test(query) ? fetchCode(query) : run('Searching online…', async () => setHits(await searchFoods(query))))

  const recent = useMemo(() => {
    const seen = new Set<string>()
    return [...state.diary]
      .reverse()
      .map((e) => e.foodId)
      .filter((id): id is string => !!id && !seen.has(id) && !!seen.add(id))
      .slice(0, 8)
      .flatMap((id) => findFood(state, id) ?? [])
  }, [state])
  const row = (f: Food) => (
    <button className="row link hit" key={f.id} onClick={() => onPick(f)}>
      {f.image ? <img src={f.image} alt="" loading="lazy" /> : <span className="noimg">{f.source === 'recipe' ? '🍲' : ''}</span>}
      <span className="grow">
        {f.fav && '★ '}
        {f.name}
        <span className="muted small block">
          {[f.brand, f.source === 'recipe' ? 'recipe' : f.source === 'builtin' ? 'typical values' : ''].filter(Boolean).join(' · ')}
          {f.brand || f.source === 'recipe' || f.source === 'builtin' ? ' · ' : ''}
          {r0(f.per100.kcal)} kcal, {r0(f.per100.protein)} g protein per 100 g
        </span>
      </span>
    </button>
  )
  const mine = state.foods.filter((f) => matches(f, query))
  const builtin = BUILTIN.filter((f) => matches(f, query))
  const favs = state.foods.filter((f) => f.fav)

  return (
    <>
      <div className="row gap">
        <input
          className="search grow"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setHits(null)
          }}
          onKeyDown={(e) => e.key === 'Enter' && query && online()}
          placeholder="Search foods, brands, or type a barcode"
        />
        <button className="pill big" disabled={!query || !!busy} onClick={online}>
          Online
        </button>
      </div>
      {busy && <p className="muted">{busy}</p>}
      {error && <p className="warn-text">{error}</p>}
      {hits && !busy && (
        <>
          <span className="lab">Online results (Open Food Facts), Sweden first</span>
          {hits.length === 0 && <p className="muted small">Nothing found online. Try fewer words, scan the barcode, or add it from the pack.</p>}
          {hits.length > 0 && (
            <div className="card list flat">
              {hits.map((h) => (
                <button
                  className="row link hit"
                  key={h.code}
                  disabled={!!busy}
                  onClick={() => {
                    const have = state.foods.find((f) => f.barcode === h.code)
                    if (have) return onPick(have)
                    const f: Food = { ...h.food!, id: uid() }
                    set((s) => ({ ...s, foods: [f, ...s.foods] }))
                    onPick(f)
                  }}
                >
                  {h.image ? <img src={h.image} alt="" loading="lazy" /> : <span className="noimg" />}
                  <span className="grow">
                    {h.name}
                    <span className="muted small block">
                      {[h.brand, h.detail, h.sweden ? 'sold in Sweden' : '', `${r0(h.food!.per100.kcal)} kcal, ${r0(h.food!.per100.protein)} g protein per 100 g`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {!query && favs.length > 0 && (
        <>
          <span className="lab">Favourites</span>
          <div className="card list flat">{favs.map(row)}</div>
        </>
      )}
      {!query && recent.length > 0 && (
        <>
          <span className="lab">Recent</span>
          <div className="card list flat">{recent.map(row)}</div>
        </>
      )}
      {mine.length > 0 && (
        <>
          <span className="lab">My foods and recipes</span>
          <div className="card list flat">{mine.slice(0, query ? 30 : 12).map(row)}</div>
        </>
      )}
      {(query || (!recent.length && !mine.length)) && builtin.length > 0 && (
        <>
          <span className="lab">Common foods</span>
          <div className="card list flat">{builtin.slice(0, query ? 30 : 10).map(row)}</div>
        </>
      )}
      {query && !mine.length && !builtin.length && !hits && <p className="muted small">Not in your foods. Tap Online to search the product database.</p>}
      {hits && !busy && <ShopLinks query={query} groups={['grocery', 'pharmacy', 'sport']} />}
    </>
  )
}

/** Choose how much of a food was eaten. */
function Portion({ food, meal: m0, day, onDone }: { food: Food; meal: Meal; day: string; onDone: () => void }) {
  const { set, open } = useStore()
  const [grams, setGrams] = useState(food.servingG ?? 100)
  const [meal, setMeal] = useState(m0)
  const n = forGrams(food, grams)
  const quick: [string, number][] = [
    ...(food.servingG ? ([0.5, 1, 1.5, 2] as const).map((k): [string, number] => [`${k} ${food.servingName ?? 'serving'}${k > 1 ? 's' : ''}`, Math.round(food.servingG! * k)]) : []),
    ...[50, 100, 150, 200, 300].map((g): [string, number] => [`${g} g`, g]),
  ]
  return (
    <>
      <div className="row gap product-head">
        {food.image && <img src={food.image} alt="" />}
        <div className="grow">
          <strong>{food.name}</strong>
          <span className="muted small block">{[food.brand, food.source === 'builtin' ? 'typical values' : food.source === 'recipe' ? 'recipe' : ''].filter(Boolean).join(' · ')}</span>
        </div>
        {food.source !== 'builtin' && (
          <button className="pill" onClick={() => open(food.source === 'recipe' ? { k: 'recipe', id: food.id } : { k: 'foodEdit', id: food.id })}>
            Edit
          </button>
        )}
      </div>
      <div className="row gap fields">
        <label>
          <NumInput decimal value={grams} onChange={(g) => setGrams(Math.max(0, g))} />
          grams
        </label>
        {food.servingG ? (
          <label>
            <NumInput decimal value={r1(grams / food.servingG)} onChange={(k) => setGrams(Math.round(Math.max(0, k) * food.servingG!))} />
            {food.servingName ?? 'serving'}s of {r0(food.servingG)} g
          </label>
        ) : null}
      </div>
      <div className="chips wrap">
        {quick.map(([label, g]) => (
          <button key={label} className={grams === g ? 'chip on' : 'chip'} onClick={() => setGrams(g)}>
            {label}
          </button>
        ))}
      </div>
      <span className="lab">Meal</span>
      <div className="chips wrap">
        {MEALS.map((m) => (
          <button key={m} className={meal === m ? 'chip on' : 'chip'} onClick={() => setMeal(m)}>
            {MEAL_LABEL[m]}
          </button>
        ))}
      </div>
      <NutrTable n={n} per100={food.per100} />
      <button
        className="primary"
        disabled={grams <= 0}
        onClick={() => {
          const t = day === dayKey() ? Date.now() : noon(day)
          set((s) => ({ ...s, diary: [...s.diary, { id: uid(), t, meal, foodId: food.id, name: food.name, grams, n }] }))
          onDone()
        }}
      >
        Add {r0(grams)} g · {r0(n.kcal)} kcal
      </button>
    </>
  )
}

/** Fields for a food's name and per-100 g values. Used for new foods, label photos and editing. */
function FoodForm({ draft, onSave, saveLabel, note }: { draft: Partial<Food>; onSave: (f: Omit<Food, 'id'>) => void; saveLabel: string; note?: string }) {
  const [name, setName] = useState(draft.name ?? '')
  const [brand, setBrand] = useState(draft.brand ?? '')
  const [barcode, setBarcode] = useState(draft.barcode ?? '')
  const [n, setN] = useState<Partial<Nutr>>(draft.per100 ?? {})
  const [servingG, setServingG] = useState(draft.servingG ?? 0)
  const [servingName, setServingName] = useState(draft.servingName ?? 'serving')
  const full: Nutr = { kcal: n.kcal ?? 0, protein: n.protein ?? 0, carbs: n.carbs ?? 0, fat: n.fat ?? 0, fibre: n.fibre, sugar: n.sugar, satFat: n.satFat, salt: n.salt, caffeine: n.caffeine || undefined, alcohol: n.alcohol || undefined }
  const implied = macroKcal(full)
  const off = full.kcal > 0 && implied > 0 && Math.abs(implied - full.kcal) > Math.max(25, full.kcal * 0.2)
  const tooBig = NUTR_KEYS.filter((k) => k !== 'kcal' && k !== 'caffeine' && (n[k] ?? 0) > 100)
  return (
    <>
      {note && <p className="muted small">{note}</p>}
      <div className="row gap fields">
        <label className="wide">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Greek yoghurt 10%" />
          name
        </label>
        <label>
          <input value={brand} onChange={(e) => setBrand(e.target.value)} />
          brand
        </label>
      </div>
      <span className="lab">Per 100 g (or 100 ml)</span>
      <div className="grid2">
        {NUTR_KEYS.map((k: NutrKey) => (
          <label key={k} className="nfield">
            <span>
              {NUTR_LABEL[k]}, {NUTR_UNIT(k)}
            </span>
            <NumInput decimal value={n[k] ?? 0} onChange={(v) => setN((x) => ({ ...x, [k]: Math.max(0, v) }))} />
          </label>
        ))}
      </div>
      {off && (
        <p className="warn-text small">
          These macros add up to about {r0(implied)} kcal, but the energy says {r0(full.kcal)} kcal. Check the numbers against the pack, and that they are per 100 g and not per serving.
        </p>
      )}
      {tooBig.length > 0 && <p className="warn-text small">{tooBig.map((k) => NUTR_LABEL[k].replace('of which ', '')).join(', ')}: more than 100 g per 100 g is not possible. A decimal point was probably missed.</p>}
      <span className="lab">One serving or piece (optional)</span>
      <div className="row gap fields">
        <label>
          <NumInput decimal value={servingG} onChange={(v) => setServingG(Math.max(0, v))} />
          grams
        </label>
        <label>
          <input value={servingName} onChange={(e) => setServingName(e.target.value)} placeholder="slice, scoop, can" />
          called
        </label>
        <label>
          <input value={barcode} inputMode="numeric" onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))} />
          barcode
        </label>
      </div>
      <button
        className="primary"
        disabled={!name.trim() || (!full.kcal && !implied) || tooBig.length > 0}
        onClick={() =>
          onSave({
            ...draft,
            name: name.trim(),
            brand: brand.trim() || undefined,
            barcode: barcode || undefined,
            per100: { ...full, kcal: full.kcal || Math.round(implied) },
            servingG: servingG > 0 ? servingG : undefined,
            servingName: servingG > 0 ? servingName.trim() || 'serving' : undefined,
            source: draft.source ?? 'custom',
            created: draft.created ?? Date.now(),
          })
        }
      >
        {saveLabel}
      </button>
    </>
  )
}

/** Camera view that reports the first barcode it sees, with a photo and a typed fallback. */
function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [typed, setTyped] = useState('')
  const done = useRef(false)
  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    scanLive(video.current!, (code) => {
      if (done.current) return
      done.current = true
      navigator.vibrate?.(60)
      onCode(code)
    })
      .then((s) => (gone ? s() : (stop = s)))
      .catch(() => setError('The camera could not be opened. Allow camera access for this site, or use a photo of the barcode or type the number below.'))
    return () => {
      gone = true
      stop?.()
    }
    // The scanner is started once for the life of this view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <div className="scanbox">
        <video ref={video} playsInline muted />
        <i />
      </div>
      <p className="muted small">Hold the barcode inside the frame. It is read on your phone; only the number is sent to look the product up.</p>
      {error && <p className="warn-text small">{error}</p>}
      <label className="secondary file">
        {busy ? 'Reading the photo…' : 'Use a photo of the barcode'}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="barcode-photo"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setBusy(true)
            const code = await decodeImage(f).catch(() => null)
            setBusy(false)
            if (code) onCode(code)
            else setError('No barcode found in that photo. Try again closer and sharper, or type the number.')
          }}
        />
      </label>
      <div className="row gap">
        <input className="search grow" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} placeholder="Or type the barcode number" />
        <button className="pill big" disabled={typed.length < 8} onClick={() => onCode(typed)}>
          Look up
        </button>
      </div>
    </>
  )
}

/** Photograph a nutrition table, read the numbers from it, and let the user correct them. */
function LabelPhoto({ barcode, onSave }: { barcode?: string; onSave: (f: Omit<Food, 'id'>) => void }) {
  const [progress, setProgress] = useState<[number, string] | null>(null)
  const [error, setError] = useState('')
  const [read, setRead] = useState<{ text: string; n: Partial<Nutr>; found: NutrKey[] } | null>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setError('')
    setProgress([0, 'starting'])
    try {
      const text = await readText(f, (p, status) => setProgress([p, status]))
      setRead({ text, ...parseLabel(text) })
    } catch {
      setError(navigator.onLine === false ? 'The text reader has to be downloaded the first time, and you are offline.' : 'The photo could not be read. Try again, or enter the values by hand.')
    }
    setProgress(null)
  }
  if (read)
    return (
      <>
        <FoodForm
          draft={{ per100: read.n as Nutr, barcode, source: 'photo' }}
          saveLabel="Save product"
          onSave={onSave}
          note={
            read.found.length
              ? `Read from the photo: ${read.found.map((k) => NUTR_LABEL[k].replace('of which ', '')).join(', ')}. Check every number against the pack, and make sure they are the per-100 g column. Fields left at 0 were not found.`
              : 'No values could be read from that photo. Enter them by hand, or take a sharper, straighter photo in good light.'
          }
        />
        <details className="fold">
          <summary>Text read from the photo</summary>
          <pre className="sample">{read.text.trim() || '(nothing)'}</pre>
        </details>
        <button className="ghost wide" onClick={() => setRead(null)}>
          Take another photo
        </button>
      </>
    )
  return (
    <>
      <p className="muted small">
        Photograph the nutrition table on the pack: straight on, filling the frame, in good light, without glare. The numbers are read on your phone and you can correct them
        before saving. English and Swedish labels are read (and most other European languages for the main values). The photo is not uploaded or stored. The first use downloads the text reader and its language data (about 10 MB).
      </p>
      <label className="primary file">
        {progress ? `Reading… ${r0(progress[0] * 100)}%` : 'Take or choose a photo'}
        <input type="file" accept="image/*" capture="environment" className="label-photo" disabled={!!progress} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {progress && <p className="muted small">{progress[1]}</p>}
      {error && <p className="warn-text small">{error}</p>}
    </>
  )
}

type AddView = 'find' | 'scan' | 'photo' | 'new' | 'quick' | 'coffee' | 'drinks' | 'alcohol'
/** Add something to a meal: pick a food, scan it, photograph its label, or type the numbers. */
export function AddFoodSheet({ meal, day, first }: { meal: Meal; day: string; first?: AddView }) {
  const { set, open } = useStore()
  const [view, setView] = useState<AddView>(first ?? 'find')
  const [food, setFood] = useState<Food | null>(null)
  const [missing, setMissing] = useState('')
  const [quick, setQuick] = useState({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0 })
  const save = (f: Omit<Food, 'id'>) => {
    const made: Food = { ...f, id: uid() }
    set((s) => ({ ...s, foods: [made, ...s.foods] }))
    setFood(made)
  }
  const tabs: [AddView, string][] = [
    ['find', 'Search'],
    ['scan', 'Scan barcode'],
    ['photo', 'Photo of label'],
    ['coffee', 'Coffee'],
    ['drinks', 'Drinks'],
    ['alcohol', 'Alcohol'],
    ['new', 'New food'],
    ['quick', 'Quick add'],
  ]
  if (food)
    return (
      <Shell title={`Add to ${MEAL_LABEL[meal].toLowerCase()}`}>
        <button className="ghost small" onClick={() => setFood(null)}>
          ‹ Choose another food
        </button>
        <Portion food={food} meal={meal} day={day} onDone={() => open(null)} />
      </Shell>
    )
  return (
    <Shell title={`Add to ${MEAL_LABEL[meal].toLowerCase()}`}>
      <div className="chips wrap">
        {tabs.map(([v, label]) => (
          <button key={v} className={view === v ? 'chip on' : 'chip'} onClick={() => setView(v)}>
            {label}
          </button>
        ))}
        <button className="chip" onClick={() => open({ k: 'recipe' })}>
          New recipe
        </button>
      </div>
      {missing && view !== 'find' && view !== 'scan' && <p className="muted small">Barcode {missing} is not in the online database yet. Save it here and the next scan finds it in your own foods.</p>}
      {view === 'find' && <FoodPicker onPick={setFood} onMissing={setMissing} />}
      {view === 'find' && missing && (
        <div className="row gap">
          <button className="secondary grow" onClick={() => setView('photo')}>
            Add it by photo
          </button>
          <button className="secondary grow" onClick={() => setView('new')}>
            Add it by hand
          </button>
        </div>
      )}
      {view === 'scan' && <ScanToFood onFood={setFood} onMissing={(code) => (setMissing(code), setView('photo'))} />}
      {view === 'photo' && <LabelPhoto barcode={missing || undefined} onSave={save} />}
      {view === 'new' && <FoodForm draft={{ barcode: missing || undefined }} saveLabel="Save food" onSave={save} note="Copy the per-100 g column from the pack. The food is saved for next time." />}
      {view === 'coffee' && <CoffeeView meal={meal} day={day} onDone={() => open(null)} />}
      {view === 'drinks' && <DrinkList key="soft" alcohol={false} meal={meal} day={day} onDone={() => open(null)} />}
      {view === 'alcohol' && <DrinkList key="alc" alcohol meal={meal} day={day} onDone={() => open(null)} />}
      {view === 'quick' && (
        <>
          <p className="muted small">For a meal out or anything you only know roughly. It goes into the diary without being saved as a food.</p>
          <div className="row gap fields">
            <label className="wide">
              <input value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} placeholder="e.g. Restaurant lunch" />
              what
            </label>
          </div>
          <div className="row gap fields">
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <label key={k}>
                <NumInput decimal value={quick[k]} onChange={(v) => setQuick({ ...quick, [k]: Math.max(0, v) })} />
                {k === 'kcal' ? 'kcal' : `${k}, g`}
              </label>
            ))}
          </div>
          <button
            className="primary"
            disabled={!quick.kcal && !quick.protein && !quick.carbs && !quick.fat}
            onClick={() => {
              const n: Nutr = { kcal: quick.kcal || Math.round(macroKcal({ ...ZERO, ...quick })), protein: quick.protein, carbs: quick.carbs, fat: quick.fat }
              set((s) => ({ ...s, diary: [...s.diary, { id: uid(), t: day === dayKey() ? Date.now() : noon(day), meal, name: quick.name.trim() || 'Quick add', grams: 0, n }] }))
              open(null)
            }}
          >
            Add {r0(quick.kcal || macroKcal({ ...ZERO, ...quick }))} kcal
          </button>
        </>
      )}
    </Shell>
  )
}

/** Scan, then find the product in the saved foods or online. */
function ScanToFood({ onFood, onMissing }: { onFood: (f: Food) => void; onMissing: (code: string) => void }) {
  const { state, set } = useStore()
  const [status, setStatus] = useState('')
  const [round, setRound] = useState(0)
  const lookup = async (code: string) => {
    const have = state.foods.find((f) => f.barcode === code)
    if (have) return onFood(have)
    setStatus(`Looking up ${code}…`)
    try {
      const f: Food = { ...(await loadFood(code)), id: uid() }
      if (emptyNutr(f.per100)) return onMissing(code)
      set((s) => ({ ...s, foods: [f, ...s.foods] }))
      onFood(f)
    } catch (e) {
      if (/not in the database/.test((e as Error).message)) return onMissing(code)
      setStatus(navigator.onLine === false ? 'You are offline. Scanning needs an internet connection for products you have not saved.' : (e as Error).message)
      setRound((r) => r + 1)
    }
  }
  return (
    <>
      <Scanner key={round} onCode={lookup} />
      {status && <p className="muted">{status}</p>}
    </>
  )
}

/** Edit a saved food. */
export function FoodEditSheet({ id }: { id: string }) {
  const { state, set, open } = useStore()
  const f = state.foods.find((x) => x.id === id)
  if (!f) return null
  const used = state.diary.filter((e) => e.foodId === id).length
  return (
    <Shell title="Edit food">
      <div className="row gap">
        <button className={f.fav ? 'pill on' : 'pill'} aria-pressed={!!f.fav} onClick={() => set((s) => ({ ...s, foods: s.foods.map((x) => (x.id === id ? { ...x, fav: !x.fav } : x)) }))}>
          {f.fav ? '★ Favourite' : '☆ Add to favourites'}
        </button>
        <span className="grow muted small right">
          {f.source === 'off' ? 'from Open Food Facts' : f.source === 'photo' ? 'from a label photo' : 'entered by hand'} · logged {used}×
        </span>
      </div>
      <FoodForm
        key={id}
        draft={f}
        saveLabel="Save changes"
        note="Changes apply to future entries. What you already logged keeps the values it had."
        onSave={(next) => {
          set((s) => ({ ...s, foods: s.foods.map((x) => (x.id === id ? { ...next, id, fav: x.fav } : x)) }))
          open({ k: 'foods' })
        }}
      />
      <button
        className="ghost wide"
        onClick={() => {
          if (!confirm(`Delete ${f.name} from your foods? Diary entries stay.`)) return
          set((s) => ({ ...s, foods: s.foods.filter((x) => x.id !== id) }))
          open({ k: 'foods' })
        }}
      >
        Delete food
      </button>
    </Shell>
  )
}

/** Build a dish from several foods; it then behaves like any other food. */
export function RecipeSheet({ id }: { id?: string }) {
  const { state, set, open } = useStore()
  const old = state.foods.find((x) => x.id === id)
  const [name, setName] = useState(old?.name ?? '')
  const [items, setItems] = useState<{ foodId: string; name: string; grams: number; per100: Nutr }[]>(
    () => old?.ingredients?.map((i) => ({ ...i, per100: i.per100 ?? findFood(state, i.foodId)?.per100 ?? { ...ZERO } })) ?? [],
  )
  const [cooked, setCooked] = useState(old?.cookedG ?? 0)
  const [portions, setPortions] = useState(old?.portions ?? 1)
  const [picking, setPicking] = useState(!old)
  const raw = items.reduce((a, i) => a + i.grams, 0)
  const r = recipeNutr(items, cooked)
  const perPortion = scale(r.total, 1 / Math.max(1, portions))
  return (
    <Shell title={old ? 'Edit recipe' : 'New recipe'}>
      <div className="row gap fields">
        <label className="wide">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chicken, rice and broccoli" />
          name of the dish
        </label>
      </div>
      <span className="lab">Ingredients</span>
      {items.length === 0 && <p className="muted small">Add each product or food that goes into the dish, with its weight.</p>}
      {items.map((it, i) => (
        <div className="row gap fields ingredient" key={i}>
          <span className="grow small">
            {it.name}
            <span className="muted small block">{macroLine(scale(it.per100, it.grams / 100))}</span>
          </span>
          <label>
            <NumInput decimal value={it.grams} onChange={(g) => setItems((xs) => xs.map((x, a) => (a === i ? { ...x, grams: Math.max(0, g) } : x)))} />
            grams
          </label>
          <button className="minus" aria-label={`Remove ${it.name}`} onClick={() => setItems((xs) => xs.filter((_, a) => a !== i))}>
            −
          </button>
        </div>
      ))}
      {picking ? (
        <div className="card flat">
          <FoodPicker
            onPick={(f) => {
              setItems((xs) => [...xs, { foodId: f.id, name: f.name, grams: f.servingG ?? 100, per100: f.per100 }])
              setPicking(false)
            }}
          />
          {items.length > 0 && (
            <button className="ghost wide" onClick={() => setPicking(false)}>
              Cancel
            </button>
          )}
        </div>
      ) : (
        <button className="secondary" onClick={() => setPicking(true)}>
          + Add ingredient
        </button>
      )}
      {items.length > 0 && (
        <>
          <span className="lab">Finished dish</span>
          <div className="row gap fields">
            <label>
              <NumInput decimal value={cooked} onChange={(g) => setCooked(Math.max(0, g))} />
              cooked weight, g
            </label>
            <label>
              <NumInput value={portions} onChange={(p) => setPortions(Math.max(1, p))} />
              portions
            </label>
          </div>
          <p className="muted small">
            The ingredients weigh {r0(raw)} g raw. If cooking changed the weight (water boiled off, or absorbed by rice and pasta), weigh the finished dish and enter it;
            leave 0 to use the raw weight. One portion is then {r0(r.weight / Math.max(1, portions))} g.
          </p>
          <table className="facts">
            <thead>
              <tr>
                <th />
                <th>per portion</th>
                <th>per 100 g</th>
              </tr>
            </thead>
            <tbody>
              {(['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const).map((k) => (
                <tr key={k}>
                  <td>{NUTR_LABEL[k]}</td>
                  <td>
                    {k === 'kcal' ? r0(perPortion[k]) : r1(perPortion[k])} {NUTR_UNIT(k)}
                  </td>
                  <td>
                    {k === 'kcal' ? r0(r.per100[k]) : r1(r.per100[k])} {NUTR_UNIT(k)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <button
        className="primary"
        disabled={!name.trim() || items.length === 0 || raw <= 0}
        onClick={() => {
          const food: Food = {
            id: old?.id ?? uid(),
            name: name.trim(),
            per100: r.per100,
            servingG: Math.round(r.weight / Math.max(1, portions)),
            servingName: 'portion',
            source: 'recipe',
            ingredients: items,
            cookedG: cooked > 0 ? cooked : undefined,
            portions,
            fav: old?.fav,
            created: old?.created ?? Date.now(),
          }
          set((s) => ({ ...s, foods: old ? s.foods.map((x) => (x.id === old.id ? food : x)) : [food, ...s.foods] }))
          open({ k: 'foods' })
        }}
      >
        Save recipe
      </button>
      {old && (
        <button
          className="ghost wide"
          onClick={() => {
            if (!confirm(`Delete the recipe ${old.name}? Diary entries stay.`)) return
            set((s) => ({ ...s, foods: s.foods.filter((x) => x.id !== old.id) }))
            open({ k: 'foods' })
          }}
        >
          Delete recipe
        </button>
      )}
    </Shell>
  )
}

/** Everything saved: products, own foods and recipes. */
export function FoodsSheet() {
  const { state, open } = useStore()
  const [q, setQ] = useState('')
  const list = state.foods.filter((f) => matches(f, q.trim()))
  return (
    <Shell title="My foods and recipes">
      <div className="row gap">
        <button className="secondary grow" onClick={() => open({ k: 'recipe' })}>
          + New recipe
        </button>
        <button className="secondary grow" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day: dayKey(), first: 'new' })}>
          + New food
        </button>
      </div>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" />
      {state.foods.length === 0 && <p className="muted">Nothing saved yet. Products you scan, photograph or look up are kept here, together with your own foods and recipes.</p>}
      {list.length > 0 && (
        <div className="card list flat">
          {list.map((f) => (
            <button className="row link hit" key={f.id} onClick={() => open(f.source === 'recipe' ? { k: 'recipe', id: f.id } : { k: 'foodEdit', id: f.id })}>
              {f.image ? <img src={f.image} alt="" loading="lazy" /> : <span className="noimg">{f.source === 'recipe' ? '🍲' : ''}</span>}
              <span className="grow">
                {f.fav && '★ '}
                {f.name}
                <span className="muted small block">
                  {[f.brand, f.source === 'recipe' ? `recipe, ${f.ingredients?.length ?? 0} ingredients` : '', `${macroLine(f.per100)} per 100 g`].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Shell>
  )
}

/** Change or remove one diary entry. */
export function FoodEntrySheet({ id }: { id: string }) {
  const { state, set, open } = useStore()
  const e = state.diary.find((x) => x.id === id)
  if (!e) return null
  const change = (c: Partial<FoodEntry>) => set((s) => ({ ...s, diary: s.diary.map((x) => (x.id === id ? { ...x, ...c } : x)).sort((a, b) => a.t - b.t) }))
  const food = findFood(state, e.foodId)
  return (
    <Shell title={e.name}>
      {e.grams > 0 && (
        <div className="row gap fields">
          <label>
            <NumInput decimal value={e.grams} onChange={(g) => g > 0 && change({ grams: g, ml: e.ml ? g : undefined, n: scale(e.n, g / e.grams) })} />
            {e.ml ? 'ml' : 'grams'}
          </label>
          {food?.servingG ? (
            <label>
              <NumInput decimal value={r1(e.grams / food.servingG)} onChange={(k) => k > 0 && change({ grams: Math.round(k * food.servingG!), n: scale(e.n, (k * food.servingG!) / e.grams) })} />
              {food.servingName ?? 'serving'}s
            </label>
          ) : null}
        </div>
      )}
      <div className="row gap fields">
        <label className="wide">
          <input type="datetime-local" value={stamp(e.t)} onChange={(ev) => ev.target.value && change({ t: new Date(ev.target.value).getTime() })} />
          eaten at
        </label>
      </div>
      <span className="lab">Meal</span>
      <div className="chips wrap">
        {MEALS.map((m) => (
          <button key={m} className={e.meal === m ? 'chip on' : 'chip'} onClick={() => change({ meal: m })}>
            {MEAL_LABEL[m]}
          </button>
        ))}
      </div>
      <NutrTable n={e.n} />
      <span className="lab">Note</span>
      <input className="search" value={e.note ?? ''} onChange={(ev) => change({ note: ev.target.value || undefined })} placeholder="e.g. at work, home-made" />
      <div className="row gap">
        <button className="secondary grow" onClick={() => (set((s) => ({ ...s, diary: [...s.diary, { ...e, id: uid(), t: Date.now(), meal: mealNow() }] })), open(null))}>
          Eat again now
        </button>
        <button className="ghost" onClick={() => (set((s) => ({ ...s, diary: s.diary.filter((x) => x.id !== id) })), open(null))}>
          Delete entry
        </button>
      </div>
    </Shell>
  )
}

/** Profile and goal behind the daily targets. */
export function TargetsSheet() {
  const { state, set } = useStore()
  const p = state.profile
  const setP = (c: Partial<State['profile']>) => set((s) => ({ ...s, profile: { ...s.profile, ...c } }))
  const tg = targets(p, state.bodyKg)
  const calc = targets({ ...p, manual: undefined }, state.bodyKg)
  return (
    <Shell title="Targets">
      <PersonalDetails />
      <h3 className="section">Activity outside the gym</h3>
      <div className="card list flat">
        {ACTIVITY.map(([v, title, sub]) => (
          <button className="row link" key={v} onClick={() => setP({ activity: v })}>
            <span className="grow">
              {title}
              <span className="muted small block">{sub}</span>
            </span>
            {p.activity === v && <span className="accent tick">✓</span>}
          </button>
        ))}
      </div>
      <h3 className="section">Goal</h3>
      <div className="segment">
        {(['lose', 'maintain', 'gain'] as const).map((g) => (
          <button key={g} className={p.goal === g ? 'on' : ''} onClick={() => setP({ goal: g })}>
            {g === 'lose' ? 'Lose fat' : g === 'gain' ? 'Build muscle' : 'Maintain'}
          </button>
        ))}
      </div>
      {calc.basis === 'calculated' ? (
        <p className="muted small">
          Calculated: you burn about {calc.bmr} kcal at rest and {calc.tdee} kcal a day in total (Mifflin-St Jeor formula). For your goal that gives {calc.kcal} kcal, {calc.protein} g
          protein, {calc.carbs} g carbohydrate and {calc.fat} g fat. It is an estimate; the weight trend will show whether it needs adjusting.
        </p>
      ) : (
        <p className="muted small">Fill in sex, age, height and weight to have the targets calculated. Until then placeholder values are used.</p>
      )}
      <div className="row setting">
        <span className="grow">Set the targets by hand</span>
        <div className="segment small">
          <button className={!p.manual ? 'on' : ''} onClick={() => setP({ manual: undefined })}>
            Off
          </button>
          <button className={p.manual ? 'on' : ''} onClick={() => setP({ manual: p.manual ?? { kcal: tg.kcal, protein: tg.protein, carbs: tg.carbs, fat: tg.fat } })}>
            On
          </button>
        </div>
      </div>
      {p.manual && (
        <div className="row gap fields">
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <label key={k}>
              <NumInput value={p.manual![k]} onChange={(v) => setP({ manual: { ...p.manual!, [k]: Math.max(0, v) } })} />
              {k === 'kcal' ? 'kcal' : `${k}, g`}
            </label>
          ))}
        </div>
      )}
    </Shell>
  )
}

const PERIODS: [number, string][] = [
  [7, '7 days'],
  [14, '14 days'],
  [30, '30 days'],
]

export function FoodTab() {
  const { state, set, open } = useStore()
  const [day, setDay] = useState(dayKey())
  const [period, setPeriod] = useState(14)
  const [weight, setWeight] = useState(0)
  const today = dayKey()
  const entries = entriesOn(state, day)
  const { total, supp } = dayNutrition(state, day)
  const tg = targets(state.profile, state.bodyKg)
  const left = tg.kcal - total.kcal
  const water = state.water[day] ?? 0
  const addWater = (ml: number) => set((s) => ({ ...s, water: { ...s.water, [day]: Math.max(0, (s.water[day] ?? 0) + ml) } }))
  const shift = (d: number) => setDay(dayKey(noon(day) + d * DAY))
  const yesterday = dayKey(noon(day) - DAY)
  const copyFrom = entriesOn(state, yesterday)
  const trained = state.sessions.some((s) => dayKey(s.start) === day && s.items.length)
  const suppCaffeine = supp.caffeine
  const caffeine = (total.caffeine ?? 0) + suppCaffeine
  const lateCaffeine = entries.filter((e) => new Date(e.t).getHours() >= 15).reduce((a, e) => a + (e.n.caffeine ?? 0), 0)
  const dayAlcohol = total.alcohol ?? 0
  const dayGlasses = glasses(dayAlcohol)
  const weekGlasses = glasses(state.diary.filter((e) => e.t > noon(day) - 6.5 * DAY && e.t < noon(day) + 0.5 * DAY).reduce((a, e) => a + (e.n.alcohol ?? 0), 0))
  const burned = state.sessions.filter((s) => dayKey(s.start) === day).reduce((n, s) => n + sessionKcal(s, state.bodyKg), 0)

  const series = Array.from({ length: period }, (_, i) => dayKey(Date.now() - (period - 1 - i) * DAY)).map((d) => ({ d, n: dayNutrition(state, d).total }))
  const logged = series.filter((s) => s.n.kcal > 0)
  const avg = logged.length ? scale(sum(logged.map((s) => s.n)), 1 / logged.length) : null
  const short = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`
  const weights = state.weights.slice(-30)
  // Label every bar for a week, fewer for longer periods, so the dates do not collide.
  const every = Math.ceil(period / 7)

  return (
    <>
      <div className="row">
        <h1 className="grow">Food</h1>
        <button className="pill big" onClick={() => open({ k: 'foods' })}>
          My foods
        </button>
        <button className="pill big" onClick={() => open({ k: 'targets' })}>
          Targets
        </button>
        <button className="pill big" onClick={() => open({ k: 'settings' })} aria-label="Settings">
          ⚙
        </button>
      </div>

      <div className="row daynav">
        <button className="pill" onClick={() => shift(-1)} aria-label="Previous day">
          ‹
        </button>
        <button className="grow daylabel" onClick={() => setDay(today)}>
          {dayLabel(day)}
          {trained && <span className="muted small"> · training day</span>}
        </button>
        <button className="pill" onClick={() => shift(1)} disabled={day >= today} aria-label="Next day">
          ›
        </button>
      </div>

      <div className="card">
        <div className="row kcal">
          <div className="grow">
            <strong>{r0(total.kcal)}</strong>
            <span className="muted"> / {tg.kcal} kcal</span>
          </div>
          <span className={left < -tg.kcal * 0.1 ? 'warn-text' : 'muted'}>{left >= 0 ? `${r0(left)} left` : `${r0(-left)} over`}</span>
        </div>
        <div className="track big" role="img" aria-label={`Energy: ${r0(total.kcal)} of ${tg.kcal} kcal`}>
          <i className={total.kcal > tg.kcal * 1.1 ? 'over' : ''} style={{ width: `${Math.min(100, (total.kcal / tg.kcal) * 100)}%` }} />
        </div>
        <Meter label="Protein" value={total.protein} target={tg.protein} unit="g" />
        <Meter label="Carbohydrate" value={total.carbs} target={tg.carbs} unit="g" />
        <Meter label="Fat" value={total.fat} target={tg.fat} unit="g" />
        <Meter label="Fibre" value={total.fibre ?? 0} target={tg.fibre} unit="g" />
        <p className="muted small">
          {(total.sugar ?? 0) > 0 || (total.salt ?? 0) > 0 ? `Sugars ${r0(total.sugar)} g · saturated fat ${r0(total.satFat)} g · salt ${r1(total.salt)} g. ` : ''}
          {supp.protein >= 1 || supp.kcal >= 1 ? `Includes ${r0(supp.protein)} g protein and ${r0(supp.kcal)} kcal from supplements. ` : ''}
          {burned > 0 && `Exercise today used about ${burned} kcal; your activity level already allows for regular training, so it is not added to the target. `}
          {tg.basis === 'default' && 'Targets are placeholders until you fill in Targets.'}
        </p>
      </div>

      {MEALS.map((m) => {
        const list = entries.filter((e) => e.meal === m)
        const n = sum(list.map((e) => e.n))
        return (
          <section className="card meal" key={m}>
            <div className="row">
              <h3 className="grow">
                {MEAL_LABEL[m]}
                {list.length > 0 && <span className="muted small normal"> · {macroLine(n)}</span>}
              </h3>
              <button className="pill" onClick={() => open({ k: 'foodAdd', meal: m, day })} aria-label={`Add to ${MEAL_LABEL[m]}`}>
                + Add
              </button>
            </div>
            {list.map((e) => (
              <button className="row link entry" key={e.id} onClick={() => open({ k: 'foodEntry', id: e.id })}>
                <span className="grow">
                  {e.name}
                  <span className="muted small block">
                    {e.grams > 0 ? `${r0(e.grams)} ${e.ml ? 'ml' : 'g'} · ` : ''}P {r0(e.n.protein)} · C {r0(e.n.carbs)} · F {r0(e.n.fat)}
                    {(e.n.caffeine ?? 0) >= 1 ? ` · ${r0(e.n.caffeine)} mg caffeine` : ''}
                    {(e.n.alcohol ?? 0) > 0 ? ` · ${r1(glasses(e.n.alcohol))} std glass` : ''}
                  </span>
                </span>
                <span className="kc">{r0(e.n.kcal)}</span>
              </button>
            ))}
          </section>
        )
      })}
      <div className="row gap">
        <button className="secondary grow" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day, first: 'scan' })}>
          Scan barcode
        </button>
        <button className="secondary grow" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day, first: 'photo' })}>
          Photo of label
        </button>
      </div>
      {entries.length === 0 && copyFrom.length > 0 && (
        <button
          className="ghost wide"
          onClick={() => set((s) => ({ ...s, diary: [...s.diary, ...copyFrom.map((e) => ({ ...e, id: uid(), t: e.t + DAY }))].sort((a, b) => a.t - b.t) }))}
        >
          Copy the {copyFrom.length} entries from the day before
        </button>
      )}

      <div className="card">
        <div className="row">
          <h3 className="grow">
            Water <span className="muted small normal">· {r1(water / 1000)} l</span>
          </h3>
          <button className="pill" onClick={() => addWater(-250)} disabled={water <= 0} aria-label="Remove 250 ml">
            −
          </button>
          <button className="pill" onClick={() => addWater(250)}>
            + 250 ml
          </button>
          <button className="pill" onClick={() => addWater(500)}>
            + 500 ml
          </button>
        </div>
        <div className="track" role="img" aria-label={`Water: ${water} of 2500 ml`}>
          <i style={{ width: `${Math.min(100, (water / 2500) * 100)}%` }} />
        </div>
      </div>

      <div className="card">
        <div className="row">
          <h3 className="grow">
            Caffeine <span className={caffeine > CAFFEINE_DAY ? 'warn-text small normal' : 'muted small normal'}>· {r0(caffeine)} / {CAFFEINE_DAY} mg</span>
          </h3>
          <button className="pill" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day, first: 'coffee' })}>
            + Coffee
          </button>
          <button className="pill" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day, first: 'drinks' })}>
            + Drink
          </button>
        </div>
        <div className="track" role="img" aria-label={`Caffeine: ${r0(caffeine)} of ${CAFFEINE_DAY} mg`}>
          <i className={caffeine > CAFFEINE_DAY ? 'over' : ''} style={{ width: `${Math.min(100, (caffeine / CAFFEINE_DAY) * 100)}%` }} />
        </div>
        {(lateCaffeine >= 50 || suppCaffeine >= 1) && (
          <p className="muted small">
            {suppCaffeine >= 1 && `Includes ${r0(suppCaffeine)} mg from supplements. `}
            {lateCaffeine >= 50 && `${r0(lateCaffeine)} mg was after 15:00; caffeine takes about five hours to fall by half, so late cups can cost sleep and recovery.`}
          </p>
        )}
      </div>

      <div className="card">
        <div className="row">
          <h3 className="grow">
            Alcohol{' '}
            <span className={weekGlasses >= RISK_WEEK || dayGlasses >= RISK_OCCASION ? 'warn-text small normal' : 'muted small normal'}>
              · {r1(dayGlasses)} glass{dayGlasses === 1 ? '' : 'es'} today · {r1(weekGlasses)} in 7 days
            </span>
          </h3>
          <button className="pill" onClick={() => open({ k: 'foodAdd', meal: mealNow(), day, first: 'alcohol' })}>
            + Alcohol
          </button>
        </div>
        <div className="track" role="img" aria-label={`Alcohol: ${r1(weekGlasses)} of ${RISK_WEEK} standard glasses in 7 days`}>
          <i className={weekGlasses >= RISK_WEEK ? 'over' : ''} style={{ width: `${Math.min(100, (weekGlasses / RISK_WEEK) * 100)}%` }} />
        </div>
        {(dayAlcohol > 0 || weekGlasses > 0) && (
          <p className="muted small">
            {dayAlcohol > 0 && `Today: ${r0(dayAlcohol)} g of alcohol, ${r0(dayAlcohol * 7)} kcal from the alcohol itself. `}
            A standard glass is 12 g of alcohol. The bar fills at {RISK_WEEK} glasses in 7 days, where Swedish guidance counts use as risky, as it does {RISK_OCCASION} or more on one occasion.
          </p>
        )}
      </div>

      <NicotineCard day={day} />

      <h2 className="rule">History</h2>
      <div className="chips">
        {PERIODS.map(([n, label]) => (
          <button key={n} className={period === n ? 'chip on' : 'chip'} onClick={() => setPeriod(n)}>
            {label}
          </button>
        ))}
      </div>
      {!avg && <p className="muted">Nothing logged in this period yet.</p>}
      {avg && (
        <>
          <div className="card">
            <h3>
              Energy <span className="muted small normal">kcal per day, target {tg.kcal}</span>
            </h3>
            <BarChart bars={series.map((s, i) => ({ x: i % every ? '' : short(s.d), v: r0(s.n.kcal), title: dayLabel(s.d) }))} label="Energy eaten per day" unit="kcal" />
          </div>
          <div className="card">
            <h3>
              Protein <span className="muted small normal">g per day, target {tg.protein}</span>
            </h3>
            <BarChart bars={series.map((s, i) => ({ x: i % every ? '' : short(s.d), v: r0(s.n.protein), title: dayLabel(s.d) }))} label="Protein eaten per day" unit="g" />
          </div>
          <table className="facts kv">
            <thead>
              <tr>
                <th />
                <th>average</th>
                <th>target</th>
              </tr>
            </thead>
            <tbody>
              {(['kcal', 'protein', 'carbs', 'fat', 'fibre'] as const).map((k) => (
                <tr key={k}>
                  <td>{NUTR_LABEL[k]}</td>
                  <td>
                    {r0(avg[k])} {NUTR_UNIT(k)}
                  </td>
                  <td>
                    {tg[k]} {NUTR_UNIT(k)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">
            Averages over the {logged.length} of {period} days that have entries. Energy split: protein {r0((avg.protein * 400) / Math.max(1, macroKcal(avg)))}%, carbohydrate{' '}
            {r0((avg.carbs * 400) / Math.max(1, macroKcal(avg)))}%, fat {r0((avg.fat * 900) / Math.max(1, macroKcal(avg)))}%.
          </p>
        </>
      )}
      <div className="card">
        <h3>Days logged</h3>
        <DotGrid days={new Set(state.diary.map((e) => new Date(e.t).toDateString()))} label="Days with food entries, last 14 weeks" />
      </div>

      <h2 className="rule">Body weight</h2>
      <div className="row gap fields">
        <label>
          <NumInput decimal value={weight || r1(toU(state.bodyKg))} onChange={setWeight} />
          {unitName()} today
        </label>
        <button
          className="pill big"
          disabled={!(weight || state.bodyKg)}
          onClick={() => {
            const kg = fromU(weight || toU(state.bodyKg))
            set((s) => ({ ...s, bodyKg: kg, weights: [...s.weights.filter((w) => dayKey(w.t) !== today), { t: Date.now(), kg }] }))
            setWeight(0)
          }}
        >
          Log weight
        </button>
      </div>
      {weights.length >= 2 && (
        <div className="card">
          <LineChart points={weights.map((w) => ({ x: short(dayKey(w.t)), v: r1(toU(w.kg)) }))} unit={unitName()} label="Body weight" />
        </div>
      )}
      {weights.length < 2 && <p className="muted small">Log your weight a few mornings a week. With two weeks of entries the app compares the trend with what you eat.</p>}

      <h2 className="rule">Recommendations</h2>
      {adviseFood(state, tg).map((a) => (
        <div className={'card rec ' + a.level} key={a.title}>
          <h3>{a.title}</h3>
          <p>{a.detail}</p>
        </div>
      ))}
      <p className="muted small">
        General information, not medical or dietetic advice. Product values come from Open Food Facts, your own entries and label photos; common foods use typical values.
      </p>
    </>
  )
}
