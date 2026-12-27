import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AccountAddress } from '../src/features/auth/WalletChoices.js'
import { fullAddress, shortAddress } from '../src/features/world/copy.js'
import { directCondition } from '@myaiworld/vara/networks'
import config from '../vite.config.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { routePath } from '../src/app/direct.js'
import { arrivals } from '../src/features/genesis/neighbors.js'
import { blockReads } from '../src/features/genesis/blockReads.js'
import { received } from '../src/features/genesis/Neighborhood.js'
import type { GenesisClient } from '@myaiworld/vara/game'

test('wallet aliases share a Vara copy value while proof IDs remain verbatim', () => {
  const hex = '0x' + '01'.repeat(32)
  const alias = '5C62Ck4UrFPiBtoCmeSrgF7x9yv9mn38446dhCpsi2mLHiFT'
  const vara = 'kGfZJkDUHHncRyq3XgSDGMo46fxfjugtiaAjWBwdA75XF4pRM'
  for (const value of [hex, alias, vara]) {
    assert.equal(fullAddress(value), vara)
    assert.equal(shortAddress(value), 'kGfZJk…F4pRM')
    const wallet = renderToStaticMarkup(createElement(AccountAddress, { value, locale: 'en' }))
    assert.ok(wallet.includes(vara) && wallet.includes(shortAddress(value)))
  }
  const proof = renderToStaticMarkup(createElement(AccountAddress, { value: hex, locale: 'en', raw: true }))
  assert.ok(proof.includes(hex) && !proof.includes(vara))
})

test('slow reads finish before catching up to the newest finalized block', async () => {
  const queue = blockReads<number>()
  const started: number[] = []
  const shown: number[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  function head(block: number) {
    return queue.push(block, {
      async load() {
        started.push(block)
        if (block === 10) await gate
        if (block === 14) throw Error('offline')
        return block
      },
      apply: (n) => shown.push(n),
      fail: () => shown.push(-1),
    })
  }
  const first = head(10)
  for (const n of [11, 13, 12, 13]) await head(n)
  assert.deepEqual(started, [10])
  release()
  await first
  assert.deepEqual(shown, [10, 13])
  await head(13)
  await head(14)
  await head(15)
  assert.deepEqual(shown, [10, 13, -1, 15])
})

test('changing view drops pending blocks and ignores late successes and failures', async () => {
  for (const reject of [false, true]) {
    const queue = blockReads<number>()
    const seen: string[] = []
    const task = {
      async load(signal: AbortSignal) {
        seen.push('read')
        await Promise.resolve()
        if (signal.aborted) seen.push('aborted')
        if (reject) throw Error('closed')
        return 1
      },
      apply: () => seen.push('applied'),
      fail: () => seen.push('failed'),
    }
    const first = queue.push(1, task)
    void queue.push(2, task)
    queue.stop()
    await first
    await queue.push(3, task)
    assert.deepEqual(seen, ['read', 'aborted'])
  }
})

test('a static game follows only continent hash routes, independent of host prefix', () => {
  for (const path of ['/vara', '/vara/land/-34/-93/walk', '/vara/land/2/3'])
    assert.equal(routePath('/demo/game/', '#' + path, true), path)
  for (const hash of ['#/vara/aurora', '#//host', '#/vara/land/1/2?rpc=other', '#/vara/../secret'])
    assert.equal(routePath('/web/', hash, true), '/')
  assert.equal(routePath('/vara/aurora', '#/vara', false), '/vara/aurora')
})
test('only a new contiguous journey is replayed between confirmed locations', async () => {
  const a = { serial: 7, name: 'Lin', model: 1, gender: 1, id: 8, revision: 2, updated: 9 }
  const b = { ...a, id: 10, revision: 3 }
  let calls = 0
  const client = {
    journey: async (at: string, serial: number, revision: number) => {
      assert.deepEqual([at, serial, revision], ['final', 7, 3])
      calls++
      return { path: [8, 9, 10] }
    },
  } as unknown as GenesisClient
  assert.deepEqual(await arrivals(client, 'final', [], [a]), [a])
  assert.deepEqual(await arrivals(client, 'final', [a], [{ ...b, revision: 4 }]), [
    { ...b, revision: 4 },
  ])
  assert.equal(calls, 0)
  const rows = await arrivals(client, 'final', [a], [b])
  assert.deepEqual(rows[0]?.route, [8, 9, 10])
  assert.deepEqual(await arrivals(client, 'final', rows, [b]), rows)
  assert.equal(calls, 1)
  assert.deepEqual(await arrivals(client, 'final', [a], [{ ...b, id: 99 }]), [{ ...b, id: 99 }])
})
test('a wallet submission or another resident’s identical message cannot confirm a draft', () => {
  const q = { last: 1, serial: 2, epoch: 3n, revision: 1, plot: 4, text: 'Hello', until: 80 }
  const line = {
    seq: 2,
    serial: 2,
    epoch: 3n,
    revision: 1,
    plot: 4,
    text: 'Hello',
    timestamp: 1700000000000,
    block: 79,
  }
  assert(received(q, [line]))
  assert(!received(q, []))
  for (const change of [
    { seq: 1 },
    { serial: 3 },
    { epoch: 2n },
    { revision: 2 },
    { plot: 5 },
    { text: 'hello' },
    { block: 80 },
  ])
    assert(!received(q, [{ ...line, ...change }]))
})

test('only the direct build selects the SDK world and rejects invalid overrides', async () => {
  assert(typeof config === 'function')
  const build = (mode: string) => config({ command: 'build', mode })
  const original = process.env
  try {
    process.env = { ...original }
    delete process.env.VARA_NETWORK
    delete process.env.VARA_WORLD
    delete process.env.MAW_FOUNDATION
    const condition = directCondition('dev')
    assert.ok((await build('direct')).resolve?.conditions?.includes(condition))
    process.env.VARA_NETWORK = 'dev'
    assert.ok(!(await build('production')).resolve?.conditions?.includes(condition))
    assert.ok(!(await build('pages')).resolve?.conditions?.includes(condition))
    for (const network of ['', 'unknown', 'test', 'main']) {
      process.env.VARA_NETWORK = network
      assert.throws(() => build('direct'), /NETWORK_UNSUPPORTED|WORLD_UNCONFIGURED/)
    }
    process.env.VARA_NETWORK = 'dev'
    process.env.VARA_WORLD = 'retired'
    assert.throws(() => build('direct'), /world override/)
  } finally {
    process.env = original
  }
})
