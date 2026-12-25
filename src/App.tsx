import { useEffect, useRef, useState } from 'react'
import { setCustomExercises } from './data/exercises'
import type { Day } from './data/program'
import { CardioSheet, ImportTextSheet, SettingsSheet } from './Settings'
import { AddFoodSheet, FoodEditSheet, FoodEntrySheet, FoodsSheet, FoodTab, RecipeSheet, TargetsSheet } from './Food'
import { CustomSheet, ExerciseSheet, PickerSheet } from './Sheets'
import { setUnit } from './units'
import { setFigure } from './data/bodyShapes'
import { EXERCISES } from './data/exercises'
import { MoveThumb } from './Move'
import { AddSupplementSheet, SupplementSheet, SupplementsTab } from './Supplements'
import { LogTab, MusclesTab } from './Tabs'
import { NicotineSheet } from './NicotineViews'
import { WorkoutsTab } from './Workout'
import { Ctx, load, save, type Sheet, type State, type Store } from './store'

const TABS = ['workouts', 'muscles', 'food', 'supplements', 'log'] as const
const TAB_LABEL: Record<(typeof TABS)[number], string> = { workouts: 'Workouts', muscles: 'Muscles', food: 'Food', supplements: 'Supps', log: 'Log' }
type Tab = (typeof TABS)[number]

export function App() {
  const [state, setState] = useState<State>(load)
  useEffect(() => save(state), [state])
  setCustomExercises(state.custom)
  setUnit(state.unit, state.dist)
  setFigure(state.figure, state.profile.sex === 'f')

  // Zooming is off unless switched on in Settings. iOS ignores the viewport tag for pinching,
  // so the touch-action class and the gesture handler are needed as well.
  useEffect(() => {
    document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover' + (state.zoom ? '' : ', maximum-scale=1, user-scalable=no'))
    document.documentElement.classList.toggle('nozoom', !state.zoom)
    if (state.zoom) return
    const stop = (e: Event) => e.preventDefault()
    document.addEventListener('gesturestart', stop)
    return () => document.removeEventListener('gesturestart', stop)
  }, [state.zoom])

  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab
    return TABS.includes(h) ? h : 'workouts'
  })
  useEffect(() => {
    history.replaceState(null, '', '#' + tab)
    window.scrollTo(0, 0)
  }, [tab])

  const [sheet, setSheet] = useState<Sheet | null>(null)
  // Every movement drawing on one page, for checking them: open the app with #moves.
  const [gallery] = useState(() => location.hash === '#moves')
  // While a sheet is open the page behind it must not scroll. Pinning the body is the only
  // way that also holds on iOS; the scroll position is put back when the sheet closes.
  const sheetOpen = sheet !== null
  useEffect(() => {
    if (!sheetOpen) return
    const y = window.scrollY
    const b = document.body.style
    b.position = 'fixed'
    b.top = `-${y}px`
    b.left = '0'
    b.right = '0'
    b.overflow = 'hidden'
    return () => {
      b.position = b.top = b.left = b.right = b.overflow = ''
      window.scrollTo(0, y)
    }
  }, [sheetOpen])
  const [restEnd, setRestEnd] = useState(0)
  const [toast, setToast] = useState<{ text: string; undo: () => void } | null>(null)
  const toastTimer = useRef(0)

  const recent = state.sessions.filter((s) => s.start > Date.now() - 28 * 864e5)
  const perWeekLogged = recent.length >= 4

  const store: Store = {
    state,
    set: setState,
    edit: (fn, msg) => {
      const before: Day[] = state.program
      setState((s) => ({ ...s, program: fn(s.program) }))
      if (!msg) return
      clearTimeout(toastTimer.current)
      setToast({ text: msg, undo: () => setState((s) => ({ ...s, program: before })) })
      toastTimer.current = window.setTimeout(() => setToast(null), 7000)
    },
    open: setSheet,
    perWeek: perWeekLogged ? recent.length / 4 : 3,
    perWeekLogged,
    restEnd,
    setRestEnd,
  }

  if (gallery)
    return (
      <div className="gallery">
        {Object.entries(EXERCISES).map(([id, e]) => (
          <figure key={id}>
            <MoveThumb id={id} name={e.name} />
            <figcaption>{e.name}</figcaption>
          </figure>
        ))}
      </div>
    )

  return (
    <Ctx.Provider value={store}>
      <div className="app">
        <main>
          {tab === 'workouts' && <WorkoutsTab />}
          {tab === 'muscles' && <MusclesTab />}
          {tab === 'food' && <FoodTab />}
          {tab === 'supplements' && <SupplementsTab />}
          {tab === 'log' && <LogTab />}
        </main>

        {toast && (
          <div className="toast" role="status">
            <span className="grow">{toast.text}</span>
            <button
              onClick={() => {
                toast.undo()
                setToast(null)
              }}
            >
              Undo
            </button>
          </div>
        )}

        <nav>
          {TABS.map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {TAB_LABEL[t]}
              {t === 'workouts' && state.active && <span className="live" />}
            </button>
          ))}
        </nav>

        {sheet?.k === 'exercise' && <ExerciseSheet key={sheet.id + sheet.first} id={sheet.id} at={sheet.at} first={sheet.first} />}
        {sheet?.k === 'picker' && <PickerSheet title={sheet.title} onPick={sheet.onPick} />}
        {sheet?.k === 'custom' && <CustomSheet onDone={sheet.onDone} />}
        {sheet?.k === 'settings' && <SettingsSheet />}
        {sheet?.k === 'foodAdd' && <AddFoodSheet key={sheet.meal + sheet.day + sheet.first} meal={sheet.meal} day={sheet.day} first={sheet.first} />}
        {sheet?.k === 'foodEntry' && <FoodEntrySheet id={sheet.id} />}
        {sheet?.k === 'nicotine' && <NicotineSheet day={sheet.day} />}
        {sheet?.k === 'foodEdit' && <FoodEditSheet id={sheet.id} />}
        {sheet?.k === 'recipe' && <RecipeSheet key={sheet.id ?? 'new'} id={sheet.id} />}
        {sheet?.k === 'foods' && <FoodsSheet />}
        {sheet?.k === 'targets' && <TargetsSheet />}
        {sheet?.k === 'suppAdd' && <AddSupplementSheet />}
        {sheet?.k === 'supp' && <SupplementSheet key={sheet.id} id={sheet.id} first={sheet.first} />}
        {sheet?.k === 'cardio' && <CardioSheet />}
        {sheet?.k === 'import' && <ImportTextSheet />}
      </div>
    </Ctx.Provider>
  )
}
