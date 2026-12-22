import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { GenesisClient } from '@myaiworld/vara/wallet'

import { atmosphereAt } from '../src/features/world/sky.js'
test('overview uses one pinned solar cycle and four public air samples only', async () => {
  let bad = false
  let calls = 0
  const client = {
    async sky(at: string) {
      assert.equal(at, 'pin')
      return {
        height: 8,
        local: 43200000,
        daylight: 43200000,
        latitude: 40000000,
        elapsed: 0,
        season: 'spring',
      }
    },
    async weather(at: string) {
      calls++
      assert.equal(at, 'pin')
      return { height: bad ? 9 : 8, slot: 0, cloud: 4200 }
    },
  } as unknown as GenesisClient
  const sky = await atmosphereAt(client, 'pin', 524280, -524288)
  assert.equal(calls, 4)
  assert.equal(sky.hourAngle, 0)
  assert.equal(sky.height, 8)
  assert.deepEqual(sky.clouds, [0.42, 0.42, 0.42, 0.42])
  bad = true
  await assert.rejects(atmosphereAt(client, 'pin'), /WORLD_CLIMATE/)
})

import { overview, eastern } from '../src/app/sceneGlobe.js'
import type { WorldSky } from '../src/app/scene.js'

test('one final height drives local sunrise, midnight rollover and opposite seasons', () => {
  const sky: WorldSky = {
    height: 412,
    local: 21600000,
    daylight: 43200000,
    hourAngle: -Math.PI / 2,
    declination: 0,
    season: 'spring',
    clouds: [0, 0, 0, 0],
  }
  assert.deepEqual(overview('Vara', sky), {
    height: 412,
    local: 21600000,
    season: 'spring',
    day: true,
  })
  assert.deepEqual(overview('Ethereum', sky), {
    height: undefined,
    local: 22 * 3600000,
    season: 'spring',
    day: false,
  })
  assert.deepEqual(overview('BSC', sky), {
    height: undefined,
    local: 14 * 3600000,
    season: 'autumn',
    day: true,
  })
  assert.equal(overview('Vara', { ...sky, local: 64800000 }).day, false)
  assert.equal(overview('BSC', { ...sky, local: 64800000 }).local, 7200000)
  for (const [season, south] of [
    ['spring', 'autumn'],
    ['summer', 'winter'],
    ['autumn', 'spring'],
    ['winter', 'summer'],
  ] as const) {
    assert.equal(overview('BSC', { ...sky, season }).season, south)
  }
  assert.equal(eastern('Vara'), true)
  assert.equal(eastern('Ethereum'), false)
  assert.equal(eastern('BSC'), false)
})
