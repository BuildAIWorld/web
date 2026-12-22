import { test } from 'node:test'
import assert from 'node:assert/strict'
import { type GenesisClient, type GenesisSnapshot } from '@myaiworld/vara/wallet'
import { prepareTravel } from '../src/features/genesis/travel.js'

test('only revealed surfaces feed the quote and walking never changes the origin', async () => {
  const plots = [0, 1].map((id) => ({ id, x: id - 128, z: -128, mask: 2 }))
  const s = {
    plots,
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
  const targets = Array.from({ length: 10 }, (_, i) => 11 - i)
  assert.deepEqual(await prepareTravel(client, s, targets), {
    path: [0, 1],
    fare: 150000000n,
    targets,
  })
  assert.deepEqual((await prepareTravel(client, s, [], 1)).path, [0, 1])
  assert.deepEqual(reads, [0, 1])
  await assert.rejects(prepareTravel(client, s, [3]), /INVALID_TARGETS/)
  assert.equal(s.position?.id, 0)
})

import { preparePurchase } from '../src/features/genesis/travel.js'
test('buy uses the recorded position and every selected cell, including a free zero-step visit', async () => {
  const s = {
    deployment: 28,
    position: { id: 1, revision: 9 },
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
  assert.deepEqual(trip.path, [1, 0, 1, 2])
  assert.equal(trip.fare, 300000000n)
  await assert.rejects(preparePurchase(client, s, [4]), /UNREACHABLE/)
})
