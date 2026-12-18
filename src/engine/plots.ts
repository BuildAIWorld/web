import { key } from '@myaiworld/game-core'
import type { Cell } from '@myaiworld/protocol'
import type { Geometry } from './geometry.js'
import type { SceneResource } from '../app/scene.js'

type Point = { x: number; y: number; z: number }

// Intersect the raised columns before falling back to the exploration plane.
// Including the vertical faces keeps a cliff click from selecting the cell behind it.
export function pickSurface(origin: Point, direction: Point, surfaces: readonly Point[]) {
  if (direction.y >= 0 || origin.y < 0) return
  const sea = -origin.y / direction.y
  let nearest = sea,
    hit: Point | undefined
  for (const cell of surfaces) {
    let enter = Math.max(0, (cell.y - origin.y) / direction.y)
    let exit = sea
    if (enter > nearest) continue
    for (const axis of ['x', 'z'] as const) {
      const delta = cell[axis] - origin[axis],
        speed = direction[axis]
      if (speed === 0) {
        if (Math.abs(delta) > 0.5) exit = -1
        continue
      }
      const a = (delta - 0.5) / speed,
        b = (delta + 0.5) / speed
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
    }
    if (enter <= exit && enter < nearest) {
      nearest = enter
      hit = cell
    }
  }
  return key(
    hit ?? {
      x: Math.round(origin.x + sea * direction.x),
      z: Math.round(origin.z + sea * direction.z),
    },
  )
}

export function outline(g: Pick<Geometry, 'box'>, { x, z }: Cell, y: number, selected: boolean) {
  const tint = selected ? '#ffbb27' : '#14e5b3'
  // Raised rails stay visible against sand, trees and flags with the grid turned off.
  for (const side of [-1, 1]) {
    g.box(x + 0.46 * side, y + 0.013, z, 0.075, 0.045, 0.985, tint)
    g.box(x, y + 0.013, z + 0.46 * side, 0.985, 0.045, 0.075, tint)
    if (selected)
      for (const end of [-1, 1]) {
        g.box(x + 0.46 * side, y + 0.055, z + end * 0.46, 0.08, 0.115, 0.08, '#fff4c3')
      }
  }
}

export function drawResources(
  g: Pick<Geometry, 'box' | 'tier'>,
  heights: ReadonlyMap<string, number>,
  sites: readonly SceneResource[],
  sunny: boolean,
) {
  const foliage = sunny ? ['#b75129', '#dd7e2f', '#ffab3b'] : ['#167560', '#229368', '#42ad6b']
  for (const site of sites) {
    const { x, z, wood, ore } = site
    const y = heights.get(key(site))
    if (y === undefined || y < 0.1) continue
    if (wood > 0) {
      const h = 0.52 + wood / 60
      g.box(x - 0.08, y, z + 0.06, 0.085, h * 0.4, 0.085, '#885132')
      foliage.forEach((color, i) =>
        g.tier(
          x - 0.08,
          y + h * (0.18 + i * 0.22),
          z + 0.06,
          (0.62 - 0.1 * i) * h,
          h * 0.48,
          0,
          color,
          7,
        ),
      )
    }
    if (ore > 0)
      g.tier(x + 0.23, y, z - 0.18, 0.23 + Math.min(ore, 20) * 0.008, 0.23, 0.15, '#765e53', 6)
  }
}
