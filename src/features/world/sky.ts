import type { GenesisClient } from '@myaiworld/vara/wallet'
import { worldId } from '@myaiworld/vara/wallet'
import type { WorldSky } from '../../app/scene.js'

export async function atmosphereAt(
  client: Pick<GenesisClient, 'sky' | 'weather'>,
  at: string,
  x = 0,
  z = 0,
  dx = 262144,
  dz = 81920,
): Promise<WorldSky> {
  const bound = (n: number) => Math.max(-524288, Math.min(524287, Math.round(n)))
  const point = (a: number, b: number) => worldId(bound(x + a), bound(z + b))
  const [sky, ...air] = await Promise.all([
    client.sky(at, point(0, 0)),
    client.weather(at, point(-dx, dz)),
    client.weather(at, point(dx, dz)),
    client.weather(at, point(-dx, -dz)),
    client.weather(at, point(dx, -dz)),
  ])
  const { local, daylight, latitude, season, elapsed, height } = sky
  const cloud = air.map((row) => {
    if (!row || row.height !== height || row.slot !== Math.floor(elapsed / 7200000))
      throw Error('WORLD_CLIMATE')
    return row.cloud / 10000
  })
  const lat = (latitude * Math.PI) / 180000000
  // Invert the local sunrise equation at the central meridian.
  const declination =
    Math.abs(lat) < 0.001
      ? 0
      : Math.atan(-Math.cos((Math.PI * daylight) / 86400000) / Math.tan(lat))
  return {
    height,
    local,
    daylight,
    season,
    hourAngle: Math.PI * (local / 43200000 - 1),
    declination,
    clouds: [cloud[0]!, cloud[1]!, cloud[2]!, cloud[3]!],
  }
}
