import { useState } from 'react'

const W = 320
const fmt = (n: number) => (Math.abs(n) >= 100 || Number.isInteger(n) ? n.toFixed(0) : n.toFixed(1))

/** Single-series trend line. Tap or hover a point to read its value. */
export function LineChart({ points, unit, label }: { points: { x: string; v: number }[]; unit: string; label: string }) {
  const [sel, setSel] = useState<number | null>(null)
  const H = 150
  const pad = { l: 34, r: 38, t: 14, b: 22 }
  const vs = points.map((p) => p.v)
  let lo = Math.min(...vs)
  let hi = Math.max(...vs)
  if (hi - lo < 1) {
    lo -= 1
    hi += 1
  }
  const span = hi - lo
  lo -= span * 0.1
  hi += span * 0.1
  const X = (i: number) => pad.l + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - pad.l - pad.r)
  const Y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b)
  const last = points.length - 1
  const shown = sel ?? last
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label} onMouseLeave={() => setSel(null)}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} className="grid" />
          <text x={pad.l - 6} y={Y(t) + 4} textAnchor="end" className="tick">
            {fmt(t)}
          </text>
        </g>
      ))}
      <text x={pad.l} y={H - 5} className="tick">
        {points[0].x}
      </text>
      {last > 0 && (
        <text x={W - pad.r} y={H - 5} textAnchor="end" className="tick">
          {points[last].x}
        </text>
      )}
      <polyline points={points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')} className="line" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={X(i)} cy={Y(p.v)} r={i === shown ? 5 : 4} className={i === shown ? 'pt on' : 'pt'} />
          <circle cx={X(i)} cy={Y(p.v)} r="16" fill="transparent" onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} />
        </g>
      ))}
      <text
        x={Math.min(Math.max(X(shown), pad.l + 30), W - 44)}
        y={Math.max(Y(points[shown].v) - 10, 11)}
        textAnchor="middle"
        className="value"
      >
        {fmt(points[shown].v)} {unit}
        {sel !== null && sel !== last ? ` · ${points[shown].x}` : ''}
      </text>
    </svg>
  )
}

/**
 * Single-series bars. Tap or hover a bar to read it in the headline; with few bars
 * the value is also written above each one.
 */
export function BarChart({ bars, label, unit }: { bars: { x: string; v: number; title?: string }[]; label: string; unit: string }) {
  const [sel, setSel] = useState<number | null>(null)
  const H = 150
  const pad = { l: 6, r: 6, t: 46, b: 20 }
  const max = Math.max(1, ...bars.map((b) => b.v))
  const slot = (W - pad.l - pad.r) / bars.length
  const bw = Math.max(2, Math.min(24, slot - (slot > 10 ? 6 : 2)))
  const base = H - pad.b
  // Until a bar is picked, the headline reads the most recent week that has data.
  const shown = sel ?? Math.max(0, bars.map((b) => b.v > 0).lastIndexOf(true))
  const few = bars.length <= 12
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label} onMouseLeave={() => setSel(null)}>
      <text x={W - pad.r} y={16} textAnchor="end" className="headline">
        {fmt(bars[shown].v)} <tspan className="tick">{unit}</tspan>
      </text>
      <text x={W - pad.r} y={30} textAnchor="end" className="tick">
        {bars[shown].title}
      </text>
      <line x1={pad.l} x2={W - pad.r} y1={base} y2={base} className="grid" />
      {bars.map((b, i) => {
        const h = (b.v / max) * (base - pad.t)
        const x = pad.l + slot * i + (slot - bw) / 2
        const r = Math.min(4, h, bw / 2)
        return (
          <g key={i}>
            {b.v > 0 && (
              <path
                d={`M${x},${base} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} Z`}
                className={i === shown ? 'bar-mark on' : 'bar-mark'}
              />
            )}
            {few && b.v > 0 && (
              <text x={x + bw / 2} y={base - h - 5} textAnchor="middle" className="value">
                {fmt(b.v)}
              </text>
            )}
            <text x={x} y={H - 5} className="tick">
              {b.x}
            </text>
            <rect x={pad.l + slot * i} y={pad.t - 10} width={slot} height={base - pad.t + 10} fill="transparent" onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} />
          </g>
        )
      })}
    </svg>
  )
}
/** Calendar of the last 14 weeks: one column per week, one row per weekday, filled where a workout was logged. */
export function DotGrid({ days, label }: { days: Set<string>; label: string }) {
  const WEEKS = 14
  const step = 20
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7 * (WEEKS - 1))
  const today = new Date().setHours(23, 59, 59, 999)
  const cols = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = new Date(start)
      day.setDate(day.getDate() + w * 7 + d)
      return day
    }),
  )
  return (
    <svg viewBox={`0 0 ${W} ${7 * step + 22}`} className="chart" role="img" aria-label={label}>
      {cols.map((col, w) => (
        <g key={w}>
          {col.map((day, d) => (
            <circle
              key={d}
              cx={14 + w * step}
              cy={10 + d * step}
              r="7"
              className={days.has(day.toDateString()) ? 'dot-on' : day.getTime() > today ? 'dot-future' : 'dot-off'}
            >
              <title>{day.toDateString()}</title>
            </circle>
          ))}
          {(w === 0 || col[0].getDate() <= 7) && (
            <text x={14 + w * step - 7} y={7 * step + 16} className="tick">
              {col[0].toLocaleDateString(undefined, { month: 'short' })}
            </text>
          )}
        </g>
      ))}
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, d) => (
        <text key={d} x={W - 12} y={14 + d * step} textAnchor="middle" className="tick">
          {l}
        </text>
      ))}
    </svg>
  )
}
