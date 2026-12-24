import { Fragment, useState, type ReactNode } from 'react'
import { BodyMap } from './BodyMap'
import { hasArt, MoveAnim, MoveArt, MoveThumb } from './Move'
import { HowTo } from './HowTo'
import { Chart } from './ChartPanel'
import { roleFill, ROLE_COLOR, ROLE_LABEL } from './analysis'
import { allExercises, exercise, groupOf, type Exercise } from './data/exercises'
import { GROUPS, MUSCLES, MUSCLE_IDS, type MuscleId } from './data/muscles'
import type { ProgramItem } from './data/program'
import { Chips, Legend } from './shared'
import { uid, useStore } from './store'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { open } = useStore()
  return (
    <div className="sheet-back" onClick={() => open(null)}>
      <div className="sheet" onClick={(ev) => ev.stopPropagation()}>
        <div className="row sheet-head">
          <h2 className="grow">{title}</h2>
          <button className="ghost" onClick={() => open(null)} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}


const names = (ms: MuscleId[]) => (ms.length ? ms.map((m) => MUSCLES[m].name).join(', ') : '—')

export function ExerciseSheet({ id, at, first }: { id: string; at?: { dayId: string; index: number }; first?: 'history' | 'muscles' | 'howto' }) {
  const { state, set, edit, open } = useStore()
  const e = exercise(id)
  const [picked, setPicked] = useState<MuscleId | null>(null)
  const pick = (m: MuscleId) => setPicked(picked === m ? null : m)
  const roleOf = (x: Exercise, m: MuscleId) => (['primary', 'secondary', 'involved'] as const).find((r) => x[r].includes(m))
  const day = at && state.program.find((d) => d.id === at.dayId)
  const item = day?.items[at!.index]?.exerciseId === id ? day.items[at!.index] : undefined

  const update = (fn: (x: ProgramItem) => ProgramItem) =>
    set((s) => ({
      ...s,
      program: s.program.map((d) =>
        d.id !== at!.dayId ? d : { ...d, items: d.items.map((x, i) => (i !== at!.index ? x : fn(x))) },
      ),
    }))
  const move = (delta: number) => {
    const to = at!.index + delta
    edit((p) =>
      p.map((d) => {
        if (d.id !== at!.dayId) return d
        const items = [...d.items]
        ;[items[at!.index], items[to]] = [items[to], items[at!.index]]
        return { ...d, items }
      }),
    )
    open({ k: 'exercise', id, at: { dayId: at!.dayId, index: to } })
  }

  const parts = {
    move: <MoveArt id={id} name={e.name} />,
    muscles: (
      <>
      <BodyMap fill={roleFill(e)} picked={picked} onPick={pick} />
      <Legend />
      <div className="roles">
        {(['primary', 'secondary', 'involved'] as const).map((r) => (
          <div className="role" key={r}>
            <span className="role-name" style={{ color: ROLE_COLOR[r] }}>
              {ROLE_LABEL[r]}s
            </span>
            <div className="chips wrap">
              {e[r].length === 0 && <span className="muted">—</span>}
              {e[r].map((m) => (
                <button key={m} className={'chip mus' + (picked === m ? ' on' : '')} style={picked === m ? undefined : { borderColor: ROLE_COLOR[r] }} onClick={() => pick(m)}>
                  {MUSCLES[m].name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {picked && (
        <div className="card flat">
          <h3>{MUSCLES[picked].name}</h3>
          <p className="muted small">
            {MUSCLES[picked].group} · {roleOf(e, picked) ? `${ROLE_LABEL[roleOf(e, picked)!].toLowerCase()} in this exercise` : 'not used in this exercise'}. Outlined on the figure.
          </p>
          {(() => {
            const others = [...new Set(state.program.flatMap((d) => d.items.map((x) => x.exerciseId)))].filter((x) => x !== id && roleOf(exercise(x), picked))
            return others.length ? (
              <>
                <p className="small">Also trained in your plan by:</p>
                {others.map((x) => (
                  <button className="row link" key={x} onClick={() => (setPicked(null), open({ k: 'exercise', id: x }))}>
                    <span className="dot" style={{ background: ROLE_COLOR[roleOf(exercise(x), picked)!] }} />
                    <span className="grow">{exercise(x).name}</span>
                    <span className="muted small nowrap">{ROLE_LABEL[roleOf(exercise(x), picked)!].toLowerCase()}</span>
                  </button>
                ))}
              </>
            ) : (
              <p className="muted small">No other exercise in your plan trains it.</p>
            )
          })()}
        </div>
      )}
      </>
    ),
    howto: (
      <>
        <MoveAnim id={id} name={e.name} />
        <HowTo id={id} name={e.name} />
      </>
    ),
  }
  const TITLE = { move: 'Pictures', muscles: 'Muscles', howto: 'How to do it' }
  const all: (keyof typeof parts)[] = first === 'muscles' ? ['muscles', 'move', 'howto'] : first === 'howto' ? ['howto', 'move', 'muscles'] : ['move', 'howto', 'muscles']
  const order = all.filter((k) => k !== 'move' || hasArt(id))

  return (
    <Shell title={e.name}>
      {first === 'history' && <Chart id={id} />}
      {order.map((k, n) => (
        <Fragment key={k}>
          {(n > 0 || first === 'history') && <h3 className="section">{TITLE[k]}</h3>}
          {parts[k]}
        </Fragment>
      ))}
      {e.note && <p className="muted">{e.note}</p>}
      <button
        className="pill"
        onClick={() => {
          const name = prompt('Exercise name', e.name)?.trim()
          if (name) set((s) => ({ ...s, custom: { ...s.custom, [id]: { ...e, name } } }))
        }}
      >
        Rename exercise
      </button>

      {item && day && (
        <>
          <h3 className="section">In {day.name}</h3>
          <div className="row gap">
            <button className="secondary grow" disabled={at!.index === 0} onClick={() => move(-1)}>
              ↑ Earlier
            </button>
            <button className="secondary grow" disabled={at!.index === day.items.length - 1} onClick={() => move(1)}>
              ↓ Later
            </button>
          </div>
          <div className="row gap">
            <button
              className="secondary grow"
              onClick={() =>
                open({
                  k: 'picker',
                  title: `Replace ${e.name}`,
                  onPick: (newId) => {
                    update((x) => ({ ...x, exerciseId: newId }))
                    open({ k: 'exercise', id: newId, at })
                  },
                })
              }
            >
              Replace
            </button>
            <button
              className="secondary grow danger"
              onClick={() => {
                edit(
                  (p) => p.map((d) => (d.id !== at!.dayId ? d : { ...d, items: d.items.filter((_, i) => i !== at!.index) })),
                  `Removed ${e.name}`,
                )
                open(null)
              }}
            >
              Remove
            </button>
          </div>
        </>
      )}

      {first !== 'history' && (
        <>
          <h3 className="section">History</h3>
          <Chart id={id} />
        </>
      )}
    </Shell>
  )
}

export function PickerSheet({ title, onPick }: { title: string; onPick: (id: string) => void }) {
  const { open } = useStore()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const list = allExercises().filter(
    ([, e]) => (group === 'All' || groupOf(e) === group) && e.name.toLowerCase().includes(q.trim().toLowerCase()),
  )
  const pick = (id: string) => {
    open(null)
    onPick(id)
  }
  return (
    <Shell title={title}>
      <input className="search" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips value={group} onChange={setGroup} options={['All', ...GROUPS].map((g) => [g, g])} />
      <div className="picker-list">
        {list.map(([id, e]) => (
          <button className="row link" key={id} onClick={() => pick(id)}>
            <MoveThumb id={id} name={e.name} />
            <span className="grow">
              {e.name}
              <span className="muted small block">{names(e.primary)}</span>
            </span>
            <span className="muted">+</span>
          </button>
        ))}
        {list.length === 0 && <p className="muted">No exercise matches.</p>}
      </div>
      <button className="secondary" onClick={() => open({ k: 'custom', onDone: onPick })}>
        Create a custom exercise
      </button>
    </Shell>
  )
}

const ROLES = ['primary', 'secondary', 'involved'] as const

export function CustomSheet({ onDone }: { onDone: (id: string) => void }) {
  const { set, open } = useStore()
  const [name, setName] = useState('')
  const [roles, setRoles] = useState<Partial<Record<MuscleId, (typeof ROLES)[number]>>>({})
  const of = (r: (typeof ROLES)[number]) => MUSCLE_IDS.filter((m) => roles[m] === r)
  const e: Exercise = { name: name.trim(), primary: of('primary'), secondary: of('secondary'), involved: of('involved') }
  // Each tap moves a muscle one step: none → primary → secondary → involved → none.
  const cycle = (m: MuscleId) =>
    setRoles((r) => {
      const next = { ...r }
      const i = r[m] ? ROLES.indexOf(r[m]) : -1
      if (i === ROLES.length - 1) delete next[m]
      else next[m] = ROLES[i + 1]
      return next
    })
  const ok = e.name.length > 0 && e.primary.length > 0
  return (
    <Shell title="Custom exercise">
      <input className="search" placeholder="Exercise name" value={name} onChange={(ev) => setName(ev.target.value)} />
      <p className="muted small">
        Tap a muscle on the figure or in the list. Each tap steps through prime mover, synergist, stabiliser, none.
      </p>
      <BodyMap fill={roleFill(e)} onPick={cycle} />
      <Legend />
      <div className="tags">
        {MUSCLE_IDS.map((m) => (
          <button
            key={m}
            className="chip"
            style={roles[m] && { borderColor: ROLE_COLOR[roles[m]], color: ROLE_COLOR[roles[m]] }}
            onClick={() => cycle(m)}
          >
            {MUSCLES[m].name.replace(/ \(.*\)/, '')}
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={!ok}
        onClick={() => {
          const id = 'c_' + uid()
          set((s) => ({ ...s, custom: { ...s.custom, [id]: e } }))
          open(null)
          onDone(id)
        }}
      >
        Save exercise
      </button>
      {!ok && <p className="hint">Give it a name and at least one prime mover.</p>}
    </Shell>
  )
}
