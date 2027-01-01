import type { Point } from './atlasData'

export const sides = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const

export type Vertex = (x: number, z: number) => number | undefined
type Camera = Point & { width: number; height: number; zoom: number }
export type Rows = readonly [number, number, number, number]

export function projection(
  { x, z, width, height, zoom }: Camera,
  relief: boolean,
  vertex: Vertex,
  datum: number,
) {
  // Fade out the tilt before the sector overview. X stays linear so even the
  // steepest visible face can be inverted by intersecting just two row edges.
  const tilt = relief ? Math.min(1, Math.max(0, (zoom - 9) / 8)) : 0
  const pitch = 1 - 0.24 * tilt,
    skew = 0.18 * tilt
  const screenX = (u: number) => width / 2 + (u - x) * zoom
  const base = (u: number, v: number) => height / 2 + ((v - z) * pitch + (u - x) * skew) * zoom
  function lift(u: number, v: number) {
    if (!tilt) return 0
    const h = vertex(u, v)
    // 2 * .265 < .76 guarantees positive row thickness, including unknown edges.
    return h === undefined ? 0 : 0.265 * tilt * Math.tanh((h - datum) / 160)
  }
  function rows(u: number, v: number): Rows {
    return [
      -lift(u, v),
      skew - lift(u + 1, v),
      pitch - lift(u, v + 1),
      pitch + skew - lift(u + 1, v + 1),
    ]
  }
  const edge = (u: number, v: number) => {
    const col = Math.floor(u),
      t = u - col
    return base(u, v) - zoom * ((1 - t) * lift(col, v) + t * lift(col + 1, v))
  }
  function project(u: number, v: number) {
    const j = Math.floor(v),
      t = v - j
    return { x: screenX(u), z: tilt ? edge(u, j) * (1 - t) + edge(u, j + 1) * t : base(u, v) }
  }
  function world(a: number, b: number) {
    const u = x + (a - width / 2) / zoom
    const guess = z + ((b - height / 2) / zoom - (u - x) * skew) / pitch
    if (!tilt) return { x: u, z: guess }
    let j = Math.floor(guess)
    if (b < edge(u, j)) j--
    else if (b >= edge(u, j + 1)) j++
    const top = edge(u, j)
    return { x: u, z: j + (b - top) / (edge(u, j + 1) - top) }
  }
  const dx = width / (2 * zoom)
  const dz = (height / (2 * zoom) + skew * dx + 0.265 * tilt) / pitch
  return { project, world, screenX, base, tilt, rows, dx, dz, pitch, skew }
}
