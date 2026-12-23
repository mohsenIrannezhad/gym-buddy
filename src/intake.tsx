// How a supplement is taken: its form, the preparation, what it is mixed with, and how it felt.
import { useState } from 'react'
import { NumInput } from './shared'
import type { Session } from './store'

export interface How {
  method?: string
  carrier?: string
  /** Millilitres of liquid, or grams of food, it was mixed into. */
  ml?: number
  meal?: 'meal' | 'between' | 'empty'
  temp?: 'cold' | 'room' | 'warm' | 'hot'
  /** Free text: other ingredients, the recipe, the flavour. */
  extras?: string
}
export interface Preset extends How {
  name: string
}

export const FORMS = ['powder', 'capsule', 'tablet', 'softgel', 'gummy', 'chewable', 'effervescent', 'liquid', 'ready-to-drink', 'bar', 'gel', 'sachet']

interface Method {
  id: string
  label: string
  /** Short form for lists, read after the amount: "1 serving, shake". */
  short: string
  forms: string[]
  carrier?: 'liquid' | 'food'
}
const POWDERS = ['powder', 'sachet']
export const METHODS: Method[] = [
  { id: 'shake', label: 'Shake', short: 'shake', forms: POWDERS, carrier: 'liquid' },
  { id: 'stirred', label: 'Stirred into a drink', short: 'stirred', forms: [...POWDERS, 'liquid'], carrier: 'liquid' },
  { id: 'smoothie', label: 'Smoothie', short: 'smoothie', forms: [...POWDERS, 'liquid'], carrier: 'liquid' },
  { id: 'hotdrink', label: 'In coffee or tea', short: 'in a hot drink', forms: [...POWDERS, 'liquid'], carrier: 'liquid' },
  { id: 'porridge', label: 'In porridge or oats', short: 'in porridge', forms: POWDERS, carrier: 'food' },
  { id: 'yoghurt', label: 'In yoghurt or quark', short: 'in yoghurt', forms: POWDERS, carrier: 'food' },
  { id: 'baked', label: 'Baked or cooked (cake, pancakes, muffins)', short: 'baked', forms: POWDERS },
  { id: 'mugcake', label: 'Mug cake or pudding', short: 'mug cake', forms: POWDERS, carrier: 'liquid' },
  { id: 'icecream', label: 'Frozen (ice cream, ice lollies)', short: 'frozen', forms: POWDERS, carrier: 'liquid' },
  { id: 'sprinkled', label: 'Sprinkled on food', short: 'sprinkled on food', forms: POWDERS },
  { id: 'dryscoop', label: 'Dry scoop', short: 'dry scoop', forms: POWDERS },
  { id: 'swallowed', label: 'Swallowed with a drink', short: 'swallowed', forms: ['capsule', 'tablet', 'softgel'], carrier: 'liquid' },
  { id: 'opened', label: 'Capsule opened into food or drink', short: 'capsule opened', forms: ['capsule'], carrier: 'liquid' },
  { id: 'chewed', label: 'Chewed', short: 'chewed', forms: ['gummy', 'chewable', 'tablet'] },
  { id: 'dissolved', label: 'Dissolved in water', short: 'dissolved', forms: ['effervescent', 'tablet', 'sachet'], carrier: 'liquid' },
  { id: 'sublingual', label: 'Under the tongue', short: 'under the tongue', forms: ['liquid', 'tablet'] },
  { id: 'drunk', label: 'Drunk as it is', short: 'drunk as it is', forms: ['liquid', 'ready-to-drink', 'gel'] },
  { id: 'eaten', label: 'Eaten as it is', short: 'eaten as it is', forms: ['bar', 'gummy', 'gel'] },
]
export const methodsFor = (form?: string) => (form ? METHODS.filter((m) => m.forms.includes(form)) : METHODS)

/** What it is mixed into. Protein (g) and energy (kcal) per 100 ml or 100 g are typical values, not label data. */
export const CARRIERS: { id: string; label: string; kind: 'liquid' | 'food'; protein: number; kcal: number; tags?: string }[] = [
  { id: 'water', label: 'Water', kind: 'liquid', protein: 0, kcal: 0 },
  { id: 'sparkling', label: 'Sparkling water', kind: 'liquid', protein: 0, kcal: 0 },
  { id: 'milk-whole', label: 'Whole milk', kind: 'liquid', protein: 3.4, kcal: 64, tags: 'dairy' },
  { id: 'milk-semi', label: 'Semi-skimmed milk', kind: 'liquid', protein: 3.5, kcal: 47, tags: 'dairy' },
  { id: 'milk-skim', label: 'Skimmed milk', kind: 'liquid', protein: 3.5, kcal: 35, tags: 'dairy' },
  { id: 'milk-lf', label: 'Lactose-free milk', kind: 'liquid', protein: 3.4, kcal: 40, tags: 'calcium' },
  { id: 'soy', label: 'Soy drink', kind: 'liquid', protein: 3.3, kcal: 40 },
  { id: 'oat', label: 'Oat drink', kind: 'liquid', protein: 1, kcal: 46 },
  { id: 'almond', label: 'Almond drink', kind: 'liquid', protein: 0.5, kcal: 15 },
  { id: 'juice', label: 'Fruit juice', kind: 'liquid', protein: 0.7, kcal: 45, tags: 'acid' },
  { id: 'sports', label: 'Sports drink', kind: 'liquid', protein: 0, kcal: 25, tags: 'acid' },
  { id: 'coffee', label: 'Coffee', kind: 'liquid', protein: 0.1, kcal: 1, tags: 'tannin caffeine' },
  { id: 'tea', label: 'Tea', kind: 'liquid', protein: 0, kcal: 1, tags: 'tannin' },
  { id: 'kefir', label: 'Kefir', kind: 'liquid', protein: 3.4, kcal: 55, tags: 'dairy' },
  { id: 'porridge', label: 'Porridge', kind: 'food', protein: 2.5, kcal: 70 },
  { id: 'yoghurt', label: 'Yoghurt', kind: 'food', protein: 4, kcal: 60, tags: 'dairy' },
  { id: 'quark', label: 'Quark or skyr', kind: 'food', protein: 11, kcal: 63, tags: 'dairy' },
  { id: 'cottage', label: 'Cottage cheese', kind: 'food', protein: 12, kcal: 95, tags: 'dairy' },
]
export const carrier = (id?: string) => CARRIERS.find((c) => c.id === id)
export const hasTag = (h: How | undefined, tag: string) => !!carrier(h?.carrier)?.tags?.includes(tag) || (tag === 'dairy' && carrier(h?.carrier)?.tags === 'calcium')

const MEAL: Record<NonNullable<How['meal']>, string> = { meal: 'With a meal', between: 'Between meals', empty: 'Empty stomach' }
const TEMP: Record<NonNullable<How['temp']>, string> = { cold: 'Cold', room: 'Room temperature', warm: 'Warm', hot: 'Hot' }

/** Side effects and impressions that can be noted on a logged dose. */
export const EFFECTS = ['Felt good', 'More energy', 'Good pump', 'Bloating', 'Upset stomach', 'Nausea', 'Tingling', 'Jitters', 'Headache', 'Poor sleep', 'Bad taste', 'Clumpy']

/** Protein and energy the liquid or food adds on top of the supplement itself. */
export function carrierNutrition(h?: How) {
  const c = carrier(h?.carrier)
  const amount = h?.ml ?? 0
  return c && amount > 0 ? { protein: (c.protein * amount) / 100, kcal: (c.kcal * amount) / 100 } : { protein: 0, kcal: 0 }
}

/** One-line description: "shake with 300 ml semi-skimmed milk, cold, with a meal". */
export function describe(h?: How): string {
  if (!h) return ''
  const m = METHODS.find((x) => x.id === h.method)
  const c = carrier(h.carrier)
  const mix = c ? `${m?.carrier === 'food' || c.kind === 'food' ? 'in' : 'with'} ${h.ml ? `${h.ml} ${c.kind === 'food' ? 'g' : 'ml'} ` : ''}${c.label.toLowerCase()}` : ''
  return [[m?.short, mix].filter(Boolean).join(' '), h.temp && h.temp !== 'room' ? TEMP[h.temp].toLowerCase() : '', h.meal ? MEAL[h.meal].toLowerCase() : '', h.extras].filter(Boolean).join(', ')
}

/** Where a dose fell relative to that day's workout, when it was within four hours of it. */
export function relate(t: number, sessions: Session[]): string {
  const near = sessions.filter((s) => s.items.length > 0 && s.end && t > s.start - 4 * 36e5 && t < s.end + 4 * 36e5)
  if (!near.length) return ''
  const s = near.reduce((a, b) => (Math.abs(b.start - t) < Math.abs(a.start - t) ? b : a))
  const min = (ms: number) => (ms >= 90 * 6e4 ? `${Math.round(ms / 36e4) / 10} h` : `${Math.max(1, Math.round(ms / 6e4))} min`)
  if (t < s.start) return `${min(s.start - t)} before workout`
  if (t <= s.end!) return 'during workout'
  return `${min(t - s.end!)} after workout`
}

function Pick<T extends string>({ value, options, onChange }: { value?: T; options: [T, string][]; onChange: (v?: T) => void }) {
  return (
    <div className="chips wrap">
      {options.map(([id, label]) => (
        <button key={id} className={value === id ? 'chip on' : 'chip'} onClick={() => onChange(value === id ? undefined : id)} aria-pressed={value === id}>
          {label}
        </button>
      ))}
    </div>
  )
}

/** Editor for the way a dose is taken. Used for the default, for a new entry and for a logged entry. */
export function HowEditor({ value, onChange, form, presets, onSavePreset }: { value: How; onChange: (h: How) => void; form?: string; presets?: Preset[]; onSavePreset?: (name: string) => void }) {
  const [allMethods, setAllMethods] = useState(false)
  const method = METHODS.find((m) => m.id === value.method)
  const methods = allMethods ? METHODS : methodsFor(form)
  const shown = method && !methods.includes(method) ? [...methods, method] : methods
  const kinds = method?.carrier === 'food' ? ['food'] : method?.id === 'opened' ? ['liquid', 'food'] : ['liquid']
  const c = carrier(value.carrier)
  const extra = carrierNutrition(value)
  const set = (change: Partial<How>) => onChange({ ...value, ...change })
  return (
    <div className="how">
      {presets && presets.length > 0 && (
        <>
          <span className="lab">Saved ways</span>
          <div className="chips wrap">
            {presets.map((p) => (
              <button key={p.name} className="chip" onClick={() => onChange({ method: p.method, carrier: p.carrier, ml: p.ml, meal: p.meal, temp: p.temp, extras: p.extras })}>
                {p.name}
              </button>
            ))}
          </div>
        </>
      )}
      <span className="lab">How</span>
      <Pick value={value.method} options={shown.map((m) => [m.id, m.label])} onChange={(m) => set({ method: m, ...(METHODS.find((x) => x.id === m)?.carrier ? {} : { carrier: undefined, ml: undefined }) })} />
      {form && !allMethods && (
        <button className="ghost small" onClick={() => setAllMethods(true)}>
          Show every way
        </button>
      )}
      {method?.carrier && (
        <>
          <span className="lab">{method.id === 'swallowed' ? 'Taken with' : 'Mixed into'}</span>
          <Pick value={value.carrier} options={CARRIERS.filter((x) => kinds.includes(x.kind)).map((x) => [x.id, x.label])} onChange={(id) => set({ carrier: id })} />
          {c && (
            <div className="row gap fields">
              <label>
                <NumInput value={value.ml ?? 0} onChange={(n) => set({ ml: n > 0 ? n : undefined })} />
                {c.kind === 'food' ? 'grams' : 'ml'} of {c.label.toLowerCase()}
              </label>
              <div className="chips">
                {(c.kind === 'food' ? [100, 150, 200, 250] : [150, 250, 300, 400, 500]).map((n) => (
                  <button key={n} className={value.ml === n ? 'chip on' : 'chip'} onClick={() => set({ ml: n })}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
          {(extra.protein >= 0.5 || extra.kcal >= 1) && (
            <p className="muted small">
              The {c!.label.toLowerCase()} adds about {Math.round(extra.protein)} g protein and {Math.round(extra.kcal)} kcal (typical values).
            </p>
          )}
        </>
      )}
      <span className="lab">Food</span>
      <Pick value={value.meal} options={Object.entries(MEAL) as [NonNullable<How['meal']>, string][]} onChange={(meal) => set({ meal })} />
      {(method?.carrier || method?.id === 'drunk') && (
        <>
          <span className="lab">Temperature</span>
          <Pick value={value.temp} options={Object.entries(TEMP) as [NonNullable<How['temp']>, string][]} onChange={(temp) => set({ temp })} />
        </>
      )}
      <span className="lab">Recipe, other ingredients or flavour</span>
      <input className="search" value={value.extras ?? ''} onChange={(e) => set({ extras: e.target.value || undefined })} placeholder={method?.id === 'baked' ? 'e.g. pancakes: 40 g oats, 1 egg, 1 banana' : 'e.g. banana and peanut butter'} />
      {onSavePreset && value.method && (
        <button
          className="ghost small"
          onClick={() => {
            const name = prompt('Name for this way of taking it', describe({ method: value.method, carrier: value.carrier }))
            if (name?.trim()) onSavePreset(name.trim())
          }}
        >
          Save as a reusable way
        </button>
      )}
    </div>
  )
}
