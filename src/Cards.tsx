import { MiniMap } from './BodyMap'
import { roleFill } from './analysis'
import { exercise } from './data/exercises'
import { SetTable, type AnySet } from './shared'

/**
 * One exercise with its set table. The same card is used to plan a day (last column
 * removes a set) and to log a workout (last column ticks a set), so both screens read alike.
 */
export function ExerciseCard<S extends AnySet>(p: {
  exerciseId: string
  sets: S[]
  note?: string
  info?: string
  onSets: (fn: (sets: S[]) => S[]) => void
  onNote: (text: string) => void
  onTick?: (j: number, done: boolean) => void
  onOpen: (first?: 'history') => void
  blank: (last: S) => S
}) {
  const e = exercise(p.exerciseId)
  return (
    <section className="xcard">
      <button className="xhead" onClick={() => p.onOpen()}>
        <MiniMap fill={roleFill(e)} />
        <span className="grow">{e.name}</span>
      </button>
      <div className="row">
        <button className="pill" onClick={() => p.onOpen('history')}>
          History
        </button>
        <button className="pill" onClick={() => p.onOpen()}>
          Muscles
        </button>
        <span className="grow muted small right">{p.info}</span>
      </div>
      <SetTable
        sets={p.sets}
        onChange={(j, change) => p.onSets((sets) => sets.map((s, b) => (b !== j ? s : { ...s, ...change })))}
        onTick={p.onTick}
        onRemove={(j) => p.onSets((sets) => sets.filter((_, b) => b !== j))}
        onAdd={() => p.onSets((sets) => [...sets, p.blank(sets[sets.length - 1])])}
      />
      {p.onTick && p.sets.length > 1 && !p.sets[p.sets.length - 1].done && (
        <button className="ghost small" onClick={() => p.onSets((sets) => sets.slice(0, -1))}>
          Remove last set
        </button>
      )}
      <input className="noteline" placeholder="Type a note…" value={p.note ?? ''} onChange={(ev) => p.onNote(ev.target.value)} />
      {e.note && <p className="muted small">{e.note}</p>}
    </section>
  )
}

/** Compact list shown in Edit mode: remove exercises and change their order. */
export function ReorderList(p: { ids: string[]; onMove: (i: number, delta: number) => void; onRemove: (i: number) => void }) {
  return (
    <div className="card list">
      {p.ids.map((id, i) => (
        <div className="row link" key={i + id}>
          <button className="minus" onClick={() => p.onRemove(i)} aria-label={`Remove ${exercise(id).name}`}>
            −
          </button>
          <span className="grow ellipsis">{exercise(id).name}</span>
          <button className="pill" disabled={i === 0} onClick={() => p.onMove(i, -1)} aria-label="Move up">
            ↑
          </button>
          <button className="pill" disabled={i === p.ids.length - 1} onClick={() => p.onMove(i, 1)} aria-label="Move down">
            ↓
          </button>
        </div>
      ))}
      {p.ids.length === 0 && <p className="muted">No exercises.</p>}
    </div>
  )
}

export const swap = <T,>(list: T[], i: number, delta: number): T[] => {
  const q = [...list]
  ;[q[i], q[i + delta]] = [q[i + delta], q[i]]
  return q
}