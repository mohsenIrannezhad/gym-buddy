import { useEffect, useState } from 'react'
import { figure, VIEWBOX, type Figure, type Shape } from './data/bodyShapes'
import type { MuscleId } from './data/muscles'

interface Props {
  fill: (m: MuscleId) => string | undefined
  picked?: MuscleId | null
  onPick?: (m: MuscleId) => void
}
type View = Props & { fig: Figure; shapes: Shape[]; detail?: string[]; relief?: boolean }

const MIRROR = 'translate(200 0) scale(-1 1)'

/** Direction the fibres of each muscle run in, in degrees from vertical, for the anatomy style. */
const FIBRE: Record<MuscleId, number> = {
  traps_upper: 50, mid_back: -60, lats: 55, erectors: 0, rotator_cuff: 80, front_delt: 20, side_delt: 0, rear_delt: -20,
  chest_upper: 70, chest_lower: 100, biceps: 0, triceps: 0, forearms: 5, abs: 0, obliques: 35, glutes: 55, abductors: 20,
  quads: 5, hamstrings: 0, adductors: -20, calves: 0,
}
const ANGLES = [...new Set(Object.values(FIBRE))]

/** The body itself: silhouette and the non-muscle detail on it. */
function Base({ fig, detail = [] }: View) {
  return (
    <>
      <path d={fig.HEAD} className="body-base" />
      <path d={fig.SILHOUETTE} className="body-base" />
      <g clipPath="url(#gb-body)">
        {detail.map((d) => (
          <path key={d} d={d} className="body-detail" />
        ))}
      </g>
    </>
  )
}

function Muscles({ shapes, fill, picked, onPick, relief }: View) {
  return (
    <g clipPath="url(#gb-body)">
      {shapes.map(([m, d, name]) => (
        <path
          key={d}
          d={d}
          className={'muscle' + (picked === m ? ' picked' : '') + (onPick ? ' tappable' : '')}
          style={{ fill: fill(m) }}
          onClick={onPick && (() => onPick(m))}
        >
          <title>{name}</title>
        </path>
      ))}
      {/* Anatomy style: a rounded belly and fibre lines over each muscle. */}
      {relief && shapes.map(([, d]) => <path key={'v' + d} d={d} className="muscle-over" fill="url(#gb-vol)" />)}
      {relief && shapes.map(([m, d]) => <path key={'f' + d} d={d} className="muscle-over" fill={`url(#gb-f${FIBRE[m]})`} />)}
    </g>
  )
}
function Body(props: View) {
  const { fig } = props
  return (
    <>
      <defs>
        <clipPath id="gb-body">
          <path d={fig.SILHOUETTE} />
        </clipPath>
        <linearGradient id="gb-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d3d7dd" />
          <stop offset="1" stopColor="#b9bfc8" />
        </linearGradient>
        <radialGradient id="gb-vol" cx="0.45" cy="0.4" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
        {props.relief &&
          ANGLES.map((a) => (
            <pattern key={a} id={`gb-f${a}`} width="2.1" height="8" patternUnits="userSpaceOnUse" patternTransform={`rotate(${a})`}>
              <line x1="1" y1="0" x2="1" y2="8" stroke="#000" strokeOpacity="0.2" strokeWidth="0.45" />
            </pattern>
          ))}
        {props.relief && (
          // Light from the upper left over a height map made from the muscle shapes: the dark
          // lines between muscles become grooves and each muscle gets a rounded surface.
          <filter id="gb-relief" x="-4%" y="-2%" width="108%" height="104%" colorInterpolationFilters="sRGB">
            <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="10" intercept="-1.5" />
            </feComponentTransfer>
            <feGaussianBlur stdDeviation="1.7" result="bump" />
            <feDiffuseLighting in="bump" surfaceScale="2.6" diffuseConstant="1.1" lightingColor="#ffffff" result="light">
              <feDistantLight azimuth="240" elevation="56" />
            </feDiffuseLighting>
            <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="0.6" k2="0.5" k3="0" k4="0" result="lit" />
            <feComposite in="lit" in2="SourceGraphic" operator="in" />
          </filter>
        )}
      </defs>
      {/* Outline of the whole body, drawn under both halves so no line runs down the middle. */}
      {[undefined, MIRROR].map((t) => (
        <g key={t ?? 'r'} transform={t} className="body-line">
          <path d={fig.HEAD} />
          <path d={fig.SILHOUETTE} />
        </g>
      ))}
      <Base {...props} />
      <g transform={MIRROR}>
        <Base {...props} />
      </g>
      <g filter={props.relief ? 'url(#gb-relief)' : undefined}>
        <Muscles {...props} />
        <g transform={MIRROR}>
          <Muscles {...props} />
        </g>
      </g>
    </>
  )
}

/** Small non-interactive front and back figure, used as an exercise thumbnail. */
export function MiniMap({ fill }: { fill: Props['fill'] }) {
  const { fig, style } = figure()
  return (
    <span className="minimap" aria-hidden="true">
      {[fig.FRONT, fig.BACK].map((shapes, i) => (
        <svg viewBox={VIEWBOX} key={i} className={style}>
          <Body fill={fill} fig={fig} shapes={shapes} />
        </svg>
      ))}
    </span>
  )
}

/** Front and back figure with a switch between the surface muscles and the layer beneath them. */
export function BodyMap(props: Props) {
  const { fig, style } = figure()
  const [deep, setDeep] = useState(false)
  const picked = props.picked
  useEffect(() => {
    if (!picked) return
    const on = (list: Shape[][]) => list.some((l) => l.some(([m]) => m === picked))
    const surface = on([fig.FRONT, fig.BACK])
    const below = on([fig.DEEP_FRONT, fig.DEEP_BACK])
    if (below && !surface) setDeep(true)
    else if (surface && !below) setDeep(false)
  }, [picked, fig])

  const views: [string, Shape[], string[]][] = deep
    ? [
        ['Front, deep', fig.DEEP_FRONT, []],
        ['Back, deep', fig.DEEP_BACK, []],
      ]
    : [
        ['Front', fig.FRONT, fig.DETAIL_FRONT],
        ['Back', fig.BACK, fig.DETAIL_BACK],
      ]
  return (
    <div className={'bodywrap ' + style}>
      <div className="segment layer" role="group" aria-label="Muscle layer">
        <button className={deep ? '' : 'on'} onClick={() => setDeep(false)}>
          Surface
        </button>
        <button className={deep ? 'on' : ''} onClick={() => setDeep(true)}>
          Deep
        </button>
      </div>
      <div className="bodymap">
        {views.map(([label, shapes, detail]) => (
          <figure key={label}>
            <svg viewBox={VIEWBOX} role="img" aria-label={label + ' muscles'} className={style}>
              <Body {...props} fig={fig} shapes={shapes} detail={detail} relief={style === 'shaded'} />
            </svg>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
