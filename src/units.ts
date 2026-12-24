// Weights are always stored in kg and distances in km; these convert for display and input.
// The current units live in app state and are registered here on every render.
export type Unit = 'kg' | 'lb'
export type DistUnit = 'm' | 'km' | 'mi'

const LB = 2.2046226
const MI = 1.609344
let unit: Unit = 'kg'
let dist: DistUnit = 'm'

export const setUnit = (u: Unit, d: DistUnit = dist) => {
  unit = u
  dist = d
}
export const unitName = () => unit
export const toU = (kg: number) => (unit === 'kg' ? kg : Math.round(kg * LB * 10) / 10)
export const fromU = (v: number) => (unit === 'kg' ? v : v / LB)

export const distName = () => dist
export const toDist = (km: number) => (dist === 'm' ? Math.round(km * 1000) : dist === 'km' ? Math.round(km * 1000) / 1000 : Math.round((km / MI) * 100) / 100)
export const fromDist = (v: number) => (dist === 'm' ? v / 1000 : dist === 'km' ? v : v * MI)
