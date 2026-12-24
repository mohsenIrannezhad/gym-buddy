import { useMemo, useRef, useState, type ReactNode } from 'react'
import { BodyMap } from './BodyMap'
import { eff, heatFill, ROLE_COLOR, ROLE_HELP, ROLE_LABEL, tally, type Work } from './analysis'
import { distName, fromU, toDist, toU, unitName } from './units'
import { cardioKcal, cardioName, sessionKcal, strengthKcal } from './cardio'
import { exercise } from './data/exercises'
import { MUSCLES, MUSCLE_IDS, type MuscleId } from './data/muscles'
import type { Day } from './data/program'
import { records, sessionStats, sessionWork, useStore, type Session } from './store'

export const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
export const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100))
export const setText = (s: { reps: number; kg: number; warm?: boolean; side?: 'single' }) =>
  `${s.warm ? 'w' : ''}${num(toU(s.kg))}×${s.reps}${s.side ? ' each side' : ''}`

/** Number field that can be emptied while typing; reports 0 for an empty field. */
export function NumInput({ value, onChange, decimal }: { value: number; onChange: (n: number) => void; decimal?: boolean }) {
  const [txt, setTxt] = useState(String(value))
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (Number(txt.replace(',', '.')) !== value) setTxt(String(value))
  }
  return (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      value={txt}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.,]/g, '')
        setTxt(t)
        const n = Number(t.replace(',', '.'))
        if (Number.isFinite(n)) onChange(n)
      }}
    />
  )
}

export interface AnySet {
  reps: number
  kg: number
  warm?: boolean
  tag?: 'drop' | 'fail'
  side?: 'single'
  done?: boolean
}
const tagLabel = (s: AnySet) => (s.warm ? 'warm-up' : s.tag === 'drop' ? 'drop set' : s.tag === 'fail' ? 'to failure' : '')
/** Each tap on the tag cell moves one step: none → warm-up → drop set → to failure → none. */
const nextTag = (s: AnySet): Partial<AnySet> =>
  s.warm ? { warm: false, tag: 'drop' } : s.tag === 'drop' ? { tag: 'fail' } : s.tag === 'fail' ? { tag: undefined } : { warm: true }

/**
 * The set table used for logging a workout and for editing the plan:
 * set | kg | reps | tag | last column (tick when logging, remove when planning).
 */
const SWIPE = 92
/** A row that slides left under the finger to uncover an action button on its right. */
export function SwipeRow({ open, onOpen, action, children }: { open: boolean; onOpen: (open: boolean) => void; action: ReactNode; children: ReactNode }) {
  const start = useRef<{ x: number; y: number; base: number; side: boolean | null } | null>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const x = drag ?? (open ? -SWIPE : 0)
  return (
    <div
      className="st-swipe"
      onTouchStart={(e) => (start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, base: open ? -SWIPE : 0, side: null })}
      onTouchMove={(e) => {
        const s = start.current
        if (!s) return
        const dx = e.touches[0].clientX - s.x
        const dy = e.touches[0].clientY - s.y
        // Decide once whether this is a sideways swipe or a vertical scroll.
        if (s.side === null && Math.abs(dx) + Math.abs(dy) > 8) s.side = Math.abs(dx) > Math.abs(dy)
        if (s.side) setDrag(Math.max(-SWIPE, Math.min(0, s.base + dx)))
      }}
      onTouchEnd={() => {
        if (drag !== null) onOpen(drag < -SWIPE / 2)
        setDrag(null)
        start.current = null
      }}
      onTouchCancel={() => {
        setDrag(null)
        start.current = null
      }}
    >
      {action}
      <div className="st-slide" style={{ transform: `translateX(${x}px)`, transition: drag === null ? 'transform 0.18s' : 'none' }}>
        {children}
      </div>
    </div>
  )
}

export function SetTable(p: {
  sets: AnySet[]
  onChange: (j: number, change: Partial<AnySet>) => void
  onTick?: (j: number, done: boolean) => void
  onRemove?: (j: number) => void
  onAdd: () => void
}) {
  const [swiped, setSwiped] = useState<number | null>(null)
  return (
    <>
      <div className="settable">
        <div className="st-row st-head">
          <span>set</span>
          <span>{unitName()}</span>
          <span>reps</span>
          <span>side</span>
          <span>tag</span>
          <span>{p.onTick ? '✓' : ''}</span>
        </div>
        <div className="st-body">
          {p.sets.map((s, j) => (
            <SwipeRow
              key={j}
              open={swiped === j}
              onOpen={(o) => setSwiped(o ? j : null)}
              action={
                <button
                  className="st-remove"
                  tabIndex={swiped === j ? 0 : -1}
                  disabled={p.sets.length === 1}
                  onClick={() => {
                    setSwiped(null)
                    p.onRemove?.(j)
                  }}
                  aria-label={`Remove set ${j + 1}`}
                >
                  Remove
                </button>
              }
            >
            <div className={'st-row' + (s.done ? ' done' : '')}>
              <span className="st-no">{s.warm ? 'W' : j + 1}</span>
              <NumInput decimal value={toU(s.kg)} onChange={(n) => p.onChange(j, { kg: fromU(n) })} />
              <NumInput value={s.reps} onChange={(n) => p.onChange(j, { reps: n })} />
              <button
                className={s.side ? 'st-tag set side' : 'st-tag'}
                onClick={() => p.onChange(j, { side: s.side ? undefined : 'single' })}
                aria-label={`Set ${j + 1}: ${s.side ? 'one side at a time' : 'both sides together'}`}
              >
                {s.side ? 'single' : 'both'}
              </button>
              <button className={tagLabel(s) ? 'st-tag set' : 'st-tag'} onClick={() => p.onChange(j, nextTag(s))}>
                {tagLabel(s) || 'tag'}
              </button>
              {p.onTick ? (
                <button className={s.done ? 'st-check on' : 'st-check'} onClick={() => p.onTick!(j, !s.done)} aria-label={`Set ${j + 1} done`}>
                  ✓
                </button>
              ) : (
                <span />
              )}
            </div>
            </SwipeRow>
          ))}
        </div>
      </div>
      <button className="addset" onClick={p.onAdd}>
        + Add set
      </button>
    </>
  )
}

/** The three role colours, with the explanation of the roles behind a Guide button. */
export function Legend() {
  const [guide, setGuide] = useState(false)
  const roles = ['primary', 'secondary', 'involved'] as const
  return (
    <>
      <div className="legend">
        {roles.map((r) => (
          <span key={r}>
            <span className="dot" style={{ background: ROLE_COLOR[r] }} />
            {ROLE_LABEL[r]}
          </span>
        ))}
        <button className={'guide-btn' + (guide ? ' on' : '')} onClick={() => setGuide(!guide)} aria-expanded={guide} aria-label="What the roles mean">
          ?
        </button>
      </div>
      {guide && (
        <div className="card flat guide">
          {roles.map((r) => (
            <p key={r}>
              <b style={{ color: ROLE_COLOR[r] }}>{ROLE_LABEL[r]}s</b> {ROLE_HELP[r]}
            </p>
          ))}
          <p className="muted small">In the muscle totals a set counts 1 for its prime movers and 0.5 for its synergists; stabilisers are not counted.</p>
        </div>
      )}
    </>
  )
}
export function Chips({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="chips">
      {options.map(([id, label]) => (
        <button key={id} className={value === id ? 'chip on' : 'chip'} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  )
}
export const dayOptions = (program: Day[]): [string, string][] => program.map((d) => [d.id, d.name])

/** Heat map of a set of work, with a tappable muscle list. */
export function MuscleOverview({ work }: { work: Work[] }) {
  const [picked, setPicked] = useState<MuscleId | null>(null)
  const t = useMemo(() => tally(work), [work])
  const rows = MUSCLE_IDS.filter((m) => t[m].p + t[m].s + t[m].i > 0).sort((a, b) => eff(t[b]) - eff(t[a]))
  const max = Math.max(1, ...rows.map((m) => eff(t[m])))
  const untouched = MUSCLE_IDS.filter((m) => !rows.includes(m))
  const toggle = (m: MuscleId) => setPicked(picked === m ? null : m)

  const hits = picked
    ? work
        .filter((w) => w.sets > 0)
        .flatMap((w) => {
          const e = exercise(w.exerciseId)
          const role: keyof typeof ROLE_COLOR | null = e.primary.includes(picked)
            ? 'primary'
            : e.secondary.includes(picked)
              ? 'secondary'
              : e.involved.includes(picked)
                ? 'involved'
                : null
          return role ? [{ name: e.name, sets: w.sets, role }] : []
        })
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
              <span className="muted nowrap">
                {h.sets} sets · {ROLE_LABEL[h.role].toLowerCase()}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="card">
        <div className="row head">
          <span className="grow">Muscle</span>
          <span>Prime mover / synergist sets</span>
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

export function SessionSummary({ s, detail }: { s: Session; detail?: boolean }) {
  const { state } = useStore()
  const st = sessionStats(s)
  const prs = records(s, state.sessions)
  return (
    <>
      <div className="stats">
        <div>
          <b>{st.sets}</b>
          <span>sets</span>
        </div>
        <div>
          <b>{Math.round(toU(st.volume)).toLocaleString()}</b>
          <span>{unitName()} lifted</span>
        </div>
        <div>
          <b>{st.minutes}</b>
          <span>minutes</span>
        </div>
      </div>
      {prs.length > 0 && (
        <div className="card rec good">
          <h3>
            {prs.length} personal record{prs.length > 1 ? 's' : ''}
          </h3>
          {prs.map((r) => (
            <div className="row" key={r.exerciseId}>
              <span className="grow">{exercise(r.exerciseId).name}</span>
              <span className="muted nowrap">
                {num(toU(r.kg))} {unitName()} × {r.reps}
              </span>
            </div>
          ))}
        </div>
      )}
      {sessionKcal(s, state.bodyKg) > 0 && (
        <p className="muted small">
          About {sessionKcal(s, state.bodyKg)} kcal used{strengthKcal(s, state.bodyKg) > 0 && s.cardio?.length ? ` (${strengthKcal(s, state.bodyKg)} lifting)` : ''}. A rough estimate
          from your body weight and the time.
        </p>
      )}
      {s.note && <p className="note">{s.note}</p>}
      {s.cardio?.map((c, i) => (
        <p className="note" key={i}>
          {cardioName(c)}: {c.minutes} min
          {c.km > 0 && `, ${toDist(c.km)} ${distName()}`} · about {cardioKcal(c, state.bodyKg)} kcal
        </p>
      ))}
      <MuscleOverview work={sessionWork(s)} />
      {detail && (
        <div className="card">
          {s.items
            .filter((it) => it.sets.some((x) => x.done))
            .map((it, i) => (
              <div className="row link top" key={i}>
                <span className="grow">
                  {exercise(it.exerciseId).name}
                  <span className="muted small block">
                    {it.sets
                      .filter((x) => x.done)
                      .map(setText)
                      .join('  ')}{' '}
                    ({unitName()} × reps)
                  </span>
                </span>
              </div>
            ))}
        </div>
      )}
    </>
  )
}
