import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deposits, reconcile } from '../src/engine/parcelLayout.js'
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
