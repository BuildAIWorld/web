import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseBlueprint } from '@myaiworld/game-core'
import { cottage } from '../../assets/system/buildings/house.js'
import { drawStructure } from '../src/engine/structure.js'

test('official appearance resolves from a blueprint without UI, wallet, storage or a GPU', () => {
  const rows: unknown[][] = []
  const text = JSON.stringify(cottage)
  const plan = parseBlueprint(text)
  drawStructure(
    {
      tier(...args) {
        rows.push(args)
      },
    },
    plan,
    1,
    2,
    3,
  )
  assert.equal(rows.length, 7)
  assert.deepEqual(rows[0]!.slice(0, 7), [1, 2, 3, 0.68, 0.49, 0.68, '#fff0ca'])
  assert.equal(JSON.stringify(plan), text)
  assert.throws(() => parseBlueprint(JSON.stringify({ ...plan, script: 'bad' })))
  assert.throws(() => parseBlueprint(text.replace('core:oak', 'https://example.org')))
  assert.throws(() => parseBlueprint(text.replace('680', '-1')))
})
