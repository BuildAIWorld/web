import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openFrontier, worldId } from '@myaiworld/vara/game'
import { key, wildernessFrontier } from '@myaiworld/game-core'
import { expeditionLayout } from '../src/engine/expeditionLayout.js'

const origins = [
  { x: -73, z: -38 },
  { x: 52, z: -65 },
  { x: -20, z: 60 },
]
const cells = origins.flatMap((p) =>
  Array.from({ length: 9 }, (_, i) => ({ x: p.x + (i % 3) - 1, z: p.z + Math.floor(i / 3) - 1 })),
)
test('overview keeps absolute coordinates; floating picks reverse to the same plots and frontier', () => {
  const frontier = wildernessFrontier(cells, 256)
  for (const full of [true, false]) {
    const { source, position, groups } = expeditionLayout(cells, frontier, origins.map(key), full)
    assert.equal(groups, 3)
    assert.equal(source.size, 63)
    for (const p of [...cells, ...frontier]) {
      const q = position.get(key(p))!
      assert.equal(source.get(key(q)), key(p))
      if (full) assert.deepEqual(q, p)
    }
  }
})
test('after centres meet, packing preserves shared edges and never duplicates a frontier', () => {
  const plots = [
    { x: 10, z: 0 },
    { x: 12, z: 0 },
  ]
  const { source, position, groups } = expeditionLayout(
    plots,
    wildernessFrontier(plots, 256),
    plots.map(key),
    false,
  )
  assert.equal(groups, 1)
  assert.equal(source.size, 9)
  assert.equal(position.get('12,0')!.x - position.get('10,0')!.x, 2)
})

test('nine origins keep all shared-edge choices and pack into three columns', () => {
  const centers = Array.from({ length: 9 }, (_, i) => ({
    x: -85 + 85 * (i % 3),
    z: -85 + 85 * Math.floor(i / 3),
  }))
  const plots = centers.flatMap(({ x, z }) =>
    Array.from({ length: 9 }, (_, i) => ({ x: x + (i % 3) - 1, z: z + Math.floor(i / 3) - 1 })),
  )
  const frontier = openFrontier(plots.map(({ x, z }) => ({ x, z, id: worldId(x, z), mask: 15 })))
  const { position, source, groups } = expeditionLayout(plots, frontier, centers.map(key), false)
  assert.equal(groups, 9)
  assert.equal(source.size, 81 + 108)
  for (const { x, z } of frontier)
    assert.ok(plots.some((p) => Math.abs(x - p.x) + Math.abs(z - p.z) === 1))
  assert.equal(new Set(centers.map((p) => position.get(key(p))!.x)).size, 3)
  assert.equal(new Set(centers.map((p) => position.get(key(p))!.z)).size, 3)
  for (const p of [...plots, ...frontier])
    assert.equal(source.get(key(position.get(key(p))!)), key(p))
})
