import { key } from '@myaiworld/game-core'

import type { SurveyPlot, Weather } from '@myaiworld/assets/models.js'

export const SIDE = 16
export type Resource = 'wood' | 'ore'
export type Site = {
  x: number
  z: number
  id: number
  elevation: number
  wood: number
  ore: number
  initial: [number, number]
  prepared: boolean
}
export type SurveyWindow = { plots: readonly SurveyPlot[]; halo: readonly SurveyPlot[] }
export type Parcel = Site & { joined: boolean; dx: number; dz: number; survey?: SurveyWindow }
export type Node = { kind: Resource; slot: number; x: number; z: number }
export const axes = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const

// Authority stays on chain. Joining only removes visual seams between shared titles.
export function surroundings<T extends Site & { owner?: string }>(
  plots: T[] | ReadonlyMap<string, T>,
  home: T,
  radius = 1,
) {
  const byKey = Array.isArray(plots) ? new Map(plots.map((p) => [key(p), p])) : plots
  const estate = new Set([key(home)])
  if (home.owner) {
    const queue = [home]
    for (const p of queue)
      for (const [dx, dz] of axes) {
        const k = key({ x: p.x + dx, z: p.z + dz })
        const next = byKey.get(k)
        if (next?.owner === home.owner && !estate.has(k)) {
          estate.add(k)
          queue.push(next)
        }
      }
  }
  const parcels: Parcel[] = []
  for (let x = home.x - radius; x <= home.x + radius; x++) {
    for (let z = home.z - radius; z <= home.z + radius; z++) {
      const plot = byKey.get(key({ x, z }))
      if (!plot) continue
      const { id, elevation, wood, ore, initial, prepared } = plot
      parcels.push({
        x,
        z,
        id,
        elevation,
        wood,
        ore,
        initial,
        prepared,
        joined: estate.has(key({ x, z })),
        dx: (x - home.x) * SIDE,
        dz: (z - home.z) * SIDE,
      })
    }
  }
  parcels.sort((a, b) => Math.hypot(a.dx, a.dz) - Math.hypot(b.dx, b.dz))
  return { parcels, area: estate.size * SIDE * SIDE }
}

export type NeighborFigure = {
  serial: number
  name: string
  id: number
  model: number
  speech?: string
}
export type MountParcel = (
  canvas: HTMLCanvasElement,
  parcels: Parcel[],
  pick: (node?: Node) => void,
  visit: (p: Parcel) => void,
  locked: () => boolean,
  model: number,
  arrival: boolean,
  ready?: () => void,
  streamFailure?: (failed: boolean) => void,
) => {
  residents: (rows: NeighborFigure[]) => void
  weather: (value?: Weather) => void
  refresh: (next: Parcel[]) => void
  act: (action: Resource | 'prepare' | 'buy') => void
  clear: () => void
  zoom: (factor: number) => void
  view: (walk: boolean) => void
  dispose: () => void
}
