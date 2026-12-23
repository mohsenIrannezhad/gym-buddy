import { BACK, FRONT, HAND, HEAD, SILHOUETTE, type Shape } from './data/bodyShapes'
import type { MuscleId } from './data/muscles'

interface Props {
  fill: (m: MuscleId) => string | undefined
  picked?: MuscleId | null
  onPick?: (m: MuscleId) => void
}

function Half({ shapes, fill, picked, onPick }: Props & { shapes: Shape[] }) {
  return (
    <>
      {SILHOUETTE.map((d) => (
        <path key={d} d={d} className="body-base" />
      ))}
      <ellipse {...HAND} className="body-base" />
      {shapes.map(([m, d]) => (
        <path
          key={d}
          d={d}
          className={'muscle' + (picked === m ? ' picked' : '') + (onPick ? ' tappable' : '')}
          style={{ fill: fill(m) }}
          onClick={onPick && (() => onPick(m))}
        />
      ))}
    </>
  )
}

function Figure(props: Props & { shapes: Shape[]; label: string }) {
  return (
    <figure>
      <svg viewBox="24 4 152 420" role="img" aria-label={props.label + ' muscles'}>
        <ellipse {...HEAD} className="body-base" />
        <Half {...props} />
        <g transform="translate(200 0) scale(-1 1)">
          <Half {...props} />
        </g>
      </svg>
      <figcaption>{props.label}</figcaption>
    </figure>
  )
}

/** Small non-interactive front and back figure, used as an exercise thumbnail. */
export function MiniMap({ fill }: { fill: Props['fill'] }) {
  return (
    <span className="minimap" aria-hidden="true">
      {[FRONT, BACK].map((shapes, i) => (
        <svg viewBox="24 4 152 420" key={i}>
          <ellipse {...HEAD} className="body-base" />
          <Half fill={fill} shapes={shapes} />
          <g transform="translate(200 0) scale(-1 1)">
            <Half fill={fill} shapes={shapes} />
          </g>
        </svg>
      ))}
    </span>
  )
}

export function BodyMap(props: Props) {
  return (
    <div className="bodymap">
      <Figure {...props} shapes={FRONT} label="Front" />
      <Figure {...props} shapes={BACK} label="Back" />
    </div>
  )
}
