import { useState, type ReactNode } from 'react'
import { BodyMap } from './BodyMap'
import { roleFill, ROLE_COLOR } from './analysis'
import { cardioKcal, cardioMuscles, cardioName, DEFAULT_KG, INTENSITY, metOf, SPORTS, STYLES, usesPace } from './cardio'
import { MUSCLES } from './data/muscles'
import { exercise } from './data/exercises'
import type { Cardio } from './data/program'
import { parseHevy, parseIronotes, parseProgramText, type HevyImport, type TextImport } from './importers'
import { NumInput } from './shared'
import { defaultProgram, normalise, uid, useStore, type Progression, type State } from './store'
import { distName, fromDist, fromU, toDist, toU, unitName } from './units'
import { RestSelect } from './Workout'


export function Shell({ title, children }: { title: string; children: ReactNode }) {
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

function Options<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string, string][] }) {
  return (
    <div className="card list flat">
      {options.map(([id, title, sub]) => (
        <button className="row link" key={id} onClick={() => onChange(id)}>
          <span className="grow">
            {title}
            <span className="muted small block">{sub}</span>
          </span>
          {value === id && <span className="accent tick">✓</span>}
        </button>
      ))}
    </div>
  )
}

const PREFILL: [State['prefill'], string, string][] = [
  ['any', 'Any workout', 'Last session in which you did the exercise.'],
  ['same', 'Same workout', 'Last session of the same workout.'],
  ['template', 'Workout plan', 'Fixed until you edit the workout.'],
]
const MODELS: [Progression['model'], string, string][] = [
  ['none', 'Off', 'Start each workout with exactly what you did last time.'],
  ['double', 'Double progression', 'Add a rep per set until the top of the rep range, then add weight and drop to the bottom.'],
  ['linear', 'Linear', 'Add weight every time you completed all sets of the exercise.'],
]

export function SettingsSheet() {
  const { state, set, edit, open } = useStore()
  const p = state.progression
  const setP = (change: Partial<Progression>) => set((s) => ({ ...s, progression: { ...s.progression, ...change } }))

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `gym-buddy-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  const importBackup = async (f: File | undefined) => {
    if (!f) return
    try {
      const s = JSON.parse(await f.text())
      if (!Array.isArray(s.sessions)) throw new Error()
      if (confirm(`Replace the data on this device with the ${s.sessions.length} workouts and the program from the file?`)) set(() => normalise(s))
    } catch {
      alert('That file is not a Gym Buddy backup.')
    }
  }
  const importCsv = async (from: 'Hevy' | 'Ironotes', f: File | undefined) => {
    if (!f) return
    try {
      const r: HevyImport = from === 'Hevy' ? parseHevy(await f.text(), state.program) : parseIronotes(await f.text(), state.program, state.unit === 'lb')
      if (!r.sessions.length) return alert('No workouts found in that file.')
      const have = new Set(state.sessions.map((s) => s.dayName + '|' + s.start))
      const fresh = r.sessions.filter((s) => !have.has(s.dayName + '|' + s.start))
      const made = Object.keys(r.created).length
      if (!confirm(`Import ${fresh.length} workouts from ${from}?${r.sessions.length - fresh.length ? ` (${r.sessions.length - fresh.length} already imported are skipped.)` : ''}${made ? ` ${made} exercises not in the library will be added as custom exercises.` : ''}`))
        return
      set((s) => ({ ...s, custom: { ...r.created, ...s.custom }, sessions: [...s.sessions, ...fresh].sort((a, b) => a.start - b.start) }))
      alert(`Imported ${fresh.length} workouts.`)
    } catch (e) {
      alert((e as Error).message || 'Could not read that file.')
    }
  }

  return (
    <Shell title="Settings">
      <h3 className="section">Personal details</h3>
      <PersonalDetails />
      <h3 className="section">Body figure</h3>
      <div className="row setting">
        <span className="grow">Style</span>
        <div className="segment small">
          {(['shaded', 'classic'] as const).map((f) => (
            <button key={f} className={state.figure === f ? 'on' : ''} onClick={() => set((s) => ({ ...s, figure: f }))}>
              {f === 'shaded' ? 'Anatomy' : 'Classic'}
            </button>
          ))}
        </div>
      </div>
      <BodyMap fill={() => undefined} />
      <p className="muted small">
        Anatomy draws a light figure with rounded muscles and their fibre direction; Classic is the flat dark figure. The figure is drawn in female proportions when Sex is
        set to Female, otherwise in male proportions.
      </p>
      <h3 className="section">Units and timer</h3>
      <div className="row setting">
        <span className="grow">Weight unit</span>
        <div className="segment small">
          {(['lb', 'kg'] as const).map((u) => (
            <button key={u} className={state.unit === u ? 'on' : ''} onClick={() => set((s) => ({ ...s, unit: u }))}>
              {u === 'lb' ? 'lbs' : 'kg'}
            </button>
          ))}
        </div>
      </div>
      <div className="row setting">
        <span className="grow">Distance unit</span>
        <div className="segment small">
          {(['m', 'km', 'mi'] as const).map((u) => (
            <button key={u} className={state.dist === u ? 'on' : ''} onClick={() => set((s) => ({ ...s, dist: u }))}>
              {u === 'm' ? 'metres' : u === 'km' ? 'km' : 'miles'}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">Changes how weights and distances are shown and entered. Logged data is converted, not lost.</p>
      <div className="row setting">
        <span className="grow">Zoom</span>
        <div className="segment small">
          {([false, true] as const).map((z) => (
            <button key={String(z)} className={state.zoom === z ? 'on' : ''} onClick={() => set((s) => ({ ...s, zoom: z }))}>
              {z ? 'On' : 'Off'}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">Off keeps the screen fixed like an app. On lets you pinch or double-tap to enlarge the page.</p>
      <div className="setting">
        <RestSelect />
      </div>

      <h3 className="section">Prefill sets from</h3>
      <Options value={state.prefill} onChange={(prefill) => set((s) => ({ ...s, prefill }))} options={PREFILL} />

      <h3 className="section">Progression model</h3>
      <Options value={p.model} onChange={(model) => setP({ model })} options={MODELS} />
      {p.model !== 'none' && (
        <div className="row gap fields">
          {p.model === 'double' && (
            <>
              <label>
                <NumInput value={p.min} onChange={(n) => setP({ min: Math.max(1, n) })} />
                min reps
              </label>
              <label>
                <NumInput value={p.max} onChange={(n) => setP({ max: Math.max(1, n) })} />
                max reps
              </label>
            </>
          )}
          <label>
            <NumInput decimal value={Math.round(toU(p.inc) * 100) / 100} onChange={(n) => setP({ inc: fromU(n) })} />
            step, {unitName()}
          </label>
        </div>
      )}
      {p.model !== 'none' && (
        <p className="muted small">
          Applied when you start a workout, to working sets you completed last time. It needs “Prefill sets from” set to any or same
          workout. Each exercise shows what was changed.
        </p>
      )}

      <h3 className="section">Import</h3>
      <button className="secondary" onClick={() => open({ k: 'import' })}>
        Import workouts from text
      </button>
      <label className="secondary file">
        Import sessions from Hevy (CSV)
        <input type="file" accept=".csv,text/csv" onChange={(e) => importCsv('Hevy', e.target.files?.[0])} />
      </label>
      <p className="muted small">In Hevy: Profile → Settings → Export & Import Data → Export Workouts, then pick that file here.</p>
      <label className="secondary file">
        Import sessions from Ironotes (CSV)
        <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={(e) => importCsv('Ironotes', e.target.files?.[0])} />
      </label>
      <p className="muted small">
        In Ironotes, export your history as CSV and save it to the phone (Save to Files), then pick that file here. Weights without a unit
        in the file are read as {unitName()}.
      </p>

      <h3 className="section">Backup</h3>
      <p className="muted small">Everything is stored only in this browser. Export a backup file now and then.</p>
      <div className="row gap">
        <button className="secondary grow" onClick={exportData}>
          Export backup
        </button>
        <label className="secondary grow file">
          Import backup
          <input type="file" accept="application/json" onChange={(e) => importBackup(e.target.files?.[0])} />
        </label>
      </div>
      <h3 className="section">Reset</h3>
      <button
        className="secondary"
        onClick={() =>
          confirm('Put all settings back to their defaults (kg, metres, anatomy figure, 90 s rest, prefill from the same workout, progression off)? Your workouts, log, food and supplements are kept.') &&
          set((s) => ({ ...s, unit: 'kg', dist: 'm', figure: 'shaded', zoom: false, restSec: 90, prefill: 'same', progression: { model: 'none', min: 8, max: 12, inc: 2.5 } }))
        }
      >
        Reset to default settings
      </button>
      <p className="muted small">Units, rest timer, prefill and progression go back to how the app started. Nothing you logged is removed.</p>
      <button
        className="ghost wide"
        onClick={() => confirm('Replace your workout plan with the original four days (Back, Shoulders, Chest, Legs & core)? Changes you made to the plan are lost. Logged workouts are kept.') && edit(defaultProgram, 'Workout plan restored')}
      >
        Restore the original workout plan
      </button>
    </Shell>
  )
}

/** Log a cardio session on its own, outside a strength workout. */
export function CardioSheet() {
  const { set, open } = useStore()
  const [c, setC] = useState<Cardio>({ kind: 'Bike', minutes: 10, km: 0 })
  return (
    <Shell title="Log cardio or sport">
      <CardioFields c={c} onChange={setC} />
      <button
        className="primary"
        disabled={c.minutes <= 0}
        onClick={() => {
          const end = Date.now()
          set((s) => ({
            ...s,
            sessions: [...s.sessions, { id: uid(), dayId: 'cardio', dayName: `Cardio · ${c.kind}`, start: end - c.minutes * 60000, end, items: [], cardio: [c] }],
          }))
          open(null)
        }}
      >
        Save
      </button>
    </Shell>
  )
}

export function CardioFields({ c, onChange, onRemove }: { c: Cardio; onChange: (c: Cardio) => void; onRemove?: () => void }) {
  const { state } = useStore()
  const known = SPORTS.some(([, list]) => list.some((s) => s.name === c.kind))
  const estimate = cardioKcal({ ...c, kcal: undefined }, state.bodyKg)
  const styles = STYLES[c.kind]
  const worked = cardioMuscles(c)
  return (
    <div className="cardio">
      <div className="crow">
        <select className="grow" value={c.kind} onChange={(e) => onChange({ ...c, kind: e.target.value, style: undefined })} aria-label="Activity">
          {!known && <option>{c.kind}</option>}
          {SPORTS.map(([group, list]) => (
            <optgroup key={group} label={group}>
              {list.map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {onRemove && (
          <button className="minus" onClick={onRemove} aria-label={`Remove ${c.kind}`}>
            −
          </button>
        )}
      </div>
      {styles && (
        <label className="crow">
          <span className="grow">{styles.label}</span>
          <select className="wide" value={c.style ?? styles.list[0].name} onChange={(e) => onChange({ ...c, style: e.target.value })}>
            {styles.list.map((s) => (
              <option key={s.name}>{s.name}</option>
            ))}
          </select>
        </label>
      )}
      <label className="crow">
        <span className="grow">Duration</span>
        <NumInput value={c.minutes} onChange={(n) => onChange({ ...c, minutes: n })} />
        <span className="cunit">min</span>
      </label>
      <label className="crow">
        <span className="grow">Distance</span>
        <NumInput decimal value={toDist(c.km)} onChange={(n) => onChange({ ...c, km: fromDist(n) })} />
        <span className="cunit">{distName()}</span>
      </label>
      <label className="crow">
        <span className="grow">Effort{usesPace(c) ? ' (from your pace)' : ''}</span>
        <select value={c.intensity ?? 'moderate'} disabled={usesPace(c)} onChange={(e) => onChange({ ...c, intensity: e.target.value as Cardio['intensity'] })}>
          {INTENSITY.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="crow">
        <span className="grow">Energy {c.kcal === undefined ? '(estimate)' : '(yours)'}</span>
        <NumInput value={c.kcal ?? estimate} onChange={(n) => onChange({ ...c, kcal: n > 0 && n !== estimate ? n : undefined })} />
        <span className="cunit">kcal</span>
      </label>
      {c.kcal !== undefined && (
        <button className="pill" onClick={() => onChange({ ...c, kcal: undefined })}>
          Use the estimate ({estimate} kcal)
        </button>
      )}      {worked && (
        <details className="fold">
          <summary>
            Muscles worked
            <span className="muted small"> · {worked.primary.map((m) => MUSCLES[m].name.replace(/ \(.*/, '')).join(', ')}</span>
          </summary>
          <BodyMap fill={roleFill(worked)} />
          <div className="legend">
            <span>
              <span className="dot" style={{ background: ROLE_COLOR.primary }} />
              Doing most of the work
            </span>
            <span>
              <span className="dot" style={{ background: ROLE_COLOR.secondary }} />
              Also working
            </span>
          </div>
          <p className="small">
            <b style={{ color: ROLE_COLOR.primary }}>Main:</b> {worked.primary.map((m) => MUSCLES[m].name).join(', ')}
          </p>
          <p className="small">
            <b style={{ color: ROLE_COLOR.secondary }}>Also:</b> {worked.secondary.map((m) => MUSCLES[m].name).join(', ')}
          </p>
          <p className="muted small">
            A general picture of {cardioName(c).toLowerCase()}; technique and terrain shift the load. Cardio is not counted in the sets-per-muscle totals.
          </p>
        </details>
      )}
      <p className="muted small">
        Rough estimate: {Math.round(metOf(c) * 10) / 10} MET × {Math.round(toU(state.bodyKg || DEFAULT_KG))} {unitName()} × {c.minutes} min
        {state.bodyKg ? '' : ' (weight assumed; add yours in Settings)'}. Type your own if a watch or machine gave one.
      </p>
    </div>
  )
}

/** Sex, age, height and weight: used for energy targets, calorie estimates and supplement amounts. */
export function PersonalDetails() {
  const { state, set } = useStore()
  const p = state.profile
  const setP = (c: Partial<State['profile']>) => set((s) => ({ ...s, profile: { ...s.profile, ...c } }))
  const m = (p.heightCm ?? 0) / 100
  const bmi = m > 0 && state.bodyKg > 0 ? state.bodyKg / (m * m) : 0
  return (
    <>
      <div className="row setting">
        <span className="grow">Sex</span>
        <div className="segment small">
          {(['m', 'f', 'x'] as const).map((s) => (
            <button key={s} className={p.sex === s ? 'on' : ''} onClick={() => setP({ sex: s })}>
              {s === 'm' ? 'Male' : s === 'f' ? 'Female' : 'X'}
            </button>
          ))}
        </div>
      </div>
      <div className="row gap fields">
        <label>
          <NumInput value={p.age ?? 0} onChange={(v) => setP({ age: v > 0 ? v : undefined })} />
          age
        </label>
        <label>
          <NumInput value={p.heightCm ?? 0} onChange={(v) => setP({ heightCm: v > 0 ? v : undefined })} />
          height, cm
        </label>
        <label>
          <NumInput decimal value={Math.round(toU(state.bodyKg) * 10) / 10} onChange={(v) => set((s) => ({ ...s, bodyKg: fromU(Math.max(0, v)) }))} />
          weight, {unitName()}
        </label>
      </div>
      <p className="muted small">
        Used for calorie estimates, food targets and supplement amounts. Stored only on this device.
        {' X is for intersex, other, or if you prefer not to say'}
        {p.sex === 'x' ? '; energy targets then use the midpoint of the male and female formulas.' : '.'}
        {bmi > 0 && ` Body mass index ${Math.round(bmi * 10) / 10}; it does not tell muscle from fat, so read it loosely if you lift.`}
      </p>
    </>
  )
}

const SAMPLE = `Push day
Barbell bench press: 4x8 @ 40
Dumbbell shoulder press 3x10 16
Cable rope triceps pushdown, 3 sets, 12, 12, 10 reps - 20, 20, 25 kg`

/** Paste a program as text, preview what was understood, then add it to the workouts. */
export function ImportTextSheet() {
  const { state, set, open } = useStore()
  const [text, setText] = useState('')
  const [found, setFound] = useState<TextImport | null>(null)
  const custom = (id: string) => found?.created[id]
  return (
    <Shell title="Import workouts from text">
      <p className="muted small">
        Put each workout name on its own line, then one exercise per line. Weights are read as {unitName()}. Both of these forms work:
      </p>
      <pre className="sample">{SAMPLE}</pre>
      <textarea className="search" rows={8} placeholder="Paste your workouts here" value={text} onChange={(e) => (setText(e.target.value), setFound(null))} />
      {!found && (
        <button className="primary" disabled={!text.trim()} onClick={() => setFound(parseProgramText(text, state.unit === 'lb'))}>
          Preview
        </button>
      )}
      {found && (
        <>
          {found.days.length === 0 && <p className="muted">No exercises recognised. Check the format above.</p>}
          {found.days.map((d) => (
            <div className="card flat" key={d.id}>
              <h3>{d.name}</h3>
              {d.items.map((it, i) => (
                <div className="row" key={i}>
                  <span className="grow small">
                    {custom(it.exerciseId)?.name ?? exercise(it.exerciseId).name}
                    {custom(it.exerciseId) && <span className="badge new">new</span>}
                  </span>
                  <span className="muted small nowrap">
                    {it.sets.length} sets · {it.sets.map((s) => s.reps).join(', ')}
                  </span>
                </div>
              ))}
            </div>
          ))}
          {Object.keys(found.created).length > 0 && (
            <p className="muted small">Exercises marked “new” are not in the library and will be added as custom exercises. Open them later to check their muscles.</p>
          )}
          {found.skipped.length > 0 && <p className="muted small">Not understood and skipped: {found.skipped.join(' · ')}</p>}
          <button
            className="primary"
            disabled={found.days.length === 0}
            onClick={() => {
              set((s) => ({ ...s, custom: { ...found.created, ...s.custom }, program: [...s.program, ...found.days] }))
              open(null)
            }}
          >
            Add {found.days.length} workout{found.days.length === 1 ? '' : 's'}
          </button>
        </>
      )}
    </Shell>
  )
}
