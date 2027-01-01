import { test } from 'node:test'
import assert from 'node:assert/strict'
import { builtInTree, type SurveyPlot } from '@myaiworld/assets/models.js'
import { worldId, type GenesisClient } from '@myaiworld/vara/game'
import { district, districtKey, type District } from '../src/engine/atlasDistrict.js'
import { readRelief, reliefWindow } from '../src/features/genesis/reliefSurface.js'
import { blockReads } from '../src/features/genesis/blockReads.js'
import { deposits } from '../src/engine/parcelLayout.js'

function row(x: number, z: number, elevation: number): District['tiles'][number] {
  return {
    x,
    z,
    tenure: 'public',
    plot: {
      x: 85 + x,
      z,
      id: worldId(85 + x, z),
      elevation,
      prepared: false,
      wood: 0,
      ore: 0,
      initial: [0, 0],
    },
  }
}

// Local DEV, centered at (85, 0). Resources are tested separately.
function hills() {
  const grid = [
    [363, 382, 384, 370],
    [386, 406, 407, 393],
    [389, 411, 417, 395],
    [370, 396, 396, 373],
  ]
  const tiles = [4, 3, 3, 3, 1, 3, 4, 3, 4].map((e, i) =>
    row((i % 3) - 1, Math.floor(i / 3) - 1, e),
  )
  const survey: SurveyPlot[] = tiles.map(({ x, z, plot }) => ({
    x: plot.x,
    z: plot.z,
    prepared: false,
    terrain: plot.elevation,
    cornersDm: grid.slice(z + 1, z + 3).flatMap((line) => line.slice(x + 1, x + 3)),
    ports: 0,
    flow: { kind: 0, levelDm: null, outlet: null },
  }))
  return { tiles, survey }
}

test('nine surveyed plots share heights in metres and have no internal skirts or classified peaks', () => {
  const input = hills()
  const { g, pin } = district(input, builtInTree)
  const datum = (406 + 407 + 411 + 417) / 40
  const heights = new Map<string, number>()
  let highest = -Infinity
  for (let i = 0; i < g.positions.length; i += 3) {
    const x = g.positions[i]!,
      y = g.positions[i + 1]!,
      z = g.positions[i + 2]!
    highest = Math.max(highest, y)
    if (y < 36.3 - datum - 1e-6) assert.equal(Math.max(Math.abs(x), Math.abs(z)), 24)
    if (Math.max(Math.abs(x), Math.abs(z)) === 24 || !Number.isInteger(x) || !Number.isInteger(z))
      continue
    const key = [x, z].join()
    const other = heights.get(key)
    if (other !== undefined) {
      if (Math.abs(other - y) < 1e-6) continue
      // The gold outline is the only layer above the joined ground.
      assert.equal(Math.max(Math.abs(x), Math.abs(z)), 8)
      assert(Math.abs(Math.abs(other - y) - 0.08) < 1e-6)
      if (other < y) continue
    }
    heights.set(key, y)
  }
  assert.equal(heights.size, 47 * 47)
  assert(Math.abs(heights.get('0,0')! + datum - 41.025) < 1e-6)
  assert(Math.abs((pin - 0.11) * 16 - heights.get('0,0')!) < 1e-6)
  assert(Math.abs(highest + datum - 41.78) < 1e-6)
  const plain = input.survey.map((p) => ({ ...p, terrain: 1 }))
  const same = district({ ...input, survey: plain }, builtInTree)
  assert.deepEqual(same.g.positions, g.positions)
  assert.deepEqual(same.g.colors, g.colors)
})

test('river ports join downhill, the marker floats on the water and banks remain dry', () => {
  const tiles = [row(0, -1, -2), row(0, 0, -2)]
  const survey = tiles.map(({ plot }, i) => ({
    x: plot.x,
    z: plot.z,
    terrain: -2,
    prepared: false,
    ports: i ? 12 : 8,
    cornersDm: [600, 600, 610, 610].map((h) => h + i * 10),
    flow: { kind: 6, levelDm: 600 - i * 2, outlet: { side: 3, levelDm: 599 - i * 2 } },
  }))
  const { water, pin } = district({ tiles, survey }, builtInTree)
  const [north, south] = water.map(({ tile }) => tile)
  assert.equal(water[0]!.p.dz, -16)
  assert.equal(north!.sample(0, 8).water, south!.sample(0, -8).water)
  assert(north!.sample(0, 0).water! > south!.sample(0, 0).water!)
  assert(south!.sample(0, 0).vz > 0)
  assert.equal(south!.sample(7, 0).water, null)
  assert.equal(pin, south!.sample(0, 0).water! / 16 + 0.11)
  const visible = tiles.slice(1)
  const missing = district({ tiles: visible, survey: survey.slice(1) }, builtInTree)
  assert.equal(missing.water.length, 0)
  assert.equal(missing.pin, 0.11)
  const rows = reliefWindow(visible, new Map(tiles.map(({ plot }) => [plot.id, plot])))
  assert.deepEqual(
    rows.map(({ plot }) => plot.z),
    [0, -1],
  )
  const partial = district({ tiles: visible, survey: [survey[1]!, survey[0]!] }, builtInTree)
  assert.equal(partial.water.length, 1)
  assert.equal(partial.pin, pin)
  assert.equal(partial.radius, Math.SQRT1_2)
})

test('only remaining deposits appear on the slope and the flat fallback cannot acquire peaks', () => {
  const tile = row(0, 0, 4)
  tile.plot.initial = [1, 1]
  const input = {
    tiles: [tile],
    survey: [{ ...hills().survey[4]!, terrain: 4, cornersDm: [0, 80, 0, 80] }],
  }
  const bare = district(input, builtInTree)
  const key = districtKey(input)
  tile.plot.ore = 1
  const ore = district(input, builtInTree)
  assert.notEqual(districtKey(input), key)
  const node = deposits(tile.plot).find((n) => n.kind === 'ore')!
  const [x, y, z] = ore.g.positions.slice(bare.g.positions.length, bare.g.positions.length + 3)
  assert(Math.abs(y! - x! / 2 - 0.022) < 1e-6)
  assert(Math.abs(z! - node.z) < 1)
  tile.plot.wood = 1
  assert(district(input, builtInTree).g.positions.length > ore.g.positions.length)
  tile.plot.prepared = true
  assert.equal(district(input, builtInTree).g.positions.length, bare.g.positions.length)
  const flat = { tiles: [tile] }
  assert.notEqual(districtKey(flat), districtKey(input))
  assert.equal(
    Math.max(...district(flat, builtInTree).g.positions.filter((_, i) => i % 3 === 1)),
    0.08,
  )
})

test('relief reads one head in bounded batches, retries missing rows and scopes its cache by world', async () => {
  const { tiles, survey } = hills()
  const heads: string[] = []
  let running = 0,
    peak = 0
  const client = {
    async surface(at: string, id: number) {
      heads.push(at)
      peak = Math.max(peak, ++running)
      await Promise.resolve()
      running--
      if (at === 'first' && id === tiles[0]!.plot.id) throw Error('offline')
      return survey.find((p) => worldId(p.x, p.z) === id)
    },
  } as unknown as GenesisClient
  const read = (at: string, world: string) => {
    const s = { at, protocol: { terrain: 8, world: `dev/${world}` } as const }
    return readRelief({ client, s }, tiles, new AbortController().signal)
  }
  await assert.rejects(read('first', 'A'), /offline/)
  assert.deepEqual(await read('second', 'A'), survey)
  assert.equal(peak, 4)
  assert.deepEqual(heads, [...Array(4).fill('first'), ...Array(6).fill('second')])
  await read('third', 'A')
  assert.equal(heads.length, 10)
  await read('fourth', 'B')
  assert.equal(heads.length, 19)
})

test('switching selection discards an in-flight relief and stops additional batches', async () => {
  const { tiles, survey } = hills()
  let reads = 0
  const client = { surface: async () => survey[reads++] } as unknown as GenesisClient
  const queue = blockReads<SurveyPlot[]>()
  let applied = false
  const pending = queue.push(1, {
    load: (signal) => readRelief({ client, s: { at: '0xa' } }, tiles, signal),
    apply: () => {
      applied = true
    },
    fail: () => {
      applied = true
    },
  })
  queue.stop()
  await pending
  assert.equal(applied, false)
  assert.equal(reads, 4)
})
