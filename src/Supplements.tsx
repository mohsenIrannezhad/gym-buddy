import { useState } from 'react'
import { DotGrid } from './Chart'
import { carrierNutrition, describe, EFFECTS, FORMS, hasTag, HowEditor, relate, type How } from './intake'
import { BRANDS, brandSite, CERTS, loadProduct, mentionedCerts, search, type Hit, type Product } from './products'
import { Shell } from './Settings'
import { NumInput, SwipeRow } from './shared'
import { ShopLinks } from './ShopLinks'
import { uid, useStore, type Dose, type State, type Supplement } from './store'
import { fromU, toU, unitName } from './units'

const WHEN: Record<Supplement['when'], string> = { daily: 'Every day', pre: 'Before training', post: 'After training', bed: 'Before bed' }
const UNITS = ['g', 'mg', 'mcg', 'IU', 'ml', 'serving', 'scoop', 'capsule', 'tablet']

/** Common supplements with a usual amount, for when you do not want to pick a specific product. */
const GENERIC: Omit<Supplement, 'id'>[] = [
  { kind: 'creatine', name: 'Creatine monohydrate', amount: 5, unit: 'g', when: 'daily' },
  { kind: 'protein', name: 'Protein powder', amount: 25, unit: 'g', when: 'post' },
  { kind: 'caffeine', name: 'Caffeine', amount: 200, unit: 'mg', when: 'pre' },
  { kind: 'vitd', name: 'Vitamin D3', amount: 1000, unit: 'IU', when: 'daily' },
  { kind: 'omega3', name: 'Omega-3 (EPA + DHA)', amount: 1, unit: 'g', when: 'daily' },
  { kind: 'magnesium', name: 'Magnesium', amount: 300, unit: 'mg', when: 'bed' },
  { kind: 'bcomplex', name: 'Vitamin B complex', amount: 1, unit: 'tablet', when: 'daily' },
  { kind: 'betaalanine', name: 'Beta-alanine', amount: 3.2, unit: 'g', when: 'daily' },
  { kind: 'citrulline', name: 'Citrulline', amount: 6, unit: 'g', when: 'pre' },
]
/** What a product is, guessed from its name, so the advice applies to branded products too. */
const kindOf = (name: string): [string, Supplement['when']] | undefined =>
  (
    [
      [/creatin/i, 'creatine', 'daily'],
      [/beta[\s-]?alanin/i, 'betaalanine', 'daily'],
      [/citrullin/i, 'citrulline', 'pre'],
      [/caffein|pre[\s-]?workout/i, 'caffeine', 'pre'],
      [/whey|protein|casein|isolate/i, 'protein', 'post'],
      [/vitamin\s?d|\bd3\b/i, 'vitd', 'daily'],
      [/omega|fish oil/i, 'omega3', 'daily'],
      [/magnesium/i, 'magnesium', 'bed'],
      [/b[\s-]?(complex|komplex)|vitamin\s?b\b/i, 'bcomplex', 'daily'],
    ] as [RegExp, string, Supplement['when']][]
  )
    .filter(([re]) => re.test(name))
    .map(([, k, w]): [string, Supplement['when']] => [k, w])[0]

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date | number = new Date()) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}
/** Value for a datetime-local input, in local time. */
const stamp = (t: number) => {
  const x = new Date(t)
  return `${dayKey(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}`
}
const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
const amt = (n: number, unit: string) => `${Math.round(n * 100) / 100} ${unit}${n !== 1 && /^(serving|scoop|capsule|tablet)$/.test(unit) ? 's' : ''}`
const dosesOf = (st: Pick<State, 'doses'>, id: string) => st.doses.filter((d) => d.suppId === id)
/** On how many of the last n days the supplement was logged. */
export const takenIn = (st: Pick<State, 'doses'>, id: string, n: number) => {
  const days = new Set(dosesOf(st, id).map((d) => dayKey(d.t)))
  return Array.from({ length: n }, (_, i) => dayKey(Date.now() - i * 864e5)).filter((k) => days.has(k)).length
}
/** Days since the first logged dose, capped at n; advice about consistency only makes sense after a while. */
const trackedDays = (st: Pick<State, 'doses'>, id: string, n: number) => {
  const first = Math.min(...dosesOf(st, id).map((d) => d.t))
  return Number.isFinite(first) ? Math.min(n, Math.floor((new Date(dayKey()).getTime() - new Date(dayKey(first)).getTime()) / 864e5) + 1) : 0
}
/** How many label servings an amount is, when the unit allows working that out. */
const servings = (s: Supplement, amount: number) => {
  if (!s.product) return undefined
  if (/^(serving|scoop)$/.test(s.unit)) return amount
  if (s.unit === 'g' && s.product.servingG) return amount / s.product.servingG
  return undefined
}
/** Protein, energy and caffeine from the doses logged on one day, for products with label data. */
export function dayTotals(st: State, key: string) {
  const t = { protein: 0, kcal: 0, caffeine: 0 }
  for (const d of st.doses) {
    if (dayKey(d.t) !== key) continue
    const s = st.supplements.find((x) => x.id === d.suppId)
    if (!s) continue
    const mix = carrierNutrition(d.how)
    t.protein += mix.protein
    t.kcal += mix.kcal
    const n = servings(s, d.amount)
    if (n !== undefined) {
      t.protein += n * (s.product!.protein ?? 0)
      t.kcal += n * (s.product!.kcal ?? 0)
      t.caffeine += n * (s.product!.caffeineMg ?? 0)
    } else if (s.kind === 'caffeine' && s.unit === 'mg') t.caffeine += d.amount
    else if (s.kind === 'protein' && s.unit === 'g' && !s.product) t.protein += d.amount * 0.8
  }
  return t
}

interface Advice {
  level: 'warn' | 'info' | 'good'
  title: string
  detail: string
  action?: { label: string; apply: (s: State) => State }
}

function advise(st: State): Advice[] {
  const out: Advice[] = []
  const has = (kind: string) => st.supplements.find((s) => s.kind === kind)
  const add = (kind: string) => {
    const g = GENERIC.find((l) => l.kind === kind)!
    return { label: `Add ${g.name.toLowerCase()}`, apply: (s: State): State => ({ ...s, supplements: [...s.supplements, { ...g, id: uid() }] }) }
  }
  const kg = st.bodyKg
  const round = (n: number, to: number) => Math.round(n / to) * to
  const today = dayTotals(st, dayKey())

  const creatine = has('creatine')
  if (!creatine)
    out.push({
      level: 'info',
      title: 'Consider creatine monohydrate',
      detail:
        'It is the best-researched supplement for strength training: 3 to 5 g a day, every day, at any time. No loading phase or cycling is needed. Expect 1 to 2 kg of water weight in the first weeks.',
      action: add('creatine'),
    })
  else {
    const n = trackedDays(st, creatine.id, 14)
    const took = takenIn(st, creatine.id, 14)
    if (n >= 7 && took / n < 0.8)
      out.push({
        level: 'warn',
        title: 'Take creatine every day',
        detail: `You logged it on ${took} of the last ${n} days. It works by keeping the muscle stores full, so rest days count as much as training days. Timing does not matter.`,
      })
    else if (n >= 7) out.push({ level: 'good', title: 'Creatine is consistent', detail: `Logged on ${took} of the last ${n} days. Keep the daily habit, rest days included.` })
    if (creatine.unit === 'g' && (creatine.amount < 3 || creatine.amount > 10))
      out.push({ level: 'warn', title: 'Creatine amount', detail: `Your default is ${amt(creatine.amount, 'g')}. The researched maintenance dose is 3 to 5 g a day; more is not better.` })
  }

  if (!kg)
    out.push({
      level: 'info',
      title: 'Enter your body weight for protein and caffeine amounts',
      detail: 'Protein and caffeine advice scales with body weight. Add it below and these tips become specific.',
    })
  else {
    const g = round(kg * 1.6, 5)
    out.push({
      level: 'info',
      title: `Protein: about ${g} g a day`,
      detail:
        `Around 1.6 g per kg of body weight a day covers muscle growth for most people; up to ${round(kg * 2.2, 5)} g is reasonable when losing weight. ` +
        (today.protein >= 1 ? `Supplements logged today give about ${Math.round(today.protein)} g of that; the rest has to come from food. ` : 'Count food first. ') +
        'A powder adds nothing beyond convenience, and when you take it matters far less than the daily total.',
    })
  }

  const caffeine = has('caffeine')
  if (today.caffeine > 400)
    out.push({
      level: 'warn',
      title: `Caffeine today: about ${Math.round(today.caffeine)} mg from supplements`,
      detail: 'That is above the 400 mg a day that health authorities consider safe for most adults, before counting coffee, tea or energy drinks.',
    })
  if (caffeine) {
    const hours = st.sessions.slice(-10).map((s) => new Date(s.start).getHours())
    const late = hours.length >= 3 && hours.filter((h) => h >= 16).length > hours.length / 2
    out.push({
      level: late ? 'warn' : 'info',
      title: late ? 'Caffeine: your workouts are late in the day' : 'Caffeine: dose and timing',
      detail:
        `${kg ? `An effective dose is about ${round(kg * 3, 25)} mg (3 mg per kg)` : 'An effective dose is about 3 mg per kg of body weight'}, 30 to 60 minutes before training. Stay under 400 mg a day from all sources. ` +
        (late
          ? 'Most of your recent workouts started after 16:00. Caffeine that late often costs sleep, and sleep does more for progress than the caffeine does. Consider a smaller dose or skipping it on those days.'
          : 'Avoid it within about 8 hours of bedtime.'),
    })
  }

  const beta = has('betaalanine')
  if (beta && beta.when !== 'daily')
    out.push({
      level: 'info',
      title: 'Beta-alanine works by daily use',
      detail: 'Like creatine it builds up over weeks (3 to 6 g a day), so taking it only before training does little. The skin tingling is harmless; split the dose to reduce it.',
      action: { label: 'Set it to every day', apply: (s) => ({ ...s, supplements: s.supplements.map((x) => (x.id === beta.id ? { ...x, when: 'daily' } : x)) }) },
    })
  if (has('vitd'))
    out.push({
      level: 'info',
      title: 'Vitamin D: useful mainly when you are low',
      detail: 'It helps if you get little sun, especially in winter at northern latitudes. A blood test tells you whether you need it. Avoid long-term doses above 4000 IU a day without medical advice.',
    })
  if (has('magnesium'))
    out.push({ level: 'info', title: 'Magnesium', detail: 'Worth it mostly if your diet is low in it. Citrate or glycinate forms are absorbed better than oxide. It will not improve strength on its own.' })
  if (has('citrulline'))
    out.push({ level: 'info', title: 'Citrulline', detail: 'The evidence is modest: 6 to 8 g of citrulline malate about an hour before training may add a rep or two on later sets.' })

  for (const s of st.supplements) {
    if (/bcaa|eaa|glutamin|tribulus|testo|fat ?burn|hmb/i.test(s.name))
      out.push({
        level: 'warn',
        title: `${s.name}: little evidence`,
        detail: 'Studies show no meaningful benefit for strength or muscle growth when you already eat enough protein. You can drop it and save the money.',
        action: { label: `Remove ${s.name}`, apply: (x) => ({ ...x, supplements: x.supplements.filter((y) => y.id !== s.id) }) },
      })
    if (s.product && /proprietary blend/i.test(s.product.facts.map((f) => f.name).join(' ') + (s.product.ingredients ?? '')))
      out.push({
        level: 'warn',
        title: `${s.name}: proprietary blend`,
        detail: 'The label lists a blend without the amount of each ingredient, so you cannot tell whether any of them is at an effective dose. Products that state every amount are a safer choice.',
      })
  }
  // Advice from the way each supplement is taken and from what was noted on the entries.
  const since = Date.now() - 30 * 864e5
  for (const s of st.supplements) {
    const recent = dosesOf(st, s.id).filter((d) => d.t >= since)
    const hows = [s.how, ...recent.map((d) => d.how)].filter((x): x is How => !!x)
    const used = (f: (h: How) => boolean) => hows.some(f)
    const felt = (e: string) => recent.filter((d) => d.effects?.includes(e)).length
    const mineral = /iron|zinc|j(ä|a)rn|ferr/i.test(s.name)
    const fatSoluble = s.kind === 'vitd' || s.kind === 'omega3' || /vitamin\s?[aek]\b|multi/i.test(s.name)

    if (used((h) => h.method === 'dryscoop'))
      out.push({
        level: 'warn',
        title: `${s.name}: avoid dry scooping`,
        detail: 'Swallowing powder dry can be inhaled and cause choking or lung irritation, and with pre-workouts it delivers the caffeine all at once. Mixing it with water works just as well.',
      })
    if (fatSoluble && used((h) => h.meal === 'empty' || h.meal === 'between'))
      out.push({ level: 'info', title: `${s.name}: take it with a meal`, detail: 'It is absorbed with dietary fat, so a meal that contains some fat gives noticeably better uptake than an empty stomach.' })
    if (mineral && used((h) => hasTag(h, 'tannin') || hasTag(h, 'dairy')))
      out.push({
        level: 'warn',
        title: `${s.name}: not with coffee, tea or dairy`,
        detail: 'Tannins in coffee and tea and the calcium in dairy bind iron and zinc and can cut absorption substantially. Take it with water, an hour or two away from them; vitamin C helps iron uptake.',
      })
    if (s.kind === 'creatine' && used((h) => hasTag(h, 'acid') && !!h.extras?.match(/batch|prep|bottle|ahead/i)))
      out.push({ level: 'info', title: 'Creatine: mix it fresh', detail: 'In liquid, and faster in acidic drinks such as juice, creatine slowly breaks down to creatinine. Mixed and drunk the same day is fine; do not prepare bottles days ahead.' })
    if (s.kind === 'creatine' && used((h) => h.method === 'hotdrink' || h.temp === 'hot'))
      out.push({ level: 'good', title: 'Creatine in a hot drink is fine', detail: 'It dissolves better in warm liquid and is stable for the time it takes to drink it. Just do not leave it standing for hours.' })
    if (s.kind === 'protein' && used((h) => h.method === 'baked' || h.method === 'mugcake'))
      out.push({
        level: 'good',
        title: 'Baking with protein powder keeps the protein',
        detail: 'Heat changes the structure of the protein but not its amino acids, so the nutritional value stays. Count the other ingredients too, and divide the batch by the portions you eat.',
      })
    if (s.kind === 'protein' && used((h) => h.temp === 'hot' && h.method !== 'baked'))
      out.push({ level: 'info', title: 'Protein powder in hot liquid', detail: 'Whey clumps above about 70 °C. Stir it into a little cold liquid first, then add the hot drink or porridge off the boil.' })
    if (/probio|lactobac|bifido|vitamin\s?c\b/i.test(s.name) && used((h) => h.temp === 'hot' || h.method === 'baked' || h.method === 'hotdrink'))
      out.push({ level: 'warn', title: `${s.name}: keep it away from heat`, detail: 'Heat destroys live cultures and breaks down vitamin C. Take it cold or at room temperature.' })
    if (s.kind === 'protein' && kg && s.product?.protein && recent.some((d) => (servings(s, d.amount) ?? 0) * s.product!.protein! + carrierNutrition(d.how).protein > Math.max(45, kg * 0.55)))
      out.push({
        level: 'info',
        title: 'Large protein servings',
        detail: `About ${Math.round((kg * 0.4) / 5) * 5} g of protein in one sitting (0.4 g per kg) is enough to stimulate muscle building fully. More is not wasted, but spreading it over three or four meals works at least as well.`,
      })
    if (s.kind === 'protein' && felt('Bloating') + felt('Upset stomach') >= 2)
      out.push({
        level: 'warn',
        title: `${s.name}: stomach trouble noted ${felt('Bloating') + felt('Upset stomach')} times`,
        detail: `${used((h) => hasTag(h, 'dairy')) ? 'You often mix it with dairy; try water or a lactose-free drink first. ' : ''}Whey concentrate contains lactose. A whey isolate, a lactose-free or a plant protein, or a smaller serving usually solves it.`,
      })
    else if (felt('Bloating') + felt('Upset stomach') + felt('Nausea') >= 2)
      out.push({
        level: 'warn',
        title: `${s.name}: stomach trouble noted ${felt('Bloating') + felt('Upset stomach') + felt('Nausea')} times`,
        detail: `${used((h) => h.meal === 'empty') ? 'You have taken it on an empty stomach; t' : 'T'}ake it with a meal, with more water, or split the amount over the day.${s.kind === 'creatine' ? ' With creatine, 3 g instead of 5 g is still effective.' : ''}${s.kind === 'magnesium' ? ' Magnesium oxide and large single doses are the usual cause; glycinate is gentler.' : ''}`,
      })
    if (felt('Tingling') >= 2 && s.kind !== 'betaalanine' && !/beta/i.test(s.product?.ingredients ?? ''))
      out.push({ level: 'info', title: `${s.name}: tingling noted ${felt('Tingling')} times`, detail: 'Tingling usually comes from beta-alanine or niacin. Check the ingredients; it is harmless but a smaller or split dose reduces it.' })
    else if (felt('Tingling') >= 2)
      out.push({ level: 'info', title: `${s.name}: tingling noted ${felt('Tingling')} times`, detail: 'That is the beta-alanine. It is harmless; splitting the daily amount into doses of 1.6 g or less, or a slow-release product, reduces it.' })
    if (felt('Jitters') + felt('Poor sleep') + felt('Headache') >= 2 && (s.kind === 'caffeine' || s.product?.caffeineMg))
      out.push({
        level: 'warn',
        title: `${s.name}: jitters, headache or poor sleep noted ${felt('Jitters') + felt('Poor sleep') + felt('Headache')} times`,
        detail: 'Those are the usual signs of too much caffeine or caffeine too late in the day. Halve the amount, take it earlier, or keep it for the hardest sessions only.',
      })
    const info = packInfo(s, dosesOf(st, s.id))
    if (info && info.left <= 5 && info.used > 0)
      out.push({ level: 'info', title: `${s.name}: about ${Math.round(info.left)} servings left`, detail: 'The pack is nearly empty. Reorder now if you want to avoid a gap, which matters most for creatine and beta-alanine.' })
  }
  const untested = st.supplements.filter((s) => !(s.certs?.length || (s.product && mentionedCerts(s.product).length)))
  if (st.supplements.length && untested.length)
    out.push({
      level: 'info',
      title: 'Third-party testing',
      detail: `${untested.length === st.supplements.length ? 'None of your supplements has' : `${untested.length} of your supplements have no`} independent certificate recorded. Programmes such as Informed Sport, NSF Certified for Sport and the Cologne List test batches for banned substances and contamination, which matters most if you compete in a drug-tested sport. Open a supplement and use the Product tab to check it.`,
    })
  return out
}

/** The product form, guessed from its name and serving size. */
const formOf = (name: string, serving = '') => {
  const t = `${name} ${serving}`.toLowerCase()
  return (
    ['softgel', 'capsule', 'tablet', 'gummy', 'chewable', 'effervescent', 'bar', 'gel'].find((f) => t.includes(f)) ??
    (/caps|kapsl/.test(t) ? 'capsule' : /tabs?\b/.test(t) ? 'tablet' : /ready to drink|rtd|\bml\b/.test(t) ? 'ready-to-drink' : /\d\s?g\b|powder|scoop|whey|creatin/.test(t) ? 'powder' : undefined)
  )
}

/** Find a product by brand and name, or add a generic supplement. */
export function AddSupplementSheet() {
  const { state, set, open } = useStore()
  const [source, setSource] = useState<Product['source']>('off')
  const [brand, setBrand] = useState('')
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [name, setName] = useState('')

  const add = (x: Omit<Supplement, 'id'>) => {
    const id = uid()
    set((s) => ({ ...s, supplements: [...s.supplements, { ...x, id }] }))
    return id
  }
  const run = async (what: string, job: () => Promise<void>) => {
    setBusy(what)
    setError('')
    try {
      await job()
    } catch (e) {
      setError(navigator.onLine === false ? 'You are offline. Product search needs an internet connection.' : (e as Error).message || 'Could not reach the product database.')
    }
    setBusy('')
  }
  const find = (b = brand) => {
    const text = `${b} ${q}`.trim()
    if (!text) return
    // A number of 8 to 14 digits is a barcode: open that product directly.
    if (/^\d{8,14}$/.test(q.trim())) return run('Looking up barcode…', async () => pick({ source: 'off', ref: q.trim() }))
    return run('Searching…', async () => setHits(await search(source, q.trim(), b)))
  }
  const pick = async (h: Pick<Hit, 'source' | 'ref'>) =>
    run('Loading label…', async () => {
      const p = await loadProduct(h)
      const k = kindOf(p.name)
      const id = add({ name: p.name, brand: p.brand, kind: k?.[0], when: k?.[1] ?? 'daily', amount: 1, unit: 'serving', product: p, certs: [], form: formOf(p.name, p.serving) })
      open({ k: 'supp', id, first: 'product' })
    })

  return (
    <Shell title="Add supplement">
      <h3 className="section">Find a product</h3>
      <label className="crow">
        <span className="grow">Brand</span>
        <select
          className="wide"
          value={brand}
          onChange={(e) => {
            const next = e.target.value
            setBrand(next)
            if (next) void run('Searching…', async () => setHits(await search(source, q.trim(), next)))
          }}
        >
          <option value="">Any brand</option>
          {[...BRANDS]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([b]) => (
              <option key={b} value={b}>
                {b === 'Optimum Nutrition' ? 'Optimum Nutrition (ON)' : b}
              </option>
            ))}
        </select>
      </label>
      <div className="row gap">
        <input className="search grow" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && find()} placeholder={brand ? `Product from ${brand}, or a barcode` : 'Brand and product, or a barcode'} />
        <button className="pill big" onClick={() => find()} disabled={!!busy || !`${brand}${q}`.trim()}>
          Search
        </button>
      </div>
      <div className="segment">
        <button
          className={source === 'off' ? 'on' : ''}
          onClick={() => {
            setSource('off')
            setHits(null)
          }}
        >
          Sweden + Open Food Facts
        </button>
        <button
          className={source === 'dsld' ? 'on' : ''}
          onClick={() => {
            setSource('dsld')
            setHits(null)
          }}
        >
          NIH labels (USA)
        </button>
      </div>
      {busy && <p className="muted">{busy}</p>}
      {error && <p className="warn-text">{error}</p>}
      {hits && !busy && hits.length === 0 && <p className="muted">Nothing found{brand ? ` from ${brand}` : ''}. Try fewer words, the other database, or the barcode from the pack.</p>}
      {hits && !busy && `${brand}${q}`.trim() && !/^\d{8,14}$/.test(q.trim()) && (
        <button
          className="secondary"
          onClick={() => {
            const name = q.trim() || brand
            const k = kindOf(name)
            const id = add({ name, brand: brand || undefined, kind: k?.[0], when: k?.[1] ?? 'daily', amount: 1, unit: 'serving' })
            open({ k: 'supp', id })
          }}
        >
          Not in the list? Add “{[brand, q.trim()].filter(Boolean).join(' ')}” by hand
        </button>
      )}
      {hits && !busy && <ShopLinks query={[brand, q.trim()].filter(Boolean).join(' ')} groups={['pharmacy', 'sport']} />}
      {hits && hits.length > 0 && (
        <div className="card list flat">
          {hits.map((h) => (
            <button className="row link hit" key={h.source + h.ref} onClick={() => pick(h)} disabled={!!busy}>
              {h.image ? <img src={h.image} alt="" loading="lazy" /> : <span className="noimg" />}
              <span className="grow">
                {h.name}
                <span className="muted small block">{[h.brand, h.detail].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <p className="muted small">
        Nutrition facts, ingredients and labels are read from public label databases, because an app cannot read brand websites directly. Each product links to its source
        and to the brand’s own site so you can compare with the pack. Searching sends only the search words to that database.
      </p>

      <h3 className="section">Or add without a product</h3>
      <div className="chips wrap">
        {GENERIC.filter((l) => !state.supplements.some((s) => s.kind === l.kind && !s.product)).map((l) => (
          <button className="chip" key={l.kind} onClick={() => (add(l), open(null))}>
            + {l.name}
          </button>
        ))}
      </div>
      <div className="row gap">
        <input className="search grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Something else" />
        <button className="pill big" disabled={!name.trim()} onClick={() => open({ k: 'supp', id: add({ name: name.trim(), amount: 1, unit: 'serving', when: 'daily', kind: kindOf(name)?.[0] }), first: 'settings' })}>
          Add
        </button>
      </div>
    </Shell>
  )
}

function DoseRow({ d, unit, form }: { d: Dose; unit: string; form?: string }) {
  const { state, set } = useStore()
  const [more, setMore] = useState(false)
  const change = (c: Partial<Dose>) => set((s) => ({ ...s, doses: s.doses.map((x) => (x.id === d.id ? { ...x, ...c } : x)).sort((a, b) => a.t - b.t) }))
  const summary = [describe(d.how), relate(d.t, state.sessions), ...(d.effects ?? []), d.note].filter(Boolean).join(' · ')
  return (
    <div className="dose-entry">
    <div className="row gap fields dose">
      <label>
        <NumInput decimal value={d.amount} onChange={(n) => change({ amount: Math.max(0, n) })} />
        {unit}
      </label>
      <label className="wide">
        <input type="datetime-local" value={stamp(d.t)} max={stamp(Date.now() + 864e5)} onChange={(e) => e.target.value && change({ t: new Date(e.target.value).getTime() })} />
        taken at
      </label>
      <button className="minus" onClick={() => set((s) => ({ ...s, doses: s.doses.filter((x) => x.id !== d.id) }))} aria-label="Delete this entry">
        −
      </button>
    </div>
      <button className="dose-more" onClick={() => setMore(!more)} aria-expanded={more}>
        <span className="grow">{summary || 'Add how it was taken, how it felt, a note'}</span>
        <span>{more ? 'Close' : 'Details'}</span>
      </button>
      {more && (
        <div className="dose-detail">
          <HowEditor value={d.how ?? {}} onChange={(how) => change({ how })} form={form} />
          <span className="lab">How it felt</span>
          <div className="chips wrap">
            {EFFECTS.map((e) => {
              const on = d.effects?.includes(e) ?? false
              return (
                <button key={e} className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => change({ effects: on ? d.effects!.filter((x) => x !== e) : [...(d.effects ?? []), e] })}>
                  {e}
                </button>
              )
            })}
          </div>
          <span className="lab">Note</span>
          <input className="search" value={d.note ?? ''} onChange={(e) => change({ note: e.target.value || undefined })} placeholder="Anything worth remembering" />
        </div>
      )}
    </div>
  )
}

/** Longest and current run of consecutive days with at least one entry. */
function streaks(days: Set<string>) {
  let best = 0
  let run = 0
  let current = 0
  const sorted = [...days].sort()
  sorted.forEach((k, i) => {
    run = i > 0 && new Date(k + 'T12:00').getTime() - new Date(sorted[i - 1] + 'T12:00').getTime() < 1.5 * 864e5 ? run + 1 : 1
    best = Math.max(best, run)
  })
  for (let t = Date.now(); days.has(dayKey(t)) || (t > Date.now() - 1 && days.has(dayKey(t - 864e5))); t -= 864e5) if (days.has(dayKey(t))) current++
  return { best, current }
}

/** Numbers drawn from the log of one supplement. */
function Stats({ s, doses }: { s: Supplement; doses: Dose[] }) {
  if (!doses.length) return <p className="muted small">Nothing logged yet.</p>
  const since = Date.now() - 30 * 864e5
  const recent = doses.filter((d) => d.t >= since)
  const days = new Set(doses.map((d) => dayKey(d.t)))
  const { best, current } = streaks(days)
  const minutes = doses.map((d) => new Date(d.t).getHours() * 60 + new Date(d.t).getMinutes()).sort((a, b) => a - b)
  const median = minutes[Math.floor(minutes.length / 2)]
  const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
  const ways = count(doses.map((d) => describe({ method: d.how?.method, carrier: d.how?.carrier })).filter(Boolean))
  const effects = count(recent.flatMap((d) => d.effects ?? []))
  const activeDays = new Set(recent.map((d) => dayKey(d.t))).size
  const rows: [string, string][] = [
    ['Current streak', `${current} day${current === 1 ? '' : 's'}`],
    ['Longest streak', `${best} day${best === 1 ? '' : 's'}`],
    ['Usual time', `${pad(Math.floor(median / 60))}:${pad(median % 60)}`],
    ['Average on days taken, last 30 days', activeDays ? amt(recent.reduce((a, d) => a + d.amount, 0) / activeDays, s.unit) : '–'],
    ['Total logged', amt(doses.reduce((a, d) => a + d.amount, 0), s.unit)],
  ]
  if (ways.length) rows.push(['Most often taken as', `${ways[0][0]} (${ways[0][1]}×)`])
  if (effects.length) rows.push(['Noted in the last 30 days', effects.map(([e, n]) => `${e} ${n}×`).join(', ')])
  return (
    <table className="facts kv">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td>{k}</td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Servings used from the current pack, and what that means for when it runs out. */
function packInfo(s: Supplement, doses: Dose[]) {
  if (!s.pack || s.pack.servings <= 0) return null
  const used = doses.filter((d) => d.t >= s.pack!.opened).reduce((a, d) => a + (servings(s, d.amount) ?? (s.amount > 0 ? d.amount / s.amount : 1)), 0)
  const left = Math.max(0, s.pack.servings - used)
  const days = Math.max(1, (Date.now() - s.pack.opened) / 864e5)
  const perDay = used / days
  return { used, left, perDay, runsOut: perDay > 0 ? Date.now() + (left / perDay) * 864e5 : null, perServing: s.pack.price ? s.pack.price / s.pack.servings : null }
}

function ProductView({ s }: { s: Supplement }) {
  const { set } = useStore()
  const [busy, setBusy] = useState(false)
  const p = s.product
  const change = (c: Partial<Supplement>) => set((st) => ({ ...st, supplements: st.supplements.map((x) => (x.id === s.id ? { ...x, ...c } : x)) }))
  if (!p) return <p className="muted">No product is linked. This is a generic supplement; remove it and use “Find a product” to add a specific brand with its label.</p>
  const mentioned = mentionedCerts(p)
  const site = brandSite(p.brand)
  const both = p.facts.some((f) => f.per100)
  return (
    <>
      <div className="row gap product-head">
        {p.image && <img src={p.image} alt="" />}
        <div className="grow">
          <strong>{p.name}</strong>
          <span className="muted small block">{[p.brand, p.quantity].filter(Boolean).join(' · ')}</span>
          <span className="muted small block">
            {p.serving ? `Serving: ${p.serving}` : 'Serving size not recorded'}
            {p.source === 'off' ? ` · barcode ${p.ref}` : ''}
          </span>
        </div>
      </div>

      <h3 className="section">Nutrition facts</h3>
      {p.facts.length === 0 && <p className="muted small">The database has no nutrition values for this product. Check the pack or the brand’s site.</p>}
      {p.facts.length > 0 && (
        <table className="facts">
          <thead>
            <tr>
              <th />
              <th>per serving</th>
              {both && <th>per 100 g</th>}
            </tr>
          </thead>
          <tbody>
            {p.facts.map((f, i) => (
              <tr key={i} className={/^(of which|· )/.test(f.name) ? 'sub' : ''}>
                <td>{f.name}</td>
                <td>{f.perServing ?? '–'}</td>
                {both && <td>{f.per100 ?? '–'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="section">Ingredients</h3>
      <p className="small">{p.ingredients ?? <span className="muted">Not recorded in the database.</span>}</p>
      {p.directions && (
        <p className="small">
          <strong>Directions on the label:</strong> {p.directions}
        </p>
      )}
      {p.allergens.length > 0 && (
        <p className="small">
          <strong>Allergens:</strong> {p.allergens.join(', ')}
        </p>
      )}

      <h3 className="section">Labels and certificates</h3>
      {p.labels.length > 0 ? (
        <div className="chips wrap">
          {p.labels.map((l) => (
            <span className="chip static" key={l}>
              {l}
            </span>
          ))}
        </div>
      ) : (
        <p className="muted small">The database records no labels for this product.</p>
      )}
      <p className="muted small">
        Independent testing. A certificate applies to specific products and batches, so look the product up on the programme’s own list, then tick it here once you have
        confirmed it.
      </p>
      <div className="card list flat">
        {CERTS.map((c) => {
          const on = s.certs?.includes(c.id) ?? false
          return (
            <div className="row cert" key={c.id}>
              <button
                className={'check small' + (on ? ' on' : '')}
                aria-pressed={on}
                aria-label={`${c.name} confirmed`}
                onClick={() => change({ certs: on ? s.certs!.filter((x) => x !== c.id) : [...(s.certs ?? []), c.id] })}
              >
                ✓
              </button>
              <span className="grow">
                {c.name}
                {mentioned.includes(c.id) && <span className="badge new">on label</span>}
                <span className="muted small block">{c.what}</span>
              </span>
              <a className="pill" href={c.url} target="_blank" rel="noreferrer">
                Check ↗
              </a>
            </div>
          )
        })}
      </div>

      <h3 className="section">Sources</h3>
      <div className="row gap wrap">
        <a className="pill" href={p.url} target="_blank" rel="noreferrer">
          {p.source === 'off' ? 'Open Food Facts page ↗' : p.source === 'se' ? 'Product page at Meds ↗' : 'NIH label page ↗'}
        </a>
        <a className="pill" href={site ?? `https://duckduckgo.com/?q=${encodeURIComponent(`${p.brand} ${p.name} official site`)}`} target="_blank" rel="noreferrer">
          {site ? `${p.brand} website ↗` : 'Find the brand’s page ↗'}
        </a>
        <button
          className="pill"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              change({ product: await loadProduct(p) })
            } catch (e) {
              alert((e as Error).message)
            }
            setBusy(false)
          }}
        >
          {busy ? 'Refreshing…' : 'Refresh label data'}
        </button>
      </div>
      <p className="muted small">
        Label data read on {new Date(p.fetched).toLocaleDateString()} from {p.source === 'off' ? 'Open Food Facts, a community database entered from the pack' : p.source === 'se' ? 'the content table on the Swedish pharmacy Meds’ product page, in Swedish as printed' : 'the NIH Dietary Supplement Label Database'}. Recipes
        change, so the pack in your hand is the final word.
      </p>
    </>
  )
}

/** One supplement: log doses, see the product label, change the defaults. */
export function SupplementSheet({ id, first }: { id: string; first?: 'log' | 'product' | 'settings' }) {
  const { state, set, open } = useStore()
  const [view, setView] = useState(first ?? 'log')
  const [amount, setAmount] = useState<number | null>(null)
  const [when, setWhen] = useState('')
  const [all, setAll] = useState(false)
  const [how, setHow] = useState<How | null>(null)
  const s = state.supplements.find((x) => x.id === id)
  if (!s) return null
  const change = (c: Partial<Supplement>) => set((st) => ({ ...st, supplements: st.supplements.map((x) => (x.id === s.id ? { ...x, ...c } : x)) }))
  const doses = dosesOf(state, s.id).sort((a, b) => b.t - a.t)
  const days = new Set(doses.map((d) => new Date(d.t).toDateString()))
  const a = amount ?? s.amount
  const n = servings(s, a)
  const h = how ?? s.how ?? {}
  const pack = packInfo(s, doses)
  const guessPack = s.product?.servingG && /([\d.,]+)\s*(kg|g)\b/i.exec(s.product.quantity ?? '') ? Math.round((Number(RegExp.$1.replace(',', '.')) * (RegExp.$2.toLowerCase() === 'kg' ? 1000 : 1)) / s.product.servingG) : 30
  const log = () => {
    const t = when ? new Date(when).getTime() : Date.now()
    set((st) => ({ ...st, doses: [...st.doses, { id: uid(), suppId: s.id, t, amount: a, how: Object.keys(h).length ? h : undefined }].sort((x, y) => x.t - y.t) }))
    setWhen('')
    setAmount(null)
    setHow(null)
  }
  const savePreset = (from: How) => (name: string) => change({ presets: [...(s.presets ?? []).filter((p) => p.name !== name), { ...from, name }] })
  return (
    <Shell title={s.name}>
      <div className="segment">
        {(['log', 'product', 'settings'] as const).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
            {v === 'log' ? 'Log' : v === 'product' ? 'Product' : 'Defaults'}
          </button>
        ))}
      </div>

      {view === 'log' && (
        <>
          <h3 className="section">Log a dose</h3>
          <div className="row gap fields dose">
            <label>
              <NumInput decimal value={a} onChange={(x) => setAmount(Math.max(0, x))} />
              {s.unit}
            </label>
            <label className="wide">
              <input type="datetime-local" value={when || stamp(Date.now())} max={stamp(Date.now() + 864e5)} onChange={(e) => setWhen(e.target.value)} />
              day and time
            </label>
          </div>
          <p className="muted small">
            Starts at your default of {amt(s.amount, s.unit)}, now. Change the amount or pick another day and time for this entry only.
            {n !== undefined && s.product?.protein ? ` This amount is about ${Math.round(n * s.product.protein)} g protein.` : ''}
            {n !== undefined && s.product?.caffeineMg ? ` This amount is about ${Math.round(n * s.product.caffeineMg)} mg caffeine.` : ''}
          </p>
          <details className="fold">
            <summary>
              How it is taken<span className="muted small block">{describe(h) || 'Not set. Choose shake, baked, with a meal and more.'}</span>
            </summary>
            <HowEditor value={h} onChange={setHow} form={s.form} presets={s.presets} onSavePreset={savePreset(h)} />
          </details>
          <button className="primary" disabled={a <= 0} onClick={log}>
            Log {amt(a, s.unit)}
          </button>

          {pack && (
            <p className="small">
              Pack: about {Math.round(pack.left)} of {s.pack!.servings} servings left
              {pack.runsOut ? `, enough until around ${new Date(pack.runsOut).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} at your current rate` : ''}.
              {pack.left <= 5 && ' Time to reorder.'}
            </p>
          )}

          <h3 className="section">History</h3>
          <p className="muted small">
            Logged on {takenIn(state, s.id, 30)} of the last 30 days, {doses.length} entries in total. Every entry can be corrected.
          </p>
          <DotGrid days={days} label={`Days on which ${s.name} was logged, last 14 weeks`} />
          <Stats s={s} doses={doses} />
          {(all ? doses : doses.slice(0, 5)).map((d) => (
            <DoseRow key={d.id} d={d} unit={s.unit} form={s.form} />
          ))}
          {doses.length > 5 && !all && (
            <button className="ghost wide" onClick={() => setAll(true)}>
              Show all {doses.length} entries
            </button>
          )}
        </>
      )}

      {view === 'product' && <ProductView s={s} />}

      {view === 'settings' && (
        <>
          <div className="row gap fields">
            <label className="wide">
              <input value={s.name} onChange={(e) => change({ name: e.target.value })} />
              name
            </label>
          </div>
          <div className="row gap fields">
            <label>
              <NumInput decimal value={s.amount} onChange={(x) => change({ amount: Math.max(0, x) })} />
              default amount
            </label>
            <label>
              <select value={s.unit} onChange={(e) => change({ unit: e.target.value })}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              unit
            </label>
            <label>
              <select value={s.when} onChange={(e) => change({ when: e.target.value as Supplement['when'] })}>
                {Object.entries(WHEN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              when
            </label>
          </div>
          <p className="muted small">
            The default amount is what one tap on the tick logs. {s.product?.serving ? `One serving of this product is ${s.product.serving}.` : ''} Changing the default does not
            change entries already logged.
          </p>

          <h3 className="section">Form</h3>
          <div className="chips wrap">
            {FORMS.map((f) => (
              <button key={f} className={s.form === f ? 'chip on' : 'chip'} aria-pressed={s.form === f} onClick={() => change({ form: s.form === f ? undefined : f })}>
                {f}
              </button>
            ))}
          </div>

          <h3 className="section">Usual way of taking it</h3>
          <p className="muted small">Copied to every new entry, where you can change it for that one time.</p>
          <HowEditor value={s.how ?? {}} onChange={(x) => change({ how: x })} form={s.form} presets={s.presets} onSavePreset={savePreset(s.how ?? {})} />
          {(s.presets ?? []).length > 0 && (
            <>
              <span className="lab">Saved ways</span>
              {s.presets!.map((p) => (
                <div className="row" key={p.name}>
                  <span className="grow small">
                    {p.name}
                    <span className="muted small block">{describe(p)}</span>
                  </span>
                  <button className="minus" aria-label={`Delete ${p.name}`} onClick={() => change({ presets: s.presets!.filter((x) => x.name !== p.name) })}>
                    −
                  </button>
                </div>
              ))}
            </>
          )}

          <h3 className="section">Pack</h3>
          {!s.pack && (
            <button className="secondary" onClick={() => change({ pack: { servings: guessPack, opened: Date.now() } })}>
              Track the pack I am using
            </button>
          )}
          {s.pack && (
            <>
              <div className="row gap fields">
                <label>
                  <NumInput value={s.pack.servings} onChange={(x) => change({ pack: { ...s.pack!, servings: Math.max(0, x) } })} />
                  servings in pack
                </label>
                <label>
                  <input type="date" value={dayKey(s.pack.opened)} max={dayKey()} onChange={(e) => e.target.value && change({ pack: { ...s.pack!, opened: new Date(e.target.value + 'T00:00').getTime() } })} />
                  opened
                </label>
                <label>
                  <NumInput decimal value={s.pack.price ?? 0} onChange={(x) => change({ pack: { ...s.pack!, price: x > 0 ? x : undefined } })} />
                  price paid
                </label>
              </div>
              {pack && (
                <p className="muted small">
                  About {Math.round(pack.left)} servings left ({Math.round(pack.used * 10) / 10} used since opening).
                  {pack.runsOut ? ` At your current rate it lasts until around ${new Date(pack.runsOut).toLocaleDateString()}.` : ''}
                  {pack.perServing ? ` Each serving costs ${Math.round(pack.perServing * 100) / 100}${s.product?.protein ? `, or ${Math.round((pack.perServing / s.product.protein) * 1000) / 10} per 10 g of protein` : ''}.` : ''}
                </p>
              )}
              <div className="row gap">
                <button className="secondary grow" onClick={() => change({ pack: { ...s.pack!, opened: Date.now() } })}>
                  Opened a new pack today
                </button>
                <button className="ghost" onClick={() => change({ pack: undefined })}>
                  Stop tracking
                </button>
              </div>
            </>
          )}
          <button
            className="ghost wide"
            onClick={() => {
              if (!confirm(`Remove ${s.name} and its ${doses.length} logged entries?`)) return
              set((st) => ({ ...st, supplements: st.supplements.filter((x) => x.id !== s.id), doses: st.doses.filter((d) => d.suppId !== s.id) }))
              open(null)
            }}
          >
            Remove supplement
          </button>
        </>
      )}
    </Shell>
  )
}

export function SupplementsTab() {
  const { state, set, open } = useStore()
  const today = dayKey()
  const trainedToday = state.sessions.some((s) => dayKey(s.start) === today) || !!state.active
  const week = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() - (6 - i) * 864e5))
  const totals = dayTotals(state, today)
  const [swiped, setSwiped] = useState<string | null>(null)
  const logDefault = (s: Supplement) => set((st) => ({ ...st, doses: [...st.doses, { id: uid(), suppId: s.id, t: Date.now(), amount: s.amount, how: s.how }] }))

  return (
    <>
      <div className="row">
        <h1 className="grow">Supplements</h1>
        <button className="pill big" onClick={() => open({ k: 'settings' })} aria-label="Settings">
          ⚙
        </button>
      </div>

      <h2 className="rule">Today</h2>
      {state.supplements.length === 0 && <p className="muted">Nothing here yet. Add what you take, by brand and product or as a plain supplement, then log each dose.</p>}
      {state.supplements.length > 0 && (
        <div className="card list">
          {state.supplements.map((s) => {
            const mine = dosesOf(state, s.id)
            const now = mine.filter((d) => dayKey(d.t) === today)
            const days = new Set(mine.map((d) => dayKey(d.t)))
            const skip = (s.when === 'pre' || s.when === 'post') && !trainedToday
            return (
              <SwipeRow
                key={s.id}
                open={swiped === s.id}
                onOpen={(o) => setSwiped(o ? s.id : null)}
                action={
                  <button
                    className="st-remove"
                    tabIndex={swiped === s.id ? 0 : -1}
                    onClick={() => {
                      setSwiped(null)
                      if (confirm(`Remove ${s.name}? Its ${mine.length} logged dose${mine.length === 1 ? '' : 's'} will be removed too.`))
                        set((st) => ({ ...st, supplements: st.supplements.filter((x) => x.id !== s.id), doses: st.doses.filter((d) => d.suppId !== s.id) }))
                    }}
                    aria-label={`Remove ${s.name}`}
                  >
                    Remove
                  </button>
                }
              >
              <div className="row supp">
                <button
                  className={'check' + (now.length ? ' on' : '')}
                  onClick={() => (now.length ? open({ k: 'supp', id: s.id }) : logDefault(s))}
                  aria-label={now.length ? `${s.name}: logged today, open to adjust` : `Log ${amt(s.amount, s.unit)} of ${s.name} now`}
                >
                  ✓
                </button>
                <button className="grow supp-name" onClick={() => open({ k: 'supp', id: s.id })}>
                  {s.name}
                  <span className="muted small block">
                    {s.brand ? `${s.brand} · ` : ''}
                    {amt(s.amount, s.unit)} · {WHEN[s.when]}
                    {skip && !now.length && ' · no workout today'}
                  </span>
                  {now.length > 0 && <span className="taken small block">Today: {now.map((d) => [`${amt(d.amount, s.unit)} at ${clock(d.t)}`, describe({ method: d.how?.method, carrier: d.how?.carrier, ml: d.how?.ml }), relate(d.t, state.sessions)].filter(Boolean).join(', ')).join(' · ')}</span>}
                </button>
                {now.length > 0 && (
                  <button className="pill" onClick={() => logDefault(s)} aria-label={`Log another ${amt(s.amount, s.unit)} of ${s.name}`}>
                    +1
                  </button>
                )}
                <span className="week" aria-label={`${takenIn(state, s.id, 7)} of the last 7 days`}>
                  {week.map((k) => (
                    <i key={k} className={days.has(k) ? 'on' : ''} />
                  ))}
                </span>
              </div>
              </SwipeRow>
            )
          })}
        </div>
      )}
      {state.supplements.length > 0 && (
        <p className="muted small">
          Tap the tick to log the default amount now. Tap the name to change the amount, log another day or time, see the label, or correct an entry. The dots are the last
          seven days, today on the right. Swipe a row to the left to remove that supplement.
        </p>
      )}
      {(totals.protein >= 1 || totals.caffeine >= 1) && (
        <p className="small">
          From supplements today: {[totals.protein >= 1 && `${Math.round(totals.protein)} g protein`, totals.kcal >= 1 && `${Math.round(totals.kcal)} kcal`, totals.caffeine >= 1 && `${Math.round(totals.caffeine)} mg caffeine`].filter(Boolean).join(' · ')}
        </p>
      )}
      <button className="secondary" onClick={() => open({ k: 'suppAdd' })}>
        + Add supplement
      </button>

      <h2 className="rule">Recommendations</h2>
      <label className="crow">
        <span className="grow">
          Body weight
          <span className="muted small block">{state.bodyKg ? 'From your personal details; changing it here changes it there too.' : 'Not set yet. Add it here or in Settings; the amounts below then fit you.'}</span>
        </span>
        <NumInput decimal value={Math.round(toU(state.bodyKg) * 10) / 10} onChange={(n) => set((s) => ({ ...s, bodyKg: fromU(Math.max(0, n)) }))} />
        <span className="cunit">{unitName()}</span>
      </label>
      {advise(state).map((a) => (
        <div className={'card rec ' + a.level} key={a.title}>
          <h3>{a.title}</h3>
          <p>{a.detail}</p>
          {a.action && (
            <button className="action" onClick={() => set(a.action!.apply)}>
              {a.action.label}
            </button>
          )}
        </div>
      ))}
      <p className="muted small">
        General information based on published sports-nutrition research, not medical advice. Check with a doctor or pharmacist before starting a supplement if you take
        medication, have a medical condition or are pregnant.
      </p>
    </>
  )
}
