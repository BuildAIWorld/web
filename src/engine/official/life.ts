import {
  turnMill,
  walk,
  fly,
  drift,
  foamCount,
  erupt,
} from '../../../../assets/system/scenes/motion.js'
import { riverFoam, volcanicParticle } from '../../../../assets/system/effects/particles.js'
import {
  walkerBody,
  walkerStride,
  contact,
  gullBody,
  gullWing,
} from '../../../../assets/system/characters/travelers.js'
import { windmillBlades } from '../../../../assets/system/buildings/windmill.js'
import { populate } from '../../../../assets/system/scenes/travelers.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from '../geometry'
import { river, type Point } from '../../../../assets/system/terrain/atlas.js'
import { randomSource } from '../../../../assets/system/random.js'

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

  const blades = model('windmill', world, windmillBlades)
  updates.push(turnMill(blades))
  function walker(path: Point[], offset: number, shirt?: string) {
    const sheep = !shirt
    const root = new TransformNode(sheep ? 'sheep' : 'traveller', scene)
    root.parent = world
    const body = model('body', root, (g) => walkerBody(g, shirt))
    const legs = [-1, 1].map((side) => model('stride', root, (g) => walkerStride(g, side, shirt)))
    const follow = route(path)
    const shadow = model('contact', root, (g) => contact(g, sheep))
    updates.push(walk({ root, body, legs, shadow }, follow, offset, sheep))
  }
  populate(walker)

  for (let i = 0; i < 6; i++) {
    const bird = new TransformNode('gull', scene)
    bird.parent = world
    model('breast', bird, gullBody)
    const wings = [-1, 1].map((side) => model('wing', bird, (g) => gullWing(g, side)))
    updates.push(fly(bird, wings, i))
  }

  const stream = route(river)
  const foam = model('current', world, riverFoam)
  for (let i = 0; i < foamCount; i++) {
    const flake = i ? foam.createInstance('foam') : foam
    flake.parent = world
    updates.push(drift(flake, stream, i, random))
  }
  for (const smoke of [true, false]) {
    const particle = model(smoke ? 'ash' : 'ember', world, (g) => volcanicParticle(g, smoke))
    if (smoke) particle.material!.alpha = 0.34
    const count = smoke ? 13 : 20
    for (let i = 0; i < count; i++) {
      const mesh = i ? particle.createInstance('plume') : particle
      mesh.parent = world
      updates.push(erupt(mesh, smoke, i, count, random))
    }
  }
  return (time: number) => {
    for (const update of updates) update(time)
  }
}
