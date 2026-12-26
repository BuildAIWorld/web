import { sample as officialSample } from '@myaiworld/assets/node'
import { loadVillage } from '../src/engine/cottage.js'
import { collection } from '@myaiworld/assets/schemas/collection.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { preview, purpose } from '@myaiworld/assets/schemas/cottage.mjs'
import { loadCollection } from '../src/app/sceneCollection.js'
import type { Bodies } from '../src/app/sceneResourceCache.js'
import { stage, resourceFeed, replacement } from '../src/app/sceneResources.js'

function sample(n: number) {
  const source = officialSample('buildings', 'cottage-' + n)
  const text = JSON.stringify(preview(readFileSync(source)))
  return { text, length: text.length, sha256: createHash('sha256').update(text).digest('hex') }
}

test('stage verifies each distinct resource once and never publishes a partial group', async (t) => {
  const a = sample(1),
    b = sample(2)
  const signal = new AbortController().signal
  const requests: string[] = []
  let broken = false
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const item = [a, b].find((item) => url === '/api/resources/' + item.sha256)!
    requests.push(item.sha256)
    return new Response(broken && item === b ? a.text : item.text, {
      headers: { 'content-type': 'application/json' },
    })
  })
  const first = await stage([a, a], preview, () => null, signal)
  assert.deepEqual(requests, [a.sha256])
  const cached = (hash: string) => first.content.get(hash)
  broken = true
  await assert.rejects(stage([a, b], preview, cached, signal), /Length mismatch/)
  assert.deepEqual([...first.content.keys()], [a.sha256])
  broken = false
  const group = await stage([b, a, b], preview, cached, signal)
  assert.deepEqual([...group.values.keys()], [b.sha256, a.sha256])
  assert.deepEqual(requests, [a.sha256, b.sha256, b.sha256])
  await assert.rejects(stage([a, { ...a, length: 1 }], preview, cached, signal), /Conflicting/)
  await assert.rejects(stage([a], preview, cached, AbortSignal.abort()), /aborted/)
})

function descriptor(n: number, id: string) {
  const { length, sha256 } = sample(n)
  return { id, length, sha256 }
}
const red = descriptor(1, 'red'),
  blue = descriptor(2, 'blue')
const index = {
  format: 'catalog/2',
  purpose,
  capability: 'tiers/1',
  revision: 1,
  entries: [red, blue],
}
test('named catalog rejects unknown fields, duplicate IDs and invalid bounds', () => {
  const parse = (data: unknown) => collection(Buffer.from(JSON.stringify(data)))
  assert.deepEqual(parse(index), index)
  for (const change of [
    { format: 'catalog/3' },
    { revision: 0 },
    { url: '/' },
    { purpose: 'other' },
    { capability: 'other' },
    { entries: [] },
    { entries: [red, red] },
    { entries: [red, { ...red, id: 'other', length: 7 }] },
    { entries: Array.from({ length: 17 }, (_, n) => ({ ...red, id: 'a' + n })) },
  ])
    assert.throws(() => parse({ ...index, ...change }))
  for (const change of [{ id: '../red' }, { length: 4097 }, { sha256: 'bad' }, { script: 'run' }])
    assert.throws(() => parse({ ...index, entries: [{ ...red, ...change }] }))
  assert.throws(() =>
    collection(Buffer.from(JSON.stringify(index).replace('"id":', '"id":"old","id":'))),
  )
})

test('village upgrades once, reuses bytes, rejects mixed groups, replay and fallback', async (t) => {
  const cache = new Map<string, string>()
  const store = {
    getItem: (k: string) => cache.get(k) ?? null,
    setItem: (k: string, v: string) => cache.set(k, v),
  }
  let state: typeof index | number = 404
  let downloads = 0,
    legacy = 0,
    applied = 0
  let onBody = () => {}
  let broken = false
  const signal = new AbortController().signal
  const run = async () => {
    const { plans } = await loadVillage(signal, store)
    applied++
    assert.ok(plans.length)
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/index.json'))
      return typeof state === 'number'
        ? new Response(null, { status: state })
        : Response.json(state)
    if (url.endsWith('/cottage.json')) {
      legacy++
      return Response.json({
        format: 'catalog/1',
        purpose,
        capability: 'tiers/1',
        revision: 8,
        length: red.length,
        sha256: red.sha256,
      })
    }
    downloads++
    onBody()
    return Response.json(JSON.parse(sample(url.endsWith(red.sha256) ? 1 : 2).text), {
      status: broken ? 503 : 200,
    })
  })
  await run()
  assert.equal(legacy, 2)
  assert.equal(downloads, 1)
  state = 503
  await assert.rejects(run)
  state = index
  broken = true
  await assert.rejects(run)
  assert.equal(applied, 1)
  broken = false
  onBody = () => {
    state = { ...index, revision: 2 }
  }
  await assert.rejects(run, /changed/)
  onBody = () => {}
  await run()
  const completed = downloads
  await run()
  state = { ...index, revision: 2, entries: [blue, red] }
  await assert.rejects(run, /conflicting/)
  state = { ...index, revision: 3, entries: [blue, red] }
  await run()
  state = { ...index, revision: 4, entries: [blue] }
  await run()
  assert.equal(downloads, completed)
  state = index
  await assert.rejects(run, /Stale/)
  state = 404
  await assert.rejects(run)
  assert.equal(legacy, 2)
  assert.equal(applied, 5)
})

test('a mounted village performs one check until its directory changes', async (t) => {
  const cache = new Map<string, string>()
  const store = {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
  }
  let checks = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('index.json')) {
      checks++
      return Response.json(index)
    }
    return Response.json(JSON.parse(sample(url.endsWith(red.sha256) ? 1 : 2).text))
  })
  const signal = new AbortController().signal
  const first = await loadVillage(signal, store)
  assert.equal(checks, 2)
  assert.equal(await loadVillage(signal, store, first), first)
  assert.equal(checks, 3)
  await loadVillage(signal, store)
  assert.equal(checks, 5)
})

test('a view only stages selected entries, migrates v2, repairs corruption and evicts old content', async (t) => {
  const key = 'official-test'
  const data = new Map([
    [key + '/bodies', JSON.stringify({ [red.sha256]: sample(1).text })],
    ['private', 'keep'],
  ])
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  }
  let group: Bodies = new Map(),
    writes = 0,
    requests = 0
  const cache = {
    async get() {
      return group
    },
    async put(k: string, next: Bodies) {
      assert.equal(k, key)
      group = next
      writes++
    },
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests++
    return Response.json(JSON.parse(sample(url.endsWith(red.sha256) ? 1 : 2).text))
  })
  const directory = collection(Buffer.from(JSON.stringify(index)))
  const read = (id: string) =>
    loadCollection(
      new AbortController().signal,
      store,
      key,
      directory,
      async () => directory,
      { accepts: (entry) => entry.id === id, decode: preview },
      cache,
    )
  assert.deepEqual(await read('red'), [JSON.parse(sample(1).text)])
  assert.equal(data.has(key + '/bodies'), false)
  await read('red')
  assert.equal(writes, 1)
  assert.equal(requests, 0)
  group.get(red.sha256)!.fill(0)
  await read('red')
  assert.equal(requests, 1)
  await read('blue')
  assert.equal(requests, 2)
  assert.deepEqual([...group.keys()], [blue.sha256])
  assert.equal(data.get('private'), 'keep')
  await assert.rejects(read('missing'), /No compatible/)
})

test('scene subscriptions share a request, release the last handle and ignore late results', async (t) => {
  const events = new EventTarget()
  const locks = { request: (_key: string, _opts: unknown, run: () => Promise<void>) => run() }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: events })
  Object.defineProperty(navigator, 'locks', { configurable: true, value: locks })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(navigator, 'locks')
  })
  const pending: { signal: AbortSignal; finish: (n: number) => void }[] = []
  const subscribe = resourceFeed<number>(
    'test',
    (signal) => new Promise<number>((finish) => pending.push({ signal, finish })),
  )
  const results: number[] = []
  const add = () =>
    subscribe(
      () => undefined,
      () => results.push(-1),
      (value) => results.push(value),
    )
  const one = add(),
    two = add()
  t.after(one)
  t.after(two)
  events.dispatchEvent(new Event('focus'))
  assert.equal(pending.length, 1)
  one()
  assert.equal(pending[0]!.signal.aborted, false)
  pending[0]!.finish(1)
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(results, [1])
  events.dispatchEvent(new Event('online'))
  two()
  assert.ok(pending[1]!.signal.aborted)
  pending[1]!.finish(2)
  await new Promise((resolve) => setImmediate(resolve))
  events.dispatchEvent(new Event('focus'))
  assert.equal(pending.length, 2)
  assert.deepEqual(results, [1])
})

test('a superseded candidate keeps the previous cache and reuses verified work on retry', async (t) => {
  const catalog = (revision: number, entries: typeof index.entries) =>
    collection(Buffer.from(JSON.stringify({ ...index, revision, entries })))
  const first = catalog(1, [red])
  const next = catalog(2, [blue])
  const latest = catalog(3, [red, blue])
  const data = new Map([['test', JSON.stringify(first)]])
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  }
  const pending: Bodies = new Map()
  let saved: Bodies = new Map([[red.sha256, Buffer.from(sample(1).text)]])
  const cache = {
    async get() {
      return saved
    },
    async put(_: string, bytes: Bodies) {
      saved = bytes
    },
  }
  const requests: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(url)
    return Response.json(JSON.parse(sample(2).text))
  })
  const load = (candidate: typeof next) =>
    loadCollection(
      new AbortController().signal,
      store,
      'test',
      candidate,
      async () => latest,
      { accepts: () => true, decode: preview, pending },
      cache,
    )
  await assert.rejects(load(next), /index changed/)
  assert.equal(data.get('test'), JSON.stringify(first))
  assert.deepEqual([...saved.keys()], [red.sha256])
  assert.deepEqual([...pending.keys()], [blue.sha256])
  assert.equal((await load(latest)).length, 2)
  assert.deepEqual(requests, ['/api/resources/' + blue.sha256])
  assert.deepEqual([...saved.keys()], [red.sha256, blue.sha256])
  assert.equal(data.get('test'), JSON.stringify(latest))
})

test('a failed component cancels peers, retries recheck staged bytes and discard unused ones', async (t) => {
  const pending: Bodies = new Map()
  const a = sample(1),
    b = sample(2)
  let aborted = false
  const signal = new AbortController().signal
  const run = (items: (typeof a)[]) => stage(items, preview, () => null, signal, pending)
  let broken = true
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    if (!broken) return Response.json(JSON.parse(a.text))
    if (url.endsWith(a.sha256)) return new Response(null, { status: 503 })
    return new Promise<Response>((_, reject) => {
      opts.signal!.addEventListener('abort', () => {
        aborted = true
        reject(opts.signal!.reason)
      })
    })
  })
  await assert.rejects(run([a, b]), /Unavailable/)
  assert.equal(aborted, true)
  broken = false
  pending.set(b.sha256, Buffer.from(b.text))
  pending.set(a.sha256, new Uint8Array(a.length))
  await run([a])
  assert.deepEqual([...pending.keys()], [a.sha256])
  assert.equal(new TextDecoder().decode(pending.get(a.sha256)), a.text)
})

test('all views roll back together on preparation or commit failure and late views share stale state', async (t) => {
  const events = new EventTarget()
  const locks = { request: (_key: string, _opts: unknown, run: () => Promise<void>) => run() }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: events })
  Object.defineProperty(navigator, 'locks', { configurable: true, value: locks })
  const stops: (() => void)[] = []
  t.after(() => {
    for (const stop of stops) stop()
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(navigator, 'locks')
  })
  let revision = 1
  const active: (number | undefined)[] = []
  const subscribe = resourceFeed<number>('test', async (_, current) => {
    active.push(current)
    if (revision === 0) throw Error('offline')
    return revision
  })
  let failure: 'prepare' | 'commit' | undefined
  const shown = [0, 0, 0],
    statuses = [0, 0, 0],
    disposed: number[] = []
  function attach(i: number) {
    const stop = subscribe(
      (next) => {
        if (i === 1 && failure === 'prepare') throw Error('mesh')
        return replacement(
          shown[i]!,
          next,
          (value) => {
            shown[i] = value
            if (i === 1 && failure === 'commit' && value === 2) throw Error('paint')
          },
          (value) => disposed.push(value),
        )
      },
      () => {
        statuses[i] = -1
      },
      (value) => {
        statuses[i] = value
      },
    )
    stops.push(stop)
    return stop
  }
  async function refresh() {
    events.dispatchEvent(new Event('focus'))
    await new Promise((resolve) => setImmediate(resolve))
  }
  const one = attach(0),
    two = attach(1)
  await refresh()
  assert.deepEqual(shown, [1, 1, 0])
  disposed.length = 0
  revision = 2
  failure = 'prepare'
  await refresh()
  assert.deepEqual(disposed, [2])
  assert.deepEqual(shown, [1, 1, 0])
  failure = 'commit'
  await refresh()
  assert.deepEqual(disposed, [2, 2, 2])
  assert.deepEqual(shown, [1, 1, 0])
  const three = attach(2)
  assert.deepEqual(shown, [1, 1, 1])
  assert.deepEqual(statuses, [-1, -1, -1])
  failure = undefined
  await refresh()
  assert.deepEqual(active, [undefined, 1, 1, 1])
  assert.deepEqual(shown, [2, 2, 2])
  assert.deepEqual(statuses, [2, 2, 2])
  assert.deepEqual(disposed.slice(-3), [1, 1, 1])
  one()
  two()
  three()
  revision = 0
  shown[0] = 0
  attach(0)
  await refresh()
  assert.equal(active.at(-1), undefined)
  assert.equal(shown[0], 0)
})
