import { HOWTO } from './data/howto'

/** General technique points that hold for every resistance exercise. */
const BASICS = [
  'Warm up first, and start with a weight you can move with control for every repetition.',
  'Move through the full range you can control; no jerking or swinging to get the weight up.',
  'Breathe out during the effort and in on the way back. Do not hold your breath through a set.',
  'Stop the set if you feel sharp or joint pain, as opposed to muscle effort.',
]

/** Written steps for an exercise, with where they come from. */
export function HowTo({ id, name }: { id: string; name: string }) {
  const h = HOWTO[id]
  const q = encodeURIComponent(`${name} proper form`)
  return (
    <div className="howto">
      {h ? (
        <>
          {h.from.toLowerCase() !== name.toLowerCase() && (
            <p className="muted small">
              Steps written for “{h.from}”, the closest match to this exercise. Adjust for your equipment.
            </p>
          )}
          <ol>
            {h.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </>
      ) : (
        <p className="muted">No written steps for this exercise yet. The points below apply to every exercise.</p>
      )}
      <h4>Always</h4>
      <ul>
        {BASICS.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      <p className="muted small">
        {h && 'Steps: Free Exercise DB, public domain. '}
        This is general guidance, not coaching or medical advice. To check your form against a professional body:
      </p>
      <div className="row gap wraprow">
        <a className="pill" href={`https://www.acefitness.org/resources/everyone/exercise-library/`} target="_blank" rel="noreferrer">
          ACE exercise library
        </a>
        <a className="pill" href="https://exrx.net/Lists/Directory" target="_blank" rel="noreferrer">
          ExRx directory
        </a>
        <a className="pill" href={`https://www.google.com/search?q=${q}+site%3Aacefitness.org+OR+site%3Aexrx.net+OR+site%3Ansca.com`} target="_blank" rel="noreferrer">
          Search these for “{name}”
        </a>
      </div>
    </div>
  )
}
