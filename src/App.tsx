import { useEffect, useMemo, useState } from 'react'
import { BodyMap } from './BodyMap'
import { dayWork, eff, heatFill, recommend, roleFill, ROLE_COLOR, tally, type Work } from './analysis'
import { exercise } from './data/exercises'
import { MUSCLES, MUSCLE_IDS, type MuscleId } from './data/muscles'
import { PROGRAM, type Day } from './data/program'
import { load, nextDay, save, sessionStats, sessionWork, startSession, type Session, type State } from './store'

const TABS = ['workout', 'program', 'muscles', 'history'] as const
type Tab = (typeof TABS)[number]

const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/** Heat map of a set of work, with a tappable muscle list. */
function MuscleOverview({ work }: { work: Work[] }) {
  const [picked, setPicked] = useState<MuscleId | null>(null)
  const t = useMemo(() => tally(work), [work])
  const rows = MUSCLE_IDS.filter((m) => t[m].p + t[m].s + t[m].i > 0).sort((a, b) => eff(t[b]) - eff(t[a]))
  const max = Math.max(1, ...rows.map((m) => eff(t[m])))
  const untouched = MUSCLE_IDS.filter((m) => !rows.includes(m))
  const toggle = (m: MuscleId) => setPicked(picked === m ? null : m)

  const hits = picked
    ? work
        .filter((w) => w.sets > 0)
        .map((w) => {
          const e = exercise(w.exerciseId)
          const role: keyof typeof ROLE_COLOR | null = e.primary.includes(picked)
            ? 'primary'
            : e.secondary.includes(picked)
              ? 'secondary'
              : e.involved.includes(picked)
                ? 'involved'
                : null
          return role && { name: e.name, sets: w.sets, role }
        })
        .filter((x) => !!x)
    : []

  return (
    <>
      <BodyMap fill={heatFill(t)} picked={picked} onPick={toggle} />
      <p className="hint">Brighter red means more sets. Tap a muscle or a row for details.</p>
      {picked && (
        <div className="card">
          <h3>{MUSCLES[picked].name}</h3>
          {hits.length === 0 && <p className="muted">Not trained here.</p>}
          {hits.map((h, i) => (
            <div className="row" key={i}>
              <span className="dot" style={{ background: ROLE_COLOR[h.role] }} />
              <span className="grow">{h.name}</span>
              <span className="muted">
                {h.sets} sets · {h.role}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="card">
        <div className="row head">
          <span className="grow">Muscle</span>
          <span>Primary / secondary sets</span>
        </div>
        {rows.map((m) => (
          <button className={'row bar-row' + (picked === m ? ' on' : '')} key={m} onClick={() => toggle(m)}>
            <span className="grow">
              {MUSCLES[m].name}
              <span className="bar" style={{ width: `${(eff(t[m]) / max) * 100}%` }} />
            </span>
            <span className="muted">
              {t[m].p} / {t[m].s}
            </span>
          </button>
        ))}
        {untouched.length > 0 && (
          <p className="muted small">Not trained: {untouched.map((m) => MUSCLES[m].name).join(', ')}</p>
        )}
      </div>
    </>
  )
}

function Legend() {
  return (
    <div className="legend">
      {(['primary', 'secondary', 'involved'] as const).map((r) => (
        <span key={r}>
          <span className="dot" style={{ background: ROLE_COLOR[r] }} />
          {r}
        </span>
      ))}
    </div>
  )
}

function ExerciseSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const e = exercise(id)
  const names = (ms: MuscleId[]) => (ms.length ? ms.map((m) => MUSCLES[m].name).join(', ') : '—')
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" onClick={(ev) => ev.stopPropagation()}>
        <div className="row">
          <h2 className="grow">{e.name}</h2>
          <button className="ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <BodyMap fill={roleFill(id)} />
        <Legend />
        <dl>
          <dt style={{ color: ROLE_COLOR.primary }}>Primary</dt>
          <dd>{names(e.primary)}</dd>
          <dt style={{ color: ROLE_COLOR.secondary }}>Secondary</dt>
          <dd>{names(e.secondary)}</dd>
          <dt style={{ color: ROLE_COLOR.involved }}>Involved</dt>
          <dd>{names(e.involved)}</dd>
        </dl>
        {e.note && <p className="muted">{e.note}</p>}
      </div>
    </div>
  )
}

function DayChips({ value, onChange, extra = [] }: { value: string; onChange: (v: string) => void; extra?: [string, string][] }) {
  const opts: [string, string][] = [...extra, ...PROGRAM.map((d): [string, string] => [d.id, d.name])]
  return (
    <div className="chips">
      {opts.map(([id, label]) => (
        <button key={id} className={value === id ? 'chip on' : 'chip'} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  )
}

function SessionSummary({ s }: { s: Session }) {
  const st = sessionStats(s)
  return (
    <>
      <div className="stats">
        <div>
          <b>{st.sets}</b>
          <span>sets</span>
        </div>
        <div>
          <b>{Math.round(st.volume).toLocaleString()}</b>
          <span>kg lifted</span>
        </div>
        <div>
          <b>{st.minutes}</b>
          <span>minutes</span>
        </div>
      </div>
      <MuscleOverview work={sessionWork(s)} />
    </>
  )
}

function ActiveWorkout(p: {
  s: Session
  update: (fn: (s: Session) => Session) => void
  finish: () => void
  cancel: () => void
  show: (id: string) => void
}) {
  const [, tick] = useState(0)
  useEffect(() => {
    const h = setInterval(() => tick((n) => n + 1), 15000)
    return () => clearInterval(h)
  }, [])
  const st = sessionStats(p.s)
  const total = p.s.items.reduce((n, it) => n + it.sets.length, 0)

  const patch = (i: number, j: number, change: Partial<Session['items'][0]['sets'][0]>) =>
    p.update((s) => ({
      ...s,
      items: s.items.map((it, a) =>
        a !== i ? it : { ...it, sets: it.sets.map((x, b) => (b !== j ? x : { ...x, ...change })) },
      ),
    }))

  return (
    <>
      <div className="card sticky">
        <div className="row">
          <h2 className="grow">{p.s.dayName}</h2>
          <span className="muted">
            {st.minutes} min · {st.sets}/{total} sets
          </span>
        </div>
      </div>
      {p.s.items.map((it, i) => {
        const e = exercise(it.exerciseId)
        const allDone = it.sets.every((x) => x.done)
        return (
          <div className={'card' + (allDone ? ' done' : '')} key={it.exerciseId}>
            <button className="row link" onClick={() => p.show(it.exerciseId)}>
              <span className="grow">
                {i + 1}. {e.name}
              </span>
              <span className="muted">muscles ›</span>
            </button>
            {e.note && <p className="muted small">{e.note}</p>}
            {it.sets.map((x, j) => (
              <div className="set" key={j}>
                <span className="muted">{j + 1}</span>
                <label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={x.reps}
                    onChange={(ev) => patch(i, j, { reps: Number(ev.target.value) })}
                  />
                  reps
                </label>
                <label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.25"
                    value={x.kg}
                    onChange={(ev) => patch(i, j, { kg: Number(ev.target.value) })}
                  />
                  kg
                </label>
                <button
                  className={x.done ? 'check on' : 'check'}
                  onClick={() => patch(i, j, { done: !x.done })}
                  aria-label={`Set ${j + 1} done`}
                >
                  ✓
                </button>
              </div>
            ))}
          </div>
        )
      })}
      <button className="primary" onClick={p.finish}>
        Finish workout
      </button>
      <button className="ghost wide" onClick={p.cancel}>
        Discard workout
      </button>
    </>
  )
}

export function App() {
  const [state, setState] = useState<State>(load)
  useEffect(() => save(state), [state])

  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab
    return TABS.includes(h) ? h : 'workout'
  })
  useEffect(() => {
    history.replaceState(null, '', '#' + tab)
    window.scrollTo(0, 0)
  }, [tab])

  const [sheet, setSheet] = useState<string | null>(null)
  const [justFinished, setJustFinished] = useState<Session | null>(null)
  const [openSession, setOpenSession] = useState<string | null>(null)
  const [programDay, setProgramDay] = useState(PROGRAM[0].id)
  const [scope, setScope] = useState('all')

  const upNext = nextDay(state.sessions)
  const [chosen, setChosen] = useState<string | null>(null)
  const startDay: Day = PROGRAM.find((d) => d.id === chosen) ?? upNext

  const month = Date.now() - 28 * 864e5
  const recent = state.sessions.filter((s) => s.start > month)
  const perWeek = recent.length >= 4 ? recent.length / 4 : 3

  const finish = () => {
    const a = state.active
    if (!a) return
    if (sessionStats(a).sets === 0 && !confirm('No sets are ticked. Finish anyway?')) return
    const done = { ...a, end: Date.now() }
    setState({ sessions: [...state.sessions, done], active: null })
    setJustFinished(done)
    setChosen(null)
    window.scrollTo(0, 0)
  }

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `gym-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  const importData = async (f: File | undefined) => {
    if (!f) return
    try {
      const s = JSON.parse(await f.text())
      if (!Array.isArray(s.sessions)) throw new Error()
      if (confirm(`Replace the data on this device with ${s.sessions.length} workouts from the file?`))
        setState({ sessions: s.sessions, active: s.active ?? null })
    } catch {
      alert('That file is not a Gym Programmer backup.')
    }
  }

  const day = PROGRAM.find((d) => d.id === programDay)!
  const scopeWork: Work[] =
    scope === 'all'
      ? PROGRAM.flatMap(dayWork)
      : scope === 'logged'
        ? recent.flatMap(sessionWork)
        : dayWork(PROGRAM.find((d) => d.id === scope)!)

  return (
    <div className="app">
      <main>
        {tab === 'workout' &&
          (state.active ? (
            <ActiveWorkout
              s={state.active}
              update={(fn) => setState((st) => (st.active ? { ...st, active: fn(st.active) } : st))}
              finish={finish}
              cancel={() => confirm('Discard this workout? Nothing will be saved.') && setState({ ...state, active: null })}
              show={setSheet}
            />
          ) : justFinished ? (
            <>
              <h1>Workout done</h1>
              <p className="muted">
                {justFinished.dayName} · {fmtDate(justFinished.start)}
              </p>
              <SessionSummary s={justFinished} />
              <button className="primary" onClick={() => setJustFinished(null)}>
                Close
              </button>
            </>
          ) : (
            <>
              <h1>Workout</h1>
              <p className="muted">
                Next in your rotation: <b>{upNext.name}</b>
              </p>
              <DayChips value={startDay.id} onChange={setChosen} />
              <div className="card">
                <h3>{startDay.name}</h3>
                <p className="muted">
                  {startDay.items.length} exercises · {startDay.items.reduce((n, x) => n + x.sets.length, 0)} sets
                </p>
                <BodyMap fill={heatFill(tally(dayWork(startDay)))} />
              </div>
              <button
                className="primary"
                onClick={() => setState({ ...state, active: startSession(startDay, state.sessions) })}
              >
                Start workout
              </button>
            </>
          ))}

        {tab === 'program' && (
          <>
            <h1>Program</h1>
            <DayChips value={programDay} onChange={setProgramDay} />
            <div className="card">
              {day.items.map((it, i) => (
                <button className="row link" key={it.exerciseId} onClick={() => setSheet(it.exerciseId)}>
                  <span className="grow">
                    {i + 1}. {exercise(it.exerciseId).name}
                    <span className="muted small block">
                      {it.sets.map((s) => `${s.reps}×${num(s.kg)}`).join('  ')} kg
                    </span>
                  </span>
                  <span className="muted">›</span>
                </button>
              ))}
            </div>
            <p className="hint">Tap an exercise to see its muscles.</p>
          </>
        )}

        {tab === 'muscles' && (
          <>
            <h1>Muscles</h1>
            <DayChips
              value={scope}
              onChange={setScope}
              extra={[
                ['all', 'Whole rotation'],
                ['logged', 'Last 28 days'],
              ]}
            />
            {scope === 'logged' && recent.length === 0 ? (
              <p className="muted">No workouts logged in the last 28 days.</p>
            ) : (
              <MuscleOverview key={scope} work={scopeWork} />
            )}
            {scope === 'all' && (
              <>
                <h2>Recommendations</h2>
                <p className="muted small">
                  Based on {num(perWeek)} sessions a week
                  {recent.length >= 4 ? ' (your last 28 days)' : ' (assumed until you have logged four workouts)'}.
                </p>
                {recommend(PROGRAM, perWeek).map((r, i) => (
                  <div className={'card rec ' + r.level} key={i}>
                    <h3>{r.title}</h3>
                    <p>{r.detail}</p>
                  </div>
                ))}
              </>
            )}
          </>
        )}

        {tab === 'history' && (
          <>
            <h1>History</h1>
            {state.sessions.length === 0 && <p className="muted">No workouts yet.</p>}
            {[...state.sessions].reverse().map((s) => {
              const st = sessionStats(s)
              const open = openSession === s.id
              return (
                <div className="card" key={s.id}>
                  <button className="row link" onClick={() => setOpenSession(open ? null : s.id)}>
                    <span className="grow">
                      {s.dayName}
                      <span className="muted small block">
                        {fmtDate(s.start)} · {st.sets} sets · {st.minutes} min
                      </span>
                    </span>
                    <span className="muted">{open ? '▾' : '›'}</span>
                  </button>
                  {open && (
                    <>
                      <SessionSummary s={s} />
                      <button
                        className="ghost wide"
                        onClick={() =>
                          confirm('Delete this workout?') &&
                          setState({ ...state, sessions: state.sessions.filter((x) => x.id !== s.id) })
                        }
                      >
                        Delete workout
                      </button>
                    </>
                  )}
                </div>
              )
            })}
            <h2>Backup</h2>
            <p className="muted small">Workouts are stored only in this browser. Export a file now and then.</p>
            <div className="row gap">
              <button className="secondary grow" onClick={exportData}>
                Export
              </button>
              <label className="secondary grow file">
                Import
                <input type="file" accept="application/json" onChange={(e) => importData(e.target.files?.[0])} />
              </label>
            </div>
          </>
        )}
      </main>

      <nav>
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
            {t === 'workout' && state.active && <span className="live" />}
          </button>
        ))}
      </nav>

      {sheet && <ExerciseSheet id={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}
