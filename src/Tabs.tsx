import { useState } from 'react'
import { BarChart, DotGrid } from './Chart'
import { dayWork, eff, recommend, roleFill, tally, type Work } from './analysis'
import { MiniMap } from './BodyMap'
import { exercise, groupOf } from './data/exercises'
import { GROUPS, MUSCLES, MUSCLE_IDS } from './data/muscles'
import { Chips, dayOptions, MuscleOverview, num, SessionSummary } from './shared'
import { defaultProgram, normalise, sessionStats, sessionWork, useStore, type State } from './store'
import { RestSelect } from './Workout'

const DAY_MS = 864e5

export function MusclesTab() {
  const { state, edit, perWeek, perWeekLogged } = useStore()
  const [scope, setScope] = useState('all')
  const span = scope.startsWith('last') ? Number(scope.slice(4)) : 0
  const logged = state.sessions.filter((s) => s.start > Date.now() - span * DAY_MS)
  const work: Work[] =
    scope === 'all'
      ? state.program.flatMap(dayWork)
      : span
        ? logged.flatMap(sessionWork)
        : dayWork(state.program.find((d) => d.id === scope) ?? state.program[0])

  const t = tally(work)
  const groups = GROUPS.map((g) => ({
    g,
    v: MUSCLE_IDS.filter((m) => MUSCLES[m].group === g).reduce((n, m) => n + eff(t[m]), 0),
  }))
  const gmax = Math.max(1, ...groups.map((x) => x.v))

  return (
    <>
      <h1>Muscles</h1>
      <Chips
        value={scope}
        onChange={setScope}
        options={[['all', 'Whole rotation'], ['last7', 'Last 7 days'], ['last14', 'Last 14 days'], ['last28', 'Last 28 days'], ...dayOptions(state.program)]}
      />
      {span > 0 && logged.length === 0 ? (
        <p className="muted">No workouts logged in the last {span} days.</p>
      ) : (
        <>
          {span > 0 && (
            <p className="muted small">
              {logged.length} workout{logged.length > 1 ? 's' : ''} logged in this period.
            </p>
          )}
          <MuscleOverview key={scope} work={work} />
          <div className="card">
            <div className="row head">
              <span className="grow">Body area</span>
              <span>Effective sets</span>
            </div>
            {groups.map(({ g, v }) => (
              <div className="row bar-row" key={g}>
                <span className="grow">
                  {g}
                  <span className="bar" style={{ width: `${(v / gmax) * 100}%` }} />
                </span>
                <span className="muted">{num(v)}</span>
              </div>
            ))}
            <p className="muted small">A primary set counts as 1 and a secondary set as 0.5. Warm-up sets are left out.</p>
          </div>
        </>
      )}
      {scope === 'all' && (
        <>
          <h2>Recommendations</h2>
          <p className="muted small">
            Based on {num(Math.round(perWeek * 10) / 10)} sessions a week
            {perWeekLogged ? ' (your last 28 days)' : ' (assumed until you have logged four workouts)'}. Each button changes the
            program and can be undone.
          </p>
          {recommend(state.program, perWeek).map((r, i) => (
            <div className={'card rec ' + r.level} key={i}>
              <h3>{r.title}</h3>
              <p>{r.detail}</p>
              {r.actions?.map((a) => (
                <button className="action" key={a.label} onClick={() => edit(a.apply, a.label)}>
                  {a.label}
                </button>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  )
}

/** Monday 00:00 of the week containing t. */
const weekStart = (t: number) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}
const dayKey = (t: number | Date) => new Date(t).toDateString()
const duration = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} hr ${min % 60} min` : `${min} min`)

const AI_QUESTIONS: [string, string][] = [
  ['Review my last 90 days', 'Review my last 90 days of training. What is going well, what is not, and what should I change first?'],
  ['Spot gaps in my training', 'Spot the gaps in my training: muscles or movement patterns I neglect, imbalances, and exercises that overlap too much. Suggest specific additions and removals.'],
  ['Help me break through plateaus', 'Find the exercises where my weights or reps have stalled and give me a concrete plan to progress on each.'],
]

/** Plain-text summary of the program and the last 90 days, to paste into an AI assistant. */
function aiPrompt(state: State, question: string): string {
  const since = Date.now() - 90 * DAY_MS
  const recent = state.sessions.filter((s) => s.start >= since)
  const sets = (xs: { reps: number; kg: number; warm?: boolean }[]) => xs.map((x) => `${x.warm ? 'w' : ''}${num(x.kg)}x${x.reps}`).join(' ')
  const t = tally(recent.flatMap(sessionWork))
  const lines = [
    question,
    '',
    'Notation: sets are written kg x reps; a leading w marks a warm-up set.',
    'I rotate through these workouts in order, 2 to 4 gym days a week.',
    '',
    'MY PROGRAM',
    ...state.program.flatMap((d) => [`${d.name}:`, ...d.items.map((it) => `- ${exercise(it.exerciseId).name}: ${sets(it.sets)}${it.note ? ` (${it.note})` : ''}`)]),
    '',
    `LOGGED WORKOUTS, LAST 90 DAYS (${recent.length})`,
    ...(recent.length
      ? recent.flatMap((s) => [
          `${new Date(s.start).toISOString().slice(0, 10)} ${s.dayName}, ${sessionStats(s).minutes} min${s.note ? `, note: ${s.note}` : ''}`,
          ...s.items.filter((it) => it.sets.some((x) => x.done)).map((it) => `- ${exercise(it.exerciseId).name}: ${sets(it.sets.filter((x) => x.done))}`),
        ])
      : ['None logged yet, so base the answer on the program.']),
  ]
  if (recent.length)
    lines.push(
      '',
      'WORKING SETS PER MUSCLE OVER THOSE 90 DAYS (primary / secondary)',
      ...MUSCLE_IDS.map((m) => `- ${MUSCLES[m].name}: ${t[m].p} / ${t[m].s}`),
    )
  return lines.join('\n')
}

/** Fixed colour per body area (validated categorical palette for the dark surface). */
const GROUP_COLOR: Record<string, string> = { Chest: '#338ced', Back: '#e76624', Shoulders: '#00a888', Arms: '#d28e05', Core: '#e24d8b', Legs: '#0aac23' }

const PREFILL: [State['prefill'], string, string][] = [
  ['any', 'Any workout', 'Last session in which you did the exercise.'],
  ['same', 'Same workout', 'Last session of the same workout.'],
  ['template', 'Workout plan', 'Fixed until you edit the workout.'],
]

export function LogTab() {
  const { state, set, edit, open: openSheet } = useStore()
  const [more, setMore] = useState(false)
  const [ai, setAi] = useState(false)
  const askAi = async (question: string) => {
    const text = aiPrompt(state, question)
    try {
      const file = new File([text], 'Gym Buddy - last 90 days.txt', { type: 'text/plain' })
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: 'Gym Buddy – last 90 days' })
      if (navigator.share) return await navigator.share({ text })
      await navigator.clipboard.writeText(text)
      alert('Copied. Paste it into Claude, ChatGPT or Gemini.')
    } catch (e) {
      // Closing the share sheet is not an error; anything else falls back to the clipboard.
      if ((e as Error).name === 'AbortError') return
      await navigator.clipboard.writeText(text).then(() => alert('Copied. Paste it into Claude, ChatGPT or Gemini.')).catch(() => alert('Could not share or copy the text.'))
    }
  }
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState('13')
  const first = state.sessions[0]?.start ?? Date.now()
  const span = period === 'all' ? Math.min(104, Math.max(13, Math.ceil((Date.now() - first) / (7 * 864e5)) + 1)) : Number(period)

  // Weekly totals for the chosen period; the label is the month name on the first week that starts in it.
  const weeks = Array.from({ length: span }, (_, i) => {
    const from = weekStart(Date.now())
    from.setDate(from.getDate() - 7 * (span - 1 - i))
    const to = new Date(from)
    to.setDate(to.getDate() + 7)
    const done = state.sessions
      .filter((s) => s.start >= from.getTime() && s.start < to.getTime())
      .flatMap((s) => s.items.flatMap((it) => it.sets.filter((x) => x.done)))
    const kg = done.reduce((n, x) => n + x.kg * x.reps, 0)
    const reps = done.reduce((n, x) => n + x.reps, 0)
    const end = new Date(to.getTime() - 864e5)
    const dm = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    const monthStart = from.getDate() <= 7 && (span <= 26 || from.getMonth() % 3 === 0)
    return {
      from: from.getTime(),
      title: `${dm(from)} – ${dm(end)} ${end.getFullYear()}`,
      x: (i === 0 && span <= 26) || monthStart ? from.toLocaleDateString(undefined, { month: 'short' }) : '',
      v: Math.round(kg / 100) / 10,
      avg: reps ? Math.round((kg / reps) * 10) / 10 : 0,
    }
  })

  // Working sets per exercise and per body area (by primary muscle) in the chosen period.
  const counts = new Map<string, number>()
  for (const s of state.sessions.filter((x) => x.start >= weeks[0].from))
    for (const w of sessionWork(s)) if (w.sets) counts.set(w.exerciseId, (counts.get(w.exerciseId) ?? 0) + w.sets)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const totalSets = top.reduce((n, x) => n + x[1], 0)
  const areas = GROUPS.map((g) => ({ g, v: top.filter(([id]) => groupOf(exercise(id)) === g).reduce((n, x) => n + x[1], 0) }))

  const dayNames = [...new Map(state.sessions.map((s) => [s.dayId, s.dayName])).entries()]
  const query = q.trim().toLowerCase()
  const shown = [...state.sessions]
    .reverse()
    .filter((s) => filter === 'all' || s.dayId === filter)
    .filter(
      (s) =>
        !query ||
        s.dayName.toLowerCase().includes(query) ||
        s.note?.toLowerCase().includes(query) ||
        s.items.some((it) => it.sets.some((x) => x.done) && exercise(it.exerciseId).name.toLowerCase().includes(query)),
    )
  const months = [...new Set(shown.map((s) => new Date(s.start).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })))]

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `gym-buddy-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  const importData = async (f: File | undefined) => {
    if (!f) return
    try {
      const s = JSON.parse(await f.text())
      if (!Array.isArray(s.sessions)) throw new Error()
      if (confirm(`Replace the data on this device with the ${s.sessions.length} workouts and the program from the file?`))
        set(() => normalise(s))
    } catch {
      alert('That file is not a Gym Buddy backup.')
    }
  }

  return (
    <>
      <div className="row">
        <h1 className="grow">Log</h1>
        <button className="pill big" onClick={() => setAi(true)} aria-label="Ask an AI about my training">
          ✦ Ask AI
        </button>
        <button className="pill big" onClick={exportData}>
          Export
        </button>
      </div>

      {ai && (
        <div className="sheet-back centre" onClick={() => setAi(false)}>
          <div className="menu" onClick={() => setAi(false)}>
            <p className="muted small">
              Sends your program and last 90 days as text to an AI app you choose, such as Claude, ChatGPT or Gemini.
            </p>
            {AI_QUESTIONS.map(([title, question]) => (
              <button key={title} onClick={() => askAi(question)}>
                {title}
              </button>
            ))}
            <button>Cancel</button>
          </div>
        </div>
      )}

      <h2 className="rule">Consistency</h2>
      <div className="card">
        <DotGrid label="Days with a workout, last 14 weeks" days={new Set(state.sessions.map((s) => dayKey(s.start)))} />
      </div>

      <h2 className="rule">Trends</h2>
      <Chips value={period} onChange={setPeriod} options={[['13', '3 months'], ['26', '6 months'], ['52', 'Year'], ['all', 'All']]} />
      <div className="card">
        <h3>
          Volume <span className="muted normal">tonnes lifted per week</span>
        </h3>
        <BarChart key={period} label="Tonnes lifted per week" unit="tonnes" bars={weeks} />
      </div>
      <div className="card">
        <h3>
          Strength <span className="muted normal">average weight per rep, kg</span>
        </h3>
        <BarChart key={period} label="Average weight per rep by week" unit="kg per rep" bars={weeks.map((w) => ({ ...w, v: w.avg }))} />
      </div>

      {totalSets > 0 && (
        <>
          <h2 className="rule">Most performed, sets</h2>
          <div className="card">
            <div className="stack" role="img" aria-label="Share of working sets by body area">
              {areas
                .filter((a) => a.v > 0)
                .map((a) => (
                  <span key={a.g} style={{ flexGrow: a.v, background: GROUP_COLOR[a.g] }} />
                ))}
            </div>
            <div className="stack-legend">
              {areas.map((a) => (
                <span key={a.g}>
                  <span className="dot" style={{ background: GROUP_COLOR[a.g] }} />
                  {a.g} <span className="muted">{Math.round((a.v / totalSets) * 100)}%</span>
                </span>
              ))}
            </div>
            <p className="muted small">Working sets, counted for the primary muscle group only.</p>
          </div>
          <div className="card list">
            {top.slice(0, more ? 30 : 5).map(([id, n]) => (
              <button className="row link" key={id} onClick={() => openSheet({ k: 'exercise', id, first: 'history' })}>
                <MiniMap fill={roleFill(exercise(id))} />
                <span className="grow">{exercise(id).name}</span>
                <span className="muted">{n} ›</span>
              </button>
            ))}
            {top.length > 5 && (
              <button className="row link accent centre-text" onClick={() => setMore(!more)}>
                {more ? 'Show fewer' : 'Show more'}
              </button>
            )}
          </div>
        </>
      )}

      <h2 className="rule">
        {state.sessions.length} session{state.sessions.length === 1 ? '' : 's'}
      </h2>
      {state.sessions.length === 0 ? (
        <p className="muted">No workouts yet. Finished workouts appear here.</p>
      ) : (
        <>
          <input className="search" placeholder="Filter by workout, exercise or note" value={q} onChange={(e) => setQ(e.target.value)} />
          {dayNames.length > 1 && <Chips value={filter} onChange={setFilter} options={[['all', 'All'], ...dayNames]} />}
          {shown.length === 0 && <p className="muted">No workout matches.</p>}
        </>
      )}
      {months.map((month) => (
        <div key={month}>
          <h3 className="month">{month}</h3>
          <div className="card list">
            {shown
              .filter((s) => new Date(s.start).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) === month)
              .map((s) => {
                const st = sessionStats(s)
                const open = openId === s.id
                const d = new Date(s.start)
                return (
                  <div className="link" key={s.id}>
                    <button className="row" onClick={() => setOpenId(open ? null : s.id)}>
                      <span className="datetile">
                        <small>{d.toLocaleDateString(undefined, { weekday: 'short' })}</small>
                        {d.getDate()}
                      </span>
                      <span className="grow">
                        {s.dayName}
                        <span className="muted small block">
                          {d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {duration(st.minutes)} · {st.sets} sets
                        </span>
                      </span>
                      <span className="muted">{open ? '▾' : '›'}</span>
                    </button>
                    {open && (
                      <>
                        <SessionSummary s={s} detail />
                        <button
                          className="ghost wide"
                          onClick={() => confirm('Delete this workout?') && set((x) => ({ ...x, sessions: x.sessions.filter((y) => y.id !== s.id) }))}
                        >
                          Delete workout
                        </button>
                      </>
                    )}
                  </div>
                )
              })}
          </div>
        </div>
      ))}

      <h2 className="rule">Settings</h2>
      <h3 className="month">Prefill sets from</h3>
      <div className="card list">
        {PREFILL.map(([id, title, sub]) => (
          <button className="row link" key={id} onClick={() => set((s) => ({ ...s, prefill: id }))}>
            <span className="grow">
              {title}
              <span className="muted small block">{sub}</span>
            </span>
            {state.prefill === id && <span className="accent tick">✓</span>}
          </button>
        ))}
      </div>
      <div className="card">
        <RestSelect />
      </div>
      <p className="muted small">Workouts and your program are stored only in this browser. Export a backup file now and then.</p>
      <div className="row gap">
        <button className="secondary grow" onClick={exportData}>
          Export backup
        </button>
        <label className="secondary grow file">
          Import backup
          <input type="file" accept="application/json" onChange={(e) => importData(e.target.files?.[0])} />
        </label>
      </div>
      <button
        className="ghost wide"
        onClick={() => confirm('Reset the program to the original four days? Logged workouts are kept.') && edit(defaultProgram, 'Program reset')}
      >
        Reset program to original
      </button>
    </>
  )
}