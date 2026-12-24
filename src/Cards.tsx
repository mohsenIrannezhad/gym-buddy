import { MiniMap } from './BodyMap'
import { hasMove, MoveThumb } from './Move'
import { roleFill } from './analysis'
import { exercise } from './data/exercises'
import type { Cardio } from './data/program'
import { CardioFields } from './Settings'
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
  hint?: string
  /** During a workout: whether this exercise is finished or the one to do next, and its set count. */
  status?: 'done' | 'current'
  progress?: string
  onSets: (fn: (sets: S[]) => S[]) => void
  onNote: (text: string) => void
  onTick?: (j: number, done: boolean) => void
  onOpen: (first?: 'history' | 'muscles' | 'howto') => void
  blank: (last: S) => S
}) {
  const e = exercise(p.exerciseId)
  return (
    <section className={'xcard' + (p.status ? ' ' + p.status : '')}>
      <button className="xhead" onClick={() => p.onOpen()}>
        {hasMove(p.exerciseId, e.name) ? <MoveThumb id={p.exerciseId} name={e.name} /> : <MiniMap fill={roleFill(e)} />}
        <span className="grow">
          {e.name}
          {p.status === 'current' && <span className="upnext">Up next</span>}
        </span>
        {p.progress && <span className={'xprog' + (p.status === 'done' ? ' done' : '')}>{p.status === 'done' ? '✓ ' : ''}{p.progress}</span>}
      </button>
      <div className="row">
        <button className="pill" onClick={() => p.onOpen('howto')}>
          How to
        </button>
        <button className="pill" onClick={() => p.onOpen('muscles')}>
          Muscles
        </button>
        <button className="pill" onClick={() => p.onOpen('history')}>
          History
        </button>
        <span className="grow muted small right">{p.info}</span>
      </div>
      {p.hint && <p className="accent small">{p.hint}</p>}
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
/** Cardio done as part of a workout (for example a warm-up on the bike). */
export function CardioCard({ list, onChange }: { list: Cardio[]; onChange: (list: Cardio[]) => void }) {
  return (
    <section className="xcard">
      {list.length > 0 && <h3>Cardio</h3>}
      {list.map((c, i) => (
        <CardioFields key={i} c={c} onChange={(n) => onChange(list.map((x, a) => (a === i ? n : x)))} onRemove={() => onChange(list.filter((_, a) => a !== i))} />
      ))}
      <button className="addset" onClick={() => onChange([...list, { kind: 'Bike', minutes: 10, km: 0 }])}>
        + Add cardio
      </button>
    </section>
  )
}
