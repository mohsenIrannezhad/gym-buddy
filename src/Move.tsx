import { useEffect, useMemo, useState } from 'react'
import { ART } from './data/art'
import { exercise } from './data/exercises'
import { moveFor, type Move, type Pose, type Prop } from './data/moves'
import type { MuscleId } from './data/muscles'

type Pt = [number, number]
const rad = (d: number) => (d * Math.PI) / 180
const dir = (deg: number, len: number): Pt => [Math.sin(rad(deg)) * len, Math.cos(rad(deg)) * len]
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const mid = (a: Pt, b: Pt, t = 0.5): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const mix = (a: Pose, b: Pose, p: number): Pose => Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, (a[k] ?? b[k]) + ((b[k] ?? a[k]) - (a[k] ?? b[k])) * p]))

const TORSO = 26
const UPPER = 14
const FORE = 13
const THIGH = 20
const SHIN = 20
const FOOT = 7

/** Body parts of the figure, each coloured when one of its muscles works in the exercise. */
type Part = 'upperArm' | 'forearm' | 'delt' | 'chest' | 'waist' | 'glute' | 'thigh' | 'shin' | 'none'
const PART_MUSCLES: Record<Part, MuscleId[]> = {
  upperArm: ['biceps', 'triceps'],
  forearm: ['forearms'],
  delt: ['front_delt', 'side_delt', 'rear_delt', 'rotator_cuff'],
  chest: ['chest_upper', 'chest_lower', 'lats', 'mid_back', 'traps_upper'],
  waist: ['abs', 'obliques', 'erectors'],
  glute: ['glutes', 'abductors'],
  thigh: ['quads', 'hamstrings', 'adductors'],
  shin: ['calves'],
  none: [],
}
type Roles = { primary: MuscleId[]; secondary: MuscleId[] }
const tone = (part: Part, r?: Roles) => {
  const ms = PART_MUSCLES[part]
  return !r ? '' : ms.some((m) => r.primary.includes(m)) ? ' p' : ms.some((m) => r.secondary.includes(m)) ? ' s' : ''
}

/** One tapered piece of the body: from a to b, with a radius at each end. */
interface Seg {
  a: Pt
  b: Pt
  ra: number
  rb: number
  part: Part
  far?: boolean
}
interface Frame {
  segs: Seg[]
  head: Pt
  joints: Record<string, Pt[]>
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

const armSegs = (p: Pt[], far?: boolean): Seg[] => [
  { a: p[0], b: p[1], ra: 3.1, rb: 2.5, part: 'upperArm', far },
  { a: p[1], b: p[2], ra: 2.5, rb: 1.8, part: 'forearm', far },
  { a: p[2], b: p[2], ra: 2.2, rb: 2.2, part: 'none', far },
  { a: p[0], b: p[0], ra: 3.7, rb: 3.7, part: 'delt', far },
]
const legSegs = (p: Pt[], far?: boolean): Seg[] => [
  { a: p[0], b: p[1], ra: 4.5, rb: 3.2, part: 'thigh', far },
  { a: p[1], b: p[2], ra: 3.2, rb: 2.0, part: 'shin', far },
  { a: p[2], b: p[3], ra: 2.0, rb: 1.5, part: 'none', far },
]

function side(m: Move, q: Pose): Frame {
  const hip: Pt = [q.hx, q.hy]
  const up: Pt = [Math.sin(rad(q.t)), -Math.cos(rad(q.t))]
  const sh = add(hip, [up[0] * TORSO, up[1] * TORSO])
  const head = add(sh, [up[0] * 10, up[1] * 10])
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
  const waist = mid(hip, sh, 0.48)
  const segs: Seg[] = [
    ...legSegs(far.leg, true),
    ...(m.arms === false ? [] : armSegs(far.arm, true)),
    { a: sh, b: mid(sh, head, 0.55), ra: 2.4, rb: 2.2, part: 'none' },
    { a: hip, b: hip, ra: 5.2, rb: 5.2, part: 'glute' },
    { a: hip, b: waist, ra: 5, rb: 4.7, part: 'waist' },
    { a: waist, b: sh, ra: 4.9, rb: 5.9, part: 'chest' },
    ...legSegs(near.leg),
    ...(m.arms === false ? [] : armSegs(near.arm)),
  ]
  return { segs, head, joints: { hand: [near.arm[2]], ankle: [near.leg[2]], knee: [near.leg[1]], hip: [hip], neck: [add(sh, [-2.5, 1])] } }
}

function front(_m: Move, q: Pose): Frame {
  const shY = q.hy - 25 - q.sh
  const top: Pt = [50, shY + 2]
  const hipC: Pt = [50, q.hy]
  const waist = mid(hipC, top, 0.48)
  const segs: Seg[] = [
    { a: top, b: [50, shY - 5], ra: 2.6, rb: 2.4, part: 'none' },
    { a: [45, q.hy], b: [55, q.hy], ra: 5, rb: 5, part: 'glute' },
    { a: hipC, b: waist, ra: 7.2, rb: 6.6, part: 'waist' },
    { a: waist, b: top, ra: 6.8, rb: 8.6, part: 'chest' },
  ]
  const joints: Record<string, Pt[]> = { hand: [], ankle: [], knee: [], hip: [hipC], neck: [[50, shY]] }
  for (const s of [-1, 1]) {
    const sh: Pt = [50 + s * 10, shY + 2]
    const el: Pt = [sh[0] + s * Math.sin(rad(q.ab)) * UPPER, sh[1] + Math.cos(rad(q.ab)) * UPPER]
    const hand: Pt = [el[0] + s * Math.sin(rad(q.fb)) * FORE, el[1] + Math.cos(rad(q.fb)) * FORE]
    const hp: Pt = [50 + s * 5, q.hy]
    const kn: Pt = [50 + s * q.kx, q.hy + q.ky]
    const an: Pt = [kn[0], kn[1] + SHIN]
    segs.push(...legSegs([hp, kn, an, [an[0] + s * 3.5, an[1] + 1.5]]), ...armSegs([sh, el, hand]))
    joints.hand.push(hand)
    joints.ankle.push(an)
    joints.knee.push([kn[0] + s * 4.5, kn[1]])
  }
  return { segs, head: [50, shY - 9], joints }
}

/** The figure at a point between the two poses, with the pinned joint held in place. */
function frame(m: Move, p: number): Frame {
  const q = mix(m.a, m.b, p)
  const f = m.view === 'front' ? front(m, q) : side(m, q)
  if (!m.pin) return f
  const at = f.joints[m.pin[0]][0]
  const d: Pt = [m.pin[1] - at[0], m.pin[2] - at[1]]
  const mv = (pt: Pt) => add(pt, d)
  return { head: mv(f.head), segs: f.segs.map((s) => ({ ...s, a: mv(s.a), b: mv(s.b) })), joints: Object.fromEntries(Object.entries(f.joints).map(([k, v]) => [k, v.map(mv)])) }
}

/** Outline of a tapered piece: a circle at each end joined along their sides. */
function shape(s: Seg): string {
  // One closed outline: half a circle round the back of a, then half a circle round the front of b.
  const phi = Math.atan2(s.b[0] - s.a[0], -(s.b[1] - s.a[1]))
  const f = (v: number) => Math.round(v * 100) / 100
  const pts: string[] = []
  for (let k = 0; k <= 8; k++) {
    const t = phi + (Math.PI * k) / 8
    pts.push(`${f(s.a[0] + Math.cos(t) * s.ra)},${f(s.a[1] + Math.sin(t) * s.ra)}`)
  }
  for (let k = 0; k <= 8; k++) {
    const t = phi + Math.PI + (Math.PI * k) / 8
    pts.push(`${f(s.b[0] + Math.cos(t) * s.rb)},${f(s.b[1] + Math.sin(t) * s.rb)}`)
  }
  return 'M' + pts.join('L') + 'Z'
}

function Gear({ m, f, prop }: { m: Move; f: Frame; prop: Prop }) {
  const at = f.joints[prop.at]
  if (prop.k === 'bar' && m.view === 'front' && at.length === 2) {
    const y = (at[0][1] + at[1][1]) / 2
    const [l, r] = [Math.min(at[0][0], at[1][0]) - 9, Math.max(at[0][0], at[1][0]) + 9]
    return (
      <>
        <line x1={l} y1={y} x2={r} y2={y} className="mv-load" strokeWidth={1.8} />
        <rect x={l - 1.5} y={y - 6} width={3.4} height={12} rx={1.2} className="mv-load-fill" />
        <rect x={r - 1.9} y={y - 6} width={3.4} height={12} rx={1.2} className="mv-load-fill" />
      </>
    )
  }
  return (
    <>
      {at.map(([x, y], i) => {
        if (prop.k === 'bar')
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={7.2} className="mv-load-fill" />
              <circle cx={x} cy={y} r={4.6} className="mv-plate-ring" />
              <circle cx={x} cy={y} r={1.6} className="mv-hub" />
            </g>
          )
        if (prop.k === 'db')
          return (
            <g key={i}>
              <rect x={x - 5.4} y={y - 3.3} width={3.4} height={6.6} rx={1.1} className="mv-load-fill" />
              <rect x={x + 2} y={y - 3.3} width={3.4} height={6.6} rx={1.1} className="mv-load-fill" />
              <rect x={x - 2.4} y={y - 1} width={4.8} height={2} className="mv-load-fill" />
            </g>
          )
        if (prop.k === 'wheel')
          return (
            <g key={i}>
              <circle cx={x} cy={y + 1} r={4.8} className="mv-load-fill" />
              <circle cx={x} cy={y + 1} r={1.5} className="mv-hub" />
            </g>
          )
        if (prop.k === 'pad') return <circle key={i} cx={x} cy={y} r={3.8} className="mv-pad" />
        if (prop.k === 'plate') {
          // Fixed to the direction the legs push in at the start of the movement.
          const push = rad(m.a.sn)
          const along: Pt = [Math.cos(push), -Math.sin(push)]
          const c: Pt = [x + Math.sin(push) * 3.4 + along[0] * 2, y + Math.cos(push) * 3.4 + along[1] * 2]
          return <line key={i} x1={c[0] - along[0] * 9} y1={c[1] - along[1] * 9} x2={c[0] + along[0] * 9} y2={c[1] + along[1] * 9} className="mv-load" strokeWidth={3} />
        }
        return <rect key={i} x={x - 1.4} y={y - 3.2} width={2.8} height={6.4} rx={1.2} className="mv-load-fill" />
      })}
    </>
  )
}

function Figure({ m, f, roles, ghost }: { m: Move; f: Frame; roles?: Roles; ghost?: boolean }) {
  // Far-side limbs first, then the trunk, then the near side: each layer gets its outline
  // drawn under all of its fills, so pieces of one limb merge at the joints.
  const layers = [f.segs.filter((s) => s.far), f.segs.filter((s) => !s.far)]
  return (
    <g className={ghost ? 'mv-ghost' : undefined}>
      {m.cable &&
        f.joints[m.cable[2]].map(([x, y], i) => {
          const fromX = m.view === 'front' && i === 1 ? 100 - m.cable![0] : m.cable![0]
          return <line key={i} x1={fromX} y1={m.cable![1]} x2={x} y2={y} className="mv-cable" />
        })}
      {layers.map((segs, i) => (
        <g key={i} className={i === 0 ? 'mv-far' : undefined}>
          {i === 1 && <circle cx={f.head[0]} cy={f.head[1]} r={6.1} className="mv-line" />}
          {segs.map((s, j) => (
            <path key={j} d={shape(s)} className="mv-line" />
          ))}
          {i === 1 && <circle cx={f.head[0]} cy={f.head[1]} r={5.3} className="mv-skin" />}
          {segs.map((s, j) => (
            <path key={j} d={shape(s)} className={'mv-skin' + tone(s.part, ghost ? undefined : roles)} />
          ))}
        </g>
      ))}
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
    f.segs.forEach((s) => (see(s.a[0], s.a[1], s.ra + 1), see(s.b[0], s.b[1], s.rb + 1)))
    see(f.head[0], f.head[1], 7)
    m.props?.forEach((pr) => f.joints[pr.at].forEach(([x, y]) => see(x, y, pr.k === 'bar' || pr.k === 'plate' ? 9 : 6)))
  }
  m.lines?.forEach(([a, b, c, d]) => (see(a, b, 2), see(c, d, 2)))
  if (m.cable) see(m.cable[0], m.cable[1], 2)
  if (m.cable && m.view === 'front') see(100 - m.cable[0], m.cable[1], 2)
  if (m.ground !== false) see((x0 + x1) / 2, 93)
  const size = Math.max(x1 - x0, y1 - y0) + 5
  return `${(x0 + x1) / 2 - size / 2} ${(y0 + y1) / 2 - size / 2} ${size} ${size}`
}

function Scene({ m, p, roles, both }: { m: Move; p: number; roles?: Roles; both?: boolean }) {
  const vb = useMemo(() => viewBox(m), [m])
  return (
    <svg viewBox={vb} className="mv">
      {m.ground !== false && <line x1={-200} y1={93.4} x2={300} y2={93.4} className="mv-ground" />}
      {m.lines?.map(([a, b, c, d, w], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} strokeWidth={(w ?? 2) + 1.4} className="mv-kit-line" />)}
      {m.lines?.map(([a, b, c, d, w], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} strokeWidth={w ?? 2} className="mv-kit" />)}
      {m.cable && <circle cx={m.cable[0]} cy={m.cable[1]} r={2.4} className="mv-pad" />}
      {m.cable && m.view === 'front' && <circle cx={100 - m.cable[0]} cy={m.cable[1]} r={2.4} className="mv-pad" />}
      {both && <Figure m={m} f={frame(m, 0)} ghost />}
      <Figure m={m} f={frame(m, p)} roles={roles} />
    </svg>
  )
}

const base = import.meta.env.BASE_URL + 'moves/'

/** Small still picture of the movement next to an exercise name. */
export function MoveThumb({ id, name }: { id: string; name: string }) {
  const art = ART[id]
  if (art)
    return (
      <span className="movethumb" aria-hidden="true">
        <img src={base + art.files[0]} alt="" loading="lazy" />
      </span>
    )
  const m = moveFor(id, name)
  if (!m) return null
  return (
    <span className="movethumb" aria-hidden="true">
      <Scene m={m} p={1} roles={exercise(id)} both />
    </span>
  )
}

/**
 * The movement in its two positions. Where a licensed drawing exists it is shown, start and end
 * side by side; otherwise the app's own figure is animated between the two.
 */
export function MovePreview({ id, name }: { id: string; name: string }) {
  const art = ART[id]
  const m = moveFor(id, name)
  const [p, setP] = useState(1)
  const [on, setOn] = useState(true)
  const animated = !!m && !art && on
  useEffect(() => {
    if (!animated) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      // Out and back, with a short hold at each end.
      const x = (((t - t0) / 2800) % 1) * 2
      const u = Math.min(1, Math.max(0, ((x < 1 ? x : 2 - x) - 0.08) / 0.84))
      setP(u * u * (3 - 2 * u))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animated])

  if (art)
    return (
      <figure className="moveart">
        <div className="pair">
          {art.files.map((f, i) => (
            <span key={f}>
              <img src={base + f} alt={`${name}, ${i === 0 ? 'start' : 'end'} position`} />
              <small>{i === 0 ? 'Start' : 'End'}</small>
            </span>
          ))}
        </div>
        <figcaption>
          Drawing: {art.by},{' '}
          <a href={art.lic === 'CC BY-SA 3.0' ? 'https://creativecommons.org/licenses/by-sa/3.0/' : 'https://creativecommons.org/licenses/by-sa/4.0/'} target="_blank" rel="noreferrer">
            {art.lic}
          </a>
          , via{' '}
          <a href="https://wger.de" target="_blank" rel="noreferrer">
            wger.de
          </a>
        </figcaption>
      </figure>
    )
  if (!m) return <p className="muted small">No movement picture for this exercise yet.</p>
  const roles = exercise(id)
  return (
    <figure className="moveart">
      <button className="stage" onClick={() => setOn(!on)} aria-label={on ? 'Pause the movement' : 'Play the movement'}>
        <Scene m={m} p={on ? p : 1} roles={roles} both={!on} />
      </button>
      <figcaption>
        <span className="key p" /> working hardest <span className="key s" /> assisting · {on ? 'tap to pause' : 'tap to play'}
      </figcaption>
    </figure>
  )
}

export const hasMove = (id: string, name: string) => !!ART[id] || !!moveFor(id, name)
