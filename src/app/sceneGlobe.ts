import type { Region, WorldSky } from './scene.js'

// Degrees east of the Vara meridian, degrees north, and the corresponding
// point and scale in the illustrated atlas. Candidate positions are previews.
type Anchor = {
  east: number
  north: number
  x: number
  z: number
  sx: number
  sz: number
  open: boolean
}
export const continents: Record<Region, Anchor> = {
  Vara: { east: 0, north: 40, x: 0, z: 0, sx: 4, sz: 6, open: true },
  BSC: { east: 120, north: -32, x: 22, z: -16, sx: 2.5, sz: 2, open: false },
  Ethereum: { east: -120, north: 30, x: -21, z: 14, sx: 2.5, sz: 2, open: false },
}
export const regions = Object.keys(continents) as Region[]
export function eastern(id: Region) {
  const longitude = wrap((90 + continents[id].east) * rad)
  return longitude >= 0
}
export const rad = Math.PI / 180
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

// The same unit normal is used for the camera and the sun.
function alignment(id: Region, yaw: number, latitude: number) {
  const point = continents[id]
  const lat = point.north * rad
  return (
    Math.sin(lat) * Math.sin(latitude) +
    Math.cos(lat) * Math.cos(latitude) * Math.cos(point.east * rad - yaw)
  )
}
export function facing(yaw: number, latitude: number, previous?: Region) {
  let best: Region | undefined
  let score = 0
  for (const id of regions) {
    const dot = alignment(id, yaw, latitude)
    if (dot <= 0) continue
    const weight = dot + (id === previous ? 0.045 : 0)
    if (weight > score) {
      best = id
      score = weight
    }
  }
  return best
}

const opposite = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' } as const
export function overview(id: Region, sky: WorldSky) {
  const point = continents[id]
  const rise = (86400000 - sky.daylight) / 2
  return {
    local: (sky.local + point.east * 240000 + 86400000) % 86400000,
    day:
      id === 'Vara'
        ? sky.local >= rise && sky.local < rise + sky.daylight
        : alignment(id, -sky.hourAngle, sky.declination) > 0,
    season: point.north < 0 ? opposite[sky.season] : sky.season,
    height: id === 'Vara' ? sky.height : undefined,
  }
}
