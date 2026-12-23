import { LineChart } from './Chart'
import { num, setText, shortDate } from './shared'
import { exerciseHistory, useStore } from './store'

/** Progress of one exercise across logged workouts. */
export function Chart({ id }: { id: string }) {
  const { state } = useStore()
  const h = exerciseHistory(state.sessions, id)
  if (h.length === 0) return <p className="muted">Not logged yet. Finish a workout with this exercise to start tracking it.</p>
  const weighted = h.filter((p) => p.e1rm > 0)
  const best = [...weighted].sort((a, b) => b.e1rm - a.e1rm)[0]
  const last = h[h.length - 1]
  return (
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
                {best.reps}×{num(best.kg)}
              </b>
              <span>best set (kg)</span>
            </div>
            <div>
              <b>{best.e1rm.toFixed(1)}</b>
              <span>est. 1-rep max</span>
            </div>
          </>
        )}
      </div>
      {weighted.length >= 2 ? (
        <>
          <p className="muted small">Estimated one-rep max per workout, in kg</p>
          <LineChart
            label="Estimated one-rep max per workout"
            unit="kg"
            points={weighted.map((p) => ({ x: shortDate(p.t), v: Math.round(p.e1rm * 10) / 10 }))}
          />
        </>
      ) : (
        <p className="muted small">The trend chart appears after two logged workouts.</p>
      )}
      <p className="muted small">
        Last time ({shortDate(last.t)}): {last.sets.map(setText).join('  ')} kg
      </p>
    </>
  )
}
