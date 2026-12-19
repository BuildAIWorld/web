import { key } from '@myaiworld/game-core'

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
export type Parcel = Site & { joined: boolean; dx: number; dz: number }
export type Node = { kind: Resource; slot: number; x: number; z: number }
export const axes = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const

// Authority stays on chain. Joining only removes visual seams between shared titles.
export function surroundings<T extends Site & { owner?: string }>(plots: T[], home: T) {
  const byKey = new Map(plots.map((p) => [key(p), p]))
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
  for (const { x, z, id, elevation, wood, ore, initial, prepared } of plots) {
    if (Math.max(Math.abs(x - home.x), Math.abs(z - home.z)) > 1) continue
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
  return { parcels, area: estate.size * SIDE * SIDE }
}

export type MountParcel = (
  canvas: HTMLCanvasElement,
  parcels: Parcel[],
  pick: (node?: Node) => void,
  visit: (p: Parcel) => void,
  locked: () => boolean,
  model: number,
  arrival: boolean,
) => {
  refresh: (next: Parcel[]) => void
  act: (action: Resource | 'prepare' | 'buy') => void
  clear: () => void
  zoom: (factor: number) => void
  view: (walk: boolean) => void
  dispose: () => void
}
