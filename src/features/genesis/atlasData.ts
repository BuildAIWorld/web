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

type ResidentPoint = Point & { self: boolean }
type Marker = ResidentPoint & { count: number; grouped: boolean }

// Use screen pixels so separation follows zoom. Reserve the local
// player's anchor first. A group never moves the anchor to an unoccupied tile.
export function residentMarkers(points: ResidentPoint[], zoom: number) {
  const plots = new Map<string, Marker>()
  for (const p of points) {
    const key = p.x + ':' + p.z
    const marker = plots.get(key)
    if (marker) {
      marker.count++
      marker.self ||= p.self
    } else plots.set(key, { ...p, count: 1, grouped: false })
  }
  const rows = [...plots.values()]
  if (zoom >= 36) return rows
  const bins = new Map<string, Marker[]>()
  const result: Marker[] = []
  const span = (m: Marker) => m.count === 1 ? 10 : 15 + String(m.count).length * 4
  function add(row: Marker) {
    const x = Math.floor(row.x / 64)
    const z = Math.floor(row.z / 24)
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = z - 1; j <= z + 1; j++) {
        const near = bins.get(i + ':' + j)?.find(
          (m) => Math.abs(m.z - row.z) < 23 && Math.abs(m.x - row.x) < span(m) + span(row) + 2,
        )
        if (near) {
          near.count += row.count
          near.grouped = true
          return
        }
      }
    const key = x + ':' + z
    const bin = bins.get(key) ?? []
    bin.push(row)
    bins.set(key, bin)
    result.push(row)
  }
  for (const row of rows) if (row.self) add(row)
  for (const row of rows) if (!row.self) add(row)
  return result
}
