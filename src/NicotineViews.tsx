import { useState } from 'react'
import { BarChart } from './Chart'
import { absorbed, content, NIC_GROUP, NIC_PRODUCTS, nicProduct, plural, spent, uses, type NicEntry, type NicGroup, type NicProduct } from './nicotine'
import { r0, r1 } from './nutrition'
import { Shell } from './Settings'
import { NumInput } from './shared'
import { ShopLinks } from './ShopLinks'
import { uid, useStore, type State } from './store'
import { dayKey } from './Supplements'

const DAY = 864e5
const noon = (day: string) => new Date(day + 'T12:00').getTime()
const on = (st: Pick<State, 'nicotine'>, day: string) => st.nicotine.filter((e) => dayKey(e.t) === day)
const total = (list: NicEntry[]) => ({ uses: list.reduce((a, e) => a + uses(e), 0), content: list.reduce((a, e) => a + content(e), 0), absorbed: list.reduce((a, e) => a + absorbed(e), 0), cost: list.reduce((a, e) => a + spent(e), 0) })
const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
const ago = (ms: number) => {
  const h = ms / 36e5
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${r0(h)} h` : `${r0(h / 24)} days`
}
/** Products used most recently, newest first, each with the strength and price last logged. */
const recentProducts = (st: Pick<State, 'nicotine'>) => {
  const seen = new Set<string>()
  return [...st.nicotine].reverse().filter((e) => !seen.has(e.productId + e.mg) && !!seen.add(e.productId + e.mg))
}
const again = (e: NicEntry, count: number, t: number): NicEntry => ({ ...e, id: uid(), t, count })

/** The card on the Food tab: today's count and one-tap buttons for the usual products. */
export function NicotineCard({ day }: { day: string }) {
  const { state, set, open } = useStore()
  const today = total(on(state, day))
  const usual = recentProducts(state).slice(0, 3)
  const t = () => (day === dayKey() ? Date.now() : noon(day))
  const over = state.nicLimit > 0 && today.uses > state.nicLimit
  return (
    <div className="card">
      <div className="row">
        <h3 className="grow">
          Nicotine{' '}
          <span className={over ? 'warn-text small normal' : 'muted small normal'}>
            {state.nicotine.length === 0 ? '· smoking, vapes, snus, pouches' : `· ${r1(today.uses)}${state.nicLimit > 0 ? ` / ${state.nicLimit}` : ''} today${today.absorbed >= 0.5 ? ` · about ${r0(today.absorbed)} mg` : ''}`}
          </span>
        </h3>
        <button className="pill" onClick={() => open({ k: 'nicotine', day })}>
          {state.nicotine.length === 0 ? 'Track' : 'Add / history'}
        </button>
      </div>
      {usual.length > 0 && (
        <div className="chips wrap">
          {usual.map((e) => {
            const step = nicProduct(e.productId)?.step ?? 1
            return (
              <button key={e.productId + e.mg} className="chip" onClick={() => set((s) => ({ ...s, nicotine: [...s.nicotine, again(e, step, t())].sort((a, b) => a.t - b.t) }))}>
                + {step} {plural(e.unit, step)}
                {e.productId === 'cigarette' ? '' : ` · ${e.name.replace(/ \(.*| \/.*|,.*/, '')}`}
              </button>
            )
          })}
        </div>
      )}
      {state.nicLimit > 0 && (
        <div className="track" role="img" aria-label={`Nicotine uses: ${r1(today.uses)} of ${state.nicLimit}`}>
          <i className={over ? 'over' : ''} style={{ width: `${Math.min(100, (today.uses / state.nicLimit) * 100)}%` }} />
        </div>
      )}
    </div>
  )
}

const PERIODS: [number, string][] = [
  [7, '7 days'],
  [30, '30 days'],
  [90, '90 days'],
]

export function NicotineSheet({ day }: { day: string }) {
  const { state, set } = useStore()
  const last = state.nicotine[state.nicotine.length - 1]
  const [group, setGroup] = useState<NicGroup>(last?.group ?? 'smoked')
  const [pid, setPid] = useState(last?.productId ?? 'cigarette')
  const prod: NicProduct = nicProduct(pid) ?? NIC_PRODUCTS[0]
  /** Strength and price the user last logged for this product, else the typical ones. */
  const prev = (id: string) => [...state.nicotine].reverse().find((e) => e.productId === id)
  const start = (p: NicProduct) => ({ mg: prev(p.id)?.mg ?? p.mg, count: p.step ?? 1, price: prev(p.id) ? Math.round(prev(p.id)!.cost * p.pack * 100) / 100 : p.price, pack: p.pack })
  const [f, setF] = useState(() => start(prod))
  const [period, setPeriod] = useState(30)
  const choose = (p: NicProduct) => {
    setPid(p.id)
    setF(start(p))
  }
  const list = on(state, day)
  const today = total(list)
  const t = () => (day === dayKey() ? Date.now() : noon(day))
  const add = () =>
    set((s) => ({
      ...s,
      nicotine: [...s.nicotine, { id: uid(), t: t(), productId: prod.id, name: prod.name, group: prod.group, unit: prod.unit, count: f.count, mg: f.mg, absorb: prod.absorb, cost: f.pack > 0 ? f.price / f.pack : 0 }].sort((a, b) => a.t - b.t),
    }))

  const days = Array.from({ length: period }, (_, i) => dayKey(Date.now() - (period - 1 - i) * DAY))
  const series = days.map((d) => ({ d, ...total(on(state, d)) }))
  const sum = total(state.nicotine.filter((e) => e.t > Date.now() - period * DAY))
  const first = state.nicotine[0]?.t
  const tracked = first ? Math.min(period, Math.max(1, Math.ceil((Date.now() - first) / DAY))) : 0
  const week = (from: number, to: number) => total(state.nicotine.filter((e) => e.t > Date.now() - from * DAY && e.t <= Date.now() - to * DAY)).uses / 7
  const now7 = week(7, 0)
  const before7 = week(14, 7)
  const free = series.filter((s) => s.uses === 0 && (!first || noon(s.d) > first - DAY)).length
  const every = Math.ceil(period / 7)
  const short = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`
  const byProduct = Object.values(
    state.nicotine
      .filter((e) => e.t > Date.now() - period * DAY)
      .reduce<Record<string, { name: string; unit: string; count: number; cost: number }>>((a, e) => {
        const x = (a[e.productId] ??= { name: e.name, unit: e.unit, count: 0, cost: 0 })
        x.count += e.count
        x.cost += spent(e)
        return a
      }, {}),
  ).sort((a, b) => b.cost - a.cost || b.count - a.count)

  return (
    <Shell title="Nicotine">
      <div className="chips wrap">
        {(Object.keys(NIC_GROUP) as NicGroup[]).map((g) => (
          <button
            key={g}
            className={group === g ? 'chip on' : 'chip'}
            onClick={() => {
              setGroup(g)
              choose(NIC_PRODUCTS.find((p) => p.group === g)!)
            }}
          >
            {NIC_GROUP[g]}
          </button>
        ))}
      </div>
      <label className="crow">
        <span className="grow">Product</span>
        <select className="widesel" value={prod.group === group ? pid : ''} onChange={(e) => choose(nicProduct(e.target.value)!)}>
          {NIC_PRODUCTS.filter((p) => p.group === group).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {prod.note && <p className="muted small">{prod.note}</p>}
      <label className="crow">
        <span className="grow">
          How many
          <span className="muted small block">{plural(prod.unit, 2)}</span>
        </span>
        <NumInput decimal value={f.count} onChange={(v) => setF({ ...f, count: Math.max(0, v) })} />
        <span className="cunit">×</span>
      </label>
      <label className="crow">
        <span className="grow">
          Nicotine content
          <span className="muted small block">{prod.id === 'vape' ? 'mg per ml, from the bottle' : `mg per ${prod.unit}`}</span>
        </span>
        <NumInput decimal value={f.mg} onChange={(v) => setF({ ...f, mg: Math.max(0, v) })} />
        <span className="cunit">mg</span>
      </label>
      {prod.strengths && (
        <div className="chips wrap">
          {prod.strengths.map((s) => (
            <button key={s} className={f.mg === s ? 'chip on' : 'chip'} onClick={() => setF({ ...f, mg: s })}>
              {s} mg
            </button>
          ))}
        </div>
      )}
      <label className="crow">
        <span className="grow">
          Pack price
          <span className="muted small block">typical price; change it to yours and it is remembered</span>
        </span>
        <NumInput decimal value={f.price} onChange={(v) => setF({ ...f, price: Math.max(0, v) })} />
        <span className="cunit">kr</span>
      </label>
      <label className="crow">
        <span className="grow">{plural(prod.unit, 2).replace(/^./, (c) => c.toUpperCase())} in a pack</span>
        <NumInput decimal value={f.pack} onChange={(v) => setF({ ...f, pack: Math.max(0, v) })} />
        <span className="cunit">×</span>
      </label>
      <button className="primary" disabled={f.count <= 0} onClick={add}>
        Add {f.count} {plural(prod.unit, f.count)}
        {f.mg * f.count * prod.absorb >= 0.05 ? ` · about ${r1(f.mg * f.count * prod.absorb)} mg absorbed` : ''}
        {f.pack > 0 && f.price > 0 ? ` · ${r1((f.price / f.pack) * f.count)} kr` : ''}
      </button>

      <h3 className="section">{day === dayKey() ? 'Today' : new Date(noon(day)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
      {list.length === 0 && <p className="muted small">Nothing logged on this day.</p>}
      {list.length > 0 && (
        <>
          <div className="card list flat">
            {list.map((e) => (
              <div className="row link" key={e.id}>
                <span className="grow">
                  {e.count} × {e.name}
                  <span className="muted small block">
                    {clock(e.t)}
                    {content(e) > 0 ? ` · ${r1(content(e))} mg content, about ${r1(absorbed(e))} mg absorbed` : ' · no nicotine'}
                    {spent(e) > 0 ? ` · ${r1(spent(e))} kr` : ''}
                  </span>
                </span>
                <button className="pill" aria-label={`Remove ${e.name}`} onClick={() => set((s) => ({ ...s, nicotine: s.nicotine.filter((x) => x.id !== e.id) }))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
          <p className="muted small">
            Total: about {r1(today.absorbed)} mg absorbed from {r0(today.content)} mg content{today.cost > 0 ? `, ${r0(today.cost)} kr` : ''}.
          </p>
        </>
      )}
      <label className="crow">
        <span className="grow">
          Daily limit
          <span className="muted small block">your own ceiling for uses a day; 0 for none. Ten puffs count as one use.</span>
        </span>
        <NumInput decimal value={state.nicLimit} onChange={(v) => set((s) => ({ ...s, nicLimit: Math.max(0, v) }))} />
        <span className="cunit">×</span>
      </label>

      <h3 className="section">History</h3>
      {state.nicotine.length === 0 ? (
        <p className="muted small">Your history, spending and trend appear here once you have logged something.</p>
      ) : (
        <>
          <div className="chips">
            {PERIODS.map(([n, label]) => (
              <button key={n} className={period === n ? 'chip on' : 'chip'} onClick={() => setPeriod(n)}>
                {label}
              </button>
            ))}
          </div>
          <div className="card">
            <h3>
              Uses <span className="muted small normal">per day{state.nicLimit > 0 ? `, limit ${state.nicLimit}` : ''}</span>
            </h3>
            <BarChart bars={series.map((s, i) => ({ x: i % every ? '' : short(s.d), v: Math.round(s.uses * 10) / 10, title: s.d }))} label="Nicotine uses per day" unit="uses" />
          </div>
          <table className="facts kv">
            <tbody>
              <tr>
                <td>Average a day</td>
                <td>
                  {r1(sum.uses / tracked)} uses · about {r1(sum.absorbed / tracked)} mg
                </td>
              </tr>
              <tr>
                <td>Last 7 days against the 7 before</td>
                <td>
                  {r1(now7)} a day{before7 > 0 ? ` (${now7 <= before7 ? '−' : '+'}${r0((Math.abs(now7 - before7) / before7) * 100)}%)` : ''}
                </td>
              </tr>
              <tr>
                <td>Days without any</td>
                <td>
                  {free} of {tracked}
                </td>
              </tr>
              <tr>
                <td>Since the last one</td>
                <td>{ago(Date.now() - last.t)}</td>
              </tr>
              <tr>
                <td>Spent in {period} days</td>
                <td>
                  {r0(sum.cost)} kr{tracked >= 7 ? ` · about ${r0((sum.cost / tracked) * 365)} kr a year at this rate` : ''}
                </td>
              </tr>
            </tbody>
          </table>
          {byProduct.length > 1 && (
            <table className="facts kv">
              <tbody>
                {byProduct.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td>
                      {r1(p.count)} {plural(p.unit, p.count)} · {r0(p.cost)} kr
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      <details className="fold">
        <summary>What the numbers mean</summary>
        <p className="muted small">
          Content is the nicotine in the product. Absorbed is a rough estimate from published studies: about a tenth of a cigarette’s content, a fifth of a snus portion, two fifths of a nicotine pouch, half of the e-liquid used. It differs a lot between people and with how long a pouch is kept in or how deeply smoke is inhaled.
        </p>
        <p className="muted small">
          Nicotine is only part of the picture. Smoke from cigarettes, cigars and shisha also carries carbon monoxide and tar, which lower the oxygen your blood can carry and so your endurance; snus, pouches and nicotine medicines do not. Nicotine itself raises heart rate and blood pressure for a while and can disturb sleep when used late.
        </p>
      </details>
      <details className="fold">
        <summary>Cutting down or stopping</summary>
        <p className="muted small">
          Free support in Sweden: Sluta-Röka-Linjen, phone 020-84 00 00, for smoking, snus and vapes. 1177 has advice and can point you to help at your health centre. Nicotine medicines (gum, lozenges, spray, patches) are sold without prescription at pharmacies.
        </p>
        <div className="chips wrap">
          <a className="chip" href="https://www.slutarokalinjen.se" target="_blank" rel="noopener noreferrer">
            Sluta-Röka-Linjen ↗
          </a>
          <a className="chip" href="https://www.1177.se" target="_blank" rel="noopener noreferrer">
            1177 ↗
          </a>
        </div>
        <ShopLinks query="nikotinläkemedel" groups={['pharmacy']} />
      </details>
    </Shell>
  )
}
