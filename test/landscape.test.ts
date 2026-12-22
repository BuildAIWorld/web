import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { landscape as island } from '@myaiworld/assets/islands.js'
import { mountainCollection, landscapeCollection } from '@myaiworld/assets/schemas/collection.mjs'
import {
  mountainModel,
  mountainCapability,
  mountainPurpose,
  landscapePart,
  landscapeCapability,
  landscapePurpose,
  type Ground,
  type Rock,
  type Environment,
} from '@myaiworld/assets/schemas/landscape.mjs'
import {
  type Landscape,
  mountainAt,
  groundAt,
  rockAt,
  landscape,
  deposit,
  model,
  parcel,
  drawTile,
  drawResources,
} from '@myaiworld/assets/models.js'
import { loadLandscape, loadMountains } from '../src/app/sceneLandscape.js'
import {
  setSceneEnvironment,
  sceneEnvironment,
  observeEnvironment,
} from '../src/app/sceneEnvironment.js'
import { replacement } from '../src/app/sceneResources.js'
import { Geometry } from '../src/engine/geometry.js'
import { deposits, reconcile } from '../src/engine/parcelLayout.js'
import type { Parcel } from '../src/app/sceneParcel.js'

const encode = (value: unknown) => Buffer.from(JSON.stringify(value))
const sample = (id: string) =>
  landscapePart(
    readFileSync(
      new URL(
        '../node_modules/@myaiworld/assets/system/' + (id === 'ground' ? 'terrain' : 'resources') + '/' + id + '.json',
        import.meta.url,
      ),
    ),
    id,
  )
const ground = sample('ground') as Ground,
  slate = sample('slate') as Rock,
  ochre = sample('ochre') as Rock
const plot: Parcel = {
  id: 1,
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  prepared: false,
  joined: true,
  elevation: 1,
  wood: 0,
  ore: 2,
  initial: [0, 2],
}
function style(state: Environment = {}, rock = slate): Landscape {
  return { ground, rocks: [{ id: 'rock', model: rock }], environment: new Map([['0,0', state]]) }
}
function entry(id: string, data: unknown) {
  const bytes = encode(data)
  return { id, length: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
}
const base = entry('ground', ground),
  rock = entry('slate', slate),
  other = entry('ochre', ochre)
const catalog = (revision: number, ...entries: (typeof base)[]) => ({
  format: 'catalog/2',
  capability: landscapeCapability,
  purpose: landscapePurpose,
  revision,
  entries,
})

test('landscape requires bounded role-specific data and one ground with separate ore IDs', () => {
  const parse = (...entries: (typeof base)[]) => landscapeCollection(encode(catalog(1, ...entries)))
  assert.equal(parse(rock, base, other).entries.length, 3)
  for (const entries of [
    [base],
    [rock],
    [base, base, rock],
    [base, { ...base, id: 'fake' }],
    [base, rock, rock],
    [base, { ...rock, length: 4097 }],
    [base, ...Array.from({ length: 16 }, (_, i) => ({ ...rock, id: 'ore' + i }))],
  ])
    assert.throws(() => parse(...entries))
  assert.throws(() => landscapePart(encode(ground), 'slate'))
  assert.throws(() => landscapePart(encode(slate), 'ground'))
  for (const fields of [
    { height: 1251 },
    { width: 749 },
    { crystal: -1 },
    { facets: 5.1 },
    { facets: 9 },
    { ore: 5 },
    { x: 0 },
    { script: 'run' },
    { colors: [...slate.colors, '#abcdef'] },
  ])
    assert.throws(() => landscapePart(encode({ ...slate, ...fields }), 'rock'))
  for (const fields of [
    { grassHeight: 1501 },
    { grassHeight: 0 },
    { grass: ground.soil },
    { sand: { base: ['#ffffff', '#abc', 'url(x)'] } },
    { soil: { ...ground.soil, extra: [] } },
  ])
    assert.throws(() => landscapePart(encode({ ...ground, ...fields }), 'ground'))
  assert.throws(() => landscapePart(Buffer.alloc(4097), 'ground'))
})

test('ground resolves per original plain without inferring sand or connecting canopy snow', () => {
  const color = (state: Environment) => groundAt(style(state), plot)?.colors
  assert.notDeepEqual(color({ frost: true }), ground.grass.base)
  assert.equal(color({ frost: true, groundSnow: true }), ground.grass.snow)
  assert.equal(color({ canopySnow: true }), ground.grass.base)
  assert.equal(color({ season: 'autumn' }), ground.grass.autumn)
  assert.equal(color({ season: 'autumn', wet: true }), ground.grass.wet)
  assert.equal(color({ season: 'autumn', wet: true, groundSnow: true }), ground.grass.snow)
  assert.equal(color({ surface: 'sand', season: 'spring' }), ground.sand.base)
  const sand = style({ surface: 'sand' })
  assert.equal(groundAt(sand, { ...plot, prepared: true })?.colors, ground.soil.base)
  assert.equal(groundAt(sand, { ...plot, x: 1, elevation: 2 })?.colors, ground.grass.base)
  for (const elevation of [-1, 0, 3, 4]) {
    const p = { ...plot, elevation }
    assert.equal(groundAt(sand, p), undefined)
    const a = new Geometry(),
      b = new Geometry()
    landscape(a, p, [p])
    landscape(b, p, [p], sand)
    assert.deepEqual(b.colors, a.colors)
    assert.deepEqual(b.positions, a.positions)
  }
  const partial = {
    ...style({ season: 'autumn', wet: true, groundSnow: true }),
    ground: { ...ground, grass: { base: ground.grass.base, autumn: ground.grass.autumn } },
  }
  assert.equal(groundAt(partial, plot)?.colors, ground.grass.autumn)
})

function paint(land?: Landscape, p = plot, size = 17) {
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
  drawTile(ctx, p, 0, 0, size, false, undefined, land)
  return colors
}
test('ore is a stock symbol only at detailed zoom on revealed unprepared plains', () => {
  const present = (p = plot, size = 17) => paint(style(), p, size).includes(slate.colors[0])
  assert.ok(present())
  assert.equal(present(plot, 16.99), false)
  assert.equal(paint().includes(slate.colors[0]), false)
  for (const patch of [{ ore: 0 }, { prepared: true }, { elevation: 0 }, { elevation: 3 }])
    assert.equal(present({ ...plot, ...patch }), false)
  const hidden = new Geometry()
  drawResources(hidden, new Map(), [plot], false, undefined, style())
  assert.equal(hidden.positions.length, 0)
})

test('stable rock selection and four geometry adapters respect slots, removal and original coordinates', () => {
  const rocks = [
    { id: 'slate', model: slate },
    { id: 'ochre', model: ochre },
  ]
  const land = { ground, rocks }
  const seen = new Set()
  for (let x = -15; x < 15; x++) {
    const p = { ...plot, x }
    const selected = rockAt(land, p)
    seen.add(selected)
    assert.equal(selected, rockAt({ ground, rocks: rocks.slice().reverse() }, p))
    const fewer = { ...p, ore: 1 }
    assert.equal(selected, rockAt(land, fewer))
  }
  assert.equal(seen.size, 2)
  const slots = deposits(plot)
  function render(rock: Rock, ore: number) {
    const p = { ...plot, ore },
      land = style({}, rock)
    const near = new Geometry(),
      far = new Geometry(),
      chart = new Geometry()
    for (const node of reconcile(slots, p, new Set())) deposit(near, node, p, undefined, land)
    const preview = model(new Geometry(), [{ x: 1, z: -2, plot: p }], undefined, land)
    drawResources(far, new Map([['0,0', 0.2]]), [p], false, undefined, land)
    parcel(chart, 9, -4, 0.2, 0, 7, false, 0, ore, true, true, false, undefined, p, land)
    return [near, preview, far, chart].map((g) => g.colors)
  }
  const a = render(slate, 2),
    b = render(ochre, 2)
  a.forEach((colors, i) => assert.notDeepEqual(colors, b[i]))
  assert.deepEqual(render(slate, 0), render(ochre, 0))
  assert.deepEqual(slots, deposits(plot))
  assert.deepEqual(reconcile(slots, { ...plot, ore: 1 }, new Set(), slots[0]), [slots[1]])
})

test('the landscape loader verifies roles before checkpointing and reuses reordered bodies', async (t) => {
  const storage = new Map<string, string>()
  const store = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }
  let directory = catalog(1, rock, base),
    downloads = 0
  const items = new Map<string, unknown>([
    [rock.sha256, slate],
    [base.sha256, ground],
    [other.sha256, ochre],
  ])
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/landscape.json')) return Response.json(directory)
    downloads++
    return Response.json(items.get(url.split('/').at(-1)!))
  })
  const load = () => loadLandscape(new AbortController().signal, store)
  const first = await load()
  assert.equal(downloads, 2)
  directory = catalog(2, base, rock)
  assert.equal((await load()).digest, first.digest)
  assert.equal(downloads, 2)
  directory = catalog(3, base, other)
  assert.deepEqual((await load()).style.rocks, [{ id: 'ochre', model: ochre }])
  assert.equal(downloads, 3)
  directory = catalog(4, { ...other, id: 'ground' }, { ...base, id: 'rock' })
  await assert.rejects(load(), /role/)
  directory = catalog(3, base, other)
  await load()
  directory = catalog(3, base, rock)
  await assert.rejects(load(), /conflicting/)
  directory = catalog(2, base, other)
  await assert.rejects(load(), /Stale/)
})

test('a failing view rolls both surface and canopy back and teardown clears snapshots', (t) => {
  const shown = [false, false]
  let fail = true
  for (const i of [0, 1])
    t.after(
      observeEnvironment((next) => {
        const row = next.get('0,0')
        return replacement(shown[i]!, !!row?.groundSnow && !!row.canopySnow, (value) => {
          shown[i] = value
          if (i && fail && value) throw Error('paint failed')
        })
      }),
    )
  const rows = [{ x: 0, z: 0, groundSnow: true, canopySnow: true }]
  assert.throws(() => setSceneEnvironment(rows), /paint failed/)
  assert.deepEqual(shown, [false, false])
  assert.equal(sceneEnvironment().size, 0)
  fail = false
  setSceneEnvironment(rows)
  rows[0]!.groundSnow = false
  assert.deepEqual(shown, [true, true])
  assert.equal(sceneEnvironment().get('0,0')?.groundSnow, true)
  for (const input of [{ wet: 1 }, { surface: 'lava' }, { groundSnow: 'yes' }, { slopeSnow: 1 }])
    assert.throws(() => setSceneEnvironment([{ x: 0, z: 0, ...input } as never]))
})

const peak = (name: string) =>
  mountainModel(
    readFileSync(new URL('../node_modules/@myaiworld/assets/system/terrain/' + name + '.json', import.meta.url)),
  )
const spire = peak('spire'),
  mesa = peak('mesa')
const ridge = { ...plot, elevation: 3 }
const mountainCatalog = (revision: number, ...entries: (typeof base)[]) => ({
  ...catalog(revision, ...entries),
  purpose: mountainPurpose,
  capability: mountainCapability,
})
function mountains(state: Environment = {}, model = spire): Landscape {
  return { mountains: [{ id: 'ridge', model }], environment: new Map([['0,0', state]]) }
}

test('mountains require bounded rock layers, an independent snow line and fixed palette slots', () => {
  const record = entry('spire', spire)
  assert.equal(mountainCollection(encode(mountainCatalog(1, record))).entries.length, 1)
  const entries = Array.from({ length: 16 }, (_, i) => ({ ...record, id: 'peak-' + i }))
  assert.equal(mountainCollection(encode(mountainCatalog(1, ...entries))).entries.length, 16)
  for (const data of [
    mountainCatalog(1),
    mountainCatalog(1, ...entries, record),
    catalog(1, record),
    mountainCatalog(1, record, record),
  ])
    assert.throws(() => mountainCollection(encode(data)))
  for (const patch of [
    { height: 1201 },
    { summit: -1 },
    { summit: 701 },
    { layers: 1 },
    { layers: 6 },
    { facets: 10 },
    { facets: 5.5 },
    { snowLine: 199 },
    { snowLine: 851 },
    { snow: ['#fff', '#aaaaaa'] },
    { palette: { ...spire.palette, snow: spire.palette.base } },
    { palette: { wet: spire.palette.wet } },
    { palette: { base: ['red', 'blue', 'green', 'black'] } },
    { x: 1 },
    { ore: 1 },
    { url: 'https://invalid.example/' },
    { script: 'run' },
  ])
    assert.throws(() => mountainModel(encode({ ...spire, ...patch })))
  assert.throws(() => mountainModel(Buffer.alloc(4097)))
  assert.throws(() => mountainModel(encode(ground)))
  assert.throws(() => landscapePart(encode(spire), 'rock'))
})

test('mountain choice is independent of elevation, order, stock and weather', () => {
  const list = [
    { id: 'spire', model: spire },
    { id: 'mesa', model: mesa },
  ]
  const seen = new Set()
  for (let x = -12; x <= 12; x++) {
    const p = { ...ridge, x }
    const selected = mountainAt({ mountains: list }, p)!
    seen.add(selected.id)
    const other = { ...p, elevation: 4, ore: 0, wood: 9 }
    assert.equal(
      mountainAt(
        {
          mountains: list.slice().reverse(),
          environment: new Map([[x + ',0', { slopeSnow: true }]]),
        },
        other,
      )?.id,
      selected.id,
    )
  }
  assert.equal(seen.size, 2)
  const current = (e: Environment) => mountainAt(mountains(e), ridge)!
  assert.equal(current({ season: 'summer' }).colors, spire.palette.base)
  assert.equal(current({ season: 'autumn' }).colors, spire.palette.autumn)
  assert.equal(current({ season: 'autumn', wet: true }).colors, spire.palette.wet)
  assert.equal(current({ groundSnow: true, canopySnow: true }).snow, undefined)
  assert.equal(current({ slopeSnow: true }).snow, spire.snow)
  for (const p of [
    { ...ridge, prepared: true },
    { ...ridge, elevation: 5 },
    plot,
    { ...plot, elevation: 0 },
  ])
    assert.equal(mountainAt(mountains(), p), undefined)
})

function mountainViews(p: Parcel, style?: Landscape) {
  const close = new Geometry(),
    far = new Geometry(),
    chart = new Geometry()
  landscape(close, p, [p], style)
  const preview = model(new Geometry(), [{ x: -4, z: 7, plot: p }], undefined, style)
  const heights = island(
    far,
    { region: 'wilderness', explored: [p], plots: [{ ...p, private: true }] },
    () => {},
    style,
    new Set(p.prepared ? ['0,0'] : []),
  )
  parcel(
    chart,
    7,
    -4,
    0.319,
    0,
    4,
    true,
    p.wood,
    p.ore,
    false,
    true,
    p.prepared,
    undefined,
    p,
    style,
  )
  return { parts: [close, preview, far, chart], heights, colors: paint(style, p) }
}

test('five mountain views apply local snow to existing faces and keep parcel height and markers', () => {
  const dry = mountainViews(ridge, mountains()),
    snowy = mountainViews(ridge, mountains({ slopeSnow: true }))
  const flat = mountainViews(ridge, mountains({}, mesa))
  const unchanged = mountainViews(ridge, mountains({ groundSnow: true, canopySnow: true }))
  assert.deepEqual(dry.heights, mountainViews(ridge).heights)
  assert.deepEqual(dry.heights, flat.heights)
  assert.deepEqual(dry.colors, unchanged.colors)
  assert.ok(snowy.colors.includes(spire.snow[1]))
  assert.ok(!paint(mountains({ slopeSnow: true }), ridge, 16).includes(spire.snow[1]))
  dry.parts.forEach((g, i) => {
    assert.deepEqual(g.positions, snowy.parts[i]!.positions)
    assert.deepEqual(g.indices, snowy.parts[i]!.indices)
    assert.notDeepEqual(g.colors, snowy.parts[i]!.colors)
    assert.deepEqual(g.colors, unchanged.parts[i]!.colors)
    assert.notDeepEqual(g.positions, flat.parts[i]!.positions)
  })
  for (const p of [plot, { ...plot, elevation: 0 }, { ...ridge, prepared: true }]) {
    const a = mountainViews(p),
      b = mountainViews(p, mountains({ slopeSnow: true }))
    assert.deepEqual(a.colors, b.colors)
    a.parts.forEach((g, i) => {
      assert.deepEqual(g.positions, b.parts[i]!.positions)
      assert.deepEqual(g.colors, b.parts[i]!.colors)
    })
  }
  const simple = new Geometry()
  parcel(simple, 0, 0, 0.319, 0, 1, false, 0, 0, false, false, false, undefined, ridge, mountains())
  const box = new Geometry()
  box.box(0, 0, 0, 1, 0.319, 1, spire.palette.base[0])
  assert.deepEqual(simple.colors, box.colors)
  assert.deepEqual(simple.positions, box.positions)
})

test('mountain downloads deduplicate aliases, validate cached bytes and isolate the plains checkpoint', async (t) => {
  const storage = new Map<string, string>()
  const store = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }
  const signal = new AbortController().signal
  const first = entry('spire', spire),
    second = entry('mesa', mesa)
  const plains = catalog(9, base, rock)
  let index = mountainCatalog(1, first, { ...first, id: 'alias' }),
    downloads = 0
  const parts = new Map<string, unknown>([
    [base.sha256, ground],
    [rock.sha256, slate],
    [first.sha256, spire],
    [second.sha256, mesa],
  ])
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/landscape.json')) return Response.json(plains)
    if (url.endsWith('/mountains.json')) return Response.json(index)
    downloads++
    return Response.json(parts.get(url.split('/').at(-1)!))
  })
  await loadLandscape(signal, store)
  downloads = 0
  assert.equal((await loadMountains(signal, store)).style.mountains?.length, 2)
  assert.equal(downloads, 1)
  index = mountainCatalog(2, first, second)
  const latest = await loadMountains(signal, store)
  assert.equal(downloads, 2)
  index = mountainCatalog(3, second, first)
  assert.equal((await loadMountains(signal, store)).digest, latest.digest)
  assert.equal(downloads, 2)
  index = mountainCatalog(2, first)
  await assert.rejects(loadMountains(signal, store), /Stale/)
  index = mountainCatalog(4, base)
  await assert.rejects(loadMountains(signal, store), /mountain/)
  assert.equal((await loadLandscape(signal, store)).revision, 9)
})
