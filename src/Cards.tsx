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
  onOpen: () => void
  blank: (last: S) => S
}) {
  const e = exercise(p.exerciseId)
  return (
    <section className="xcard">
      <button className="xhead" onClick={p.onOpen}>
        <MiniMap fill={roleFill(e)} />
        <span className="grow">{e.name}</span>
      </button>
      <div className="row">
        <button className="pill" onClick={p.onOpen}>
          Muscles & history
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
