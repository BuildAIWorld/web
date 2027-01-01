import { immersion, locomotion } from '../src/engine/locomotion.js'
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

test('stride follows accepted movement, stays level through rebasing and settles on collision', () => {
  const actor = locomotion((run) => (run ? 2 : 1))
  const a = actor.advance(0.04, 0.25, 0, 0)
  assert.equal(a.phase, Math.PI / 2)
  actor.speed(0.24, true)
  const b = actor.advance(0.04, 0.5, 0, 0)
  assert.equal(b.phase, Math.PI)
  for (let i = 0; i < 6; i++) actor.advance(0.04, 0, 0, 0)
  const idle = actor.advance(0.04, 0, 0, 0)
  assert.equal(idle.phase, b.phase)
  assert.equal(idle.moving, 0)
  assert(!idle.active)
})
test('one launch per landing, elevation-aware touchdown and jump into water', () => {
  const actor = locomotion(() => 1)
  for (const target of [0, 0.4, -0.36]) {
    actor.reset()
    assert(actor.jump(0, 0))
    let high = 0
    for (let i = 0; i < 75; i++) {
      const state = actor.advance(1 / 60, 0.025, i > 15 ? target : 0, target < 0 ? 1 : 0)
      if (i < 35) assert(!actor.jump(target, 0))
      if (i === 23 && target < 0) assert.equal(state.swim, 0)
      high = Math.max(high, state.rise)
      if (i === 74) {
        assert.equal(state.rise, 0)
        assert.equal(state.crouch, 0)
        assert.equal(state.swim, Number(target < 0))
        assert.equal(actor.jump(target, state.water), target >= 0)
      }
    }
    assert(high > 0.4)
  }
})
test('visible coast and full ice control immersion on either side of a rebase', () => {
  const land = { ...plot, x: 0, z: 0, elevation: 1 }
  const river = { ...plot, x: 1, z: 0, id: 112, elevation: -2 }
  const near = surroundings([land, river], river).parcels
  const far = surroundings([land, river], land).parcels
  assert.equal(immersion(near, -8, 0, false), 0)
  const shallow = immersion(near, -7, 0, false)
  assert(shallow > 0 && shallow < 1)
  assert.equal(immersion(far, 9, 0, false), shallow)
  assert.equal(immersion(near, 0, 0, false), 1)
  assert.equal(immersion(near, 0, 0, true), 0)
})

test('walking and sprinting use one continuous cadence at different frame rates', () => {
  for (const rate of [24, 60, 120]) {
    const actor = locomotion((run) => (run ? 2.28 : 1.52))
    const dt = 1 / rate
    for (const run of [false, true, false]) {
      let last = run ? 0 : 1
      for (let i = 0; i < rate / 4; i++) {
        const speed = actor.speed(dt, run)
        const state = actor.advance(dt, speed * dt, 0, 0)
        assert.ok(run ? state.runWeight >= last : state.runWeight <= last)
        assert.ok(Math.abs(speed - (2 + 2.2 * state.runWeight)) < 1e-8)
        last = state.runWeight
      }
      assert.equal(last, Number(run))
      let previous = actor.advance(0, 0, 0, 0).phase
      let steps = 0,
        distance = 0
      for (let i = 0; i < rate; i++) {
        const d = actor.speed(dt, run) * dt
        distance += d
        const state = actor.advance(dt, d, 0, 0)
        steps += ((state.phase - previous + 4 * Math.PI) % (4 * Math.PI)) / Math.PI
        previous = state.phase
      }
      assert.ok(Math.abs(distance - (run ? 4.2 : 2)) < 1e-6)
      assert.ok(Math.abs(steps - (run ? 3.68 : 2.63)) < 0.01)
      const brake = actor.advance(dt, 0, 0, 0)
      assert.ok(brake.moving > 0 && brake.moving < 1)
      assert.equal(brake.phase, previous)
      assert.equal(actor.advance(0.21, 0, 0, 0).moving, 0)
    }
  }
})

test('surveyed walking, camera samples, current and rays stay aligned across a high bank', async () => {
  const { walkSurface, immersionAt, tileFor } = await import('../src/engine/survey.js')
  const sites = [0, 1].map((x) => ({
    ...plot,
    x,
    z: 0,
    id: x + 21,
    elevation: -2,
    wood: 0,
    ore: 0,
    initial: [0, 0] as [number, number],
  }))
  const survey = {
    halo: [],
    plots: sites.map(({ x, z, elevation, prepared }) => ({
      x,
      z,
      prepared,
      terrain: elevation,
      cornersDm: [600, 610, 600, 610].map((h) => h + 10 * x),
      ports: x ? 3 : 2,
      flow: { kind: 6, levelDm: 600 - 2 * x, outlet: { side: 1, levelDm: 599 - 2 * x } },
    })),
  }
  const view = (i: number) => surroundings(sites, sites[i]!).parcels.map((p) => ({ ...p, survey }))
  const parcels = view(0)
  const home = parcels[0]!,
    next = parcels[1]!
  const t = tileFor(home)!
  assert.equal(t, tileFor(home))
  assert(immersionAt(t, 0, 0) > 0.8)
  assert.equal(immersionAt(t, 0, 7), 0)
  const ice = tileFor(home, { environment: new Map([['0,0', { waterIce: 10000 }]]) })!
  assert.equal(immersionAt(ice, 0, 0), 0)
  const floor = walkSurface(home, undefined, parcels)
  assert.equal(floor.sample(0, 0).height, 60)
  assert.equal(floor.sample(8.08, 0).height, walkSurface(next).sample(-7.92, 0).height)
  const ray = new Ray(new Vector3(0, 72, 0), new Vector3(0, -1, 0), 40)
  assert.equal(terrainHit(ray, parcels)?.distance, 12)
  ray.origin.set(1, 72, 7)
  assert.equal(terrainHit(ray, parcels)?.distance, 72 - t.sample(1, 7).height)
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const stream = parcelStream(scene)
    stream.update(parcels, { x: 1, z: 0 })
    assert.equal(stream.next(builtInTree), true)
    const channel = scene.getMeshByName('directed water')!
    assert.equal(channel.position.x, 16)
    assert(channel.getVerticesData('current')!.length > 0)
    stream.update(view(1), { x: 0, z: 1 })
    assert.equal(channel.isEnabled(), false)
    stream.update([home], { x: 1, z: 0 })
    assert(channel.isDisposed())
    assert.equal(scene.meshes.length, 0)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('surveyed slopes retain the walkable ground and markers without decorative walls', async () => {
  const { surveyedGround, tileFor } = await import('../src/engine/survey.js')
  const { Geometry } = await import('../src/engine/geometry.js')
  for (const [x, z, terrain, cornersDm] of [
    [-3, -86, 4, [1698, 1786, 1706, 1800]],
    [86, 85, 4, [2160, 2041, 2156, 2039]],
    [0, 0, 3, [1000, 1020, 1000, 1020]],
    [8, -5, 1, [980, 982, 978, 980]],
  ] as const) {
    const site = { ...plot, x, z, elevation: terrain }
    const survey = {
      halo: [],
      plots: [
        {
          x,
          z,
          terrain,
          prepared: false,
          cornersDm: [...cornersDm],
          ports: 0,
          flow: { kind: 0, levelDm: null, outlet: null },
        },
      ],
    }
    const home = { ...surroundings([site], site).parcels[0]!, survey }
    const tile = tileFor(home)!
    for (const dx of [0, 16, 32]) {
      const g = new Geometry()
      surveyedGround(g, tile, { ...home, dx }, [home])
      const expected = new Geometry()
      tile.details(expected, dx > 16)
      if (terrain !== 1 || dx <= 16) assert(expected.indices.length > 0)
      assert.equal(g.indices.length, tile.indices.length + expected.indices.length)
      assert.deepEqual(g.indices.slice(0, tile.indices.length), tile.indices)
      const start = tile.ground.length * 3
      assert.deepEqual(
        g.positions.slice(0, start),
        tile.ground.flatMap(({ position: [a, b, c] }) => [a + dx, b, c]),
      )
      if (terrain === 1) continue
      for (let i = start; i < g.positions.length; i += 3) {
        const ground = tile.sample(g.positions[i]! - dx, g.positions[i + 2]!)
        const rise = g.positions[i + 1]! - ground.height
        assert(rise >= -1e-7 && rise <= 0.12)
      }
    }
    const view = new Geometry()
    surveyedGround(view, tile, home, [home], true)
    const cover = new Geometry()
    tile.details(cover)
    assert(view.indices.length > tile.indices.length + cover.indices.length)
  }
})
