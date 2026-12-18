import { mill } from './settlement'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from '../geometry'
import { crater } from './peaks'
import { river, roads } from './world'
import { randomSource } from './archipelago'

type Point = [number, number]
// Parameterise by arc length so walkers and foam keep their speed at bends.
function route(points: Point[]) {
  let length = 0
  const segments = points.slice(1).map(([x, z], i) => {
    const [a, b] = points[i]!,
      dx = x - a,
      dz = z - b,
      d = Math.hypot(dx, dz)
    length += d
    return { x, z, dx, dz, d, end: length }
  })
  return (phase: number) => {
    const distance = phase * length
    const s = segments.find((s) => s.end >= distance) ?? segments[segments.length - 1]!
    const k = (s.end - distance) / s.d
    return { x: s.x - k * s.dx, z: s.z - k * s.dz, yaw: Math.atan2(-s.dz, s.dx) }
  }
}

export function life(scene: Scene, world: TransformNode) {
  const updates: ((t: number) => void)[] = []
  const random = randomSource(491)
  function model(name: string, parent: TransformNode, draw: (g: Geometry) => void) {
    const g = new Geometry()
    draw(g)
    const mesh = g.build(scene, name)
    mesh.parent = parent
    return mesh
  }

  const blades = model('windmill', world, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      const corner = (r: number, w: number): [number, number, number] => [
        Math.cos(a) * r - Math.sin(a) * w,
        Math.sin(a) * r + Math.cos(a) * w,
        0,
      ]
      g.face([corner(0.1, 0), corner(0.57, 0), corner(0.57, 0.115), corner(0.1, 0.035)], '#fff7d5')
      g.face(
        [corner(0, -0.021), corner(0.6, -0.021), corner(0.6, 0.015), corner(0, 0.015)],
        '#784027',
      )
    }
    g.box(0, -0.05, 0, 0.1, 0.1, 0.13, '#944927')
  })
  blades.position.set(mill.x, 1.07, mill.z - 0.32)
  updates.push((t) => {
    blades.rotation.z = t * 0.8
  })
  function walker(path: Point[], offset: number, shirt?: string) {
    const sheep = !shirt
    const root = new TransformNode(sheep ? 'sheep' : 'traveller', scene)
    root.parent = world
    const body = model('body', root, (g) => {
      if (shirt) {
        g.tier(0, 0.13, 0, 0.166, 0.16, 0.135, shirt, 7)
        g.box(-0.078, 0.16, 0, 0.076, 0.117, 0.128, '#794128')
        g.tier(0, 0.285, 0, 0.14, 0.114, 0.149, '#f5ad74', 8)
        g.tier(0, 0.38, 0, 0.24, 0.022, 0.24, '#df9028', 9)
        g.tier(0, 0.402, 0, 0.16, 0.066, 0.115, '#ffcc51', 9)
        for (const s of [-1, 1]) g.box(0.064, 0.343, 0.029 * s, 0.013, 0.017, 0.014, '#35232a')
      } else {
        g.tier(0, 0.085, 0, 0.27, 0.09, 0.38, '#f7ebd6', 9, 0.69)
        g.tier(0, 0.175, 0, 0.38, 0.095, 0.22, '#fffdf2', 9, 0.69)
        g.box(0.17, 0.134, 0, 0.125, 0.123, 0.13, '#423439')
        g.tier(0.165, 0.25, 0, 0.175, 0.045, 0.12, '#fff6e7', 7)
        g.box(0.143, 0.221, 0, 0.063, 0.037, 0.22, '#493a35')
        g.box(-0.173, 0.173, 0, 0.066, 0.057, 0.058, '#ffffff')
      }
    })
    const legs = [-1, 1].map((side) =>
      model('stride', root, (g) => {
        const z = side * (sheep ? 0.069 : 0.045)
        if (sheep) {
          for (const x of [-0.1, 0.1]) g.box(x, -0.13, z, 0.04, 0.134, 0.039, '#443437')
        } else {
          g.box(0, -0.135, z, 0.055, 0.14, 0.055, '#293347')
          g.box(0.014, -0.14, z, 0.08, 0.042, 0.06, '#422824')
          g.box(0, 0.026, -side * 0.09, 0.053, 0.105, 0.049, shirt!)
        }
      }),
    )
    const follow = route(path)
    const shadow = model('contact', root, (g) =>
      g.tier(
        0.025,
        0,
        0,
        sheep ? 0.42 : 0.24,
        0,
        sheep ? 0.42 : 0.24,
        sheep ? '#689342' : '#b7915b',
        9,
        0.59,
      ),
    )
    updates.push((t) => {
      const u = (t * (sheep ? 0.06 : 0.026) + offset) % 1
      const p = follow(1 - Math.abs(2 * u - 1))
      const stride = t * (sheep ? 4 : 8) + offset * 6
      const bridge = !sheep && Math.abs(p.x - 0.1) < 0.62 && Math.abs(p.z + 1.5) < 0.25
      root.position.set(p.x, bridge ? 0.555 : sheep ? 0.395 : 0.452, p.z)
      root.rotation.y = p.yaw + (u > 0.5 ? Math.PI : 0)
      body.position.y = Math.abs(Math.sin(stride)) * 0.016
      shadow.isVisible = !bridge
      legs.forEach((leg, i) => {
        leg.position.y = 0.139
        leg.rotation.z = (i ? 1 : -1) * 0.49 * Math.sin(stride)
      })
    })
  }
  const road = roads[0]!
  walker(road.slice(0, 5), 0.12, '#d33827')
  walker(road.slice(4, 8), 0.27, '#1555b3')
  walker(road.slice(7, 10), 0.39, '#f9e9cd')
  walker(roads[1]!, 0.65, '#297878')
  walker(roads[2]!, 0.28, '#952635')
  walker(
    [
      [-5.57, -5.56],
      [-4.22, -5.53],
    ],
    0.22,
  )
  walker(
    [
      [-5.85, -5.87],
      [-4.78, -6.04],
    ],
    0.14,
  )
  walker(
    [
      [-2.5, 4.45],
      [-1.44, 4.4],
    ],
    0.41,
  )
  walker(
    [
      [-2.38, 4.82],
      [-1.53, 4.81],
    ],
    0.08,
  )

  // Gulls bank into a shallow turn, each wing pivoting at its root.
  for (let i = 0; i < 6; i++) {
    const bird = new TransformNode('gull', scene)
    bird.parent = world
    model('breast', bird, (g) => g.tier(0, 0, 0, 0.23, 0.064, 0.12, '#fff9e7', 6, 0.4))
    const wings = [-1, 1].map((side) =>
      model('wing', bird, (g) => {
        g.face(
          [
            [0.09, 0.04, 0],
            [-0.065, 0.04, 0],
            [-0.04, 0.105, side * 0.19],
            [0.04, 0.12, side * 0.19],
          ],
          '#ffffff',
        )
        g.face(
          [
            [0.04, 0.12, side * 0.19],
            [-0.04, 0.105, side * 0.19],
            [-0.159, 0.035, side * 0.355],
          ],
          '#eeeef4',
        )
      }),
    )
    updates.push((t) => {
      const a = t * 0.135 + i * 0.16
      bird.position.set(
        Math.sin(a) * 6 + (i % 2) * 0.64,
        1.62 + 0.22 * Math.sin(t + i) + 0.09 * i,
        -6.85 + Math.cos(a) * 1.21 + (i % 3) * 0.32,
      )
      bird.rotation.y = Math.atan2(1.21 * Math.sin(a), 6 * Math.cos(a))
      wings.forEach((w, k) => (w.rotation.x = (k ? 1 : -1) * (0.12 + 0.53 * Math.sin(t * 6 + i))))
    })
  }

  const stream = route(river)
  const foam = model('current', world, (g) => g.tier(0, 0, 0, 0.155, 0, 0.155, '#dcfffc', 6, 0.23))
  for (let i = 0; i < 26; i++) {
    const flake = i ? foam.createInstance('foam') : foam
    flake.parent = world
    const lane = (random() - 0.5) * 0.31
    updates.push((t) => {
      const p = stream((i / 26 + t * 0.135) % 1)
      flake.position.set(p.x + lane * Math.sin(p.yaw), 0.466, p.z + lane * Math.cos(p.yaw))
      flake.rotation.y = p.yaw
    })
  }
  for (const smoke of [true, false]) {
    const particle = model(smoke ? 'ash' : 'ember', world, (g) => {
      const c = smoke ? '#736c70' : '#ffaf20'
      g.tier(0, -0.45, 0, 0.32, 0.45, 1, c, 7)
      g.tier(0, 0, 0, 1, 0.44, 0.42, c, 7)
    })
    if (smoke) particle.material!.alpha = 0.34
    const count = smoke ? 13 : 20
    for (let i = 0; i < count; i++) {
      const mesh = i ? particle.createInstance('plume') : particle
      mesh.parent = world
      const a = random() * 6.28,
        speed = 0.78 + random() * 0.55
      updates.push((t) => {
        const u = (i / count + t * speed * (smoke ? 0.29 : 0.75)) % 1
        const r = smoke ? 0.26 + 0.55 * u : 0.16 + 0.61 * u
        mesh.position.set(
          crater.x + Math.cos(a) * r + (smoke ? u * u * 0.95 : 0),
          crater.y + (smoke ? u * 2.9 : 3.8 * u * (1 - u) * speed),
          crater.z + Math.sin(a) * r,
        )
        mesh.scaling.setAll(smoke ? (0.24 + u * 1.18) * Math.sin(Math.PI * u) : 0.086 * (1 - u))
        mesh.rotation.y = a + u
      })
    }
  }
  return (time: number) => {
    for (const update of updates) update(time)
  }
}
