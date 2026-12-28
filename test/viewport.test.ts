import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type GenesisSnapshot, worldId } from '@myaiworld/vara/game'
import {
  coverage,
  inside,
  loadedChoices,
  plotLookup,
  revealed,
  windowAt,
} from '../src/features/genesis/atlasData.js'
import { prepareTravel, surveyAllowance } from '../src/features/genesis/travel.js'

test('unloaded cells cannot extend a path or become frontier choices', async () => {
  const s = {
    viewport: { minX: -64, maxX: -1, minZ: 0, maxZ: 63 },
    plots: [],
    revealed: 99,
    cap: 100,
    surveyAvailable: 8,
    capabilities: { explore: true },
    position: { id: worldId(-1, 0) },
  } as unknown as GenesisSnapshot
  assert.equal(revealed(s), 99)
  assert.equal(surveyAllowance(s), 1)
  const bounds = coverage(s)
  assert.equal(inside(bounds, { x: 0, z: 0 }), false)
  const choices = new Set([worldId(-2, 0), worldId(0, 0)])
  assert.deepEqual([...loadedChoices(bounds, choices)], [worldId(-2, 0)])
  await assert.rejects(prepareTravel({} as never, s, [worldId(0, 0)]), /OUTSIDE_VIEWPORT/)
  assert.deepEqual(windowAt(-0.5, 800000, 5000), { x: -1, z: 524287, radius: 128 })
})

test('game addresses are resolved only through the installed SDK', () => {
  const grid = plotLookup({
    plotGrid: {
      plotCode: () => '00000000',
      plotPoint(code: string) {
        if (code !== '00000000') throw Error()
        return { x: -524288, z: -524288 }
      },
    },
  })
  assert.equal(grid.find('bad'), undefined)
  assert.equal(grid.find('00000000'), worldId(-524288, -524288))
})
