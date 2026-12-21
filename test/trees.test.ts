import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  collection,
  treeCollection,
  modelCollection,
  seasonalCollection,
} from '@myaiworld/assets/schemas/collection.mjs'
import {
  treeStyle,
  treeCapability,
  treePurpose,
  treeModel,
  modelCapability,
  seasonalCapability,
  seasonalTree,
  type Season,
  type TreeModel,
} from '@myaiworld/assets/schemas/trees.mjs'
import {
  builtInTree,
  treePalette,
  treeId,
  treeAt,
  type TreeAppearance,
  deposit,
  drawResources,
  model,
  parcel,
  drawTile,
  type TreeStyle,
} from '@myaiworld/assets/models.js'
import { replacement } from '../src/app/sceneResources.js'
import { loadTrees, watchTrees, setTreeEnvironment } from '../src/app/sceneTrees.js'
import { Geometry } from '../src/engine/geometry.js'
import { deposits, reconcile } from '../src/engine/parcelLayout.js'
import type { Parcel } from '../src/app/sceneParcel.js'

const sample = (name: string) =>
  treeStyle(
    readFileSync(new URL('../node_modules/@myaiworld/assets/system/resources/tree-' + name + '.json', import.meta.url)),
  )
const green = sample('green')
const gold = sample('gold')
const encode = (data: unknown) => Buffer.from(JSON.stringify(data))
function index(style: TreeStyle, revision: number) {
  const bytes = encode(style)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  return {
    format: 'catalog/2',
    purpose: treePurpose,
    capability: treeCapability,
    revision,
    entries: [{ id: treeId, length: bytes.length, sha256 }],
  }
}

test('tree colors and their catalog cannot authorize new fields, slots or other purposes', () => {
  const record = index(green, 1)
  assert.deepEqual(treeCollection(encode(record)), record)
  assert.throws(() => collection(encode(record)))
  for (const change of [
    { purpose: 'official/vara/home/cottage' },
    { capability: 'tiers/1' },
    { entries: [{ ...record.entries[0], id: 'pine' }] },
    { entries: [...record.entries, { ...record.entries[0], id: 'other' }] },
  ])
    assert.throws(() => treeCollection(encode({ ...record, ...change })))
  for (const change of [
    { format: 'tiers/1' },
    { id: 'pine' },
    { x: 0 },
    { script: 'run' },
    { views: null },
    { views: [] },
    { views: { snow: green.base } },
    { views: { map: green.base.slice(1) } },
    { base: green.base.slice(1) },
    ...['#fff', '#12345600', 'url(a)', 3, null].map((color) => ({
      base: [color, ...green.base.slice(1)],
    })),
  ])
    assert.throws(() => treeStyle(encode({ ...green, ...change })))
  assert.throws(() =>
    treeStyle(Buffer.from(JSON.stringify(gold).replace('"views":', '"views":{},"views":'))),
  )
  assert.throws(() => treeStyle(Buffer.concat([encode(gold), Buffer.alloc(4096, 32)])))
})

const plot: Parcel = {
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  id: 1,
  wood: 1,
  ore: 1,
  initial: [1, 1],
  elevation: 1,
  prepared: false,
  joined: true,
}
const heights = new Map([['0,0', 0.2]])
function render(style: TreeAppearance, p = plot) {
  const near = new Geometry(),
    far = new Geometry(),
    chart = new Geometry()
  const preview = model(new Geometry(), [{ x: 0, z: 0, plot: p }], style)
  for (const node of reconcile(deposits(p), p, new Set())) deposit(near, node, p, style)
  drawResources(far, heights, [p], false, style)
  parcel(chart, 0, 0, 0.2, 0, p.id, false, p.wood, p.ore, true, true, p.prepared, style)
  return { near, preview, far, chart }
}

test('one tree style reaches all scales without moving slots, terrain, ore or selection', () => {
  assert.equal(green.id, builtInTree.id)
  assert.equal(gold.id, green.id)
  const a = render(green),
    b = render(gold)
  const empty = { ...plot, wood: 0 }
  const retired = render(gold, empty)
  const other = render(green, empty)
  for (const key of ['near', 'preview', 'far', 'chart'] as const) {
    assert.deepEqual(other[key].positions, retired[key].positions)
    assert.deepEqual(other[key].indices, retired[key].indices)
    assert.deepEqual(other[key].colors, retired[key].colors)
    assert.deepEqual(a[key].indices, b[key].indices)
    assert.deepEqual(a[key].positions, b[key].positions)
    assert.notDeepEqual(a[key].colors, b[key].colors)
    assert.ok(a[key].indices.length - retired[key].indices.length > 0)
  }
  const cost = (key: keyof typeof a) => (a[key].indices.length - retired[key].indices.length) / 3
  assert.ok(cost('near') > cost('preview') && cost('near') > cost('far'))
  const nodes = deposits(plot),
    picked = nodes[0]!
  const removed = new Set<typeof picked>()
  for (const style of [green, gold]) deposit(new Geometry(), picked, plot, style)
  assert.deepEqual(nodes, deposits(plot))
  assert.deepEqual(reconcile(nodes, empty, removed, picked), [nodes[1]])
  const hidden = new Geometry()
  drawResources(hidden, new Map(), [plot], false, gold)
  assert.equal(hidden.indices.length, 0)
})

function paint(style: TreeAppearance, p = plot, size = 40) {
  const colors: string[] = []
  const ctx = new Proxy(
    {},
    {
      get: () => () => {},
      set(_, name, color) {
        if (name === 'fillStyle') colors.push(color)
        return true
      },
    },
  ) as CanvasRenderingContext2D
  drawTile(ctx, p, 0, 0, size, true, style)
  return colors
}
test('map uses its current override or this version’s base, preserving ownership markers', () => {
  assert.equal(treePalette(gold, 'map'), gold.base)
  assert.equal(treePalette(green, 'map'), green.views.map)
  assert.ok(paint(gold).includes(gold.base[5]))
  assert.ok(paint(green).includes(green.views.map![5]))
  assert.equal(paint(gold).at(-1), '#ffe6b3')
  assert.deepEqual(paint(gold, plot, 16), paint(green, plot, 16))
  for (const change of [{ prepared: true }, { wood: 0 }, { elevation: 0 }, { elevation: 3 }])
    assert.deepEqual(paint(gold, { ...plot, ...change }), paint(green, { ...plot, ...change }))
})

test('trees keep their own revision floor, validate cached content and reject a late change', async (t) => {
  const cache = new Map([['official/vara/home/cottage/catalog-2/tiers-1', 'untouched']])
  const store = {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
  }
  const signal = new AbortController().signal
  let current = index(green, 2),
    reads = 0,
    body = green,
    late = false
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/tree-models-v2.json')) return new Response(null, { status: 404 })
    if (url === '/api/resources/tree-models.json') return new Response(null, { status: 404 })
    if (url === '/api/resources/trees.json') return Response.json(current)
    assert.equal(url, '/api/resources/' + current.entries[0]!.sha256)
    reads++
    if (late) current = index(green, 4)
    return Response.json(body)
  })
  const active = await loadTrees(signal, store)
  assert.equal(await loadTrees(signal, store, active), active)
  assert.deepEqual((await loadTrees(signal, store)).style, green)
  assert.equal(reads, 1)
  for (const revision of [1, 2]) {
    current = index(gold, revision)
    await assert.rejects(loadTrees(signal, store), /Stale/)
  }
  current = index(gold, 3)
  await assert.rejects(loadTrees(signal, store), /Oversized/)
  body = { ...gold, base: green.base }
  await assert.rejects(loadTrees(signal, store), /Digest mismatch/)
  body = gold
  late = true
  await assert.rejects(loadTrees(signal, store), /changed/)
  late = false
  current = index(gold, 3)
  assert.deepEqual((await loadTrees(signal, store)).style, gold)
  assert.equal(cache.get('official/vara/home/cottage/catalog-2/tiers-1'), 'untouched')
})

const species = (id: string) => ({
  id,
  model: treeModel(
    readFileSync(new URL('../node_modules/@myaiworld/assets/system/resources/' + id + '.json', import.meta.url)),
  ),
})
const pine = species('pine')
const maple = species('maple')

test('tree models accept bounded connected crowns only, with no scene controls', () => {
  const parse = (changes: object) => treeModel(encode({ ...pine.model, ...changes }))
  const simple = [[200, 800, 650, 0, 2]]
  assert.deepEqual(parse({ base: simple }).base, simple)
  for (const change of [
    { format: 'tree-palette/1' },
    { id: 'new' },
    { position: 1 },
    { script: 'x' },
    { colors: ['#fff'] },
    { trunk: 59 },
    { trunk: 181 },
    { height: 1101 },
    { height: 849 },
    { height: 1000.5 },
    { base: [] },
    { near: null },
    { far: Array(9).fill(simple[0]) },
    { far: [[170, 830, 900, 0, 2]] },
    { near: [[220, 810, 990, 0, 1]] },
    { near: [[200, 800, 1001, 0, 3]] },
    { base: [[200, 800, 450, -1, 1]] },
    { far: [[200, 800, 449, 0, 2]] },
    { far: [[200, 800, 650, 0, 4]] },
    {
      base: [
        [200, 300, 650, 0, 1],
        [501, 499, 410, 0, 2],
      ],
    },
    {
      base: [
        [200, 300, 650, 0, 1],
        [500, 499, 410, 0, 2],
      ],
    },
  ])
    assert.throws(() => parse(change))
  assert.throws(() => treeModel(encode(green)))
  assert.throws(() => treeStyle(encode(pine.model)))
  assert.throws(() => treeModel(Buffer.concat([encode(pine.model), Buffer.alloc(4096, 32)])))
})

test('species depends only on public plot coordinates and stable IDs across catalog changes', () => {
  const pair = { models: [pine, maple] }
  const ids = new Set<string>()
  for (let x = -16; x < 16; x++)
    for (let z = -16; z < 16; z++) {
      const site = { x, z, wood: 11 }
      const selected = treeAt(pair, site)!.id
      ids.add(selected)
      site.wood = 1
      assert.equal(treeAt({ models: [maple, pine] }, site)!.id, selected)
      assert.equal(treeAt({ models: [{ ...maple, model: pine.model }, pine] }, site)!.id, selected)
      const added = treeAt({ models: [...pair.models, { id: 'third', model: maple.model }] }, site)!
      assert.ok(added.id === selected || added.id === 'third')
    }
  assert.equal(ids.size, 2)
  assert.equal(treeAt(pair, plot)?.id, 'maple')
  assert.equal(treeAt(pair, { x: 1, z: 0 })?.id, 'pine')
})

test('all scales share the selected model and fall back within it, without touching ore or hidden land', () => {
  const pair = { models: [pine, maple] }
  const a = render(pair),
    b = render({ models: [pine] })
  const base = render({ models: [{ ...maple, model: { ...maple.model, far: maple.model.base } }] })
  const noWood = { ...plot, wood: 0 }
  const retired = render(pair, noWood),
    original = render(builtInTree, noWood)
  for (const view of ['near', 'preview', 'far', 'chart'] as const) {
    assert.notDeepEqual(a[view].positions, b[view].positions)
    assert.deepEqual(a[view].positions, base[view].positions)
    assert.deepEqual(retired[view].positions, original[view].positions)
    assert.deepEqual(retired[view].colors, original[view].colors)
  }
  const relocated = new Geometry()
  parcel(relocated, 1, 0, 0.2, 0, plot.id, false, 1, 1, true, true, false, pair, plot)
  assert.deepEqual(relocated.colors, a.chart.colors)
  const hidden = new Geometry()
  drawResources(hidden, new Map(), [plot], false, pair)
  assert.equal(hidden.indices.length, 0)
  const fills: string[] = []
  const ctx = new Proxy(
    {},
    {
      get: () => () => {},
      set(_, k, v) {
        if (k === 'fillStyle') fills.push(v)
        return true
      },
    },
  ) as CanvasRenderingContext2D
  drawTile(ctx, plot, 0, 0, 48, true, pair)
  assert.ok(fills.includes(maple.model.colors[5]))
  assert.ok(!fills.includes(pine.model.colors[2]))
  assert.equal(fills.at(-1), '#ffe6b3')
})

test('model upgrades deduplicate, reject broken groups, stale versions and palette rollback', async (t) => {
  const files = new Map<string, TreeModel>()
  function manifest(revision: number, ...items: (typeof pine)[]) {
    const entries = items.map(({ id, model }) => {
      const data = encode(model)
      const sha256 = createHash('sha256').update(data).digest('hex')
      files.set(sha256, model)
      return { id, length: data.length, sha256 }
    })
    return modelCollection(
      encode({
        format: 'catalog/2',
        purpose: treePurpose,
        capability: modelCapability,
        revision,
        entries,
      }),
    )
  }
  const cache = new Map<string, string>()
  const store = {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
  }
  const signal = new AbortController().signal
  let record: ReturnType<typeof manifest> | undefined = manifest(1, pine, { ...pine, id: 'alias' })
  let downloads = 0,
    legacy = 0,
    broken = false,
    late = false
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/tree-models-v2.json')) return new Response(null, { status: 404 })
    if (url.endsWith('/tree-models.json'))
      return record ? Response.json(record) : new Response(null, { status: 404 })
    if (url.endsWith('/trees.json')) {
      legacy++
      return Response.json(index(green, 1))
    }
    const model = files.get(url.split('/').at(-1)!)!
    downloads++
    if (late) record = manifest(6, pine)
    return Response.json(broken ? { ...model, trunk: 126 } : model)
  })
  const load = () => loadTrees(signal, store)
  const first = await load()
  assert.equal(downloads, 1)
  record = manifest(2, maple, pine)
  broken = true
  await assert.rejects(load(), /Digest mismatch/)
  broken = false
  const second = await load()
  assert.notEqual(first.digest, second.digest)
  assert.equal(downloads, 3)
  record = manifest(3, pine, maple)
  assert.equal((await load()).digest, second.digest)
  assert.equal(downloads, 3)
  const edited = { ...pine, model: { ...pine.model, trunk: 120 } }
  record = manifest(4, edited, maple)
  assert.notEqual((await load()).digest, second.digest)
  assert.equal(downloads, 4)
  record = manifest(3, pine)
  await assert.rejects(load(), /Stale/)
  record = manifest(4, maple)
  await assert.rejects(load(), /Stale/)
  record = manifest(5, pine)
  late = true
  await assert.rejects(load(), /changed/)
  record = undefined
  await assert.rejects(load())
  assert.equal(legacy, 0)
})

test('sixteen distinct cold tree downloads are bounded and preserve catalog order', async (t) => {
  const files = new Map<string, TreeModel>()
  const entries = Array.from({ length: 16 }, (_, i) => {
    const model = { ...pine.model, trunk: 100 + i }
    const bytes = encode(model)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    files.set(sha256, model)
    return { id: 'tree-' + i, sha256, length: bytes.length }
  })
  const directory = {
    format: 'catalog/2',
    purpose: treePurpose,
    capability: modelCapability,
    revision: 1,
    entries,
  }
  let inFlight = 0,
    peak = 0,
    requests = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/tree-models-v2.json')) return new Response(null, { status: 404 })
    requests++
    if (url.endsWith('tree-models.json')) return Response.json(directory)
    const model = files.get(url.split('/').at(-1)!)!
    peak = Math.max(peak, ++inFlight)
    await new Promise((resolve) => setTimeout(resolve, model.trunk === 100 ? 25 : 2))
    inFlight--
    return Response.json(model)
  })
  const { style } = await loadTrees(AbortSignal.timeout(5000), {
    getItem: () => null,
    setItem: () => {},
  })
  assert.ok('models' in style)
  assert.equal(peak, 4)
  assert.equal(requests, 18)
  assert.deepEqual(
    style.models.map(({ id, model }) => [id, model.trunk]),
    entries.map(({ id }, i) => [id, 100 + i]),
  )
})

function seasonalSpecies(id: string) {
  return {
    id,
    model: seasonalTree(
      readFileSync(
        new URL('../node_modules/@myaiworld/assets/system/resources/' + id + '-seasonal.json', import.meta.url),
      ),
    ),
  }
}
const deciduous = seasonalSpecies('maple')
const evergreen = seasonalSpecies('pine')
const models = [evergreen, deciduous]
function environment(season?: Season, canopySnow = false): TreeAppearance {
  return { models, environment: new Map([['0,0', { season, canopySnow }]]) }
}

test('seasonal tree schemas reject invalid states, appearance instructions and cross-version use', () => {
  const model = deciduous.model
  assert.throws(() => treeModel(encode(model)))
  assert.throws(() => seasonalTree(encode(maple.model)))
  const minimal = { ...maple.model, format: seasonalCapability }
  assert.deepEqual(seasonalTree(encode(minimal)), minimal)
  for (const invalid of [
    { x: 1 },
    { snow: '#fff' },
    { snow: null },
    { snow: 'url(x)' },
    { base: [] },
    { seasons: null },
    { seasons: [] },
    { seasons: { rain: { bare: true } } },
    { seasons: { spring: null } },
    { seasons: { winter: [] } },
    { seasons: { autumn: { colors: ['#ffffff'] } } },
    { seasons: { autumn: { colors: model.colors, bare: 1 } } },
    { seasons: { summer: {} } },
    { seasons: { spring: { script: 'run' } } },
    { seasons: { winter: { wood: 4 } } },
  ])
    assert.throws(() => seasonalTree(encode({ ...model, ...invalid })))
  assert.throws(() =>
    seasonalTree(
      Buffer.from(JSON.stringify(model).replace('"bare":true', '"bare":true,"bare":true')),
    ),
  )
  assert.throws(() => seasonalTree(Buffer.concat([encode(model), Buffer.alloc(4096, 32)])))
})

test('seasons preserve species, stock and hidden input while snow follows the local canopy', () => {
  const before = structuredClone(plot)
  const spring = environment('spring'),
    summer = environment('summer'),
    fall = environment('autumn'),
    winter = environment('winter')
  const covered = environment('winter', true),
    summerSnow = environment('summer', true)
  const neighbor = { x: 1, z: 0 }
  for (const view of [spring, summer, fall, winter, covered, summerSnow]) {
    assert.equal(treeAt(view, plot)?.id, 'maple')
    assert.equal(treeAt(view, neighbor)?.id, 'pine')
    assert.equal(treeAt(view, neighbor)?.model, evergreen.model)
    assert.deepEqual(paint(view, { ...plot, wood: 0 }), paint(builtInTree, { ...plot, wood: 0 }))
  }
  const pineWinter: TreeAppearance = {
    models,
    environment: new Map([['1,0', { season: 'winter', canopySnow: true }]]),
  }
  const pinePlot = { ...plot, x: 1 }
  assert.ok(paint(pineWinter, pinePlot).includes(evergreen.model.snow!))
  assert.ok(paint(pineWinter, pinePlot).includes(evergreen.model.seasons!.winter!.colors![4]))
  assert.deepEqual(paint(pineWinter), paint({ models }))
  assert.deepEqual(paint(environment()), paint({ models }))
  assert.deepEqual(
    paint({
      models: [evergreen],
      environment: new Map([['0,0', { season: 'autumn', canopySnow: false }]]),
    }),
    paint({ models: [evergreen] }),
  )
  assert.ok(paint(covered).includes(deciduous.model.snow!))
  assert.ok(!paint(winter).includes(deciduous.model.snow!))
  assert.ok(!paint(covered).includes(deciduous.model.colors[5]))
  assert.ok(paint(summerSnow).includes(deciduous.model.snow!))
  assert.ok(paint(summerSnow).includes(deciduous.model.colors[5]))
  assert.equal(paint(covered).at(-1), '#ffe6b3')
  const [a, b, c, d, e, f] = [spring, summer, fall, winter, covered, summerSnow].map((style) =>
    render(style),
  )
  const removed = { ...plot, wood: 0 }
  const depleted = render(covered, removed),
    empty = render(builtInTree, removed)
  for (const key of ['near', 'preview', 'far', 'chart'] as const) {
    assert.deepEqual(a![key].positions, b![key].positions)
    assert.deepEqual(b![key].positions, c![key].positions)
    assert.notDeepEqual(a![key].colors, b![key].colors)
    assert.notDeepEqual(b![key].colors, c![key].colors)
    assert.notDeepEqual(c![key].positions, d![key].positions)
    assert.deepEqual(d![key].positions, e![key].positions)
    assert.notDeepEqual(d![key].colors, e![key].colors)
    assert.ok(f![key].indices.length > b![key].indices.length)
    assert.deepEqual(depleted[key].colors, empty[key].colors)
    assert.deepEqual(depleted[key].positions, empty[key].positions)
  }
  const relocated = new Geometry()
  parcel(relocated, 1, 0, 0.2, 0, plot.id, false, 1, 1, true, true, false, covered, plot)
  assert.deepEqual(relocated.colors, e!.chart.colors)
  assert.deepEqual(plot, before)
})

function versioned(revision: number, model = deciduous.model) {
  const bytes = encode(model)
  return seasonalCollection(
    encode({
      format: 'catalog/2',
      purpose: treePurpose,
      capability: seasonalCapability,
      revision,
      entries: [
        {
          id: 'maple',
          length: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        },
      ],
    }),
  )
}
test('seasonal directory takes priority, refuses replay, corruption and silent downgrades', async (t) => {
  const data = new Map<string, string>()
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  }
  const record = versioned(2)
  assert.throws(() => modelCollection(encode(record)))
  const signal = new AbortController().signal
  let status = 503,
    current = record,
    oldReads = 0,
    corrupt = false
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('tree-models-v2.json'))
      return status === 200 ? Response.json(current) : new Response(null, { status })
    if (url.endsWith('.json')) {
      oldReads++
      return new Response(null, { status: 404 })
    }
    return Response.json(corrupt ? { ...deciduous.model, height: 999 } : deciduous.model)
  })
  await assert.rejects(loadTrees(signal, store))
  status = 200
  corrupt = true
  await assert.rejects(loadTrees(signal, store), /Digest mismatch/)
  corrupt = false
  assert.equal((await loadTrees(signal, store)).capability, seasonalCapability)
  current = versioned(1)
  await assert.rejects(loadTrees(signal, store), /Stale/)
  current = versioned(2, { ...deciduous.model, height: 999 })
  await assert.rejects(loadTrees(signal, store), /conflicting/)
  status = 404
  await assert.rejects(loadTrees(signal, store))
  assert.equal(oldReads, 0)
})

test('host environment redraws atomically without downloading or retaining the last scene snapshot', async (t) => {
  const events = new EventTarget()
  const storage = new Map<string, string>()
  const stops: (() => void)[] = []
  const locks = { request: (_: string, _opts: unknown, run: () => Promise<void>) => run() }
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: events })
  Object.defineProperty(navigator, 'locks', { configurable: true, value: locks })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
  })
  t.after(() => {
    for (const stop of stops) stop()
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(navigator, 'locks')
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  let requests = 0,
    failure = false,
    preparations = 0,
    offline = false
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests++
    if (offline) throw Error('offline')
    return Response.json(url.endsWith('.json') ? versioned(3) : deciduous.model)
  })
  const shown: string[][] = []
  function attach(i: number) {
    const canvas = { dataset: {} } as HTMLCanvasElement
    const stop = watchTrees(canvas, (style) => {
      preparations++
      return replacement(shown[i] ?? [], paint(style), (colors) => {
        shown[i] = colors
        if (failure && i === 1 && colors.includes(deciduous.model.snow!))
          throw Error('paint failed')
      })
    })
    stops.push(stop)
    return canvas
  }
  const one = attach(0),
    two = attach(1)
  const wait = async (canvas: HTMLCanvasElement, value: string) => {
    for (let i = 0; i < 100 && canvas.dataset.trees !== value; i++)
      await new Promise((r) => setTimeout(r, 2))
    assert.equal(canvas.dataset.trees, value)
  }
  await wait(one, 'seasonal-3')
  const downloads = requests
  const initial = shown[0]
  const rows = [{ x: 0, z: 0, season: 'winter' as const, canopySnow: true }]
  failure = true
  assert.throws(() => setTreeEnvironment(rows), /paint failed/)
  assert.deepEqual(shown, [initial, initial])
  failure = false
  setTreeEnvironment(rows)
  assert.deepEqual(shown, [paint(environment('winter', true)), paint(environment('winter', true))])
  const prepared = preparations
  setTreeEnvironment(rows)
  assert.equal(preparations, prepared)
  assert.throws(() => setTreeEnvironment([...rows, ...rows]))
  assert.throws(() => setTreeEnvironment([{ x: 1.1, z: 0 }]))
  assert.throws(() => setTreeEnvironment([{ x: 0, z: 0, season: 'invalid' as Season }]))
  rows[0]!.canopySnow = false
  const third = attach(2)
  assert.equal(third.dataset.trees, 'seasonal-3')
  assert.deepEqual(shown[2], shown[0])
  setTreeEnvironment(rows)
  assert.deepEqual(shown[0], paint(environment('winter')))
  assert.equal(requests, downloads)
  offline = true
  events.dispatchEvent(new Event('focus'))
  await wait(two, 'stale')
  setTreeEnvironment([{ x: 0, z: 0, season: 'autumn' }])
  assert.equal(one.dataset.trees, 'stale')
  assert.deepEqual(shown[1], paint(environment('autumn')))
  for (const stop of stops) stop()
  offline = false
  await wait(attach(3), 'seasonal-3')
  assert.deepEqual(shown[3], initial)
})
