import type { Geometry } from '../geometry'

export const mill = { x: -5.56, z: -4.7 }

export function villages(g: Geometry) {
  const stone = '#fff0cd',
    roof = '#197884',
    gold = '#ffb12e',
    dark = '#324357'
  // Watchtowers above the eastern end of the river crossing.
  function tower(x: number, z: number, d: number, h: number) {
    const y = 0.39 + h
    g.tier(x, 0.39, z, d * 1.16, 0.14, d * 1.12, '#839493', 8)
    g.tier(x, 0.53, z, d, h - 0.14, d * 0.86, stone, 8)
    g.tier(x, y - 0.09, z, d * 0.96, 0.09, d * 1.1, '#d09c62', 8)
    g.tier(x, y, z, d * 1.31, d * 0.91, d * 0.34, roof, 8)
    g.tier(x, y + d * 0.91, z, d * 0.37, d * 0.48, 0, '#204963', 8)
    g.tier(x, y + d * 1.34, z, d * 0.15, 0.088, 0, gold, 6)
    for (const s of [-1, 1]) {
      g.box(x, y - 0.31, z + s * d * 0.405, 0.062, 0.14, 0.028, dark)
      g.box(x + s * d * 0.405, y - 0.31, z, 0.028, 0.14, 0.062, dark)
    }
  }
  g.box(3, 0.39, 0.12, 1.24, 0.52, 0.58, stone)
  g.box(3, 0.91, 0.12, 1.28, 0.09, 0.62, '#d29c64')
  g.box(3, 0.39, -0.18, 0.26, 0.33, 0.07, dark)
  for (const x of [2.49, 3.51]) tower(x, -0.08, 0.38, 0.81)
  tower(2.68, 0.42, 0.42, 1.15)
  tower(3.27, 0.49, 0.52, 1.47)
  g.box(3.27, 2.55, 0.49, 0.021, 0.4, 0.021, gold)
  g.face(
    [
      [3.27, 2.94, 0.49],
      [3.68, 2.84, 0.49],
      [3.27, 2.74, 0.49],
    ],
    '#ff4528',
  )
  const { x, z } = mill
  g.tier(x, 0.38, z, 0.52, 0.78, 0.37, stone, 9)
  g.tier(x, 1.16, z, 0.61, 0.39, 0, '#df542f', 9)
  g.box(x, 0.38, z - 0.244, 0.14, 0.26, 0.04, '#633826')
  // Grain fields alternate with grassy terraces.
  for (const [a, b] of [
    [-4.47, -4.83],
    [-10.48, -3.89],
    [-2.58, 5.45],
    [2.92, -2.11],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      g.box(a + i * 0.097, 0.381, b, 0.096, 0.027, 0.56, '#ac7133')
      g.box(a + i * 0.097, 0.407, b, 0.067, 0.045, 0.53, i % 3 ? '#f3bb3a' : '#ffdc64')
    }
  }
}
