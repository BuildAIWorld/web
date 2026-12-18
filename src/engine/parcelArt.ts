import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from './geometry'
import { axes, type Parcel, type Node } from '../app/sceneParcel'
import { seeded } from './parcelLayout'

export const groundY = (p: Parcel) => (p.elevation <= 0 ? -0.36 : 0)
export function landscape(g: Geometry, p: Parcel, neighbors: Parcel[]) {
  const x = p.dx,
    z = p.dz,
    y = groundY(p)
  const rand = seeded(Math.imul(p.x + 5, 3899) ^ Math.imul(p.z + 7, 7927))
  const water = p.elevation <= 0
  const rock = p.elevation >= 3
  const green = rock ? ['#95b690', '#87aa83', '#abc296'] : ['#94c85e', '#86bd58', '#a2ce65']
  const soil = p.prepared ? '#c89c63' : green[0]!
  g.box(x, y - 3, z, 16, 2.6, 16, '#77534a')
  g.box(x, y - 0.4, z, 16, 0.4, 16, water ? '#2cacb4' : soil)
  if (water) {
    for (let i = 0; i < 94; i++)
      g.box(
        x + rand() * 15 - 7.5,
        y + 0.01,
        z + rand() * 15 - 7.5,
        0.12 + rand() * 0.8,
        0,
        0.05,
        '#82e0da',
      )
  } else {
    // Tinted patches, broken turf, and low wildflower clusters.
    for (let i = 0; i < 180; i++) {
      const a = x + rand() * 14 - 7,
        b = z + rand() * 14 - 7
      g.tier(
        a,
        y + 0.001 + i * 0.00003,
        b,
        0.3 + rand() * 1.55,
        0,
        0.3 + rand() * 1.55,
        p.prepared ? '#d2ab73' : green[i % 3]!,
        7,
        0.55,
      )
      if (p.prepared) continue
      for (let j = 0; j < 3; j++) {
        const u = a + rand() * 0.25,
          v = b + rand() * 0.25
        const h = 0.07 + rand() * 0.18
        g.tier(u, y, v, 0.11, h, 0, j ? '#609746' : '#c8e77d', 5)
        if (i % 7 === 1) g.tier(u, y + h, v, 0.09, 0.07, 0.13, i % 2 ? '#fffadc' : '#ffba49', 5)
      }
    }
    if (p.prepared) {
      for (let i = -2; i <= 2; i++) g.box(x + i * 0.62, 0.01, z, 0.52, 0.07, 3.1, '#936446')
      for (const a of [-1.7, 1.7])
        for (const b of [-1.7, 1.7]) g.box(x + a, 0, z + b, 0.14, 0.6, 0.14, '#815032')
    }
  }
  // Blend into the sky on unopened edges without inventing adjacent terrain.
  for (const [sx, sz] of axes) {
    if (neighbors.some((q) => q.dx === x + 16 * sx && q.dz === z + 16 * sz)) continue
    for (let j = 0; j < 28; j++) {
      const d = 6.15 + j * 0.07
      const a = 1 - (j / 27) ** 1.6
      const sky = [166, 219, 232]
      const base = water ? '#2cacb4' : soil
      const hex =
        '#' +
        sky
          .map((c, i) =>
            Math.round(c + (parseInt(base.slice(i * 2 + 1, i * 2 + 3), 16) - c) * a)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      g.box(
        x + sx * d,
        y + 0.009 + j * 0.00004,
        z + sz * d,
        sx ? 0.075 : 16,
        0,
        sz ? 0.075 : 16,
        hex,
      )
    }
  }
  if (x || z) return
  // Survey stakes stop at the boundary of a contiguous holding.
  for (const [sx, sz] of axes) {
    const joined = neighbors.some((q) => q.joined && q.dx === 16 * sx && q.dz === 16 * sz)
    if (joined) continue
    for (let i = -7.5; i < 8; i++) {
      g.box(
        x + sx * 7.94 + i * sz,
        0.055,
        z + sz * 7.94 + i * sx,
        sx ? 0.07 : 0.74,
        0.035,
        sx ? 0.74 : 0.07,
        '#cffff1',
      )
    }
    for (const i of [-7.86, 0, 7.86]) {
      const a = x + sx * 7.86 + i * sz,
        b = z + sz * 7.86 + i * sx
      g.box(a, y, b, 0.19, 0.65 - y, 0.19, '#354d54')
      g.box(a, 0.45, b, 0.205, 0.12, 0.205, '#62ffe1')
      g.box(a, 0.65, b, 0.21, 0.06, 0.21, '#f9ffff')
    }
  }
}

export function deposit(g: Geometry, n: Node, p: Parcel) {
  const x = p.dx + n.x,
    z = p.dz + n.z,
    y = groundY(p)
  const r = seeded(
    Math.imul(p.x + 41, 877) ^ Math.imul(p.z - 43, 12973) ^ Math.imul(n.slot + 1, 277363),
  )
  const tree = n.kind === 'wood'
  const size = tree ? 1.28 + r() * 0.68 : 0.88 + r() * 0.52
  g.tier(x + size * 0.15, y + 0.012, z - 0.13, size, 0, size, tree ? '#628c4d' : '#738e60', 9, 0.72)
  if (tree) {
    const h = size * (1.48 + r() * 0.77)
    g.tier(x, y, z, 0.34, h * 0.65, 0.16, '#765035', 7)
    g.tier(x, y, z, 0.55, 0.34, 0.27, '#805638', 6)
    if (r() < 0.6) {
      const colors =
        r() < 0.5
          ? ['#166254', '#228369', '#46aa73', '#90d66c']
          : ['#245d51', '#377e59', '#57a255', '#aad769']
      colors.forEach((c, i) =>
        g.tier(
          x,
          y + h * (0.23 + i * 0.157),
          z,
          size * (1.06 - 0.17 * i),
          h * 0.35,
          i === 3 ? 0 : size * 0.19,
          c,
          8,
        ),
      )
    } else {
      const colors =
        r() < 0.22 ? ['#b65f2b', '#ef942e', '#ffcc48'] : ['#47853d', '#78af3d', '#b9d84e']
      for (let i = 0; i < 5; i++) {
        const a = x + Math.cos(i * 1.6) * (i === 4 ? 0 : 0.43),
          b = z + Math.sin(i * 1.6) * (i === 4 ? 0 : 0.43)
        const bottom = y + h * (i === 4 ? 0.57 : 0.34 + r() * 0.11)
        g.tier(a, bottom, b, 0.56, 0.55, 1.25, colors[0]!, 7)
        g.tier(a, bottom + 0.55, b, 1.25, 0.55, 0.96, colors[1]!, 7)
        g.tier(a, bottom + 1.1, b, 0.96, 0.3, 0.41, colors[2]!, 7)
      }
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = x + (r() - 0.5) * 0.85,
        b = z + (r() - 0.5) * 0.85,
        w = size * (0.33 + r() * 0.47)
      g.tier(a, y, b, w, w * 0.49, w * 0.83, '#42506a', 6)
      g.tier(a, y + w * 0.49, b, w * 0.83, w * 0.22, w * 0.5, '#98a4ad', 6)
    }
    for (let i = 0; i < 3; i++) {
      const a = x + (i - 1) * 0.23,
        b = z + 0.12 - r() * 0.23,
        h = 0.36 + r() * 0.5
      g.tier(a, y + 0.3, b, 0.18, h, 0.22, '#26c4d4', 5)
      g.tier(a, y + 0.3 + h, b, 0.22, 0.2, 0, '#bdffff', 5)
    }
  }
}

export function explorer(scene: Scene) {
  const root = new TransformNode('traveler', scene)
  const body = new Geometry()
  body.tier(0, 0.015, 0, 0.94, 0, 0.94, '#567a4b', 12, 0.67)
  body.box(0, 0.53, 0, 0.52, 0.61, 0.36, '#e07532')
  body.box(0, 0.62, -0.24, 0.46, 0.53, 0.23, '#633d34')
  body.box(0, 0.92, -0.25, 0.49, 0.14, 0.26, '#be7741')
  body.box(0, 1.09, 0, 0.55, 0.12, 0.44, '#28b7ab')
  body.box(0, 1.19, 0, 0.53, 0.45, 0.5, '#f5b67c')
  body.box(0, 1.23, -0.19, 0.56, 0.37, 0.18, '#513329')
  for (const x of [-0.11, 0.11]) body.box(x, 1.38, 0.25, 0.047, 0.075, 0.025, '#462e26')
  body.tier(0, 1.61, 0, 0.94, 0.065, 0.88, '#ffe09a', 12)
  body.tier(0, 1.68, 0, 0.66, 0.2, 0.52, '#e9ad4e', 10)
  body.tier(0, 1.69, 0, 0.67, 0.066, 0.64, '#82442d', 10)
  body.build(scene, 'ranger').parent = root
  const limbs = [-1, 1].flatMap((side) =>
    [true, false].map((arm) => {
      const g = new Geometry()
      g.box(0, -0.47, 0, 0.185, 0.47, 0.2, arm ? '#e59343' : '#304761')
      g.box(0, -0.55, 0.02, 0.19, 0.15, arm ? 0.2 : 0.28, arm ? '#ffc18a' : '#543e30')
      const mesh = g.build(scene, arm ? 'arm' : 'boot')
      mesh.parent = root
      mesh.position.set(side * (arm ? 0.36 : 0.135), arm ? 1.11 : 0.57, 0)
      return mesh
    }),
  )
  return {
    root,
    step(phase: number) {
      limbs.forEach(
        (m, i) => (m.rotation.x = Math.sin(phase) * 0.55 * (i === 0 || i === 3 ? 1 : -1)),
      )
    },
  }
}
