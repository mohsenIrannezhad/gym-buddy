// Weights are always stored in kg and distances in km; these convert for display and input.
// The current unit lives in app state and is registered here on every render.
export type Unit = 'kg' | 'lb'

const LB = 2.2046226
const MI = 1.609344
let unit: Unit = 'kg'

export const setUnit = (u: Unit) => {
  unit = u
}
export const unitName = () => unit
export const toU = (kg: number) => (unit === 'kg' ? kg : Math.round(kg * LB * 10) / 10)
export const fromU = (v: number) => (unit === 'kg' ? v : v / LB)

export const distName = () => (unit === 'kg' ? 'km' : 'mi')
export const toDist = (km: number) => (unit === 'kg' ? km : Math.round((km / MI) * 100) / 100)
export const fromDist = (v: number) => (unit === 'kg' ? v : v * MI)
