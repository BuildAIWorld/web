import { villages } from './settlement'
import { ridge } from './peaks'
import earcut from 'earcut'
import { Geometry } from '../geometry'
import { drawStructure } from '../structure'
import { randomSource } from './archipelago'
import { cottage } from './house'
import type { Region } from '../../app/scene'

type Point = [number, number]
// Clockwise coastlines in the shared x/z plane. The two outer regions extend
// past the viewport so the chart reads as part of a larger world.
const outline: Record<Region, Point[]> = {
  Vara: [
    [-13, -3],
    [-11, -1],
    [-9, -0.7],
    [-8, 1],
    [-6, 1.4],
    [-5, 3],
    [-3, 3.6],
    [-3.6, 5.6],
    [-2, 7],
    [0.2, 6.5],
    [2, 5],
    [4, 6],
    [6, 5],
    [8, 5.6],
    [9, 4],
    [11, 4.3],
    [13, 3],
    [12, 1.7],
    [13, 0.3],
    [11, -1],
    [10, -2.6],
    [8, -2.3],
    [7, -3.5],
    [8, -5],
    [6.6, -6],
    [5, -4.7],
    [4, -3],
    [2, -2.7],
    [0.4, -3.6],
    [1, -5.1],
    [-1, -5.7],
    [-3, -5.2],
    [-5, -6.6],
    [-7, -6],
    [-7.5, -4.7],
    [-9, -4.4],
    [-10, -5.6],
    [-11.5, -5],
    [-11.4, -4],
  ],
  Ethereum: [
    [-25, -1],
    [-28, 3],
    [-38, 2],
    [-42, 35],
    [-7, 38],
    [-8, 25],
    [-4, 21],
    [-2, 17],
    [-5, 14],
    [-4, 10],
    [-6, 8],
    [-5.4, 6],
    [-6.5, 4.5],
    [-8, 4],
    [-10, 1.3],
    [-12, 1.6],
    [-14, -0.3],
    [-17, 0.2],
    [-19, -2.6],
  ],
  BSC: [
    [6, -36],
    [3, -26],
    [8, -22],
    [6, -18],
    [10, -15],
    [9, -11],
    [8, -9],
    [10, -7],
    [10.4, -5],
    [12, -4],
    [14, -1.7],
    [16, -2.2],
    [18, 2],
    [22, 1],
    [26, 5],
    [40, 3],
    [42, -38],
  ],
}
// Break up long straight edges, preserving a common shoreline for surf and picking.
function shoreline(ring: Point[]) {
  const random = randomSource(570)
  const result: Point[] = []
  ring.forEach(([x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length]!
    const dx = a - x,
      dz = b - z,
      length = Math.hypot(dx, dz)
    const steps = Math.max(2, Math.round(length / 0.54))
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.32) / steps
      const r = ((random() - 0.5) * 0.26) / length
      result.push([x + t * dx + r * dz, z + t * dz - r * dx])
    }
  })
  return result
}
export const coast = {
  Vara: shoreline(outline.Vara),
  Ethereum: shoreline(outline.Ethereum),
  BSC: shoreline(outline.BSC),
}
const desert: Point[] = [
  [4, -1.6],
  [5, 0.2],
  [4.4, 1.7],
  [6, 3],
  [7.8, 4.7],
  [9, 3.3],
  [11, 3.7],
  [12.3, 2.9],
  [11.4, 1.6],
  [12.2, 0.5],
  [10.4, -0.6],
  [9.8, -2],
  [7.8, -1.7],
  [6.5, -2.7],
]
export const river: Point[] = [
  [1, 3],
  [1.5, 2],
  [0.5, 1.2],
  [0.7, 0.2],
  [0.05, -0.6],
  [0.1, -1.8],
  [-0.55, -2.6],
  [0.25, -3.7],
  [0.8, -4.1],
]
export const roads: Point[][] = [
  [
    [-11, -3],
    [-8, -2.6],
    [-6, -3.8],
    [-4, -4.1],
    [-2, -3],
    [-1, -1.5],
    [2, -1.5],
    [4, -0.6],
    [6, -1],
    [9, 1],
    [11, 1.8],
  ],
  [
    [-8, -2.6],
    [-7, -0.9],
    [-7, 1],
    [-7.5, 1.1],
  ],
  [
    [-2, -3],
    [-1, -4.4],
    [0.35, -4.6],
  ],
  [
    [2, -1.5],
    [3, 0.6],
    [5, 1],
    [6, 3.5],
    [8, 4],
  ],
  [
    [-1, 5],
    [-2, 3.6],
    [-4, 2.2],
    [-6, 1],
    [-7, 1],
  ],
]
function distance([x, z]: Point, line: Point[], closed = false) {
  let d = Infinity
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const [a, b] = line[(i + line.length - 1) % line.length]!,
      [u, v] = line[i]!
    const dx = u - a,
      dz = v - b
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
    d = Math.min(d, Math.hypot(x - a - t * dx, z - b - t * dz))
  }
  return d
}
function inside([x, z]: Point, ring: Point[]) {
  let hit = false
  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length]!
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) hit = !hit
  })
  return hit
}

export function terrain(id: Region) {
  const g = new Geometry(),
    ring = coast[id],
    locked = id !== 'Vara'
  const random = randomSource(342)
  const ground = 0.38
  function plateau(points: Point[], outset: number, y: number, base: number, color: string) {
    const normals = points.map(([x, z], i) => {
      const [u, v] = points[(i + 1) % points.length]!,
        len = Math.hypot(u - x, v - z)
      return [(z - v) / len, (u - x) / len] as const
    })
    const top = points.map(([x, z], i): [number, number, number] => {
      const [a, b] = normals[i]!,
        [c, d] = normals[(i + points.length - 1) % points.length]!
      const scale = outset / (1 + a * c + b * d)
      return [x + (a + c) * scale, y, z + (b + d) * scale]
    })
    const indices = earcut(top.flatMap(([x, , z]) => [x, z]))
    for (let i = 0; i < indices.length; i += 3)
      g.face(
        indices.slice(i, i + 3).map((j) => top[j]!),
        color,
      )
    if (y > base)
      top.forEach((p, i) => {
        const q = top[(i + 1) % top.length]!
        g.face([p, q, [q[0], base, q[2]], [p[0], base, p[2]]], color, 0.69 + 0.14 * normals[i]![0])
      })
  }
  plateau(ring, 0.36, 0.2, -0.04, locked ? '#d1d9dc' : '#ffe1a0')
  plateau(ring, 0, ground, 0.2, locked ? '#aebbc2' : '#99ce58')
  function path(line: Point[], width: number, y: number, color: string) {
    line.forEach(([x, z], i) => {
      g.tier(x, y, z, width, 0, width, color, 9)
      if (!i) return
      const [u, v] = line[i - 1]!,
        s = width / 2 / Math.hypot(x - u, z - v),
        a = (z - v) * s,
        b = (u - x) * s
      g.face(
        [
          [x + a, y, z + b],
          [x - a, y, z - b],
          [u - a, y, v - b],
          [u + a, y, v + b],
        ],
        color,
      )
    })
  }
  const occupied: [number, number, number][] = []
  const sandy = (p: Point) => !locked && inside(p, desert)
  function mountain(x: number, z: number, h: number) {
    const mesa = sandy([x, z]) || id === 'BSC'
    occupied.push([x, z, h * (mesa ? 0.53 : 0.46)])
    ridge(g, x, z, h, mesa, locked)
  }
  if (!locked) {
    villages(g)
    occupied.push(
      [-4.2, -4.8, 0.55],
      [-10.18, -3.89, 0.54],
      [-2.28, 5.45, 0.48],
      [3.22, -2.11, 0.56],
    )
    occupied.push([-5, -5.75, 1.05], [-2, 4.6, 0.91])
    plateau(desert, 0, 0.43, ground, '#f2b362')
    // Water drops over the stepped shore into a band of foam.
    g.face(
      [
        [0.64, 0.454, -4.28],
        [0.96, 0.454, -3.92],
        [1.71, 0.05, -4.31],
        [1.42, 0.05, -4.71],
      ],
      '#75e0ea',
    )
    g.tier(1.56, 0.06, -4.51, 0.67, 0, 0.67, '#d3fff6', 9, 0.7)
    path(river, 0.66, 0.445, '#e0eba2')
    path(river, 0.47, 0.45, '#54cbdd')
    path(river, 0.28, 0.46, '#78e4e8')
    for (const line of roads) path(line, 0.18, 0.44, '#f8d397')
    for (const [x, z, h] of [
      [-7, -1.8, 1.5],
      [-5.6, -1.3, 2.6],
      [-4.3, -0.4, 3.5],
      [-2.9, 0.6, 2.6],
      [-1.3, 1.7, 3.3],
      [0.1, 2.6, 2.5],
      [2, 3.3, 3.9],
      [3.6, 3.6, 2.8],
      [7.3, 2, 2.2],
      [8.7, 2.6, 3.45],
      [10, 2.9, 1.4],
      [6.5, 0.5, 1.4],
      [9.2, -0.8, 1.8],
    ] as const)
      mountain(x, z, h)
    for (const [x, z] of [
      [-10, -2.3],
      [-8.9, -3.55],
      [-5.5, -4.8],
      [-3.5, -3.2],
      [-1.9, -4.6],
      [1.8, -2.1],
      [3, 0.04],
      [5.6, -1.6],
      [7.1, -4],
      [10.5, 0.6],
      [-1.3, 5.6],
      [-5.9, 1.8],
    ] as const) {
      occupied.push([x, z, 1.05])
      if (x === 3) continue
      const scale = 0.43 + random() * 0.17
      for (const [dx, dz] of [
        [-0.49, 0],
        [0.05, 0.38],
        [0.53, -0.08],
      ] as const) {
        if ((x === -5.5 && dx < 0.1) || (x === -8.9 && dx < 0) || (x === 7.1 && dx > 0)) continue
        const a = x + dx,
          b = z + dz + random() * 0.12,
          y = sandy([a, b]) ? 0.435 : 0.39
        g.tier(a + 0.04, y, b, 0.71, 0, 0.71, sandy([a, b]) ? '#d79d54' : '#80b957', 7, 0.69)
        drawStructure(
          {
            tier: (u, v, w, d, h, t, c, n, r) =>
              g.tier(
                a + u * scale,
                y + v * scale,
                b + w * scale,
                d * scale,
                h * scale,
                t * scale,
                c,
                n,
                r,
              ),
          },
          cottage,
          0,
          0,
          0,
        )
      }
    }
    // Plank bridge, pier and striped beacon at the river mouth.
    for (let i = 0; i < 10; i++) {
      g.box(-0.46 + i * 0.12, 0.47, -1.5, 0.115, 0.08, 0.48, '#b57442')
      g.box(-1, 0.26, -5.45 - i * 0.15, 0.64, 0.08, 0.14, '#a96138')
    }
    for (const x of [-1.28, -0.72])
      for (const z of [-6.1, -6.78]) g.box(x, 0, z, 0.075, 0.46, 0.075, '#693b27')
    for (const x of [-0.45, 0.61])
      for (const z of [-1.72, -1.28]) g.box(x, 0.38, z, 0.08, 0.34, 0.08, '#72402b')
    for (let i = 0; i < 5; i++)
      g.tier(
        0.14,
        0.38 + i * 0.22,
        -4.8,
        0.53 - i * 0.04,
        0.22,
        0.49 - i * 0.04,
        i % 2 ? '#ff5433' : '#fffcee',
        10,
      )
    g.tier(0.14, 1.48, -4.8, 0.62, 0.12, 0.62, '#314452', 10)
    g.tier(0.14, 1.6, -4.8, 0.38, 0.29, 0.38, '#ffe790', 8)
    g.tier(0.14, 1.89, -4.8, 0.69, 0.34, 0, '#f34b2d', 10)
    occupied.push([0.14, -4.8, 0.6])
  } else {
    for (const [x, z, h] of id === 'BSC'
      ? ([
          [11, -9, 3],
          [13, -7, 3.8],
          [15, -5, 2.5],
          [16, -7, 3],
          [18, -9, 3.7],
          [20, -10, 2.5],
          [22, -9, 3.8],
          [24, -8, 3],
          [26, -6, 4],
          [28, -7, 2.5],
          [10, -16, 3],
          [11, -18, 4],
          [12, -20, 2.8],
          [16, -22, 4],
        ] as const)
      : ([
          [-15, 3, 3],
          [-13, 4, 4],
          [-11, 5, 2.5],
          [-9, 7, 3.4],
          [-7, 8, 2.3],
          [-17, 5, 3],
          [-21, 7, 4],
          [-23, 8, 2.8],
          [-25, 10, 3],
          [-27, 9, 2.6],
          [-15, 12, 4],
          [-13, 14, 3],
          [-12, 17, 3.6],
          [-10, 19, 4],
          [-11, 22, 3],
        ] as const))
      mountain(x, z, h)
  }
  // Seeded groves keep the same clearings across visits.
  for (let i = 0; i < (locked ? 4900 : 5200); i++) {
    const x = (random() - 0.5) * (locked ? 68 : 27),
      z = (random() - 0.5) * (locked ? 58 : 14),
      p: Point = [x, z]
    if (!inside(p, ring) || distance(p, ring, true) < 0.28) continue
    if (!locked && (distance(p, river) < 0.5 || roads.some((line) => distance(p, line) < 0.33)))
      continue
    if (occupied.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r)) continue
    const sun = sandy(p),
      y = sun ? 0.44 : 0.39
    if (random() < (sun ? 0.84 : 0.34) + 0.55 * Math.sin(x * 2 + z) * Math.cos(z * 1.6)) continue
    const h = 0.32 + random() * 0.66
    occupied.push([x, z, 0.36])
    g.tier(
      x + 0.14,
      y,
      z,
      h * 0.84,
      0,
      h * 0.84,
      locked ? '#939fa9' : sun ? '#dba251' : '#82b954',
      7,
      0.75,
    )
    if (!locked && !sun && random() < 0.32) {
      g.box(x, y, z, 0.074, h * 0.46, 0.074, '#774228')
      for (let j = 0; j < 3; j++) {
        const u = x + Math.cos(2.09 * j) * h * 0.153,
          v = z + Math.sin(2.09 * j) * h * 0.153
        const color = ['#5caa37', '#7bc53d', '#a1d847'][j]!
        g.tier(u, y + h * 0.19, v, 0.07, h * 0.32, h * 0.5, color, 7)
        g.tier(u, y + h * 0.51, v, h * 0.5, h * (0.24 + j * 0.067), h * 0.19, color, 7)
      }
      continue
    }
    const c = locked
      ? ['#646f78', '#78858e', '#95a1aa']
      : sun
        ? ['#a5592b', '#cd7837', '#ed9a38']
        : ['#155b41', '#20844a', '#4fba55']
    for (let j = 0; j < 3; j++)
      g.tier(x, y + j * h * 0.23, z, h * (0.62 - j * 0.1), h * 0.56, 0, c[j]!, 6)
  }
  if (!locked) {
    // Beach boulders, meadow flowers and small patches of grass.
    for (let i = 0; i < 1600; i++) {
      const x = random() * 27 - 13.5,
        z = random() * 14 - 7,
        p: Point = [x, z]
      if (!inside(p, ring)) {
        const d = distance(p, ring, true)
        if (
          d > 0.86 ||
          d < 0.42 ||
          random() < 0.65 ||
          Math.abs(x + 1) < 0.5 ||
          Math.abs(x - 1) < 0.65
        )
          continue
        const r = 0.1 + random() * 0.37
        g.tier(x, 0, z, r * 1.4, 0.022, r * 1.4, '#b0f2df', 7, 0.8)
        g.tier(x, 0.02, z, r, r * 0.55, r * 0.62, '#72828a', 6, 0.74)
        continue
      }
      if (sandy(p) || distance(p, river) < 0.43 || roads.some((road) => distance(p, road) < 0.18))
        continue
      const color = random() < 0.14 ? '#fff0ba' : random() < 0.5 ? '#75ac38' : '#c3e86c'
      for (let j = 0; j < 3; j++)
        g.tier(
          x + random() * 0.12,
          0.382,
          z + random() * 0.09,
          0.046,
          0.04 + random() * 0.064,
          0.015,
          color,
          4,
        )
    }
  }
  return g
}
