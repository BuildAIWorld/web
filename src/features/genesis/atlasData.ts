import { worldId, worldPoint, type GenesisSnapshot } from '@myaiworld/vara/game'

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
  const span = (m: Marker) => (m.count === 1 ? 10 : 15 + String(m.count).length * 4)
  function add(row: Marker) {
    const x = Math.floor(row.x / 64)
    const z = Math.floor(row.z / 24)
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = z - 1; j <= z + 1; j++) {
        const near = bins
          .get(i + ':' + j)
          ?.find(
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

// Deleting B from A → B → A must not leave a zero-length leg.
export function removeVisit(start: number | undefined, visits: number[], index: number) {
  const next: number[] = []
  visits.forEach((id, i) => {
    if (i !== index && id !== (next.at(-1) ?? start)) next.push(id)
  })
  return next
}

export function pendingCells(ids: readonly number[], revealed: ReadonlyMap<number, unknown>) {
  return new Set(ids.filter((id) => !revealed.has(id)))
}

export function surveyView(ids: ReadonlySet<number>, width: number, height: number) {
  if (!ids.size) return
  const points = Array.from(ids, worldPoint)
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z)
  const left = Math.min(...xs),
    right = Math.max(...xs) + 1
  const top = Math.min(...zs),
    bottom = Math.max(...zs) + 1
  const spanX = width < 740 ? width * 0.64 : width * 0.55
  const spanZ = height < 550 ? height * 0.32 : height * 0.42
  return {
    center: { x: (left + right) / 2, z: (top + bottom) / 2 },
    zoom: Math.min(96, spanX / (right - left), spanZ / (bottom - top)),
  }
}

// Only receives a verified journey from arrivals(). The last waypoint is the settled position.
export function atlasStride(path: readonly number[], elapsed: number) {
  const legs = path.length - 1
  if (legs < 1 || elapsed < 0) return
  const duration = Math.min(8500, legs * 970)
  if (elapsed >= duration) return
  const progress = (elapsed / duration) * legs
  const index = Math.floor(progress)
  const from = worldPoint(path[index]!),
    to = worldPoint(path[index + 1]!)
  const dx = to.x - from.x,
    dz = to.z - from.z
  const fraction = progress - index
  return {
    x: from.x + dx * fraction,
    z: from.z + dz * fraction,
    yaw: Math.atan2(dx, -dz),
    phase: Math.PI * 2 * progress * Math.min(1.5, (2 * duration) / (1000 * legs)),
  }
}

export function revealed(s: GenesisSnapshot) {
  return s.revealed
}
export function coverage(s: GenesisSnapshot) {
  return s.viewport
}
export function inside(bounds: ReturnType<typeof coverage>, { x, z }: Point) {
  return !bounds || (x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ)
}
export function loadedChoices(bounds: ReturnType<typeof coverage>, choices: Set<number>) {
  if (bounds) for (const id of choices) if (!inside(bounds, worldPoint(id))) choices.delete(id)
  return choices
}
export function windowAt(x: number, z: number, span: number) {
  const axis = (n: number) => Math.min(524287, Math.max(-524288, Math.floor(n)))
  return { x: axis(x), z: axis(z), radius: Math.min(128, Math.max(8, Math.ceil(span / 2) + 4)) }
}
type AddressCodec = Pick<typeof import('@myaiworld/vara/game').plotGrid, 'plotCode' | 'plotPoint'>
export function plotLookup({ plotGrid: { plotCode, plotPoint } }: { plotGrid: AddressCodec }) {
  return {
    code: (point: Point) => String(plotCode(point.x, point.z)),
    find(code: string) {
      try {
        const p = plotPoint(code)
        return worldId(p.x, p.z)
      } catch {
        return undefined
      }
    },
  }
}
