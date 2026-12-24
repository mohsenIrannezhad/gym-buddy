import { useEffect, useMemo, useState } from 'react'
import { moveFor, type Move, type Pose, type Prop } from './data/moves'

type Pt = [number, number]
const rad = (d: number) => (d * Math.PI) / 180
const dir = (deg: number, len: number): Pt => [Math.sin(rad(deg)) * len, Math.cos(rad(deg)) * len]
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const mix = (a: Pose, b: Pose, p: number): Pose => Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, (a[k] ?? b[k]) + ((b[k] ?? a[k]) - (a[k] ?? b[k])) * p]))

const TORSO = 26
const UPPER = 14
const FORE = 13
const THIGH = 20
const SHIN = 20
const FOOT = 7

interface Limb {
  pts: Pt[]
  w: number[]
  far?: boolean
}
interface Frame {
  limbs: Limb[]
  head: Pt
  joints: Record<string, Pt[]>
  /** Direction of the foot and of the shin, for a foot plate. */
  foot: number
}

/** Elbow position for a hand placed relative to the shoulder. */
function elbow(sh: Pt, hand: Pt, bend: Move['eb']): Pt {
  const dx = hand[0] - sh[0]
  const dy = hand[1] - sh[1]
  const d = Math.min(UPPER + FORE - 0.01, Math.max(1.5, Math.hypot(dx, dy)))
  const base = Math.atan2(dy, dx)
  const off = Math.acos((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))
  const c = [base + off, base - off].map((a): Pt => [sh[0] + Math.cos(a) * UPPER, sh[1] + Math.sin(a) * UPPER])
  const score = (p: Pt) => (bend === 'up' ? -p[1] : bend === 'back' ? -p[0] : p[1])
  return score(c[0]) > score(c[1]) ? c[0] : c[1]
}

function side(m: Move, q: Pose): Frame {
  const hip: Pt = [q.hx, q.hy]
  const sh = add(hip, [Math.sin(rad(q.t)) * TORSO, -Math.cos(rad(q.t)) * TORSO])
  const head = add(sh, [Math.sin(rad(q.t)) * 9.5, -Math.cos(rad(q.t)) * 9.5])
  const arm = (ua: number, fa: number): Pt[] => {
    if (q.px !== undefined) {
      const hand = add(sh, [q.px, q.py])
      return [sh, elbow(sh, hand, m.eb), hand]
    }
    const el = add(sh, dir(ua, UPPER * (q.al ?? 1)))
    return [sh, el, add(el, dir(fa, FORE * (q.al ?? 1) * (q.fl ?? 1)))]
  }
  const leg = (th: number, sn: number): Pt[] => {
    const kn = add(hip, dir(th, THIGH))
    const an = add(kn, dir(sn, SHIN))
    const f = rad((q.ft ?? 0) - sn)
    return [hip, kn, an, add(an, [Math.cos(f) * FOOT, Math.sin(f) * FOOT])]
  }
  const near = { arm: arm(q.ua, q.fa), leg: leg(q.th, q.sn) }
  const far = { arm: arm(q.ua2 ?? q.ua, q.fa2 ?? q.fa), leg: leg(q.th2 ?? q.th, q.sn2 ?? q.sn) }
  const limbs: Limb[] = [
    { pts: far.leg, w: [6.5, 5.5, 4], far: true },
    ...(m.arms === false ? [] : [{ pts: far.arm, w: [5, 4.4], far: true }]),
    { pts: [hip, sh], w: [9.5] },
    { pts: near.leg, w: [7, 6, 4.2] },
    ...(m.arms === false ? [] : [{ pts: near.arm, w: [5.4, 4.8] }]),
  ]
  return {
    limbs,
    head,
    foot: (q.ft ?? 0) - q.sn,
    joints: { hand: [near.arm[2]], ankle: [near.leg[2]], knee: [near.leg[1]], hip: [hip], neck: [add(sh, [-2.5, 1])] },
  }
}

function front(_m: Move, q: Pose): Frame {
  const shY = q.hy - 25 - q.sh
  const limbs: Limb[] = [{ pts: [[50, q.hy], [50, shY + 3]], w: [15] }, { pts: [[42, shY + 1], [58, shY + 1]], w: [6] }]
  const joints: Record<string, Pt[]> = { hand: [], ankle: [], knee: [], hip: [[50, q.hy]], neck: [[50, shY]] }
  for (const s of [-1, 1]) {
    const sh: Pt = [50 + s * 9.5, shY + 1]
    const el: Pt = [sh[0] + s * Math.sin(rad(q.ab)) * UPPER, sh[1] + Math.cos(rad(q.ab)) * UPPER]
    const hand: Pt = [el[0] + s * Math.sin(rad(q.fb)) * FORE, el[1] + Math.cos(rad(q.fb)) * FORE]
    const hp: Pt = [50 + s * 5, q.hy]
    const kn: Pt = [50 + s * q.kx, q.hy + q.ky]
    const an: Pt = [kn[0], kn[1] + SHIN]
    limbs.push({ pts: [hp, kn, an, [an[0] + s * 3, an[1] + 1]], w: [7, 6, 4.2] }, { pts: [sh, el, hand], w: [5.4, 4.8] })
    joints.hand.push(hand)
    joints.ankle.push(an)
    joints.knee.push([kn[0] + s * 4.5, kn[1]])
  }
  return { limbs, head: [50, shY - 8.5], joints, foot: 0 }
}

/** The figure at a point between the two poses, with the pinned joint held in place. */
function frame(m: Move, p: number): Frame {
  const q = mix(m.a, m.b, p)
  const f = m.view === 'front' ? front(m, q) : side(m, q)
  if (!m.pin) return f
  const at = f.joints[m.pin[0]][0]
  const d: Pt = [m.pin[1] - at[0], m.pin[2] - at[1]]
  const mv = (pt: Pt) => add(pt, d)
  return { ...f, head: mv(f.head), limbs: f.limbs.map((l) => ({ ...l, pts: l.pts.map(mv) })), joints: Object.fromEntries(Object.entries(f.joints).map(([k, v]) => [k, v.map(mv)])) }
}

function Gear({ m, f, prop }: { m: Move; f: Frame; prop: Prop }) {
  const at = f.joints[prop.at]
  if (prop.k === 'bar' && m.view === 'front' && at.length === 2) {
    const y = (at[0][1] + at[1][1]) / 2
    const [l, r] = [Math.min(at[0][0], at[1][0]) - 9, Math.max(at[0][0], at[1][0]) + 9]
    return (
      <>
        <line x1={l} y1={y} x2={r} y2={y} className="mv-load" strokeWidth={2} />
        <line x1={l + 1} y1={y - 5} x2={l + 1} y2={y + 5} className="mv-load" strokeWidth={3} />
        <line x1={r - 1} y1={y - 5} x2={r - 1} y2={y + 5} className="mv-load" strokeWidth={3} />
      </>
    )
  }
  return (
    <>
      {at.map(([x, y], i) => {
        if (prop.k === 'bar')
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={7} className="mv-plate" />
              <circle cx={x} cy={y} r={2.2} className="mv-load-fill" />
            </g>
          )
        if (prop.k === 'db') return <rect key={i} x={x - 4.5} y={y - 2.6} width={9} height={5.2} rx={1.6} className="mv-load-fill" />
        if (prop.k === 'wheel') return <circle key={i} cx={x} cy={y + 1} r={4.5} className="mv-plate" />
        if (prop.k === 'pad') return <circle key={i} cx={x} cy={y} r={3.6} className="mv-load-fill" />
        if (prop.k === 'plate') {
          // Fixed to the direction the legs push in at the start of the movement.
          const push = rad(m.a.sn)
          const along: Pt = [Math.cos(push), -Math.sin(push)]
          const c: Pt = [x + Math.sin(push) * 3 + along[0] * 2, y + Math.cos(push) * 3 + along[1] * 2]
          return <line key={i} x1={c[0] - along[0] * 9} y1={c[1] - along[1] * 9} x2={c[0] + along[0] * 9} y2={c[1] + along[1] * 9} className="mv-load" strokeWidth={3} />
        }
        return <circle key={i} cx={x} cy={y} r={2.4} className="mv-load-fill" />
      })}
    </>
  )
}

function Figure({ m, f, ghost }: { m: Move; f: Frame; ghost?: boolean }) {
  return (
    <g className={ghost ? 'mv-ghost' : undefined}>
      {m.cable &&
        f.joints[m.cable[2]].map(([x, y], i) => {
          const fromX = m.view === 'front' && i === 1 ? 100 - m.cable![0] : m.cable![0]
          return <line key={i} x1={fromX} y1={m.cable![1]} x2={x} y2={y} className="mv-cable" />
        })}
      {f.limbs.map((l, i) => (
        <g key={i} className={l.far ? 'mv-far' : 'mv-near'}>
          {l.pts.slice(1).map((pt, j) => (
            <line key={j} x1={l.pts[j][0]} y1={l.pts[j][1]} x2={pt[0]} y2={pt[1]} strokeWidth={l.w[j]} />
          ))}
        </g>
      ))}
      <circle cx={f.head[0]} cy={f.head[1]} r={5.6} className="mv-head" />
      {m.props?.map((pr, i) => <Gear key={i} m={m} f={f} prop={pr} />)}
    </g>
  )
}

/** A square view box that holds the whole movement and its equipment. */
function viewBox(m: Move): string {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  const see = (x: number, y: number, r = 0) => {
    x0 = Math.min(x0, x - r)
    y0 = Math.min(y0, y - r)
    x1 = Math.max(x1, x + r)
    y1 = Math.max(y1, y + r)
  }
  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    const f = frame(m, p)
    f.limbs.forEach((l) => l.pts.forEach(([x, y]) => see(x, y, 4)))
    see(f.head[0], f.head[1], 6)
    m.props?.forEach((pr) => f.joints[pr.at].forEach(([x, y]) => see(x, y, pr.k === 'bar' || pr.k === 'plate' ? 9 : 5)))
  }
  m.lines?.forEach(([a, b, c, d]) => (see(a, b, 2), see(c, d, 2)))
  if (m.cable) see(m.cable[0], m.cable[1], 2)
  if (m.cable && m.view === 'front') see(100 - m.cable[0], m.cable[1], 2)
  if (m.ground !== false) see((x0 + x1) / 2, 93)
  const size = Math.max(x1 - x0, y1 - y0) + 4
  return `${(x0 + x1) / 2 - size / 2} ${(y0 + y1) / 2 - size / 2} ${size} ${size}`
}

function Scene({ m, p, both }: { m: Move; p: number; both?: boolean }) {
  const vb = useMemo(() => viewBox(m), [m])
  return (
    <svg viewBox={vb} className="mv">
      {m.ground !== false && <line x1={-200} y1={93} x2={300} y2={93} className="mv-ground" />}
      {m.lines?.map(([a, b, c, d, w], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} strokeWidth={w ?? 2} className="mv-kit" />)}
      {m.cable && <circle cx={m.cable[0]} cy={m.cable[1]} r={2.2} className="mv-kit-fill" />}
      {m.cable && m.view === 'front' && <circle cx={100 - m.cable[0]} cy={m.cable[1]} r={2.2} className="mv-kit-fill" />}
      {both && <Figure m={m} f={frame(m, 0)} ghost />}
      <Figure m={m} f={frame(m, p)} />
    </svg>
  )
}

/** Small still picture of the movement: its end position, with the start position faint behind it. */
export function MoveThumb({ id, name }: { id: string; name: string }) {
  const m = moveFor(id, name)
  if (!m) return null
  return (
    <span className="movethumb" aria-hidden="true">
      <Scene m={m} p={1} both />
    </span>
  )
}

/** The movement, animated between its two positions. Tap to pause. */
export function MovePreview({ id, name }: { id: string; name: string }) {
  const m = moveFor(id, name)
  const [p, setP] = useState(1)
  const [on, setOn] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (!m || !on) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      // Lower, lift, and a short hold at each end.
      const x = (((t - t0) / 2800) % 1) * 2
      const u = Math.min(1, Math.max(0, ((x < 1 ? x : 2 - x) - 0.08) / 0.84))
      setP(u * u * (3 - 2 * u))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [m, on])
  if (!m) return <p className="muted small">No movement picture for this exercise yet.</p>
  return (
    <button className="movepreview" onClick={() => setOn(!on)} aria-label={on ? 'Pause the movement' : 'Play the movement'}>
      <Scene m={m} p={p} />
      <span className="muted small">{on ? 'Tap to pause' : 'Tap to play'}</span>
    </button>
  )
}

export const hasMove = (id: string, name: string) => !!moveFor(id, name)
