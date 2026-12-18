import { Geometry } from '../geometry'
import { drawStructure } from '../structure'
import { cottage } from './house'

// Illustrated navigation landmarks only. The playable map uses finalized cells in landscape.ts.
export function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
type Vertex = [number, number, number]
export function landmark(kind: string) {
  const g = new Geometry()
  const sun = kind === 'solara'
  const fog = kind === 'ethereum' || kind === 'bsc'
  const random = randomSource(sun ? 240 : kind === 'bsc' ? 900 : 176)
  const count = 44
  const coast = Array.from({ length: count }, (_, i) => {
    const a = (i * Math.PI * 2) / count,
      r = 1 + Math.cos(5 * a) * 0.074 + Math.sin(3 * a) * 0.11 + random() * 0.09
    return [Math.cos(a) * r * 4.15, Math.sin(a) * r * 3.15] as const
  })
  function layer(radius: number, bottom: number, height: number, color: string) {
    const ring = (y: number) => coast.map(([x, z]): Vertex => [x * radius, y, z * radius])
    const low = ring(bottom),
      top = ring(bottom + height)
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      g.face([[0, bottom + height, 0], top[i]!, top[j]!], color, 0.97 + random() * 0.04)
      if (height) g.face([low[i]!, low[j]!, top[j]!, top[i]!], color, 0.69 + random() * 0.14)
    }
  }
  layer(1.21, 0, 0, '#50cdda')
  layer(1.145, 0.006, 0, '#80e6e0')
  layer(1.045, 0.012, 0, '#def8e9')
  layer(1, 0.015, 0.2, fog ? '#a5cace' : '#ffe4a3')
  layer(0.88, 0.215, 0.19, fog ? '#88b3b6' : sun ? '#f9bc65' : '#93d068')
  layer(0.74, 0.405, 0.08, fog ? '#83a9b7' : sun ? '#f7cc78' : '#adde72')
  function peak(x: number, z: number, d: number, h: number) {
    const colors = fog
      ? ['#799ca9', '#8baaba', '#cbe4eb']
      : sun
        ? ['#c66b49', '#ec8850', '#ffb95f']
        : ['#608976', '#8796a0', '#fffefa']
    let y = 0.48
    for (const [i, a, b, t] of [
      [0, 1, 0.73, 0.32],
      [1, 0.74, 0.34, 0.39],
      [2, 0.35, sun ? 0.24 : 0.025, 0.29],
    ] as const) {
      g.tier(x, y, z, d * a, h * t, d * b, colors[i]!, 7, 0.87)
      y += h * t
    }
  }
  peak(-1.7, 0.72, 2.53, 2.03)
  peak(-0.46, 1.2, 3.08, 3.12)
  peak(1.12, 1.31, 2.13, 1.83)
  if (fog) {
    for (let i = 0; i < 35; i++) {
      const x = random() * 7.5 - 3.75,
        z = random() * 4.6 - 2.3
      const y = 0.74 + random() * 0.95,
        d = 0.8 + random() * 1.84
      g.tier(x, y, z, d, d * 0.34, d * 0.53, i % 3 ? '#f6ffff' : '#dfedf5', 8, 0.81)
      g.tier(x, y - 0.27, z, d * 0.5, 0.28, d, '#def0f6', 8, 0.81)
    }
    return g
  }
  function pine(x: number, y: number, z: number, h: number) {
    g.tier(x, y + 0.01, z, h * 0.66, 0, h * 0.66, sun ? '#da9c4b' : '#72ae56', 7, 0.7)
    g.box(x, y, z, 0.085, h * 0.45, 0.085, '#905237')
    for (let i = 0; i < 3; i++)
      g.tier(
        x,
        y + h * (0.16 + i * 0.22),
        z,
        (0.59 - i * 0.09) * h,
        h * 0.51,
        0,
        (sun ? ['#a95929', '#ed732e', '#ffaf26'] : ['#106153', '#128261', '#31ab67'])[i]!,
        7,
      )
  }
  for (let i = 0; i < 95; i++) {
    const x = random() * 6.9 - 3.45,
      z = random() * 4.65 - 2.325
    const r = Math.hypot(x / 4.15, z / 3.15)
    if (r > 0.79 || (x > -2.25 && x < 2.3 && z < 0.35) || (x > -2.2 && x < 1.7 && z >= 0.35))
      continue
    pine(x, r < 0.71 ? 0.48 : 0.4, z, 0.46 + random() * 0.78)
  }
  for (const [x, z] of [
    [-1.54, -0.74],
    [-0.35, -0.5],
    [0.82, -0.62],
    [1.86, -0.22],
    [-0.92, -1.66],
    [0.4, -1.65],
  ] as const) {
    drawStructure(g, cottage, x, 0.49, z)
  }
  g.box(0, 0.49, -1.16, 3.9, 0.01, 0.3, '#f6d596')
  g.box(-0.26, 0.49, -1.64, 0.32, 0.01, 1.18, '#f6d596')
  // Harbor and red-striped beacon.
  g.tier(2.55, 0.08, -1.91, 1.36, 0.41, 1.2, '#fbdd98', 8)
  for (let i = 0; i < 5; i++)
    g.tier(
      2.55,
      0.49 + i * 0.23,
      -1.91,
      0.58 - i * 0.04,
      0.23,
      0.54 - i * 0.04,
      i % 2 ? '#ff533d' : '#fffdf1',
      10,
    )
  g.tier(2.55, 1.64, -1.91, 0.66, 0.11, 0.66, '#33495b', 10)
  g.tier(2.55, 1.75, -1.91, 0.4, 0.32, 0.4, '#ffe388', 8)
  g.tier(2.55, 2.07, -1.91, 0.74, 0.36, 0, '#f24c38', 10)
  for (let i = 0; i < 9; i++)
    g.box(-0.26, 0.26, -2.37 - i * 0.18, 0.69, 0.09, 0.16, i % 2 ? '#975633' : '#b77544')
  for (const x of [-0.56, 0.04])
    for (const z of [-3, -3.81]) g.box(x, 0, z, 0.08, 0.47, 0.08, '#805233')
  for (const [x, z] of [
    [4.45, 0.4],
    [-3.75, -2.04],
    [-4.28, -1.55],
    [2.6, 3],
  ] as const) {
    g.tier(x, 0.03, z, 1.52, 0, 1.52, '#a4efe1', 8)
    g.tier(x, 0.05, z, 1.2, 0.19, 1.03, '#ffdc8f', 7)
    g.tier(x, 0.24, z, 0.86, 0.09, 0.77, sun ? '#ffab51' : '#99cb5d', 7)
    pine(x, 0.33, z, 0.82)
  }
  return g
}

export function ocean() {
  const g = new Geometry(),
    random = randomSource(1769)
  for (let i = 0; i < 1750; i++) {
    const x = random() * 54 - 27,
      z = random() * 66 - 33
    g.box(
      x,
      -0.04,
      z,
      0.06 + random() * 0.44,
      0,
      0.02 + random() * 0.04,
      random() > 0.62 ? '#a0edf0' : '#54bace',
    )
  }
  return g
}
export function sail() {
  const g = new Geometry()
  g.tier(0, 0.02, 0, 1.1, 0, 1.1, '#d6f8ef', 10, 0.42)
  g.tier(0, 0.03, 0, 0.58, 0.19, 0.96, '#9a4f2b', 6, 0.43)
  g.box(0, 0.21, 0, 0.04, 0.97, 0.04, '#935437')
  g.face(
    [
      [-0.04, 0.32, 0],
      [-0.45, 0.32, 0],
      [-0.04, 1.12, 0],
    ],
    '#fffef0',
    1,
  )
  g.face(
    [
      [0.04, 0.32, 0],
      [0.43, 0.32, 0],
      [0.04, 0.94, 0],
    ],
    '#ff6547',
    1,
  )
  return g
}
