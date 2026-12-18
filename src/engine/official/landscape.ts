import type { Scene } from '@babylonjs/core/scene'
import { key } from '@myaiworld/game-core'
import type { SceneMap } from '../../app/scene'
import { Geometry } from '../geometry'
import { drawStructure } from '../structure'
import { cottage } from './house'

export function landscape(world: SceneMap, scene: Scene) {
  const g = new Geometry()
  const sunny = world.region === 'solara'
  let seed = sunny ? 51232 : 24680
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Water glints, foam and submerged sand banks.
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 46 - 23,
      z = rand() * 38 - 19
    g.box(
      x,
      -0.04,
      z,
      0.08 + rand() * 0.42,
      0,
      0.02 + rand() * 0.03,
      rand() < 0.4 ? '#d3faf7' : '#83dadf',
    )
  }
  const plots = new Map(world.plots?.map((p) => [key(p), p]))
  const known = new Set(world.explored.map(key).filter((id) => !plots.has(id)))
  const edge = (x: number, z: number) => !known.has(key({ x, z }))
  function pine(x: number, y: number, z: number, h: number) {
    g.tier(x + 0.045, y + 0.005, z + 0.05, 0.56 * h, 0, 0.56 * h, '#64995b', 8, 0.75)
    g.box(x, y, z, 0.085, h * 0.4, 0.085, '#885132')
    const foliage = sunny
      ? ['#b75129', '#dd7e2f', '#ffab3b']
      : rand() < 0.5
        ? ['#167560', '#229368', '#42ad6b']
        : ['#1b6d5c', '#258466', '#359776']
    foliage.forEach((color, i) =>
      g.tier(x, y + h * (0.18 + i * 0.22), z, (0.62 - 0.1 * i) * h, h * 0.48, 0, color, 7),
    )
  }
  const heights = new Map<string, number>()
  for (const cell of world.explored) {
    const { x, z } = cell
    const plot = plots.get(key(cell))
    if (plot) {
      const y = plot.elevation <= 0 ? 0.015 : 0.16 + 0.17 * (plot.elevation - 1)
      heights.set(key(cell), y)
      const paint =
        plot.elevation <= 0
          ? ['#37aec5', '#259bb9', '#248bab', '#1d7ca4'][-plot.elevation]!
          : plot.elevation === 1
            ? '#f4d08a'
            : plot.elevation >= 3
              ? '#93a090'
              : sunny
                ? '#e6ba68'
                : '#99ce61'
      g.box(x, -0.08, z, 1, y + 0.08, 1, paint)
      if (plot.wood) pine(x - 0.08, y, z + 0.06, 0.52 + plot.wood / 60)
      if (plot.ore && plot.elevation > 0)
        g.tier(x + 0.23, y, z - 0.18, 0.31, 0.23, 0.15, '#765e53', 6)
      if (plot.private) {
        g.box(x - 0.34, y, z - 0.31, 0.035, 0.56, 0.035, '#684936')
        g.box(x - 0.21, y + 0.36, z - 0.31, 0.26, 0.17, 0.025, '#eb5938')
      }
      continue
    }
    const coast = edge(x + 1, z) || edge(x - 1, z) || edge(x, z + 1) || edge(x, z - 1)
    const y = coast ? 0.16 : 0.38 + Math.max(0, Math.round((z - 1) * 0.6)) * 0.16
    heights.set(key(cell), y)
    g.box(x, -0.08, z, 1, 0.24, 1, '#ffda94')
    if (!coast)
      g.box(
        x,
        0.16,
        z,
        1,
        y - 0.16,
        1,
        sunny ? (rand() < 0.55 ? '#e6ba68' : '#efcc7b') : rand() < 0.55 ? '#a4d866' : '#99ce61',
      )
    if (x === 3 && z === -2) {
      g.tier(x, y, z, 0.78, 0.22, 0.68, '#a79a85', 8)
      for (let i = 0; i < 5; i++)
        g.tier(
          x,
          y + 0.22 + i * 0.35,
          z,
          0.61 - 0.045 * i,
          0.35,
          0.565 - 0.045 * i,
          i % 2 ? '#fb5534' : '#fff6df',
          10,
        )
      g.tier(x, y + 1.97, z, 0.74, 0.11, 0.74, '#354f5e', 10)
      g.tier(x, y + 2.08, z, 0.45, 0.33, 0.45, '#ffde83', 8)
      g.tier(x, y + 2.41, z, 0.74, 0.35, 0.05, '#ff5b3c', 10)
      g.box(x, y + 2.76, z, 0.04, 0.49, 0.04, '#405159')
      g.box(x + 0.21, y + 3.03, z, 0.42, 0.21, 0.045, '#ff6941')
    } else if (z >= 1 && z <= 3 && x >= -4 && x <= 1) {
      // Mountain range is drawn below.
    } else if (!coast && ((z === -1 && x >= -3 && x <= 1) || (x === 1 && z < 1))) {
      g.box(x, y + 0.003, z, 0.99, 0, 0.97, '#e9c37e')
    } else if (!coast && ((z === 0 && x >= -3 && x <= 0) || (z === -2 && x >= -2 && x <= 0))) {
      drawStructure(g, cottage, x, y, z)
    } else if (!coast && rand() < 0.72) {
      const h = 0.6 + rand() * 0.65
      pine(x - 0.12, y, z - 0.1, h)
      if (rand() < 0.56) pine(x + 0.26, y, z + 0.23, h * 0.67)
    } else if (rand() < 0.52) {
      g.tier(x + 0.2, y, z, 0.33, 0.23, 0.19, coast ? '#e7bc81' : '#9aac98', 6)
      g.tier(x - 0.08, y, z - 0.08, 0.2, 0.13, 0.15, coast ? '#fff1c1' : '#afb599', 6)
    }
  }
  for (const [x, z, w, h] of [
    [-3.1, 1.7, 3.2, 2.9],
    [-1.2, 2.3, 4.3, 4.1],
    [0.65, 1.9, 2.8, 2.65],
  ] as const) {
    g.tier(x, 0.38, z, w, h * 0.32, w * 0.67, '#74926d', 8)
    g.tier(x, 0.38 + h * 0.32, z, w * 0.67, h * 0.38, w * 0.31, '#88949b', 8)
    g.tier(x, 0.38 + h * 0.7, z, w * 0.32, h * 0.3, 0.06, '#faffff', 8)
  }
  g.build(scene, 'terrain')
  return heights
}
