import type { CameraView } from './scene.js'
export type Route = {
  page: 'world' | 'continent' | 'country'
  country?: string
  plot?: string
  walk?: boolean
}

export function parseRoute(path: string): Route {
  const site = /^\/vara\/land\/(-?\d{1,6})\/(-?\d{1,6})(?:\/(walk))?\/?$/.exec(path)
  if (site)
    return {
      page: 'continent',
      plot: Number(site[1]) + ',' + Number(site[2]),
      ...(site[3] ? { walk: true } : {}),
    }
  const match = /^\/vara(?:\/(aurora|solara)(?:\/land\/(-?\d{1,5})\/(-?\d{1,5}))?)?\/?$/.exec(path)
  if (!match) return { page: 'world' }
  const [, country, x, z] = match
  if (!country) return { page: 'continent' }
  return { page: 'country', country, plot: x && z ? Number(x) + ',' + Number(z) : undefined }
}
export function countryPath(country: string, plot?: string) {
  return '/vara/' + country + (plot ? '/land/' + plot.replace(',', '/') : '')
}

export function cameraView(raw: string | null): CameraView | undefined {
  try {
    const value = JSON.parse(raw ?? 'null')
    if (
      Number.isFinite(value?.angle) &&
      Number.isFinite(value.zoom) &&
      value.zoom >= 0.7 &&
      value.zoom <= 4
    )
      return { angle: value.angle, zoom: value.zoom }
  } catch {}
}
export function storageKey(environment: string, genesis: string, address?: string) {
  return ['myaiworld', 'position', environment, genesis, address ?? 'guest'].join('.')
}
