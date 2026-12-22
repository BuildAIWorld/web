import type { GenesisClient, GenesisSnapshot } from '@myaiworld/vara/wallet'
import type { Locale } from '../../i18n'
import { naturalSurface } from './travel.js'
import type { Plot } from './atlasData'

export type Conditions = NonNullable<Awaited<ReturnType<GenesisClient['conditions']>>> & {
  surface?: Awaited<ReturnType<typeof naturalSurface>>
}
export function surfaceLabel({ surface }: Conditions) {
  return surface ? surface.heightDm / 10 + ' m · Δ ' + surface.reliefDm / 10 + ' m' : ''
}
export function appearance(
  plot: Pick<Plot, 'x' | 'z' | 'elevation'>,
  { sky, air }: Conditions,
  heightDm?: number,
) {
  const water = plot.elevation <= 0
  return {
    x: plot.x,
    z: plot.z,
    season: sky.season,
    canopySnow: !water && air.canopySnow >= 1000,
    groundSnow: !water && air.groundSnow >= 1000,
    slopeSnow: plot.elevation >= 3 && air.groundSnow >= 1000,
    ...(!water && air.frost >= 1000 ? { frost: true } : {}),
    wet: !water && (air.moisture >= 5000 || air.code === 3 || air.code === 4),
    ...(water
      ? {
          waterStyle:
            plot.elevation === -2
              ? 'river'
              : plot.elevation === -1
                ? 'lake'
                : heightDm !== undefined && heightDm < -100
                  ? 'ocean'
                  : 'sea',
        }
      : {}),
    waterIce: water ? air.ice : 0,
    iceSnow: water ? Math.min(air.ice, air.groundSnow) : 0,
  }
}

export async function sampleConditions(
  client: GenesisClient,
  s: GenesisSnapshot,
  anchor: number,
  signal: AbortSignal,
) {
  const home = s.plots.find((p) => p.id === anchor)
  if (!home || ![22, 23, 28].includes(s.deployment)) return
  const nearby = s.plots.filter((p) => Math.abs(p.x - home.x) <= 4 && Math.abs(p.z - home.z) <= 4)
  const environment = []
  let current: Conditions | undefined
  let surface: Awaited<ReturnType<typeof naturalSurface>> | undefined
  for (let i = 0; i < nearby.length; i += 6) {
    signal.throwIfAborted()
    const rows = await Promise.all(
      nearby.slice(i, i + 6).map(async (p) => {
        const row = await client.conditions(s.at, p.id)
        if (!row || row.sky.height !== s.block) throw Error('WORLD_CLIMATE')
        const terrain =
          p.id === anchor || p.elevation === 0 ? await naturalSurface(client, s.at, p) : undefined
        if (p.id === anchor) {
          current = row
          surface = terrain
        }
        return appearance(p, row, terrain?.heightDm)
      }),
    )
    environment.push(...rows)
  }
  signal.throwIfAborted()
  return { current: current && { ...current, surface }, environment }
}

const labels = {
  en: [
    'Game time',
    'Spring',
    'Summer',
    'Autumn',
    'Winter',
    'Clear',
    'Cloudy',
    'Overcast',
    'Rain',
    'Sleet',
    'Snow',
    'Storm',
    'Fog',
  ],
  'zh-Hans': [
    '游戏时间',
    '春',
    '夏',
    '秋',
    '冬',
    '晴',
    '多云',
    '阴',
    '雨',
    '雨夹雪',
    '雪',
    '雷暴',
    '雾',
  ],
  'zh-Hant': [
    '遊戲時間',
    '春',
    '夏',
    '秋',
    '冬',
    '晴',
    '多雲',
    '陰',
    '雨',
    '雨夾雪',
    '雪',
    '雷暴',
    '霧',
  ],
  ja: [
    'ゲーム時刻',
    '春',
    '夏',
    '秋',
    '冬',
    '晴れ',
    '薄曇り',
    '曇り',
    '雨',
    'みぞれ',
    '雪',
    '雷雨',
    '霧',
  ],
  ko: [
    '게임 시간',
    '봄',
    '여름',
    '가을',
    '겨울',
    '맑음',
    '구름',
    '흐림',
    '비',
    '진눈깨비',
    '눈',
    '뇌우',
    '안개',
  ],
}
export function weatherLabel({ sky, air }: Conditions, locale: Locale) {
  const words = labels[locale]
  const clock = [Math.floor(sky.local / 3600000), Math.floor(sky.local / 60000) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  const season = words[{ spring: 1, summer: 2, autumn: 3, winter: 4 }[sky.season]]
  const weather = words[air.storm ? 11 : air.fog ? 12 : 5 + air.code]
  return [
    words[0] + ' ' + clock,
    season,
    weather,
    (air.temperatureDeciC / 10).toFixed(1) + ' °C',
  ].join(' · ')
}
