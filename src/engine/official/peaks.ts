import type { Geometry } from '../geometry'
import { randomSource } from './archipelago'

type XYZ = [number, number, number]
export const crater = { x: 8.7, z: 2.6, y: 3.84 }
export function ridge(
  g: Geometry,
  x: number,
  z: number,
  h: number,
  mesa: boolean,
  locked: boolean,
) {
  const lava = !locked && x === crater.x && z === crater.z
  const random = randomSource(Math.floor((x + 45) * 3271 + z * 11))
  const radius = h * (mesa ? 0.63 : 0.58)
  const colors = locked
    ? ['#7a8995', '#a4b0be', '#d6e0ec', '#f4faff']
    : lava
      ? ['#924334', '#6b3740', '#552e39', '#432637']
      : mesa
        ? ['#aa4d31', '#db6d3d', '#ef9845', '#ffc968']
        : ['#45745b', '#526579', '#778599', '#fffdf6']
  const n = 13
  const lean = (random() - 0.5) * 0.39
  const rays = Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * (i + random() * 0.35)) / n
    return {
      c: Math.cos(a),
      s: Math.sin(a),
      r: i % 2 ? 0.76 + random() * 0.18 : 1 + random() * 0.22,
    }
  })
  function ring(level: number, size: number, jitter: number): XYZ[] {
    return rays.map(({ c, s, r }) => {
      const y = level + (random() - 0.5) * jitter
      const d = radius * size * (r * (1 - level) + level)
      return [x + c * d + (lava ? 0 : lean * y * h), 0.38 + y * h, z + s * d * 0.88]
    })
  }
  const rings = [
    ring(0, 1, 0),
    ring(0.24, 0.78, 0.17),
    ring(0.55, 0.49, 0.19),
    ring(0.76, mesa ? 0.37 : 0.26, 0.22),
    ring(1, lava ? 0.29 : mesa ? 0.23 : 0.018, 0),
  ]
  for (let k = 0; k < 4; k++) {
    const low = rings[k]!,
      high = rings[k + 1]!
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const l = 0.89 - rays[i]!.c * 0.16
      g.face([low[i]!, low[j]!, high[j]!], colors[k]!, l)
      g.face([low[i]!, high[j]!, high[i]!], colors[k]!, l + 0.07)
    }
  }
  const rim = rings[4]!
  g.face(rim, colors[3]!)
  if (lava) {
    g.tier(x, crater.y, z, 1.08, 0, 1.08, '#ff541b', 12, 0.86)
    g.tier(x, crater.y + 0.01, z, 0.79, 0, 0.79, '#ffdc54', 12, 0.86)
    for (const i of [1, 5, 8, 10, 12]) {
      for (let k = 1; k < 5; k++) {
        const [a, b, c] = rings[k]![i]!,
          [u, v, w] = rings[k - 1]![i]!
        const { s, c: cos } = rays[i]!
        const point = (x: number, y: number, z: number, d: number): XYZ => [
          x + 0.045 * cos + d * s,
          y + 0.035,
          z + 0.045 * s - d * cos,
        ]
        for (const d of [0.079, 0.035])
          g.face(
            [
              point(a, b, c, d),
              point(a, b, c, -d),
              point(u, v, w, -d * 0.75),
              point(u, v, w, d * 0.75),
            ],
            d > 0.05 ? '#ff4611' : '#ffb831',
          )
      }
    }
  }
}
