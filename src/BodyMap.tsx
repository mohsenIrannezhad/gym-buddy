import type { MuscleId } from './data/muscles'

type Shape = [MuscleId, string]

// All shapes describe the right half of a 200x430 figure; the left half is a mirror image.
const SILHOUETTE = [
  'M100,46 L108,46 L110,58 L138,66 L137,100 L131,140 L128,165 L135,202 L135,216 L100,216 Z',
  'M136,65 C150,64 157,76 156,92 L159,150 L169,212 L160,216 L146,153 L137,106 Z',
  'M100,204 L135,204 L134,260 L129,300 L129,338 L123,398 L126,418 L108,418 L110,398 L105,338 L106,300 L100,226 Z',
]

const FRONT: Shape[] = [
  ['traps_upper', 'M108,49 L127,63 L110,60 Z'],
  ['front_delt', 'M127,66 C134,64 140,67 142,73 L138,93 C133,86 129,78 127,66 Z'],
  ['side_delt', 'M143,69 C151,69 156,78 155,92 L148,100 L140,95 L144,76 Z'],
  ['chest_upper', 'M102,66 L124,66 L130,80 L102,83 Z'],
  ['chest_lower', 'M102,85 L131,82 L135,96 C129,108 112,111 102,107 Z'],
  ['biceps', 'M140,101 L149,103 L155,97 L157,142 L147,147 Z'],
  ['forearms', 'M147,153 L158,150 L167,207 L160,211 Z'],
  ['abs', 'M102,112 L114,112 L114,129 L102,129 Z'],
  ['abs', 'M102,132 L114,132 L114,150 L102,150 Z'],
  ['abs', 'M102,153 L114,153 L114,171 L102,171 Z'],
  ['abs', 'M102,174 L114,174 L113,198 L102,206 Z'],
  ['obliques', 'M117,113 L133,104 L130,140 L127,165 L133,197 L117,200 Z'],
  ['adductors', 'M101,217 L109,214 L107,272 Z'],
  ['quads', 'M112,214 L134,207 L133,260 L128,296 L109,296 L109,272 Z'],
  ['calves', 'M107,310 L112,306 L112,360 L109,372 Z'],
]

const BACK: Shape[] = [
  ['traps_upper', 'M100,47 L108,48 L129,64 L113,70 L100,70 Z'],
  ['mid_back', 'M100,73 L112,73 L118,98 L100,132 Z'],
  ['rear_delt', 'M131,66 C139,65 144,70 144,79 L135,91 L126,76 Z'],
  ['side_delt', 'M146,70 C152,72 156,80 155,92 L148,100 L141,91 L146,80 Z'],
  ['rotator_cuff', 'M114,74 L124,78 L133,93 L121,99 Z'],
  ['lats', 'M122,102 L136,95 L135,110 L131,140 L128,162 L105,150 L103,134 Z'],
  ['erectors', 'M101,137 L112,156 L112,198 L101,200 Z'],
  ['obliques', 'M115,159 L127,166 L133,196 L115,198 Z'],
  ['triceps', 'M140,101 L149,103 L155,97 L157,142 L147,147 Z'],
  ['forearms', 'M147,153 L158,150 L167,207 L160,211 Z'],
  ['glutes', 'M101,203 L134,201 L135,232 C127,244 108,245 101,237 Z'],
  ['adductors', 'M101,242 L108,248 L106,284 Z'],
  ['hamstrings', 'M111,248 L133,242 L132,270 L128,298 L109,298 L108,272 Z'],
  ['calves', 'M108,306 L128,304 L129,338 L124,372 L111,372 L106,338 Z'],
]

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
      <ellipse cx="166" cy="224" rx="7" ry="11" className="body-base" />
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
      <svg viewBox="26 4 148 420" role="img" aria-label={props.label + ' muscles'}>
        <ellipse cx="100" cy="27" rx="15" ry="19" className="body-base" />
        <Half {...props} />
        <g transform="translate(200 0) scale(-1 1)">
          <Half {...props} />
        </g>
      </svg>
      <figcaption>{props.label}</figcaption>
    </figure>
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
