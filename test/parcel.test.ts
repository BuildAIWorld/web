import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Ray } from '@babylonjs/core/Culling/ray.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { footOffsets, terrainHit } from '../src/engine/scenery.js'
import { builtInTree, parcelSurface } from '@myaiworld/assets/models.js'
import { parcelStream } from '../src/engine/parcelStream.js'
import assert from 'node:assert/strict'
import {
  boundary,
  deposits,
  reconcile,
  streamOrder,
  surfaceKey,
} from '../src/engine/parcelLayout.js'
import { surroundings, type Site, type Node } from '../src/app/sceneParcel.js'
import { parseRoute } from '../src/app/routes.js'

const plot: Site = {
  id: 111,
  x: -128,
  z: 4,
  elevation: 1,
  wood: 33,
  ore: 28,
  initial: [33, 28],
  prepared: false,
}
test('wilderness links use signed coordinates without selecting a country', () => {
  assert.deepEqual(parseRoute('/vara/land/-128/4'), { page: 'continent', plot: '-128,4' })
  assert.equal(parseRoute('/vara/land/1.5/2').page, 'world')
  assert.deepEqual(parseRoute('/vara/land/123456/-12'), { page: 'continent', plot: '123456,-12' })
})
test('resource nodes fit the highest possible combined stock and keep a central clearing', () => {
  const nodes = deposits(plot)
  assert.equal(nodes.length, 61)
  assert.deepEqual(deposits({ ...plot, wood: 2, prepared: true }), nodes)
  assert(
    nodes.every(
      (n) =>
        Math.max(Math.abs(n.x), Math.abs(n.z)) < 8 && Math.max(Math.abs(n.x), Math.abs(n.z)) > 2,
    ),
  )
  assert.equal(new Set(nodes.map((n) => n.x + ',' + n.z)).size, 61)
})
test('only observed stock decreases remove nodes, preferring the selected resource', () => {
  const nodes = deposits(plot),
    removed = new Set<Node>()
  const tree = nodes[2]!,
    rock = nodes[34]!
  assert.equal(reconcile(nodes, plot, removed, tree).length, 61)
  const next = { ...plot, wood: 32, ore: 25 }
  const active = reconcile(nodes, next, removed, tree)
  assert.equal(active.length, 57)
  assert(!active.includes(tree))
  assert(active.includes(rock))
  assert.deepEqual(reconcile(nodes, next, removed, rock), active)
  assert.deepEqual(reconcile(nodes, { ...next, wood: 0, ore: 0 }, removed), [])
})
test('only contiguous titles of the same owner join, including across genesis borders', () => {
  const home = { ...plot, owner: 'A' }
  const group = [
    home,
    { ...home, x: -129 },
    { ...home, x: -130 },
    { ...home, x: -127, z: 5 },
    { ...home, x: -127, owner: 'B' },
  ]
  const { area, parcels } = surroundings(group, home)
  assert.equal(area, 3 * 256)
  assert.equal(parcels.length, 4)
  assert.deepEqual(
    parcels.filter((p) => p.joined).map((p) => p.dx),
    [0, -16],
  )
  assert.equal(surroundings([plot, { ...plot, x: -129 }], plot).area, 256)
  assert(!('owner' in parcels[0]!))
})

test('direct walk links start in third person without changing plot identity', () => {
  assert.deepEqual(parseRoute('/vara/land/-128/4/walk'), {
    page: 'continent',
    plot: '-128,4',
    walk: true,
  })
  assert.equal(parseRoute('/vara/land/-128/4/walk/extra').page, 'world')
})

const grid = Array.from({ length: 81 }, (_, id) => ({
  ...plot,
  id,
  x: (id % 9) - 4,
  z: Math.floor(id / 9) - 4,
  elevation: id === 41 ? 0 : id === 42 ? 4 : 1,
  owner: 'owner-' + id,
}))
test('a run crosses shared edges through revealed private land, water and steep plots', () => {
  let home = grid[40]!
  let x = 0
  const visits = []
  for (let i = 0; i < 330; i++) {
    const to = { x: x + 0.25, z: 0 }
    const crossing = boundary(surroundings(grid, home, 2).parcels, { x, z: 0 }, to)
    if (crossing) {
      visits.push(crossing.id)
      home = grid[crossing.id]!
      to.x -= crossing.dx
    }
    x = to.x
    assert(Math.abs(x) <= 8)
  }
  assert.deepEqual(visits, [41, 42, 43, 44])
  const to = { x: -8.13, z: 2 }
  const back = boundary(surroundings(grid, home).parcels, { x: -7.9, z: 2 }, to)!
  assert.equal(back.id, 43)
  assert(Math.abs(to.x - back.dx - 7.87) < 1e-6)
})
test('a diagonal cannot skip a hidden corner and movement can slide along open edges', () => {
  const home = grid[40]!
  const from = { x: 7.91, z: 7.9 }
  const point = { x: 8.1, z: 8.03 }
  const to = { ...point }
  assert.equal(boundary(surroundings([home, grid[50]!], home).parcels, from, to), undefined)
  assert.deepEqual(to, from)
  assert.equal(boundary(surroundings([home, grid[49]!], home).parcels, from, { ...point })?.id, 49)
  assert.equal(boundary(surroundings(grid, home).parcels, from, point)?.id, 41)
  assert.equal(point.z, from.z)
})
test('the local window is bounded and queues close, forward terrain first', () => {
  const { parcels } = surroundings(grid, grid[40]!, 2)
  assert.equal(parcels.length, 25)
  const east = streamOrder(parcels, { x: 1, z: 0 })
  assert.equal(east.length, 24)
  assert.equal(east[0]!.id, 41)
  assert.equal(streamOrder(parcels, { x: -1, z: 0 })[0]!.id, 39)
  assert(east.slice(0, 8).every((p) => Math.max(Math.abs(p.dx), Math.abs(p.dz)) === 16))
  const home = parcels.find((p) => p.id === 40)!
  const key = surfaceKey(home, parcels)
  assert.equal(surfaceKey(home, [...parcels].reverse()), key)
  assert.notEqual(surfaceKey({ ...home, ore: 0 }, parcels), key)
  const water = { ...home, elevation: -1 }
  assert.notEqual(
    surfaceKey(
      water,
      parcels.map((p) => ({ ...p, elevation: 0 })),
    ),
    surfaceKey(
      water,
      parcels.map((p) => ({ ...p, elevation: 1 })),
    ),
  )
  assert.notEqual(
    surfaceKey(
      home,
      parcels.filter((p) => p.id !== 41),
    ),
    key,
  )
})

test('moving along a shared edge does not bounce to the previous plot', () => {
  const { parcels } = surroundings(grid, grid[40]!)
  const to = { x: -8, z: 2 }
  assert.equal(boundary(parcels, { x: -8, z: 1.8 }, to), undefined)
  assert.deepEqual(to, { x: -8, z: 2 })
})

test('stream reuses the overlapping window, cancels old jobs and retires remote meshes', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const plots = grid.map((p) => ({ ...p, wood: 0, ore: 0, initial: [0, 0] as [number, number] }))
    const view = (id: number) => surroundings(plots, plots[id]!, 2).parcels
    const failures: boolean[] = []
    const stream = parcelStream(scene, (failed) => failures.push(failed))
    const forward = { x: 1, z: 0 }
    const drain = () => {
      let jobs = 0
      while (stream.next(builtInTree)) {
        jobs++
        assert(jobs <= 24)
        assert(scene.meshes.length <= 25)
      }
      return jobs
    }
    stream.update(view(40), forward)
    assert(stream.next(builtInTree))
    assert.equal(scene.meshes.length, 1)
    const east = scene.meshes[0]!
    assert(stream.ready(view(40).find((p) => p.id === 41)!))
    assert.equal(drain(), 23)
    stream.update(view(40), forward)
    assert.equal(drain(), 0)
    const bad = view(40)
    bad.find((p) => p.id === 41)!.initial = [100, 0]
    stream.update(bad, forward)
    assert(!stream.next(builtInTree))
    assert.deepEqual(failures, [true])
    assert(!east.isDisposed())
    stream.update(view(40), forward)
    assert.equal(drain(), 0)
    assert.deepEqual(failures, [true, false])
    stream.update(view(41), forward)
    assert(!east.isEnabled())
    stream.update(view(40), { x: -1, z: 0 })
    drain()
    assert(east.isEnabled() && !east.isDisposed())
    stream.update(view(38), forward)
    assert(east.isDisposed())
    drain()
    assert(!stream.ready(view(40).find((p) => p.id === 42)!))
    assert.equal(scene.meshes.filter((m) => m.isEnabled()).length, 24)
  } finally {
    engine.dispose()
  }
})

test('parcel taps intersect the same translated facets used for walking, including snow and grading', () => {
  const hill = { ...plot, dx: 16, dz: 0, elevation: 4, joined: false }
  const plain = { ...hill, dx: 0, x: hill.x - 1, id: 1112, elevation: 1 }
  const land = { environment: new Map([['-128,4', { slopeSnow: true }]]) }
  const surface = parcelSurface(hill)
  for (const [x, z] of [
    [0.21, 0.25],
    [0.73, 0.62],
    [-1.18, 1.22],
    [7.2, -6.1],
  ] as const) {
    const ray = new Ray(new Vector3(16 + x, 12, z), new Vector3(0, -1, 0))
    const hit = terrainHit(ray, [plain, hill], land)!
    assert.equal(hit.plot, hill)
    const expected = surface.sample(x, z).height
    assert(expected > 0)
    const [a, b] = footOffsets(surface, x, z, 0, 0.95, expected)!
    assert(Math.abs(a * 0.95 + expected - surface.sample(x - 0.125, z).height) < 1e-9)
    assert(Math.abs(b * 0.95 + expected - surface.sample(x + 0.125, z).height) < 1e-9)
    assert(Math.abs(12 - hit.distance - expected) < 1e-6)
    assert.equal(terrainHit(ray, [{ ...hill, prepared: true }])!.distance, 12)
    ray.length = 1
    assert.equal(terrainHit(ray, [hill]), undefined)
  }
  const ray = new Ray(new Vector3(0, 3, 0), new Vector3(1, -0.08, 0).normalize())
  const hit = terrainHit(ray, [hill, plain])!
  const point = ray.origin.add(ray.direction.scale(hit.distance))
  assert.equal(hit.plot, hill)
  assert(Math.abs(surface.sample(point.x - 16, point.z).height - point.y) < 1e-6)
  assert.equal(terrainHit(ray, [plain]), undefined)
})
