import { useState } from 'react'
import { LineChart } from './Chart'
import { num, shortDate } from './shared'
import { e1rm, exerciseHistory, useStore } from './store'
import { toU, unitName } from './units'

const Delta = ({ v, unit }: { v: number; unit: string }) =>
  v === 0 ? null : (
    <span className={v > 0 ? 'delta up' : 'delta down'}>
      {v > 0 ? '+' : '−'}
      {num(Math.abs(v))}
      {unit}
    </span>
  )

/** History of one exercise: every logged session with the change per set, and the strength trend. */
export function Chart({ id }: { id: string }) {
  const { state } = useStore()
  const [view, setView] = useState<'sessions' | 'trends'>('sessions')
  const h = exerciseHistory(state.sessions, id)
  if (h.length === 0) return <p className="muted">Not logged yet. Finish a workout with this exercise to start tracking it.</p>
  const weighted = h.filter((p) => p.e1rm > 0)
  const best = [...weighted].sort((a, b) => b.e1rm - a.e1rm)[0]

  return (
    <>
      <div className="segment">
        <button className={view === 'sessions' ? 'on' : ''} onClick={() => setView('sessions')}>
          Sessions
        </button>
        <button className={view === 'trends' ? 'on' : ''} onClick={() => setView('trends')}>
          Trends
        </button>
      </div>

      {view === 'trends' ? (
        <>
          <div className="stats">
            <div>
              <b>{h.length}</b>
              <span>workouts</span>
            </div>
            {best && (
              <>
                <div>
                  <b>
                    {num(toU(best.kg))}×{best.reps}
                  </b>
                  <span>best set ({unitName()} × reps)</span>
                </div>
                <div>
                  <b>{toU(best.e1rm).toFixed(1)}</b>
                  <span>est. 1-rep max</span>
                </div>
              </>
            )}
          </div>
          {weighted.length >= 2 ? (
            <>
              <p className="muted small">Estimated one-rep max per workout, in {unitName()}</p>
              <LineChart
                label="Estimated one-rep max per workout"
                unit={unitName()}
                points={weighted.map((p) => ({ x: shortDate(p.t), v: Math.round(toU(p.e1rm) * 10) / 10 }))}
              />
            </>
          ) : (
            <p className="muted small">The trend chart appears after two logged workouts.</p>
          )}
        </>
      ) : (
        [...h].reverse().map((p, k) => {
          const i = h.length - 1 - k
          const prev = h[i - 1]
          const earlierBest = Math.max(0, ...h.slice(0, i).map((x) => x.e1rm))
          const record = i > 0 && p.e1rm > earlierBest + 1e-9
          const d = new Date(p.t)
          return (
            <div className="hist" key={p.t}>
              <div className="row">
                <span className="datetile">
                  <small>{d.toLocaleDateString(undefined, { weekday: 'short' })}</small>
                  {d.getDate()}
                </span>
                <span className="grow">
                  {p.name}
                  <span className="muted small block">{d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
                </span>
                <span className="muted small">{d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              {p.sets.map((s, j) => {
                const before = prev?.sets[j]
                return (
                  <div className="row hset" key={j}>
                    <span className="grow">
                      {s.warm ? 'W' : j + 1}: {num(toU(s.kg))} {unitName()} × {s.reps}
                      {record && !s.warm && Math.abs(e1rm(s) - p.e1rm) < 1e-9 && <span className="star" title="Personal record"> ★</span>}
                    </span>
                    {before && (
                      <>
                        <Delta v={Math.round((toU(s.kg) - toU(before.kg)) * 10) / 10} unit={' ' + unitName()} />
                        <Delta v={s.reps - before.reps} unit="" />
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })
      )}
      {view === 'sessions' && h.length > 1 && (
        <p className="muted small">Green and red show the change in weight and reps against the session before. ★ marks a personal record.</p>
      )}
    </>
  )
}
