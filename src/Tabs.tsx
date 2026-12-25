import { useState } from 'react'
import { BarChart, DotGrid } from './Chart'
import { dayWork, eff, recommend, roleFill, tally, type Work } from './analysis'
import { MiniMap } from './BodyMap'
import { hasMove, MoveThumb } from './Move'
import { exercise, groupOf } from './data/exercises'
import { GROUPS, MUSCLES, MUSCLE_IDS } from './data/muscles'
import { Chips, dayOptions, MuscleOverview, num, SessionSummary } from './shared'
import { sessionStats, sessionWork, useStore, type State } from './store'
import { cardioKcal, cardioName, sessionKcal } from './cardio'
import { dayNutrition } from './Food'
import { Overview } from './Overview'
import { targets } from './nutrition'
import { dayKey as localDay, takenIn } from './Supplements'
import { distName, toDist, toU, unitName } from './units'

const DAY_MS = 864e5

export function MusclesTab() {
  const { state, edit, open, perWeek, perWeekLogged } = useStore()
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
      <div className="row">
        <h1 className="grow">Muscles</h1>
        <button className="pill big" onClick={() => open({ k: 'settings' })} aria-label="Settings">
          ⚙
        </button>
      </div>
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
            <p className="muted small">A set counts as 1 for its prime movers and 0.5 for its synergists. Stabilisers and warm-up sets are not counted.</p>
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
  const sets = (xs: { reps: number; kg: number; warm?: boolean; side?: 'single' }[]) => xs.map((x) => `${x.warm ? 'w' : ''}${num(toU(x.kg))}x${x.reps}${x.side ? '/side' : ''}`).join(' ')
  const t = tally(recent.flatMap(sessionWork))
  const lines = [
    question,
    '',
    `Notation: sets are written ${unitName()} x reps; a leading w marks a warm-up set.`,
    'I rotate through these workouts in order, 2 to 4 gym days a week.',
    '',
    'MY PROGRAM',
    ...state.program.flatMap((d) => [`${d.name}:`, ...d.items.map((it) => `- ${exercise(it.exerciseId).name}: ${sets(it.sets)}${it.note ? ` (${it.note})` : ''}`)]),
    '',
    `LOGGED WORKOUTS, LAST 90 DAYS (${recent.length})`,
    ...(recent.length
      ? recent.flatMap((s) => [
          `${new Date(s.start).toISOString().slice(0, 10)} ${s.dayName}, ${sessionStats(s).minutes} min${s.note ? `, note: ${s.note}` : ''}`,
          ...(s.cardio ?? []).map((c) => `- Cardio, ${cardioName(c)}: ${c.minutes} min${c.km ? `, ${c.km} km` : ''}, about ${cardioKcal(c, state.bodyKg)} kcal`),
          ...s.items.filter((it) => it.sets.some((x) => x.done)).map((it) => `- ${exercise(it.exerciseId).name}: ${sets(it.sets.filter((x) => x.done))}`),
        ])
      : ['None logged yet, so base the answer on the program.']),
  ]
  const foodDays = [...new Set(state.diary.filter((e) => e.t >= since).map((e) => localDay(e.t)))].sort()
  if (foodDays.length) {
    const tg = targets(state.profile, state.bodyKg)
    lines.push(
      '',
      `FOOD DIARY, LAST 90 DAYS (${foodDays.length} days logged; targets ${tg.kcal} kcal, ${tg.protein} g protein, ${tg.carbs} g carbohydrate, ${tg.fat} g fat; goal: ${state.profile.goal})`,
      ...foodDays.map((d) => {
        const n = dayNutrition(state, d).total
        return `${d}: ${Math.round(n.kcal)} kcal, protein ${Math.round(n.protein)} g, carbohydrate ${Math.round(n.carbs)} g, fat ${Math.round(n.fat)} g, fibre ${Math.round(n.fibre ?? 0)} g`
      }),
    )
  }
  if (state.weights.length) lines.push('', 'BODY WEIGHT LOG (kg)', ...state.weights.slice(-40).map((w) => `${localDay(w.t)}: ${Math.round(w.kg * 10) / 10}`))
  if (state.bodyKg) lines.push('', `Body weight: ${num(toU(state.bodyKg))} ${unitName()}`)
  if (state.supplements.length)
    lines.push('', 'SUPPLEMENTS (days taken out of the last 30)', ...state.supplements.map((s) => `- ${s.brand ? s.brand + ' ' : ''}${s.name}, usual amount ${s.amount} ${s.unit}: ${takenIn(state, s.id, 30)}`))
  if (recent.length)
    lines.push(
      '',
      'WORKING SETS PER MUSCLE OVER THOSE 90 DAYS (as prime mover / as synergist)',
      ...MUSCLE_IDS.map((m) => `- ${MUSCLES[m].name}: ${t[m].p} / ${t[m].s}`),
    )
  return lines.join('\n')
}

/** Fixed colour per body area (validated categorical palette for the dark surface). */
const GROUP_COLOR: Record<string, string> = { Chest: '#338ced', Back: '#e76624', Shoulders: '#00a888', Arms: '#d28e05', Core: '#e24d8b', Legs: '#0aac23' }

export function LogTab() {
  const { state, set, open: openSheet } = useStore()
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

  const bigUnit = unitName() === 'kg' ? 'tonnes' : '1000 lb'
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
      v: Math.round(toU(kg) / 100) / 10,
      avg: reps ? Math.round(toU(kg / reps) * 10) / 10 : 0,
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

  return (
    <>
      <div className="row">
        <h1 className="grow">Log</h1>
        <button className="pill big" onClick={() => setAi(true)} aria-label="Ask an AI about my training">
          ✦ Ask AI
        </button>
        <button className="pill big" onClick={() => openSheet({ k: 'cardio' })}>
          + Cardio
        </button>
        <button className="pill big" onClick={() => openSheet({ k: 'settings' })} aria-label="Settings">
          ⚙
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

      <Overview />

      <h2 className="rule">Consistency</h2>
      <div className="card">
        <DotGrid label="Days with a workout, last 14 weeks" days={new Set(state.sessions.map((s) => dayKey(s.start)))} />
      </div>

      <h2 className="rule">Trends</h2>
      <Chips value={period} onChange={setPeriod} options={[['13', '3 months'], ['26', '6 months'], ['52', 'Year'], ['all', 'All']]} />
      <div className="card">
        <h3>
          Volume <span className="muted normal">{bigUnit} lifted per week</span>
        </h3>
        <BarChart key={period} label="Weight lifted per week" unit={bigUnit} bars={weeks} />
      </div>
      <div className="card">
        <h3>
          Strength <span className="muted normal">average weight per rep, {unitName()}</span>
        </h3>
        <BarChart key={period} label="Average weight per rep by week" unit={unitName() + ' per rep'} bars={weeks.map((w) => ({ ...w, v: w.avg }))} />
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
                {hasMove(id, exercise(id).name) ? <MoveThumb id={id} name={exercise(id).name} /> : <MiniMap fill={roleFill(exercise(id))} />}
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
                          {d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {duration(st.minutes)}
                          {st.sets > 0 && ` · ${st.sets} sets`}
                          {s.cardio?.map((c) => ` · ${cardioName(c)} ${c.minutes} min${c.km ? ` ${toDist(c.km)} ${distName()}` : ''}`)}
                          {sessionKcal(s, state.bodyKg) > 0 && ` · ≈${sessionKcal(s, state.bodyKg)} kcal`}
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

    </>
  )
}
