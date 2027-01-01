import { progressLabel } from '../src/features/genesis/transaction.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { worldId, type GenesisClient, type GenesisSnapshot } from '@myaiworld/vara/game'
import {
  prepareTravel,
  surveyDraft,
  preparePurchase,
  discoveries,
  naturalSurface,
  orderHistory,
  purchaseSummary,
  releaseAt,
  surveyExpired,
  surveyPhase,
} from '../src/features/genesis/travel.js'
import { readOrder } from '../src/features/genesis/TravelLog.js'

test('a second world cannot reuse a cached river or its outlet at the same plot ID', async () => {
  const client = (ports: number) =>
    ({ surface: async () => ({ terrain: -2, ports }) }) as unknown as GenesisClient
  const river = { id: 1, elevation: -2 }
  const old = client(8)
  assert.equal((await naturalSurface(old, 'first', river)).ports, 8)
  assert.equal((await naturalSurface(client(2), 'second', river)).ports, 2)
  await assert.rejects(
    naturalSurface(old, 'second', river, { world: 'network/new', terrain: 8 }),
    /MISSING_SURFACE/,
  )
  await assert.rejects(naturalSurface(old, 'third', { ...river, elevation: 1 }), /MISSING_SURFACE/)
})

test('recheck an exploration draft without changing the selection or requesting a quote', () => {
  const ids = Array.from({ length: 20 }, (_, i) => 21 - i)
  const s = {
    plots: [0, 1].map((id) => ({ id, x: id - 524288, z: -524288, mask: 2 })),
    revealed: 2,
    cap: 400_000_000,
    surveyAvailable: 20,
    capabilities: { explore: true },
    position: { id: 0 },
    pending: [],
    block: 4,
    deadline: 0,
  } as unknown as GenesisSnapshot
  assert.equal(surveyDraft(s, ids, [1]), 'ready')
  assert.equal(surveyDraft({ ...s, surveyAvailable: 19 }, ids, []), 'adjust')
  assert.equal(surveyDraft(s, [1], []), 'adjust')
  assert.equal(surveyDraft(s, [3], []), 'adjust')
  assert.equal(surveyDraft({ ...s, deadline: 4 }, ids, []), 'closed')
  assert.equal(surveyDraft({ ...s, pending: [2] }, ids, []), 'closed')
  const viewport = { minX: -524288, maxX: -524260, minZ: -524288, maxZ: -524280 }
  assert.equal(surveyDraft({ ...s, viewport }, ids, [42]), 'outside')
  assert.deepEqual(ids, Array.from({ length: 20 }, (_, i) => 21 - i))
})

test('only revealed surfaces feed the quote and walking never changes the origin', async () => {
  const plots = [0, 1].map((id) => ({ id, x: id - 524288, z: -524288, mask: 2 }))
  const s = {
    plots,
    revealed: plots.length,
    surveyAvailable: 20,
    capabilities: { travel: true, explore: true },
    protocol: { rules: { travel: 100000000n, stepLimit: 256 } },
    cap: 39765626880,
    position: { id: 0, revision: 4 },
    at: '0x' + 'ab'.repeat(32),
  } as GenesisSnapshot
  const reads: number[] = []
  const client = {
    surface: async (at: string, id: number) => {
      assert.equal(at, s.at)
      reads.push(id)
      return { water: 0, heightDm: 1000, reliefDm: 0, mixed: false, forest: 0 }
    },
    quoteTravel: async (_: unknown, path: number[], fare: bigint, targets: number[]) => ({
      path,
      fare,
      targets,
    }),
  } as unknown as GenesisClient
  const targets = Array.from({ length: 20 }, (_, i) => 21 - i)
  assert.deepEqual(await prepareTravel(client, s, targets), {
    path: [0, 1],
    fare: 150000000n,
    targets,
  })
  assert.deepEqual((await prepareTravel(client, s, [], 1)).path, [0, 1])
  await assert.rejects(
    prepareTravel(client, { ...s, surveyAvailable: 4 }, targets),
    /INVALID_TARGETS/,
  )
  await assert.rejects(prepareTravel(client, { ...s, surveyAvailable: 0 }, [2]), /INVALID_TARGETS/)
  assert.deepEqual(reads, [0, 1])
  await assert.rejects(prepareTravel(client, s, [3]), /INVALID_TARGETS/)
  assert.equal(s.position?.id, 0)
})

test('surface 6 crosses the genesis seam, reprices cached terrain and stops at capacity', async () => {
  const start = worldId(126, 0),
    edge = worldId(127, 0),
    outer = worldId(128, 0)
  const s = {
    deployment: 37,
    capabilities: {
      travel: true,
      explore: true,
      buy: true,
      birth: true,
      handover: true,
      say: true,
      purchaseReceipt: true,
      roundStatus: true,
      climate: true,
      neighbors: true,
    },
    revealed: 2,
    cap: 4,
    surveyAvailable: 20,
    position: { id: start },
    plots: [start, edge].map((id, i) => ({ id, x: 126 + i, z: 0, mask: 2, elevation: 1 })),
    protocol: { rules: { stepLimit: 256, travel: 200n } },
  } as unknown as GenesisSnapshot
  let reads = 0
  const client = {
    surface: async () => {
      reads++
      return { terrain: 1, water: 0, heightDm: 0, reliefDm: 0, mixed: false, forest: 0 }
    },
    quoteTravel: async (_: unknown, path: number[], fare: bigint) => ({ path, fare }),
  } as unknown as GenesisClient
  assert.deepEqual(await prepareTravel(client, s, [outer, worldId(129, 0)]), {
    path: [start, edge],
    fare: 200n,
  })
  const updated = { ...s, protocol: { rules: { stepLimit: 256, travel: 400n } } } as GenesisSnapshot
  assert.equal((await prepareTravel(client, updated, [], edge)).fare, 400n)
  assert.equal(reads, 2)
  const limited = {
    ...s,
    deployment: 999,
    capabilities: { ...s.capabilities, buy: false, explore: false },
  }
  await assert.rejects(preparePurchase(client, limited, [start]), /WORLD_RULES/)
  await assert.rejects(prepareTravel(client, limited, [outer]), /WORLD_RULES/)
  assert.equal((await prepareTravel(client, limited, [], edge)).fare, 200n)
  await assert.rejects(
    prepareTravel(client, { ...s, capabilities: { ...s.capabilities, travel: false } }, [], edge),
    /WORLD_RULES/,
  )
  await assert.rejects(prepareTravel(client, { ...s, cap: 2 }, [outer]), /INVALID_TARGETS/)
  await assert.rejects(prepareTravel(client, s, [worldId(128, 1)]), /INVALID_TARGETS/)
  await assert.rejects(
    prepareTravel(client, { ...s, protocol: undefined } as unknown as GenesisSnapshot, [], edge),
    /WORLD_RULES/,
  )
})

test('buy uses the recorded position and every selected cell, including a free zero-step visit', async () => {
  const s = {
    deployment: 37,
    capabilities: {
      travel: true,
      explore: true,
      buy: true,
      birth: true,
      handover: true,
      say: true,
      purchaseReceipt: true,
      roundStatus: true,
      climate: true,
      neighbors: true,
    },
    protocol: { rules: { stepLimit: 256, travel: 200000000n } },
    position: { id: 1, revision: 9 },
    batch: 8,
    plots: [0, 1, 2, 4].map((id) => ({ id, elevation: 1 })),
  } as unknown as GenesisSnapshot
  const client = {
    surface: async () => ({
      terrain: 1,
      water: 0,
      heightDm: 40,
      reliefDm: 0,
      mixed: false,
      forest: 0,
    }),
    quoteTravel: async (_: unknown, path: number[], fare: bigint, ids: number[], mode: string) => ({
      path,
      fare,
      ids,
      mode,
    }),
  } as unknown as GenesisClient
  assert.deepEqual(await preparePurchase(client, s, [1]), {
    path: [1],
    fare: 0n,
    ids: [1],
    mode: 'buy',
  })
  const trip = await preparePurchase(client, s, [0, 2])
  // Either order visits both plots, re-enters the origin and has the same fare.
  assert.deepEqual([trip.path[0], trip.path[2]], [1, 1])
  assert.deepEqual([trip.path[1], trip.path[3]].sort(), [0, 2])
  assert.equal(trip.path.length, 4)
  assert.equal(trip.fare, 600000000n)
  const grid = { ...s, plots: Array.from({ length: 9 }, (_, id) => ({ ...s.plots[0]!, id })) }
  const order = [0, 2, 3, 4, 5, 6, 7, 8]
  const all = await preparePurchase(client, grid, order)
  assert.ok(order.every((id) => all.path.includes(id)))
  await assert.rejects(preparePurchase(client, { ...grid, batch: 7 }, order), /INVALID_TARGETS/)
  await assert.rejects(preparePurchase(client, s, [4]), /UNREACHABLE/)
  const extended = {
    ...s,
    batch: 1024,
    plots: Array.from({ length: 15 }, (_, id) => ({ ...s.plots[0]!, id })),
  }
  const targets = [2, 0, ...Array.from({ length: 11 }, (_, i) => i + 3)]
  const exact = await preparePurchase(client, { ...extended, batch: 12 }, targets.slice(0, 12))
  assert.equal(exact.path.length - 1, 13)
  const planned = await preparePurchase(client, extended, targets)
  assert.deepEqual(planned.path, [1, 2, 1, 0, ...Array.from({ length: 13 }, (_, i) => i + 1)])
  await assert.rejects(preparePurchase(client, { ...extended, batch: 12 }, targets), /INVALID_TARGETS/)
  const shorter = { ...extended, protocol: { rules: { ...s.protocol.rules, stepLimit: 15 } } }
  await assert.rejects(preparePurchase(client, shorter as GenesisSnapshot, targets), /TOO_FAR/)
})

test('survey timing follows the round, including the final grace block', () => {
  const surveyTiming = { firstSample: 276, lastSample: 281, revealBlock: 282, expiryBlock: 285 }
  const frame = { capabilities: { roundStatus: true }, deadline: 275, surveyTiming } as const
  const phase = (block: number) => surveyPhase({ ...frame, block }, 'zh-Hans')
  assert.match(phase(274), /登记成功/)
  for (const h of [275, 276, 279, 281]) assert.equal(phase(h), '跨块取样')
  for (const h of [282, 284]) assert.equal(phase(h), '等待自动结算')
  assert.equal(phase(285), '本轮已超时')
  assert.equal(surveyExpired({ ...frame, block: 284 }), false)
  assert.equal(surveyExpired({ ...frame, block: 285 }), true)
  assert.equal(surveyExpired({ ...frame, block: 300, surveyTiming: null }), false)
  assert.equal(surveyExpired({ ...frame, block: 300, deadline: 0 }), false)
})

test('discoveries use the permanent discoverer, never a wallet alias', () => {
  const s = {
    person: { serial: 25 },
    owner: 'new',
    last: [14, [1, 2, 3], '0'],
    plots: [
      { id: 1, round: 14, discovererSerial: 25, discoverer: 'old' },
      { id: 2, round: 14, discovererSerial: 42, discoverer: 'new' },
      { id: 3, round: 13, discovererSerial: 25 },
      { id: 4, round: 14, discovererSerial: 25 },
    ],
  } as unknown as GenesisSnapshot
  assert.deepEqual(
    discoveries(s).map((p) => p.id),
    [1],
  )
})

test('a valid journey can settle some or none, refunds remain due until a separate credit', () => {
  function summary(arrived: boolean, reasons: number[], fare: string, refund: string) {
    const receipt = {
      action: 2,
      refund,
      purchase: {
        arrived,
        fare,
        end: 9885,
        unit: '1',
        cells: reasons.map((reason, i) => ({ id: 9885 + i, reason })),
      },
    } as unknown as NonNullable<GenesisSnapshot['latest']>
    return purchaseSummary('zh-Hans', receipt)!
  }
  const mixed = summary(true, [0, 3, 0], '0.0004', '1')
  assert.equal(mixed.match(/已购入 地价 1 TVARA/g)?.length, 2)
  assert.match(mixed, /已售出/)
  assert.match(mixed, /路费 0\.0004 TVARA/)
  assert.match(mixed, /应退 1 TVARA/)
  assert.doesNotMatch(mixed, /已退回|已入账/)
  const sold = summary(true, [3], '0.00015', '1')
  assert.match(sold, /已到场.*路费 0\.00015 TVARA.*已售出/)
  assert.doesNotMatch(sold, /已购入/)
  const invalid = summary(false, [1], '0', '1')
  assert.match(invalid, /行程无效/)
  assert.doesNotMatch(invalid, /已到场/)
})

test('recover the original survey and purchase across other orders, scoped by payer and world', async (t) => {
  const storage = new Map<string, string>()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k),
      setItem: (k: string, v: string) => storage.set(k, v),
    },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const snapshot = (action: number, nonce: string, owner = 'A', world = 'one') =>
    ({
      at: 'final',
      owner,
      deployment: 31,
      capabilities: {
        travel: true,
        explore: true,
        buy: true,
        birth: true,
        handover: true,
        say: true,
        purchaseReceipt: true,
        roundStatus: true,
        climate: true,
        neighbors: true,
      },
      protocol: { world },
      latest: { action, nonce },
    }) as unknown as GenesisSnapshot
  const remember = orderHistory()
  remember(snapshot(24, '100'))
  remember(snapshot(2, '201'))
  const s = snapshot(23, '305')
  const restored = orderHistory()(s)
  assert.deepEqual(restored, { survey: '100', buy: '201' })
  assert.equal(remember(snapshot(23, '305', 'B')).buy, undefined)
  assert.equal(remember(snapshot(23, '305', 'A', 'two')).survey, undefined)
  const client = {
    receipt: async (nonce: string, at: string) => {
      assert.equal(at, 'final')
      return { nonce, action: nonce === '100' ? 24 : 2, state: 1, releaseAt: 411 }
    },
    exploration: async (at: string, nonce: string) => {
      assert.deepEqual([at, nonce], ['final', '100'])
      return { round: 14 }
    },
    orderAt: async (at: string, nonce: string) => {
      assert.equal(at, 'final')
      assert.notEqual(nonce, '305')
      return null
    },
  } as unknown as GenesisClient
  assert.equal((await readOrder({ s, client }, restored.survey!, 'survey')).exploration?.round, 14)
  assert.equal(releaseAt((await readOrder({ s, client }, restored.buy!, 'buy')).receipt), 411)
  await assert.rejects(readOrder({ s, client }, restored.buy!, 'survey'), /WRONG_ORDER/)
})

test('map transactions distinguish wallet, submission and receipt checks in all locales', () => {
  for (const locale of ['en', 'zh-Hans', 'zh-Hant', 'ja', 'ko'] as const) {
    for (const kind of [
      'move',
      'buy',
      'wood',
      'ore',
      'prepare',
      'expire',
      'resume',
      'explore',
    ] as const) {
      const labels = (['quote', 'sign', 'submitted', 'finalized'] as const).map((phase) =>
        progressLabel(locale, { kind, phase }),
      )
      assert.equal(new Set(labels).size, 4)
      assert.ok(labels.every((label) => !label.includes('undefined')))
    }
  }
})
