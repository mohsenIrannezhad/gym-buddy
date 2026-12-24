// Builds public/icon.svg from the same body shapes the app's muscle map uses,
// so the app icon and the in-app figure always match. Runs before every build.
// The PNG copies (icon-512/192, apple-touch-icon) are rendered from this SVG: npm run icon:png
import { writeFileSync } from 'node:fs'
import { femaleFigure, MALE, type Figure } from '../src/data/bodyShapes.ts'

const BG = '#14171c'
const mirror = 'translate(200 0) scale(-1 1)'

// Two training partners, shoulder to shoulder: the app's own male and female figures.
function person(f: Figure, id: string, base: string, tones: [string, string]) {
  const half = [
    `<path d="${f.SILHOUETTE}" fill="${base}"/>`,
    `<g clip-path="url(#${id})">`,
    ...f.DETAIL_FRONT.map((d) => `<path d="${d}" fill="${base}" opacity="0.6"/>`),
    ...f.FRONT.map(([, d], i) => `<path d="${d}" fill="${tones[i % 2]}" stroke="${BG}" stroke-width="1.1" stroke-linejoin="round"/>`),
    `</g>`,
  ].join('')
  const head = `<path d="${f.HEAD}" fill="${base}"/>`
  const rim = `<path d="${f.SILHOUETTE}" fill="${BG}" stroke="${BG}" stroke-width="5"/><path d="${f.HEAD}" fill="${BG}" stroke="${BG}" stroke-width="5"/>`
  return { edge: `${rim}<g transform="${mirror}">${rim}</g>`, clip: `<clipPath id="${id}"><path d="${f.SILHOUETTE}"/></clipPath>`, body: `${head}${half}<g transform="${mirror}">${head}${half}</g>` }
}
const him = person(MALE, 'm', '#3b424e', ['#ef4444', '#d93a3f'])
const her = person(femaleFigure(), 'f', '#4a5261', ['#f8fafc', '#dfe4ea'])

// Each figure is 200 units wide and centred on x=100; only the upper body is shown.
const scale = 2.05
const at = (cx: number, y: number) => `translate(${cx - 100 * scale} ${y}) scale(${scale})`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>${him.clip}${her.clip}<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BG}" stop-opacity="0"/><stop offset="1" stop-color="${BG}"/></linearGradient></defs>
<rect width="512" height="512" fill="${BG}"/>
<g transform="${at(338, 46)}">${her.body}</g>
<g transform="${at(176, 22)}">${him.edge}${him.body}</g>
<rect y="330" width="512" height="110" fill="url(#fade)"/>
<rect y="440" width="512" height="72" fill="${BG}"/>
<text x="256" y="486" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="50" letter-spacing="5" fill="#ffffff">GYM BUDDY</text>
</svg>
`
writeFileSync(new URL('../public/icon.svg', import.meta.url), svg)
console.log('icon.svg written')