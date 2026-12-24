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

function Muscles({ shapes, fill, picked, onPick }: View) {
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
          <stop offset="0" stopColor="#687180" />
          <stop offset="1" stopColor="#434a57" />
        </linearGradient>
        {props.relief && (
          // Light from the upper left over a height map made from the muscle shapes: the dark
          // lines between muscles become grooves and each muscle gets a rounded surface.
          <filter id="gb-relief" x="-4%" y="-2%" width="108%" height="104%" colorInterpolationFilters="sRGB">
            <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="10" intercept="-1.5" />
            </feComponentTransfer>
            <feGaussianBlur stdDeviation="2.1" result="bump" />
            <feDiffuseLighting in="bump" surfaceScale="2.6" diffuseConstant="1.1" lightingColor="#ffffff" result="light">
              <feDistantLight azimuth="240" elevation="56" />
            </feDiffuseLighting>
            <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="0.72" k2="0.42" k3="0" k4="0" result="lit" />
            <feComposite in="lit" in2="SourceGraphic" operator="in" />
          </filter>
        )}
      </defs>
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
    <div className="bodywrap">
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
