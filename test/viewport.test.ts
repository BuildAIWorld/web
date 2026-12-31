import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type GenesisSnapshot, openFrontier, worldId } from '@myaiworld/vara/game'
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

test('a shared edge across the initial map opens before the interior fills', () => {
  for (const [x, next] of [[127, 128], [-128, -129]] as const) {
    const edge = { id: worldId(x, 0), x, z: 0, mask: 15 }
    const choices = new Set(openFrontier([edge]).map((p) => worldId(p.x, p.z)))
    const visible = loadedChoices({ minX: x - 16, maxX: x + 16, minZ: -16, maxZ: 16 }, choices)
    assert.ok(visible.has(worldId(next, 0)))
    assert.ok(!visible.has(worldId(next, 1)))
    assert.ok(!visible.has(worldId(next * 2, 0)))
    assert.deepEqual(openFrontier([{ ...edge, mask: 0 }]), [])
  }
})
