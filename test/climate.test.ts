import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { GenesisClient, GenesisSnapshot } from '@myaiworld/vara/game'
import {
  appearance,
  landform,
  surfaceLabel,
  sampleConditions,
  weatherLabel,
  type Conditions,
} from '../src/features/genesis/climate.js'

const conditions = {
  sky: { season: 'winter', height: 32, local: 21600000 },
  air: {
    temperatureDeciC: -25,
    code: 5,
    groundSnow: 7600,
    ice: 5100,
    canopySnow: 3200,
    moisture: 5000,
  },
} as Conditions

test('river labels preserve bed elevation and show the measured outlet separately', () => {
  assert.deepEqual(
    [-2, -1, 0, 1, 2, 3, 4].map((e) => landform(e, 'zh-Hans')),
    ['河流', '水池', '海域', '平原', '高原', '缓坡', '陡坡'],
  )
  const row = {
    ...conditions,
    surface: {
      heightDm: 28,
      reliefDm: 6,
      flow: { kind: 6, levelDm: 26, outlet: { side: 3, levelDm: 25 } },
    },
  } as Conditions
  assert.equal(surfaceLabel(row), '2.8 m · Δ 0.6 m · 2.6 m ↓ 2.5 m')
  assert.equal(surfaceLabel(conditions), '')
})

test('chain local time, snow and water remain independent', () => {
  const land = { x: 3, z: 1, elevation: 4 }
  assert.equal(weatherLabel(conditions, 'zh-Hans'), '游戏时间 06:00 · 冬 · 雪 · -2.5 °C')
  assert.deepEqual(appearance(land, conditions), {
    x: 3,
    z: 1,
    season: 'winter',
    canopySnow: true,
    groundSnow: true,
    slopeSnow: true,
    wet: true,
    waterIce: 0,
    iceSnow: 0,
  })
  const sea = appearance({ ...land, elevation: -1 }, conditions)
  assert.equal(sea.waterStyle, 'lake')
  assert.equal(appearance({ ...land, elevation: 0 }, conditions, -101).waterStyle, 'ocean')
  assert.equal(appearance({ ...land, elevation: -2 }, conditions).waterStyle, 'river')
  assert.equal(sea.waterIce, 5100)
  assert.equal(sea.iceSnow, 5100)
  assert.equal(sea.groundSnow, false)
})

test('reject mixed heights and aborted frames without sampling hidden terrain', async () => {
  const scene = {
    at: '0x' + 'ab'.repeat(32),
    capabilities: { climate: true },
    block: 32,
    plots: [
      { x: 3, z: 1, id: 1 },
      { x: 10, z: 1, id: 2 },
    ],
  } as GenesisSnapshot
  let reads = 0
  const client = {
    surface: async () => ({ heightDm: 35, reliefDm: 8 }),
    conditions: async (at: string, id: number) => {
      assert.equal(at, scene.at)
      assert.equal(id, 1)
      reads++
      return conditions
    },
  } as unknown as GenesisClient
  const cancel = new AbortController()
  assert.equal(await sampleConditions(client, scene, 999, cancel.signal), undefined)
  assert.equal(
    await sampleConditions(
      client,
      {
        ...scene,
        capabilities: { ...scene.capabilities, climate: false },
      } as unknown as GenesisSnapshot,
      1,
      cancel.signal,
    ),
    undefined,
  )
  assert.equal((await sampleConditions(client, scene, 1, cancel.signal))?.environment.length, 1)
  const current = { ...scene, deployment: 999 }
  assert.equal((await sampleConditions(client, current, 1, cancel.signal))?.environment.length, 1)
  await assert.rejects(
    sampleConditions(client, { ...scene, block: 33 }, 1, cancel.signal),
    /WORLD_CLIMATE/,
  )
  cancel.abort()
  await assert.rejects(sampleConditions(client, scene, 1, cancel.signal))
  assert.equal(reads, 3)
})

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
