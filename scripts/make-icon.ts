// Builds public/icon.svg from the same body shapes the app's muscle map uses,
// so the app icon and the in-app figure always match. Runs before every build.
// The PNG copies (icon-512/192, apple-touch-icon) are rendered from this SVG: npm run icon:png
import { writeFileSync } from 'node:fs'
import { DETAIL_FRONT, FRONT, HEAD, SILHOUETTE } from '../src/data/bodyShapes.ts'

const BG = '#14171c'
const BASE = '#3b424e'
const REDS = ['#ef4444', '#d93a3f']

const half = [
  `<path d="${SILHOUETTE}" fill="${BASE}"/>`,
  `<g clip-path="url(#b)">`,
  ...DETAIL_FRONT.map((d) => `<path d="${d}" fill="#4a5261"/>`),
  ...FRONT.map(([, d], i) => `<path d="${d}" fill="${REDS[i % 2]}" stroke="${BG}" stroke-width="1.1" stroke-linejoin="round"/>`),
  `</g>`,
].join('')
const head = `<path d="${HEAD}" fill="${BASE}"/>`
const mirror = 'translate(200 0) scale(-1 1)'

// Upper body, scaled to fill the square; the figure is 200 units wide and centred on x=100.
const scale = 2.35
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="b"><path d="${SILHOUETTE}"/></clipPath></defs>
<rect width="512" height="512" fill="${BG}"/>
<g transform="translate(${256 - 100 * scale} 18) scale(${scale})">
${head}${half}
<g transform="${mirror}">${head}${half}</g>
</g>
<g text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" fill="#ffffff" stroke="${BG}" stroke-width="16" stroke-linejoin="round" paint-order="stroke"><text x="256" y="318" font-size="150" letter-spacing="-2">GYM</text><text x="256" y="436" font-size="124" letter-spacing="-3">Buddy</text></g>
</svg>
`
writeFileSync(new URL('../public/icon.svg', import.meta.url), svg)
console.log('icon.svg written')