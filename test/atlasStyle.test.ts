import { test } from 'node:test'
import assert from 'node:assert/strict'
import { worldId, type GenesisClient } from '@myaiworld/vara/game'
import { projection } from '../src/features/genesis/atlasProjection.js'
import { atlasSurfaces } from '../src/features/genesis/atlasSurfaces.js'
import { styles, preferredStyle, rememberStyle } from '../src/features/genesis/atlasStyle.js'
import type { Plot } from '../src/features/genesis/atlasData.js'

test('projected shared edges, visible faces and picks agree across signed sectors and zoom levels', () => {
  const vertex = (u: number, v: number) => (u < -65 ? undefined : v % 2 ? 5000 : -5000)
  for (const mode of styles)
    for (const zoom of [2, 9, 12, 17, 32, 72, 96]) {
      const view = projection(
        { x: -64.2, z: -0.8, width: 390, height: 844, zoom },
        mode === 'relief',
        vertex,
        220,
      )
      for (let x = -67; x <= -61; x++)
        for (let z = -4; z <= 2; z++) {
          const row = view.rows(x, z)
          assert.ok(row[2] > row[0] && row[3] > row[1])
          for (const i of [0, 1, 2, 3]) {
            const point = view.project(x + (i % 2), z + (i >> 1))
            assert.ok(Math.abs(point.z - view.base(x, z) - row[i]! * zoom) < 1e-7)
          }
          for (const offset of [0.001, 0.3, 0.5, 0.79, 0.999]) {
            const u = x + offset,
              v = z + 1 - offset
            const point = view.project(u, v)
            const hit = view.world(point.x, point.z)
            assert.ok(Math.abs(hit.x - u) < 1e-8 && Math.abs(hit.z - v) < 1e-8)
            assert.equal(worldId(Math.floor(hit.x), Math.floor(hit.z)), worldId(x, z))
          }
        }
    }
})

const tiles = new Map<number, Plot>()
for (let x = -8; x <= 8; x++) {
  const id = worldId(x, -2)
  tiles.set(id, { id, x, z: -2, elevation: 4 } as Plot)
}
const view = { x: 0.5, z: -1.5, dx: 5, dz: 1 }
const heights = { terrain: 4, heightDm: 150, cornersDm: [100, 200, 100, 200] }
const settled = () => new Promise((resolve) => setImmediate(resolve))

test('visible surfaces load nearest first, merge repeated reads and keep gaps unknown', async () => {
  const ids: number[] = []
  let active = 0,
    peak = 0
  const client = {
    surface: async (_: string, id: number) => {
      ids.push(id)
      peak = Math.max(peak, ++active)
      await Promise.resolve()
      active--
      if (id === worldId(-5, -2)) throw Error('missing')
      return heights
    },
  } as unknown as GenesisClient
  const data = atlasSurfaces(() => {})
  data.reset(client)
  data.read('a', tiles, view, false)
  assert.equal(ids.length, 0)
  data.read('a', tiles, view, true)
  await settled()
  assert.equal(ids[0], worldId(0, -2))
  assert.equal(ids.length, 11)
  assert.equal(peak, 4)
  assert.equal(data.datum(), 150)
  assert.equal(data.vertex(-5, -2), undefined)
  assert.equal(data.get(worldId(-5, -2)), undefined)
  assert.equal(data.get(worldId(6, -2)), undefined)
  for (const _ of styles) data.read('b', tiles, { ...view, dx: 4 }, true)
  await settled()
  assert.equal(ids.length, 11)
})

test('switching world discards late vertices even when IDs are reused', async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const delayed = {
    surface: async () => {
      await gate
      return heights
    },
  } as unknown as GenesisClient
  const next = {
    surface: async () => ({ ...heights, heightDm: 900, cornersDm: [900, 900, 900, 900] }),
  } as unknown as GenesisClient
  const data = atlasSurfaces(() => {})
  data.reset(delayed)
  data.read('a', tiles, view, true)
  data.reset(next)
  data.read('b', tiles, { ...view, dx: 0.2 }, true)
  release()
  await settled()
  assert.equal(data.vertex(0, -2), 900)
  assert.equal(data.vertex(-2, -2), undefined)
  data.reset()
  assert.equal(data.vertex(0, -2), undefined)
})

test('map style works without browser storage', () => {
  assert.equal(preferredStyle(), 'natural')
  for (const style of styles) {
    rememberStyle(style)
    assert.equal(preferredStyle(), style)
  }
})
