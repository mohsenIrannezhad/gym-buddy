import { useState, type ReactNode } from 'react'
import { exercise } from './data/exercises'
import type { Cardio } from './data/program'
import { parseHevy, parseProgramText, type TextImport } from './importers'
import { NumInput } from './shared'
import { defaultProgram, normalise, uid, useStore, type Progression, type State } from './store'
import { distName, fromDist, fromU, toDist, toU, unitName } from './units'
import { RestSelect } from './Workout'

export const CARDIO_KINDS = ['Bike', 'Treadmill', 'Run', 'Walk', 'Rowing', 'Elliptical', 'Stairs', 'Swim', 'Other']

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
  const importHevy = async (f: File | undefined) => {
    if (!f) return
    try {
      const r = parseHevy(await f.text(), state.program)
      if (!r.sessions.length) return alert('No workouts found in that file.')
      const have = new Set(state.sessions.map((s) => s.dayName + '|' + s.start))
      const fresh = r.sessions.filter((s) => !have.has(s.dayName + '|' + s.start))
      const made = Object.keys(r.created).length
      if (!confirm(`Import ${fresh.length} workouts from Hevy?${r.sessions.length - fresh.length ? ` (${r.sessions.length - fresh.length} already imported are skipped.)` : ''}${made ? ` ${made} exercises not in the library will be added as custom exercises.` : ''}`))
        return
      set((s) => ({ ...s, custom: { ...r.created, ...s.custom }, sessions: [...s.sessions, ...fresh].sort((a, b) => a.start - b.start) }))
      alert(`Imported ${fresh.length} workouts.`)
    } catch (e) {
      alert((e as Error).message || 'Could not read that file.')
    }
  }

  return (
    <Shell title="Settings">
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
      <p className="muted small">Changes how weights are shown and entered ({state.unit === 'lb' ? 'distances in miles' : 'distances in km'}). Logged data is converted, not lost.</p>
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
        <input type="file" accept=".csv,text/csv" onChange={(e) => importHevy(e.target.files?.[0])} />
      </label>
      <p className="muted small">In Hevy: Profile → Settings → Export & Import Data → Export Workouts, then pick that file here.</p>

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
      <button
        className="ghost wide"
        onClick={() => confirm('Reset the program to the original four days? Logged workouts are kept.') && edit(defaultProgram, 'Program reset')}
      >
        Reset program to original
      </button>
    </Shell>
  )
}

/** Log a cardio session on its own, outside a strength workout. */
export function CardioSheet() {
  const { set, open } = useStore()
  const [c, setC] = useState<Cardio>({ kind: 'Bike', minutes: 10, km: 0 })
  return (
    <Shell title="Log cardio">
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
  return (
    <div className="row gap fields">
      <select value={c.kind} onChange={(e) => onChange({ ...c, kind: e.target.value })} aria-label="Cardio type">
        {CARDIO_KINDS.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <label>
        <NumInput value={c.minutes} onChange={(n) => onChange({ ...c, minutes: n })} />
        min
      </label>
      <label>
        <NumInput decimal value={toDist(c.km)} onChange={(n) => onChange({ ...c, km: fromDist(n) })} />
        {distName()}
      </label>
      {onRemove && (
        <button className="minus" onClick={onRemove} aria-label="Remove cardio">
          −
        </button>
      )}
    </div>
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
