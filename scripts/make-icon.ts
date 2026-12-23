// Builds public/icon.svg from the same body shapes the app's muscle map uses,
// so the app icon and the in-app figure always match. Runs before every build.
// The PNG copies (icon-512/192, apple-touch-icon) are rendered from this SVG: npm run icon:png
import { writeFileSync } from 'node:fs'
import { FRONT, HAND, HEAD, SILHOUETTE } from '../src/data/bodyShapes.ts'

const BG = '#14171c'
const BASE = '#3b424e'
const REDS = ['#ef4444', '#d93a3f']

const half = [
  ...SILHOUETTE.map((d) => `<path d="${d}" fill="${BASE}"/>`),
  `<ellipse cx="${HAND.cx}" cy="${HAND.cy}" rx="${HAND.rx}" ry="${HAND.ry}" fill="${BASE}"/>`,
  ...FRONT.map(([, d], i) => `<path d="${d}" fill="${REDS[i % 2]}" stroke="${BG}" stroke-width="1.2" stroke-linejoin="round"/>`),
].join('')

// Upper body, scaled to fill the square; the figure is 200 units wide and centred on x=100.
const scale = 2.25
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${BG}"/>
<g transform="translate(${256 - 100 * scale} 26) scale(${scale})">
<ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="${BASE}"/>
${half}
<g transform="translate(200 0) scale(-1 1)">${half}</g>
</g>
<text x="256" y="372" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="200" letter-spacing="-6" fill="#ffffff" stroke="${BG}" stroke-width="18" stroke-linejoin="round" paint-order="stroke">GB</text>
</svg>
`
writeFileSync(new URL('../public/icon.svg', import.meta.url), svg)
console.log('icon.svg written')
