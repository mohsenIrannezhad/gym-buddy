import { useEffect, useRef, useState } from 'react'
import { BodyMap } from './BodyMap'
import { CardioCard, ExerciseCard, ReorderList, swap } from './Cards'
import { unitName } from './units'
import { cardioName } from './cardio'
import { dayWork, daySets, heatFill, tally } from './analysis'
import { exercise } from './data/exercises'
import type { Day, ProgramItem } from './data/program'
import { fmtDate, SessionSummary, setText, shortDate } from './shared'
import { activeMs, exerciseHistory, nextDay, sessionStats, startSession, uid, useStore, type Session, type SessionItem } from './store'

const REST_OPTIONS = [0, 45, 60, 90, 120, 180]
const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')
  return `${h ? h + ':' : ''}${mm}:${String(s % 60).padStart(2, '0')}`
}

function beep() {
  try {
    const ac = new AudioContext()
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.2, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.5)
    o.connect(g).connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + 0.5)
  } catch {
    /* sound is optional */
  }
  navigator.vibrate?.([200, 100, 200])
}

export function RestSelect() {
  const { state, set } = useStore()
  return (
    <label className="rest-select">
      Rest timer
      <select value={state.restSec} onChange={(e) => set((s) => ({ ...s, restSec: Number(e.target.value) }))}>
        {REST_OPTIONS.map((r) => (
          <option key={r} value={r}>
            {r ? `${r} s` : 'off'}
          </option>
        ))}
      </select>
    </label>
  )
}

function Active({ s, onFinish }: { s: Session; onFinish: (s: Session, sure?: boolean) => void }) {
  const { state, set, open, restEnd, setRestEnd } = useStore()
  const [now, setNow] = useState(Date.now())
  const rung = useRef(restEnd)
  const [editing, setEditing] = useState(false)
  const [stopping, setStopping] = useState(false)

  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(h)
  }, [])
  useEffect(() => {
    if (restEnd && now >= restEnd && rung.current !== restEnd) {
      rung.current = restEnd
      beep()
    }
  }, [now, restEnd])

  // Keep the screen on during a workout where the browser allows it.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    const acquire = () =>
      navigator.wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => undefined)
    const onVisible = () => document.visibilityState === 'visible' && acquire()
    acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => undefined)
    }
  }, [])

  const update = (fn: (x: Session) => Session) => set((st) => (st.active ? { ...st, active: fn(st.active) } : st))
  const setItem = (i: number, fn: (it: SessionItem) => SessionItem) =>
    update((x) => ({ ...x, items: x.items.map((it, a) => (a !== i ? it : fn(it))) }))

  const st = sessionStats(s)
  const total = s.items.reduce((n, it) => n + it.sets.length, 0)
  const left = restEnd ? (restEnd - now) / 1000 : 0
  const paused = !!s.pausedAt
  const worked = activeMs(s, now) / 1000
  const allDone = total > 0 && st.sets === total
  const current = s.items.findIndex((it) => it.sets.some((x) => !x.done))
  const pause = () => {
    setRestEnd(0)
    update((x) => (x.pausedAt ? x : { ...x, pausedAt: Date.now() }))
  }
  const resume = () => update((x) => (x.pausedAt ? { ...x, pausedMs: (x.pausedMs ?? 0) + (Date.now() - x.pausedAt), pausedAt: undefined } : x))
  const discard = () => {
    setRestEnd(0)
    set((x) => ({ ...x, active: null }))
  }

  return (
    <>
      <div className="row">
        <h1 className="grow">{s.dayName}</h1>
        <button className="pill big" onClick={() => setEditing(!editing)}>
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>
      <div className={'wctl' + (paused ? ' paused' : '')}>
        <div className="row">
          <strong className="wclock grow">{clock(worked)}</strong>
          <span className={'wstate' + (paused ? ' paused' : '')}>{paused ? 'Paused' : 'In progress'}</span>
        </div>
        <p className="muted small">
          {fmtDate(s.start)}, started {new Date(s.start).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {total ? `/ sets done` : 'cardio only'}
          {(s.pausedMs ?? 0) > 0 || paused ? ` · paused ${clock(((s.pausedMs ?? 0) + (s.pausedAt ? now - s.pausedAt : 0)) / 1000)}` : ''}
        </p>
        <div className="track" role="img" aria-label={`${st.sets} of ${total} sets done`}>
          <i style={{ width: `${total ? (st.sets / total) * 100 : 0}%` }} />
        </div>
        {!stopping ? (
          <div className="row gap wbtns">
            <button className="secondary grow" onClick={paused ? resume : pause}>
              {paused ? '▶ Resume' : '❚❚ Pause'}
            </button>
            <button className="wfinish grow" onClick={() => onFinish(s)}>
              ✓ Finish
            </button>
            <button className="secondary" onClick={() => setStopping(true)} aria-label="Stop workout">
              ■ Stop
            </button>
          </div>
        ) : (
          <div className="wstop">
            <p>
              <strong>Stop this workout?</strong>{' '}
              {st.sets > 0 ? `${st.sets} set${st.sets === 1 ? '' : 's'} done so far.` : 'No sets are ticked yet.'}
            </p>
            {(st.sets > 0 || !!s.cardio?.length) && (
              <button className="wfinish" onClick={() => onFinish(s, true)}>
                Stop and save what I did
              </button>
            )}
            <button className="danger" onClick={() => confirm('Discard this workout? Nothing will be saved.') && discard()}>
              Stop and discard
            </button>
            <button className="secondary" onClick={() => setStopping(false)}>
              Keep going
            </button>
          </div>
        )}
      </div>
      <input
        className="noteline"
        placeholder="Type a workout note…"
        value={s.note ?? ''}
        onChange={(e) => update((x) => ({ ...x, note: e.target.value }))}
      />
      <RestSelect />

      {!editing && <CardioCard list={s.cardio ?? []} onChange={(cardio) => update((x) => ({ ...x, cardio }))} />}
      {editing && (
        <ReorderList
          ids={s.items.map((it) => it.exerciseId)}
          onMove={(i, delta) => update((x) => ({ ...x, items: swap(x.items, i, delta) }))}
          onRemove={(i) => confirm('Remove this exercise from this workout?') && update((x) => ({ ...x, items: x.items.filter((_, a) => a !== i) }))}
        />
      )}
      {!editing && s.items.map((it, i) => {
        const prev = exerciseHistory(state.sessions, it.exerciseId).at(-1)
        return (
          <ExerciseCard
            key={i}
            exerciseId={it.exerciseId}
            sets={it.sets}
            note={it.note}
            info={prev ? `Last ${shortDate(prev.t)}: ${prev.sets.map(setText).join(' ')} (${unitName()}×reps)` : undefined}
            hint={it.hint}
            status={it.sets.length > 0 && it.sets.every((x) => x.done) ? 'done' : i === current ? 'current' : undefined}
            progress={`${it.sets.filter((x) => x.done).length}/${it.sets.length}`}
            onSets={(fn) => setItem(i, (x) => ({ ...x, sets: fn(x.sets) }))}
            onNote={(note) => setItem(i, (x) => ({ ...x, note }))}
            onTick={(j, done) => {
              // Ticking a set while paused means the workout is going again.
              if (done) resume()
              setItem(i, (x) => ({ ...x, sets: x.sets.map((y, b) => (b !== j ? y : { ...y, done })) }))
              if (done && state.restSec) setRestEnd(Date.now() + state.restSec * 1000)
            }}
            onOpen={(first) => open({ k: 'exercise', id: it.exerciseId, first })}
            blank={(last) => ({ ...last, done: false, warm: false, tag: undefined })}
          />
        )
      })}

      <button
        className="secondary"
        onClick={() =>
          open({
            k: 'picker',
            title: 'Add exercise to this workout',
            onPick: (id) =>
              update((x) => ({
                ...x,
                items: [...x.items, { exerciseId: id, sets: [1, 2, 3].map(() => ({ reps: 12, kg: 0, done: false })) }],
              })),
          })
        }
      >
        + Add exercise
      </button>
      <button className="wfinish" onClick={() => onFinish(s)}>
        ✓ Finish workout
      </button>

      <div className={'floater' + (paused ? ' paused' : left > 0 ? ' resting' : allDone ? ' resting' : '')}>
        {paused ? (
          <>
            <b>Paused {clock(worked)}</b>
            <button onClick={resume}>▶ Resume</button>
          </>
        ) : left > 0 ? (
          <>
            <b>Rest {clock(left + 0.99)}</b>
            <button onClick={() => setRestEnd(restEnd + 30000)}>+30 s</button>
            <button onClick={() => setRestEnd(0)}>Skip</button>
          </>
        ) : allDone ? (
          <>
            <b>All sets done</b>
            <button onClick={() => onFinish(s)}>✓ Finish</button>
          </>
        ) : (
          <>
            <b>{clock(worked)}</b>
            <button onClick={pause} aria-label="Pause workout">
              ❚❚
            </button>
          </>
        )}
      </div>
    </>
  )
}

const agoText = (t: number | undefined) => {
  if (t === undefined) return 'Not performed yet'
  const d = Math.floor((Date.now() - t) / 864e5)
  return `Last performed: ${d === 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'}`
}

/** One day of the program: the plan is edited in place and started from here. */
function DayView({ day, onBack }: { day: Day; onBack: () => void }) {
  const { state, set, edit, open, setRestEnd } = useStore()
  const index = state.program.indexOf(day)
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState(false)
  const lastOfDay = [...state.sessions].reverse().find((x) => x.dayId === day.id)
  const setDay = (fn: (d: Day) => Day) => set((s) => ({ ...s, program: s.program.map((d) => (d.id === day.id ? fn(d) : d)) }))
  const setItem = (i: number, fn: (it: ProgramItem) => ProgramItem) =>
    setDay((d) => ({ ...d, items: d.items.map((it, a) => (a !== i ? it : fn(it))) }))
  const moveDay = (delta: number) =>
    edit((p) => {
      const q = [...p]
      ;[q[index], q[index + delta]] = [q[index + delta], q[index]]
      return q
    })

  return (
    <>
      <div className="row">
        <button className="pill big" onClick={onBack}>
          ‹ Back
        </button>
        <span className="grow" />
        <button className="pill big" onClick={() => setEditing(!editing)}>
          {editing ? 'Done' : 'Edit'}
        </button>
        <button className="pill big" onClick={() => setMenu(true)} aria-label="More actions">
          ⋯
        </button>
      </div>
      {menu && (
        <div className="sheet-back centre" onClick={() => setMenu(false)}>
          <div className="menu" onClick={() => setMenu(false)}>
            <p>{day.name}</p>
            <button
              onClick={() => {
                const copy = { ...structuredClone(day), id: uid(), name: day.name + ' copy' }
                edit((p) => p.flatMap((d) => (d.id === day.id ? [d, copy] : [d])), `Duplicated ${day.name}`)
              }}
            >
              Duplicate workout
            </button>
            <button disabled={index === 0} onClick={() => moveDay(-1)}>
              Move earlier in rotation
            </button>
            <button disabled={index === state.program.length - 1} onClick={() => moveDay(1)}>
              Move later in rotation
            </button>
            <button
              className="danger"
              disabled={state.program.length === 1}
              onClick={() => {
                if (!confirm(`Delete ${day.name} from the program?`)) return
                edit((p) => p.filter((d) => d.id !== day.id), `Deleted ${day.name}`)
                onBack()
              }}
            >
              Delete workout
            </button>
            <button>Cancel</button>
          </div>
        </div>
      )}
      <input className="title-input" value={day.name} placeholder="Enter workout name" aria-label="Workout name" onChange={(e) => setDay((d) => ({ ...d, name: e.target.value }))} />
      <p className="accent">{agoText(lastOfDay?.start)}</p>
      <p className="muted small">
        {day.items.length} exercises · {daySets(day)} working sets · day {index + 1} of {state.program.length} in the rotation
      </p>

      {!editing && <CardioCard list={day.cardio ?? []} onChange={(cardio) => setDay((d) => ({ ...d, cardio: cardio.length ? cardio : undefined }))} />}
      {editing && (
        <ReorderList
          ids={day.items.map((it) => it.exerciseId)}
          onMove={(i, delta) => setDay((d) => ({ ...d, items: swap(d.items, i, delta) }))}
          onRemove={(i) => edit((p) => p.map((d) => (d.id !== day.id ? d : { ...d, items: d.items.filter((_, a) => a !== i) })), `Removed ${exercise(day.items[i].exerciseId).name}`)}
        />
      )}
      {!editing && day.items.map((it, i) => (
        <ExerciseCard
          key={i + it.exerciseId}
          exerciseId={it.exerciseId}
          sets={it.sets}
          note={it.note}
          onSets={(fn) => setItem(i, (x) => ({ ...x, sets: fn(x.sets) }))}
          onNote={(note) => setItem(i, (x) => ({ ...x, note: note || undefined }))}
          // Ticking a set in the plan starts the workout with that set already done.
          onTick={(j) => {
            set((x) => {
              if (x.active) return x
              const s = startSession(day, x)
              return { ...x, active: { ...s, items: s.items.map((y, a) => (a !== i ? y : { ...y, sets: y.sets.map((z, b) => (b !== j ? z : { ...z, done: true })) })) } }
            })
            if (state.restSec) setRestEnd(Date.now() + state.restSec * 1000)
          }}
          onOpen={(first) => open({ k: 'exercise', id: it.exerciseId, at: { dayId: day.id, index: i }, first })}
          blank={(last) => ({ ...last, warm: false, tag: undefined })}
        />
      ))}

      <button
        className="secondary"
        onClick={() =>
          open({
            k: 'picker',
            title: `Add to ${day.name}`,
            onPick: (id) =>
              edit(
                (p) =>
                  p.map((d) =>
                    d.id !== day.id ? d : { ...d, items: [...d.items, { exerciseId: id, sets: [1, 2, 3].map(() => ({ reps: 12, kg: 0 })) }] },
                  ),
                `Added ${exercise(id).name}`,
              ),
          })
        }
      >
        + Add exercise
      </button>
      {day.items.length > 0 && (
        <div className="card">
          <h3>Muscles trained</h3>
          <BodyMap fill={heatFill(tally(dayWork(day)))} />
        </div>
      )}
      <div className="startbar">
        <button
          className="primary"
          disabled={day.items.length === 0 && !day.cardio?.length}
          onClick={() => {
            set((x) => ({ ...x, active: startSession(day, x) }))
            window.scrollTo(0, 0)
          }}
        >
          {day.items.length || day.cardio?.length ? 'Start workout' : 'Add an exercise or cardio to start'}
        </button>
      </div>
    </>
  )
}

export function WorkoutsTab() {
  const { state, set, open, setRestEnd } = useStore()
  const [finished, setFinished] = useState<Session | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [fresh, setFresh] = useState<{ id: string; name: string } | null>(null)
  const upNext = nextDay(state.program, state.sessions)
  const day = state.program.find((d) => d.id === chosen)

  if (state.active)
    return (
      <Active
        s={state.active}
        onFinish={(a, sure) => {
          const ticked = sessionStats(a).sets
          const open = a.items.reduce((n, it) => n + it.sets.length, 0) - ticked
          if (ticked === 0 && !a.cardio?.length) {
            if (!confirm('No sets are ticked. Finish anyway?')) return
          } else if (open > 0 && !sure && !confirm(`${open} set${open === 1 ? ' is' : 's are'} not ticked. Finish and save the workout as it is?`)) return
          const end = Date.now()
          // A workout finished while paused ends at the moment it was paused.
          const done: Session = { ...a, end, pausedMs: (a.pausedMs ?? 0) + (a.pausedAt ? end - a.pausedAt : 0), pausedAt: undefined, note: a.note?.trim() || undefined }
          set((x) => ({ ...x, sessions: [...x.sessions, done], active: null }))
          setRestEnd(0)
          setFinished(done)
          setChosen(null)
          window.scrollTo(0, 0)
        }}
      />
    )

  if (finished)
    return (
      <>
        <h1>Workout done</h1>
        <p className="accent">
          {finished.dayName} · {fmtDate(finished.start)}
        </p>
        <SessionSummary s={finished} />
        <button className="primary" onClick={() => setFinished(null)}>
          Close
        </button>
        <button
          className="ghost wide"
          onClick={() => {
            // Reopen: the time since finishing counts as a pause.
            const back: Session = { ...finished, end: undefined, pausedMs: (finished.pausedMs ?? 0) + (Date.now() - (finished.end ?? Date.now())) }
            set((x) => ({ ...x, sessions: x.sessions.filter((y) => y.id !== finished.id), active: back }))
            setFinished(null)
          }}
        >
          Finished by mistake? Reopen this workout
        </button>
      </>
    )

  if (day)
    return (
      <DayView
        day={day}
        onBack={() => {
          // A workout made with "+ New" and left untouched is not kept.
          if (fresh && fresh.id === day.id && fresh.name === day.name && !day.items.length && !day.cardio?.length)
            set((x) => ({ ...x, program: x.program.filter((d) => d.id !== day.id) }))
          setFresh(null)
          setChosen(null)
        }}
      />
    )

  return (
    <>
      <div className="row">
        <h1 className="grow">Workouts</h1>
        <button className="pill big" onClick={() => open({ k: 'settings' })} aria-label="Settings">
          ⚙
        </button>
        <button
          className="pill big"
          aria-label="Add a workout"
          onClick={() => {
            const id = uid()
            const name = `Day ${state.program.length + 1}`
            set((x) => ({ ...x, program: [...x.program, { id, name, items: [] }] }))
            setFresh({ id, name })
            setChosen(id)
          }}
        >
          + New
        </button>
      </div>
      <div className="card list">
        {state.program.map((d) => {
          const last = [...state.sessions].reverse().find((x) => x.dayId === d.id)
          return (
            <button className="row link top" key={d.id} onClick={() => (setChosen(d.id), window.scrollTo(0, 0))}>
              <span className="grow">
                <span className="wname">
                  {d.name}
                  {d.id === upNext.id && <span className="badge">Next</span>}
                </span>
                {d.items.slice(0, 4).map((it, i) => (
                  <span className="muted small block" key={i}>
                    {it.sets.length}× {exercise(it.exerciseId).name}
                  </span>
                ))}
                {d.items.length > 4 && <span className="muted small block">+ {d.items.length - 4} more exercises</span>}
                {d.cardio?.map((c, i) => (
                  <span className="muted small block" key={'c' + i}>
                    {c.minutes} min {cardioName(c)}
                  </span>
                ))}
                {d.items.length === 0 && !d.cardio?.length && <span className="muted small block">Nothing added yet</span>}
                <span className="accent small block">{agoText(last?.start)}</span>
              </span>
              <span className="muted">›</span>
            </button>
          )
        })}
      </div>
      <p className="hint">Tap a workout to see it, change it, and start it. “Next” follows your rotation.</p>
    </>
  )
}
