import { worldId, worldPoint, type GenesisSnapshot } from '@myaiworld/vara/wallet'

export type Plot = GenesisSnapshot['plots'][number]
export type Point = { x: number; z: number }
export function cell(x: number, z: number) {
  if (x < -524288 || x >= 524288 || z < -524288 || z >= 524288) return undefined
  return worldId(x, z)
}
// A circular stencil is independent of the allocation order and crosses the v1 ID seam.
export function sample<T extends Point>(plots: ReadonlyMap<number, T>, id: number) {
  const origin = worldPoint(id)
  const tiles: { x: number; z: number; plot: T }[] = []
  if (!plots.has(id)) return tiles
  for (let z = -4; z <= 4; z++)
    for (let x = -4; x <= 4; x++) {
      if (x * x + z * z > 20) continue
      const k = cell(origin.x + x, origin.z + z)
      const plot = k === undefined ? undefined : plots.get(k)
      if (plot) tiles.push({ x, z, plot })
    }
  return tiles
}
