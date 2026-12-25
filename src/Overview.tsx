import { useState } from 'react'
import { eff, tally } from './analysis'
import { sessionKcal } from './cardio'
import { GROUPS, MUSCLES, MUSCLE_IDS } from './data/muscles'
import { glasses, RISK_WEEK } from './drinks'
import { dayNutrition } from './Food'
import { absorbed, spent, uses } from './nicotine'
import { r0, r1, targets } from './nutrition'
import { Chips, num } from './shared'
import { sessionStats, sessionWork, useStore } from './store'
import { dayKey, takenIn } from './Supplements'
import { toU, unitName } from './units'

const DAY = 864e5

/** The top of the Log tab: what the other tabs recorded over the same days, side by side. */
export function Overview() {
  const { state } = useStore()
  const [period, setPeriod] = useState('7')
  const [all, setAll] = useState(false)
  // "All" runs from the first thing ever logged in any tab, at most two years back.
  const first = Math.min(Date.now(), ...[state.sessions[0]?.start, state.diary[0]?.t, state.nicotine[0]?.t, state.weights[0]?.t, ...state.doses.map((d) => d.t)].filter((t): t is number => typeof t === 'number'))
  const n = period === 'all' ? Math.min(730, Math.max(1, Math.floor((Date.now() - new Date(first).setHours(0, 0, 0, 0)) / DAY) + 1)) : Number(period)
  const span = n === 1 ? 'today' : period === 'all' ? `all ${n} days` : `these ${n} days`
  const since = new Date(Date.now() - (n - 1) * DAY).setHours(0, 0, 0, 0)
  const days = Array.from({ length: n }, (_, i) => dayKey(Date.now() - i * DAY))

  // Training and muscles.
  const sessions = state.sessions.filter((s) => s.start >= since)
  const stats = sessions.map(sessionStats)
  const sets = stats.reduce((a, s) => a + s.sets, 0)
  const minutes = stats.reduce((a, s) => a + s.minutes, 0)
  const burned = sessions.reduce((a, s) => a + sessionKcal(s, state.bodyKg), 0)
  const t = tally(sessions.flatMap(sessionWork))
  const groups = GROUPS.map((g) => ({ g, v: MUSCLE_IDS.filter((m) => MUSCLES[m].group === g).reduce((a, m) => a + eff(t[m]), 0) }))
  const gmax = Math.max(1, ...groups.map((x) => x.v))
  const missed = groups.filter((x) => x.v === 0).map((x) => x.g)

  // Food and drink.
  const tg = targets(state.profile, state.bodyKg)
  const food = days.map((d) => ({ d, ...dayNutrition(state, d) }))
  const logged = food.filter((f) => f.food.kcal > 0)
  const mean = (pick: (f: (typeof food)[number]) => number) => (logged.length ? logged.reduce((a, f) => a + pick(f), 0) / logged.length : 0)
  const kcal = mean((f) => f.total.kcal)
  const protein = mean((f) => f.total.protein)
  const caffeine = mean((f) => (f.food.caffeine ?? 0) + f.supp.caffeine)
  const alcohol = glasses(food.reduce((a, f) => a + (f.food.alcohol ?? 0), 0))
  const water = days.map((d) => state.water[d] ?? 0).filter((x) => x > 0)

  // Supplements, nicotine, body weight.
  const nic = state.nicotine.filter((e) => e.t >= since)
  const weights = state.weights.filter((w) => w.t >= since)
  const change = weights.length >= 2 ? weights[weights.length - 1].kg - weights[0].kg : null

  const short = (d: string) => new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)

  return (
    <>
      <h2 className="rule">Overview</h2>
      <Chips value={period} onChange={setPeriod} options={[['1', 'Today'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['90', '3 months'], ['180', '6 months'], ['365', 'Year'], ['all', 'All']]} />

      <div className="card">
        <h3>
          Training <span className="muted small normal">· {sessions.length} workout{sessions.length === 1 ? '' : 's'}</span>
        </h3>
        {sessions.length === 0 ? (
          <p className="muted small">No workouts {n === 1 ? span : `in ${span}`}.</p>
        ) : (
          <>
            <p className="muted small">
              {sets} working sets · {minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min` : `${minutes} min`}
              {burned > 0 ? ` · about ${burned} kcal used` : ''}
            </p>
            {groups.map(({ g, v }) => (
              <div className="row bar-row" key={g}>
                <span className="grow">
                  {g}
                  <span className="bar" style={{ width: `${(v / gmax) * 100}%` }} />
                </span>
                <span className="muted">{num(v)}</span>
              </div>
            ))}
            <p className="muted small">
              Effective sets per body area.{missed.length > 0 ? ` Not trained in this period: ${missed.join(', ')}.` : ' Every body area was trained.'}
            </p>
          </>
        )}
      </div>

      <div className="card">
        <h3>
          Food <span className="muted small normal">· logged on {logged.length} of {n} day{n === 1 ? '' : 's'}</span>
        </h3>
        {logged.length === 0 ? (
          <p className="muted small">Nothing logged in the Food tab {n === 1 ? span : `in ${span}`}.</p>
        ) : (
          <table className="facts kv">
            <tbody>
              <tr>
                <td>Energy, average</td>
                <td>
                  {r0(kcal)} kcal · {pct(kcal, tg.kcal)}% of target
                </td>
              </tr>
              <tr>
                <td>Protein, average</td>
                <td>
                  {r0(protein)} g · {pct(protein, tg.protein)}% of target
                </td>
              </tr>
              <tr>
                <td>Carbohydrate / fat</td>
                <td>
                  {r0(mean((f) => f.total.carbs))} g / {r0(mean((f) => f.total.fat))} g
                </td>
              </tr>
              {caffeine >= 1 && (
                <tr>
                  <td>Caffeine, average</td>
                  <td>{r0(caffeine)} mg a day</td>
                </tr>
              )}
              {alcohol > 0 && (
                <tr>
                  <td>Alcohol</td>
                  <td>
                    {r1(alcohol)} standard glasses{n === 7 ? ` of ${RISK_WEEK}` : ` · ${r1((alcohol / n) * 7)} a week`}
                  </td>
                </tr>
              )}
              {water.length > 0 && (
                <tr>
                  <td>Water, average</td>
                  <td>{r1(water.reduce((a, b) => a + b, 0) / water.length / 1000)} l</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>
          Supplements <span className="muted small normal">· {n === 1 ? 'taken today' : `days taken out of ${n}`}</span>
        </h3>
        {state.supplements.length === 0 ? (
          <p className="muted small">No supplements added in the Supps tab.</p>
        ) : (
          state.supplements.map((s) => {
            const took = takenIn(state, s.id, n)
            return (
              <div className="row bar-row" key={s.id}>
                <span className="grow">
                  {s.name}
                  <span className="bar" style={{ width: `${(took / n) * 100}%` }} />
                </span>
                <span className="muted">
                  {took} / {n}
                </span>
              </div>
            )
          })
        )}
      </div>

      {(nic.length > 0 || weights.length > 0) && (
        <div className="card">
          <h3>Body and habits</h3>
          <table className="facts kv">
            <tbody>
              {weights.length > 0 && (
                <tr>
                  <td>Body weight</td>
                  <td>
                    {r1(toU(weights[weights.length - 1].kg))} {unitName()}
                    {change !== null ? ` · ${change > 0 ? '+' : ''}${r1(toU(change))} in the period` : ''}
                  </td>
                </tr>
              )}
              {nic.length > 0 && (
                <tr>
                  <td>Nicotine</td>
                  <td>
                    {r1(nic.reduce((a, e) => a + uses(e), 0) / n)} uses a day · about {r1(nic.reduce((a, e) => a + absorbed(e), 0) / n)} mg · {r0(nic.reduce((a, e) => a + spent(e), 0))} kr
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="card list">
        {days.slice(0, all ? 90 : 7).map((d) => {
          const f = food.find((x) => x.d === d)!
          const ws = state.sessions.filter((s) => dayKey(s.start) === d)
          const supps = new Set(state.doses.filter((x) => dayKey(x.t) === d).map((x) => x.suppId)).size
          const nicDay = state.nicotine.filter((e) => dayKey(e.t) === d).reduce((a, e) => a + uses(e), 0)
          const parts = [
            f.food.kcal > 0 ? `${r0(f.total.kcal)} kcal, ${r0(f.total.protein)} g protein` : '',
            supps > 0 ? `${supps} supplement${supps === 1 ? '' : 's'}` : '',
            (f.food.caffeine ?? 0) + f.supp.caffeine >= 1 ? `${r0((f.food.caffeine ?? 0) + f.supp.caffeine)} mg caffeine` : '',
            (f.food.alcohol ?? 0) > 0 ? `${r1(glasses(f.food.alcohol))} glass alcohol` : '',
            nicDay > 0 ? `${r1(nicDay)} nicotine` : '',
            state.water[d] ? `${r1(state.water[d] / 1000)} l water` : '',
          ].filter(Boolean)
          return (
            <div className="row link" key={d}>
              <span className="grow">
                {short(d)}
                {ws.length > 0 && <span className="accent"> · {ws.map((s) => s.dayName).join(', ')}</span>}
                <span className="muted small block">{parts.length ? parts.join(' · ') : ws.length ? 'Nothing else logged' : 'Nothing logged'}</span>
              </span>
            </div>
          )
        })}
        {n > 7 && (
          <button className="row link accent centre-text" onClick={() => setAll(!all)}>
            {all ? 'Show fewer days' : `Show ${Math.min(n, 90)} days`}
          </button>
        )}
      </div>
    </>
  )
}
