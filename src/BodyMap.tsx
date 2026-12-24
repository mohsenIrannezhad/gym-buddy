import { useEffect, useState } from 'react'
import { BACK, DEEP_BACK, DEEP_FRONT, DETAIL_BACK, DETAIL_FRONT, FRONT, HEAD, SILHOUETTE, VIEWBOX, type Shape } from './data/bodyShapes'
import type { MuscleId } from './data/muscles'

interface Props {
  fill: (m: MuscleId) => string | undefined
  picked?: MuscleId | null
  onPick?: (m: MuscleId) => void
}
type View = Props & { shapes: Shape[]; detail?: string[] }

const MIRROR = 'translate(200 0) scale(-1 1)'

function Half({ shapes, detail = [], fill, picked, onPick }: View) {
  return (
    <>
      <path d={SILHOUETTE} className="body-base" />
      <g clipPath="url(#gb-body)">
        {detail.map((d) => (
          <path key={d} d={d} className="body-detail" />
        ))}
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
    </>
  )
}

function Body(props: View) {
  return (
    <>
      <defs>
        <clipPath id="gb-body">
          <path d={SILHOUETTE} />
        </clipPath>
      </defs>
      <path d={HEAD} className="body-base" />
      <path d={HEAD} className="body-base" transform={MIRROR} />
      <Half {...props} />
      <g transform={MIRROR}>
        <Half {...props} />
      </g>
    </>
  )
}

/** Small non-interactive front and back figure, used as an exercise thumbnail. */
export function MiniMap({ fill }: { fill: Props['fill'] }) {
  return (
    <span className="minimap" aria-hidden="true">
      {[FRONT, BACK].map((shapes, i) => (
        <svg viewBox={VIEWBOX} key={i}>
          <Body fill={fill} shapes={shapes} />
        </svg>
      ))}
    </span>
  )
}

/** Front and back figure with a switch between the surface muscles and the layer beneath them. */
export function BodyMap(props: Props) {
  const [deep, setDeep] = useState(false)
  const picked = props.picked
  useEffect(() => {
    if (!picked) return
    const on = (list: Shape[][]) => list.some((l) => l.some(([m]) => m === picked))
    const surface = on([FRONT, BACK])
    const below = on([DEEP_FRONT, DEEP_BACK])
    if (below && !surface) setDeep(true)
    else if (surface && !below) setDeep(false)
  }, [picked])
  const views: [string, Shape[], string[]][] = deep
    ? [
        ['Front, deep', DEEP_FRONT, []],
        ['Back, deep', DEEP_BACK, []],
      ]
    : [
        ['Front', FRONT, DETAIL_FRONT],
        ['Back', BACK, DETAIL_BACK],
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
            <svg viewBox={VIEWBOX} role="img" aria-label={label + ' muscles'}>
              <Body {...props} shapes={shapes} detail={detail} />
            </svg>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}