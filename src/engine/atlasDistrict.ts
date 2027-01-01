import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import {
  cover,
  deposit,
  surveyedSurface,
  type Landscape,
  type SurveyPlot,
  type SurveyedTile,
  type Tenure,
  type TreeAppearance,
} from '@myaiworld/assets/models.js'
import { axes, SIDE, type Site } from '../app/sceneParcel.js'
import { Geometry } from './geometry.js'
import { deposits } from './parcelLayout.js'

export type District = {
  tiles: readonly { x: number; z: number; plot: Site; tenure: Tenure }[]
  survey?: readonly SurveyPlot[]
}

export function districtKey({ tiles, survey }: District) {
  return JSON.stringify([
    tiles.map(({ x, z, plot: p, tenure }) => [
      x,
      z,
      p.id,
      p.elevation,
      p.prepared,
      p.initial,
      p.wood,
      p.ore,
      tenure,
    ]),
    survey,
  ])
}

const half = SIDE / 2
type Point = [number, number, number]

function visibleHeight(tile: SurveyedTile, x: number, z: number) {
  const s = tile.sample(x, z)
  return s.water ?? s.height
}

function edges(
  g: Geometry,
  tile: SurveyedTile,
  dx: number,
  dz: number,
  floor: number,
  occupied: Set<string>,
) {
  for (const [sx, sz] of axes) {
    const exposed = !occupied.has([dx + sx * SIDE, dz + sz * SIDE].join())
    const selected = !dx && !dz
    if (!exposed && !selected) continue
    const point = (i: number, inset: number, lift: number): Point => {
      const x = sx * (half - inset) + sz * i
      const z = sz * (half - inset) + sx * i
      return [dx + x, visibleHeight(tile, x, z) + lift, dz + z]
    }
    for (let i = -half; i < half; i++) {
      if (exposed) {
        const a = point(i, 0, 0),
          b = point(i + 1, 0, 0)
        const c = point(i + 1, 0, -0.65),
          d = point(i, 0, -0.65)
        const light = sx ? 0.76 : 1
        g.face([a, b, c, d], tile.paint?.base ?? '#8b7954', light)
        g.face([d, c, [b[0], floor, b[2]], [a[0], floor, a[2]]], '#405964', light)
      }
      if (selected) {
        g.face(
          [
            point(i, 0, 0.08),
            point(i + 1, 0, 0.08),
            point(i + 1, 0.45, 0.08),
            point(i, 0.45, 0.08),
          ],
          '#ffe589',
        )
      }
    }
  }
}

function surfaceGrid({ tiles, survey }: District, home: number, land?: Landscape) {
  // Slope classes must not select the rock palette. Preserve corners and hydrology.
  const material = (terrain: number) => (terrain >= 3 ? 1 : terrain)
  if (survey) {
    const plots = survey.slice(0, tiles.length).map((p) => ({ ...p, terrain: material(p.terrain) }))
    const datum = plots[home]!.cornersDm.reduce((sum, h) => sum + h, 0) / 40
    try {
      const surfaces = surveyedSurface(plots, datum, land, survey.slice(tiles.length))
      return { surfaces, flat: false }
    } catch {
      // An unrevealed upstream plot can leave an inlet without a water level.
      // Keep the schematic until the known neighbourhood changes.
    }
  }
  const plots = tiles.map(({ plot: p }) => ({
    x: p.x,
    z: p.z,
    prepared: p.prepared,
    terrain: material(p.elevation),
    cornersDm: [0, 0, 0, 0],
    ports: 0,
    flow: { kind: 0, levelDm: null, outlet: null },
  }))
  return { surfaces: surveyedSurface(plots, 0, land), flat: true }
}

// All geometry stays in metres until the entire district is scaled by the renderer.
export function district(input: District, trees: TreeAppearance, land?: Landscape) {
  const { tiles } = input
  const home = tiles.findIndex(({ x, z }) => !x && !z)
  const { surfaces, flat } = surfaceGrid(input, home, land)
  const occupied = new Set(tiles.map(({ x, z }) => [x * SIDE, z * SIDE].join()))
  let floor = 0
  for (const tile of surfaces) for (const v of tile.ground) floor = Math.min(floor, v.position[1])
  floor -= 3
  const g = new Geometry()
  const water = []
  for (const [i, { x, z, plot, tenure }] of tiles.entries()) {
    const tile = surfaces[i]!
    const dx = x * SIDE,
      dz = z * SIDE
    const p = { ...plot, dx, dz, joined: false }
    const start = g.positions.length / 3
    const flatWater = flat ? tile.paint?.summary : undefined
    for (const { position, normal, color } of tile.ground) {
      const c = Color3.FromHexString(cover(flatWater ?? color, tenure))
      const light = 0.55 + normal[1] * 0.45 - normal[0] * 0.46 + normal[2] * 0.33
      g.positions.push(dx + position[0], position[1], dz + position[2])
      g.colors.push(c.r * light, c.g * light, c.b * light, 1)
    }
    for (const index of tile.indices) g.indices.push(start + index)
    if (tile.water.length) water.push({ p, tile })
    edges(g, tile, dx, dz, floor, occupied)
    if (!plot.prepared && plot.elevation > 0) {
      for (const n of deposits(p)) {
        if (n.slot >= p[n.kind] || tile.sample(n.x, n.z).water !== null) continue
        deposit(g, n, p, trees, land, 'far', tile)
      }
    }
    if (tenure === 'mine') {
      const y = visibleHeight(tile, -6, -6)
      g.box(dx - 6, y, dz - 6, 0.34, 8, 0.34, '#ffefac')
      g.face(
        [
          [dx - 6, y + 8, dz - 6],
          [dx - 1, y + 6.6, dz - 6],
          [dx - 6, y + 5, dz - 6],
        ],
        '#ff4632',
      )
    }
  }
  const pin = visibleHeight(surfaces[home]!, 0, 0) / SIDE + 0.11
  // Bound all yaw angles at the fixed camera pitch, including the locator's bob.
  let radius = 0,
    low = pin,
    high = pin + 0.62
  for (let i = 0; i < g.positions.length; i += 3) {
    const r = Math.hypot(g.positions[i]!, g.positions[i + 2]!) / SIDE
    const y = g.positions[i + 1]! / SIDE
    radius = Math.max(radius, r)
    low = Math.min(low, y - r * pitch)
    high = Math.max(high, y + r * pitch)
  }
  return {
    g,
    water,
    pin,
    radius,
    center: (low + high) / 2,
    height: (high - low) / Math.hypot(1, pitch),
  }
}

export const pitch = 13 / 18
