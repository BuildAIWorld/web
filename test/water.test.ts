import { sample as officialSample } from '@myaiworld/assets/node'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { waterCollection } from '@myaiworld/assets/schemas/collection.mjs'
import {
  waterModel,
  waterPurpose,
  waterCapability,
  type Environment,
} from '@myaiworld/assets/schemas/landscape.mjs'
import {
  waterAt,
  waterPaint,
  landscape,
  groundY,
  model,
  parcel,
  drawTile,
  type Landscape,
} from '@myaiworld/assets/models.js'
import { landscape as island } from '@myaiworld/assets/islands.js'
import { Geometry } from '../src/engine/geometry.js'
import { watchScene } from '../src/app/sceneTrees.js'
import { loadWater } from '../src/app/sceneLandscape.js'
import {
  setSceneEnvironment,
  observeEnvironment,
  sceneEnvironment,
} from '../src/app/sceneEnvironment.js'
import { replacement } from '../src/app/sceneResources.js'

const styles = ['default', 'river', 'lake', 'sea', 'ocean']
const water = new Map(
  styles.map((id) => [id, waterModel(readFileSync(officialSample('terrain', id)))]),
)
const plot = {
  id: 1,
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  wood: 0,
  ore: 0,
  elevation: -1,
  prepared: false,
  private: true,
  joined: false,
}
const encode = (value: unknown) => Buffer.from(JSON.stringify(value))
function entry(id: string, body: unknown) {
  const data = encode(body)
  return { id, sha256: createHash('sha256').update(data).digest('hex'), length: data.length }
}
const base = entry('default', water.get('default')),
  river = entry('river', water.get('river'))
const catalog = (revision: number, ...entries: (typeof base)[]) => ({
  format: 'catalog/2',
  purpose: waterPurpose,
  capability: waterCapability,
  revision,
  entries,
})
function view(state: Environment = {}): Landscape {
  return { water, environment: new Map([['0,0', state]]) }
}

test('water styles require the default, bounded geometry and complete RGB groups', () => {
  const rows = Array.from({ length: 15 }, (_, i) => ({ ...river, id: 'wave-' + i }))
  assert.equal(waterCollection(encode(catalog(1, ...rows, base))).entries.length, 16)
  for (const group of [
    catalog(1, river),
    catalog(1, base, base),
    catalog(1, base, ...rows, river),
    catalog(1, base, { ...river, length: 4097 }),
    { ...catalog(1, base), purpose: 'official/vara/landscape' },
  ])
    assert.throws(() => waterCollection(encode(group)))
  const sample = water.get('sea')!
  for (const patch of [
    { pattern: 'custom' },
    { length: 1301 },
    { length: 599 },
    { density: 13 },
    { density: 4.5 },
    { density: 3 },
    { x: 0 },
    { script: 'run' },
    { url: 'https://invalid.example/' },
    { snow: ['#000', '#ffffff'] },
    { ice: [...sample.ice, '#123456'] },
    { palette: { ...sample.palette, wet: sample.palette.base } },
    { palette: { base: sample.ice } },
    { palette: { winter: sample.palette.base } },
    { palette: { ...sample.palette, summer: ['#000'] } },
  ])
    assert.throws(() => waterModel(encode({ ...sample, ...patch })))
  assert.throws(() => waterModel(Buffer.alloc(4097)))
  assert.throws(() =>
    waterModel(Buffer.from(encode(sample).toString().replace('{', '{"length":600,'))),
  )
})

test('only published water cells take styles and ice, never inferred from depth, season or adjacent cells', () => {
  for (const elevation of [0, -1, -2, -3]) {
    const p = { ...plot, elevation }
    assert.equal(waterAt(view({ waterStyle: 'lost' }), p)?.model, water.get('default'))
    assert.equal(waterAt(view({ waterStyle: 'river' }), p)?.model, water.get('river'))
    assert.equal(waterAt(view({ waterStyle: 'lake' }), { ...p, x: 1 })?.model, water.get('default'))
  }
  for (const elevation of [-4, -1.5, 1, 2, 3, 4])
    assert.equal(waterAt(view(), { ...plot, elevation }), undefined)
  assert.equal(waterAt(undefined, plot), undefined)
  assert.equal(
    waterAt(view({ season: 'spring' }), plot)?.colors,
    water.get('default')!.palette.base,
  )
  const winter = waterAt(
    view({ season: 'winter', iceSnow: 10000, canopySnow: true, groundSnow: true, slopeSnow: true }),
    plot,
  )!
  assert.equal(winter.colors, water.get('default')!.palette.winter)
  assert.equal(winter.ice, 0)
  assert.equal(winter.snow, 0)
  for (const [waterIce, expected] of [
    [0, 0],
    [999, 0],
    [1000, 0.7],
    [10000, 0.7],
  ] as const) {
    assert.equal(waterAt(view({ waterIce, iceSnow: 7000 }), plot)?.snow, expected)
  }
})

function paint(style?: Landscape, p = plot, width = 32) {
  const colors: string[] = []
  const ctx = new Proxy(
    {},
    {
      get: () => () => {},
      set: (_, key, value) => {
        if (key === 'fillStyle') colors.push(value)
        return true
      },
    },
  ) as CanvasRenderingContext2D
  drawTile(ctx, p, 0, 0, width, true, undefined, style)
  return colors
}
function draw(style?: Landscape, p = plot) {
  const close = new Geometry(),
    far = new Geometry(),
    chart = new Geometry()
  landscape(close, p, [p], style)
  const preview = model(new Geometry(), [{ x: 4, z: -5, plot: p }], undefined, style)
  const heights = island(far, { region: 'wilderness', plots: [p], explored: [p] }, () => {}, style)
  parcel(
    chart,
    9,
    -4,
    p.elevation <= 0 ? 0.025 : 0.319,
    0,
    1,
    true,
    0,
    0,
    false,
    true,
    false,
    undefined,
    p,
    style,
  )
  return { parts: [close, preview, far, chart], heights, colors: paint(style, p) }
}
test('all water views thaw to the local season and preserve original heights, land and ownership', () => {
  const base = { waterStyle: 'river', season: 'autumn' } as const
  const open = draw(view(base)),
    partial = draw(view({ ...base, waterIce: 5000 })),
    snow = draw(view({ ...base, waterIce: 5000, iceSnow: 8500 }))
  const melted = draw(view({ ...base, iceSnow: 8500 }))
  const solid = view({ ...base, waterIce: 10000, iceSnow: 10000 })
  const frozen = draw(solid)
  const fallback = draw()
  assert.equal(groundY(plot), -0.36)
  assert.deepEqual(frozen.heights, fallback.heights)
  open.parts.forEach((g, i) => {
    assert.notDeepEqual(g.colors, partial.parts[i]!.colors)
    assert.notDeepEqual(partial.parts[i]!.colors, snow.parts[i]!.colors)
    assert.deepEqual(g.colors, melted.parts[i]!.colors)
    assert.deepEqual(g.positions, melted.parts[i]!.positions)
    assert.ok(frozen.parts[i]!.positions.every(Number.isFinite))
  })
  assert.deepEqual(open.colors, melted.colors)
  assert.notDeepEqual(partial.colors, snow.colors)
  assert.equal(frozen.colors.at(-1), '#ffe6b3')
  assert.equal(paint(solid, plot, 16)[0], water.get('river')!.snow[1])
  assert.ok(!paint(solid).includes(water.get('river')!.palette.autumn![4]))
  for (const elevation of [1, 3]) {
    const p = { ...plot, elevation },
      a = draw(undefined, p),
      b = draw(solid, p)
    assert.deepEqual(a.colors, b.colors)
    a.parts.forEach((g, i) => {
      assert.deepEqual(g.positions, b.parts[i]!.positions)
      assert.deepEqual(g.colors, b.parts[i]!.colors)
    })
  }
  const simple = new Geometry(),
    expected = new Geometry()
  parcel(simple, 9, -4, 0.025, 0, 0, true, 0, 0, false, false, false, undefined, plot, solid)
  expected.box(9, 0, -4, 1, 0.025, 1, water.get('river')!.snow[1])
  assert.deepEqual(simple.colors, expected.colors)
})

test('snow stays within the same frozen polygons at the threshold and across original coordinates', () => {
  const { snow, ice } = water.get('default')!
  for (const waterIce of [999, 1000, 2800, 9999, 10000])
    for (let x = -4; x <= 4; x++) {
      const p = { ...plot, x }
      const g = new Geometry()
      // Boundary stakes and the fog skirt deliberately straddle the parcel edge.
      g.box = () => {}
      let plate: number[][] = []
      let covered = 0
      g.face = (vertices, color) => {
        for (const [u, , v] of vertices) assert.ok(Math.abs(u) <= 8 && Math.abs(v) <= 8)
        if (ice.includes(color) && vertices[0]![1] === groundY(p) + 0.004) plate = vertices
        if (color !== snow[1]) return
        covered++
        assert.equal(plate.length, vertices.length)
        for (const [u, , v] of vertices) {
          for (let j = 0; j < plate.length; j++) {
            const a = plate[j]!,
              b = plate[(j + 1) % plate.length]!
            assert.ok((b[0]! - a[0]!) * (v - a[2]!) - (b[2]! - a[2]!) * (u - a[0]!) >= -1e-7)
          }
        }
      }
      landscape(g, p, [p], {
        water,
        environment: new Map([[x + ',0', { waterIce, iceSnow: 10000 }]]),
      })
      assert.equal(covered, waterIce < 1000 ? 0 : Math.ceil((waterIce / 10000) * 25))
    }
})

test('public water snapshots copy values, reject unsafe IDs and invalid amounts, and roll back together', (t) => {
  const rows = [{ x: 0, z: 0, waterStyle: 'sea', waterIce: 1000, iceSnow: 123 }]
  let calls = 0,
    shown = 0,
    fail = false
  t.after(
    observeEnvironment((next) => {
      calls++
      return replacement(shown, next.get('0,0')?.waterIce ?? 0, (value) => {
        shown = value
      })
    }),
  )
  t.after(
    observeEnvironment(() =>
      replacement(false, true, (active) => {
        if (active && fail) throw Error('water paint')
      }),
    ),
  )
  setSceneEnvironment(rows)
  setSceneEnvironment(rows)
  assert.equal(calls, 1)
  rows[0]!.waterIce = 9000
  assert.equal(sceneEnvironment().get('0,0')?.waterIce, 1000)
  for (const patch of [
    { waterStyle: '../sea' },
    { waterStyle: '' },
    { waterStyle: 'a'.repeat(49) },
    { waterIce: -1 },
    { waterIce: 10001 },
    { waterIce: 0.1 },
    { iceSnow: NaN },
    { iceSnow: 10001 },
  ]) {
    assert.throws(() => setSceneEnvironment([{ x: 0, z: 0, ...patch }]))
  }
  fail = true
  assert.throws(() => setSceneEnvironment(rows), /water paint/)
  assert.equal(shown, 1000)
  assert.equal(sceneEnvironment().get('0,0')?.waterIce, 1000)
})

test('water cache rejects stale and mislabeled groups and downloads only changed bodies', async (t) => {
  const data = new Map<string, string>()
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  }
  const contents = new Map([
    [base.sha256, water.get('default')],
    [river.sha256, water.get('river')],
  ])
  let index = catalog(1, base, river),
    downloads = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/water.json')) return Response.json(index)
    downloads++
    return Response.json(contents.get(url.split('/').at(-1)!))
  })
  const load = () => loadWater(new AbortController().signal, store)
  const first = await load()
  assert.equal(downloads, 2)
  index = catalog(2, river, base)
  assert.equal((await load()).digest, first.digest)
  assert.equal(downloads, 2)
  index = catalog(3, base)
  assert.equal(waterAt((await load()).style, plot)?.model.pattern, 'ripple')
  assert.equal(downloads, 2)
  index = catalog(2, river, base)
  await assert.rejects(load(), /Stale/)
  index = catalog(4, base, river)
  contents.set(river.sha256, water.get('sea'))
  await assert.rejects(load(), /mismatch/)
  contents.set(river.sha256, water.get('river'))
  assert.equal((await load()).style.water?.size, 2)
})

test('an offline view receives existing and later ice snapshots before any catalog', (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() })
  const stops: (() => void)[] = []
  t.after(() => {
    for (const stop of stops) stop()
    if (prior) Object.defineProperty(globalThis, 'window', prior)
    else Reflect.deleteProperty(globalThis, 'window')
    setSceneEnvironment([])
  })
  const history: number[] = []
  function attach() {
    const canvas = { dataset: {} } as HTMLCanvasElement
    stops.push(
      watchScene(canvas, (_, land) => {
        assert.equal(land?.water, undefined)
        const style = waterPaint(land, plot)!
        return replacement(0, style.ice, (ice) => history.push(ice))
      }),
    )
  }
  setSceneEnvironment([{ x: 0, z: 0, waterStyle: 'river', waterIce: 5000 }])
  attach()
  assert.deepEqual(history, [0.5])
  setSceneEnvironment([{ x: 0, z: 0, waterStyle: 'river', waterIce: 10000 }])
  attach()
  assert.deepEqual(history, [0.5, 1, 1])
  setSceneEnvironment([])
  assert.deepEqual(history, [0.5, 1, 1, 0, 0])
})
