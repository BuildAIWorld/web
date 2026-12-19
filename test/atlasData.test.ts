import test from 'node:test'
import assert from 'node:assert/strict'
import { cell, sample } from '../src/features/genesis/atlasData.js'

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
