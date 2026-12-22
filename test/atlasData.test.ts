import test from 'node:test'
import assert from 'node:assert/strict'
import { cell, residentMarkers, sample } from '../src/features/genesis/atlasData.js'

test('relief samples only revealed cells, including across the genesis seam', () => {
  const plots = new Map<number, { x: number; z: number }>()
  const origin = cell(127, 127)!
  for (let z = 123; z <= 131; z++) for (let x = 123; x <= 131; x++) plots.set(cell(x, z)!, { x, z })
  const area = sample(plots, origin)
  assert.equal(area.length, 69)
  assert.ok(area.some((t) => t.plot.x === 128 && t.plot.z === 128))
  assert.ok(area.every((t) => t.x * t.x + t.z * t.z <= 20))
  plots.delete(cell(128, 128)!)
  assert.equal(sample(plots, origin).length, 68)
  plots.delete(origin)
  assert.deepEqual(sample(plots, origin), [])
})
test('relief cannot cross a coordinate wrap or infer missing cells', () => {
  const corner = cell(-524288, 0)!
  const plots = new Map([[corner, { x: -524288, z: 0 }]])
  assert.equal(sample(plots, corner).length, 1)
  assert.equal(cell(-524289, 0), undefined)
  assert.equal(cell(524288, 0), undefined)
})

test('single and shared plots include the local resident exactly once', () => {
  const other = { x: 35, z: 0, self: false }
  const me = { x: 0, z: 0, self: true }
  assert.deepEqual(residentMarkers([other, me, { ...me, self: false }], 48), [
    { ...other, count: 1, grouped: false },
    { ...me, count: 2, grouped: false },
  ])
})

test('crowded neighbors combine without moving the local anchor or losing residents', () => {
  const me = { x: 63, z: 23, self: true }
  const other = { x: 74, z: 25, self: false }
  const far = { x: 140, z: 25, self: false }
  const points = [other, me, other, far]
  assert.deepEqual(residentMarkers(points, 11), [
    { ...me, count: 3, grouped: true },
    { ...far, count: 1, grouped: false },
  ])
  const enlarged = points.map(({ x, z, self }) => ({ x: x * 4, z: z * 4, self }))
  assert.equal(residentMarkers(enlarged, 44).length, 3)
  assert.deepEqual(residentMarkers([], 1), [])
})

test('adjacent single residents stay separate at normal scale and group at a distance', () => {
  const pair = (zoom: number) => residentMarkers([
    { x: 0, z: 0, self: false },
    { x: zoom, z: 0, self: false },
  ], zoom)
  assert.equal(pair(32).length, 2)
  assert.deepEqual(pair(17), [{ x: 0, z: 0, self: false, count: 2, grouped: true }])
})
