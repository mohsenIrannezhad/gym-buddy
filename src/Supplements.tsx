import { useState } from 'react'
import { DotGrid } from './Chart'
import { NumInput } from './shared'
import { uid, useStore, type State, type Supplement } from './store'
import { fromU, toU, unitName } from './units'

const WHEN: Record<Supplement['when'], string> = { daily: 'Every day', pre: 'Before training', post: 'After training', bed: 'Before bed' }

/** Common supplements with a usual dose. `kind` lets the advice recognise them. */
const LIBRARY: Omit<Supplement, 'id'>[] = [
  { kind: 'creatine', name: 'Creatine monohydrate', dose: '5 g', when: 'daily' },
  { kind: 'protein', name: 'Protein powder', dose: '25 g', when: 'post' },
  { kind: 'caffeine', name: 'Caffeine', dose: '200 mg', when: 'pre' },
  { kind: 'vitd', name: 'Vitamin D3', dose: '1000 IU', when: 'daily' },
  { kind: 'omega3', name: 'Omega-3 (EPA + DHA)', dose: '1 g', when: 'daily' },
  { kind: 'magnesium', name: 'Magnesium', dose: '300 mg', when: 'bed' },
  { kind: 'betaalanine', name: 'Beta-alanine', dose: '3.2 g', when: 'daily' },
  { kind: 'citrulline', name: 'Citrulline', dose: '6 g', when: 'pre' },
]

export const dayKey = (d: Date | number = new Date()) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const lastDays = (n: number) => Array.from({ length: n }, (_, i) => dayKey(Date.now() - i * 864e5))
/** On how many of the last n days the supplement was ticked. */
export const takenIn = (st: Pick<State, 'intake'>, id: string, n: number) => lastDays(n).filter((k) => st.intake[k]?.includes(id)).length
/** Days since the supplement was first ticked, capped at n; advice about consistency only makes sense after a while. */
const trackedDays = (st: Pick<State, 'intake'>, id: string, n: number) => {
  const first = Object.keys(st.intake)
    .filter((k) => st.intake[k].includes(id))
    .sort()[0]
  return first ? Math.min(n, Math.round((new Date(dayKey()).getTime() - new Date(first).getTime()) / 864e5) + 1) : 0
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
  const add = (kind: string) => ({
    label: `Add ${LIBRARY.find((l) => l.kind === kind)!.name.toLowerCase()}`,
    apply: (s: State): State => ({ ...s, supplements: [...s.supplements, { ...LIBRARY.find((l) => l.kind === kind)!, id: uid() }] }),
  })
  const kg = st.bodyKg
  const round = (n: number, to: number) => Math.round(n / to) * to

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
        detail: `You ticked it on ${took} of the last ${n} days. It works by keeping the muscle stores full, so rest days count as much as training days. Timing does not matter.`,
      })
    else if (n >= 7) out.push({ level: 'good', title: 'Creatine is consistent', detail: `Taken on ${took} of the last ${n} days. Keep the daily habit, rest days included.` })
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
      detail: `Around 1.6 g per kg of body weight a day covers muscle growth for most people; up to ${round(kg * 2.2, 5)} g is reasonable when losing weight. Count food first. A powder adds nothing beyond convenience, and when you take it matters far less than the daily total.`,
    })
  }

  const caffeine = has('caffeine')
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

  for (const s of st.supplements)
    if (/bcaa|eaa|glutamin|tribulus|testo|fat ?burn|hmb/i.test(s.name))
      out.push({
        level: 'warn',
        title: `${s.name}: little evidence`,
        detail: 'Studies show no meaningful benefit for strength or muscle growth when you already eat enough protein. You can drop it and save the money.',
        action: { label: `Remove ${s.name}`, apply: (x) => ({ ...x, supplements: x.supplements.filter((y) => y.id !== s.id) }) },
      })
  return out
}

function Editor({ s }: { s: Supplement }) {
  const { state, set } = useStore()
  const change = (c: Partial<Supplement>) => set((st) => ({ ...st, supplements: st.supplements.map((x) => (x.id === s.id ? { ...x, ...c } : x)) }))
  const days = new Set(Object.keys(state.intake).filter((k) => state.intake[k].includes(s.id)).map((k) => new Date(k + 'T12:00').toDateString()))
  return (
    <div className="supp-edit">
      <div className="row gap fields">
        <label>
          <input value={s.name} onChange={(e) => change({ name: e.target.value })} />
          name
        </label>
        <label>
          <input value={s.dose} onChange={(e) => change({ dose: e.target.value })} />
          dose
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
        History: taken on {takenIn(state, s.id, 30)} of the last 30 days, {days.size} days in total.
      </p>
      <DotGrid days={days} label={`Days on which ${s.name} was taken, last 14 weeks`} />
      <button
        className="ghost wide"
        onClick={() => confirm(`Remove ${s.name}? Its history is kept in backups only.`) && set((st) => ({ ...st, supplements: st.supplements.filter((x) => x.id !== s.id) }))}
      >
        Remove supplement
      </button>
    </div>
  )
}

export function SupplementsTab() {
  const { state, set, open } = useStore()
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const today = dayKey()
  const taken = state.intake[today] ?? []
  const toggle = (id: string) =>
    set((s) => {
      const cur = s.intake[today] ?? []
      return { ...s, intake: { ...s.intake, [today]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } }
    })
  const add = (x: Omit<Supplement, 'id'>) => set((s) => ({ ...s, supplements: [...s.supplements, { ...x, id: uid() }] }))
  const trainedToday = state.sessions.some((s) => dayKey(s.start) === today) || !!state.active
  const week = lastDays(7).reverse()

  return (
    <>
      <div className="row">
        <h1 className="grow">Supplements</h1>
        <button className="pill big" onClick={() => open({ k: 'settings' })} aria-label="Settings">
          ⚙
        </button>
      </div>

      <h2 className="rule">Today</h2>
      {state.supplements.length === 0 && <p className="muted">Nothing here yet. Add what you take and tick it off each day to build a history.</p>}
      {state.supplements.length > 0 && (
        <div className="card list">
          {state.supplements.map((s) => {
            const skip = (s.when === 'pre' || s.when === 'post') && !trainedToday
            return (
              <div key={s.id}>
                <div className="row supp">
                  <button className={'check' + (taken.includes(s.id) ? ' on' : '')} onClick={() => toggle(s.id)} aria-label={`${s.name} taken today`} aria-pressed={taken.includes(s.id)}>
                    ✓
                  </button>
                  <button className="grow supp-name" onClick={() => setOpenId(openId === s.id ? null : s.id)} aria-expanded={openId === s.id}>
                    {s.name}
                    <span className="muted small block">
                      {s.dose} · {WHEN[s.when]}
                      {skip && ' · no workout today'}
                    </span>
                  </button>
                  <span className="week" aria-label={`${takenIn(state, s.id, 7)} of the last 7 days`}>
                    {week.map((k) => (
                      <i key={k} className={state.intake[k]?.includes(s.id) ? 'on' : ''} />
                    ))}
                  </span>
                </div>
                {openId === s.id && <Editor s={s} />}
              </div>
            )
          })}
        </div>
      )}
      {state.supplements.length > 0 && <p className="muted small">Tick what you took today. The seven dots are the last week, today on the right. Tap a name for its history and to edit it.</p>}

      {!adding && (
        <button className="secondary" onClick={() => setAdding(true)}>
          + Add supplement
        </button>
      )}
      {adding && (
        <div className="card">
          <h3>Add supplement</h3>
          <div className="chips wrap">
            {LIBRARY.filter((l) => !state.supplements.some((s) => s.kind === l.kind)).map((l) => (
              <button className="chip" key={l.kind} onClick={() => add(l)}>
                + {l.name}
              </button>
            ))}
          </div>
          <div className="row gap fields">
            <label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Something else" />
              name
            </label>
            <button
              className="pill big"
              disabled={!name.trim()}
              onClick={() => {
                add({ name: name.trim(), dose: '', when: 'daily' })
                setName('')
              }}
            >
              Add
            </button>
          </div>
          <button className="ghost wide" onClick={() => setAdding(false)}>
            Done
          </button>
        </div>
      )}

      <h2 className="rule">Recommendations</h2>
      <div className="row gap fields bodyweight">
        <label>
          <NumInput decimal value={Math.round(toU(state.bodyKg) * 10) / 10} onChange={(n) => set((s) => ({ ...s, bodyKg: fromU(Math.max(0, n)) }))} />
          body weight, {unitName()}
        </label>
      </div>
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
