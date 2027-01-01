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

// Trace in world coordinates. A missing neighbor beyond the read window is inconclusive.
export function traceExploration(
  path: Pick<Path2D, 'moveTo' | 'lineTo'>,
  bounds: ReturnType<typeof coverage>,
  loaded: ReadonlyMap<number, Point>,
  plot: Point,
) {
  if (!bounds || !inside(bounds, plot)) return
  const { x, z } = plot
  function unknown(a: number, b: number) {
    if (!inside(bounds, { x: a, z: b })) return false
    const id = cell(a, b)
    return id !== undefined && !loaded.has(id)
  }
  if (unknown(x - 1, z)) {
    path.moveTo(x, z)
    path.lineTo(x, z + 1)
  }
  if (unknown(x + 1, z)) {
    path.moveTo(x + 1, z)
    path.lineTo(x + 1, z + 1)
  }
  if (unknown(x, z - 1)) {
    path.moveTo(x, z)
    path.lineTo(x + 1, z)
  }
  if (unknown(x, z + 1)) {
    path.moveTo(x, z + 1)
    path.lineTo(x + 1, z + 1)
  }
}

export function originRing(zoom: number) {
  // Clear the farthest corner of the 3 × 3 patch, even just before detail mode.
  const radius = Math.max(12, 1.5 * Math.SQRT2 * zoom + 3)
  return { radius, label: radius + 15 }
}

export function loadedChoices(bounds: ReturnType<typeof coverage>, choices: Set<number>) {
  if (bounds) for (const id of choices) if (!inside(bounds, worldPoint(id))) choices.delete(id)
  return choices
}
export function windowAt(x: number, z: number, span: number) {
  const axis = (n: number) => Math.min(524287, Math.max(-524288, Math.floor(n)))
  return { x: axis(x), z: axis(z), radius: Math.min(128, Math.max(8, Math.ceil(span / 2) + 4)) }
}
type Extent = {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  count: number
  complete: boolean
}

// Only the rectangle survives viewport changes. Never retain titles or stock here.
export function exploredExtent(s: GenesisSnapshot, previous?: Extent): Extent {
  const count = revealed(s)
  const prior = previous && previous.count <= count ? previous : undefined
  let minX = prior?.minX ?? Infinity, maxX = prior?.maxX ?? -Infinity
  let minZ = prior?.minZ ?? Infinity, maxZ = prior?.maxZ ?? -Infinity
  function include({ x, z }: Point, margin = 0) {
    minX = Math.min(minX, x - margin)
    maxX = Math.max(maxX, x + margin)
    minZ = Math.min(minZ, z - margin)
    maxZ = Math.max(maxZ, z + margin)
  }
  // Every confirmed origin comes with its nine-cell ring, even outside this window.
  for (const id of s.centers) include(worldPoint(id), 1)
  for (const p of s.plots) include(p)
  if (!Number.isFinite(minX)) include({ x: 0, z: 0 })
  const complete = count === s.plots.length || count === s.centers.length * 9 ||
    (prior?.count === count && prior?.complete === true)
  return { minX, maxX, minZ, maxZ, count, complete }
}

export function atlasFit(area: Extent, width: number, height: number) {
  const cols = Math.max(9, area.maxX - area.minX + 1)
  const rows = Math.max(9, area.maxZ - area.minZ + 1)
  // Match the legend, title and action dock layouts in atlas.css and journey.css.
  const portrait = width <= 740 && height >= width
  const landscape = height <= 650 && width > height
  const left = landscape ? Math.min(294, width * 0.46) : portrait ? width * 0.08 : Math.min(250, width * 0.28)
  const right = landscape ? 78 : left
  const top = portrait ? 254 : landscape ? 161 : 170
  const bottom = portrait ? 210 : landscape ? 48 : 186
  const zoom = Math.min(72, Math.max(75, width - left - right) / cols,
    Math.max(78, height - top - bottom) / rows)
  return {
    x: (area.minX + area.maxX + 1) / 2 - (left - right) / (2 * zoom),
    z: (area.minZ + area.maxZ + 1) / 2 - (top - bottom) / (2 * zoom),
    zoom,
  }
}

export function settleCamera(area: Extent, width: number, height: number, view: Point & { zoom: number }) {
  const fit = atlasFit(area, width, height)
  // Even a partial snapshot knows every origin. Zooming out must still return to them.
  if (view.zoom <= fit.zoom) return fit
  // Closer views can pan beyond the known extent to discover further terrain.
  if (!area.complete) {
    const limit = (v: number) => Math.max(-524288, Math.min(524287.5, v))
    return { x: limit(view.x), z: limit(view.z), zoom: view.zoom }
  }
  const zoom = view.zoom
  const freedom = Math.min(1, (zoom / fit.zoom - 1) * 2)
  const limit = (v: number, start: number, min: number, max: number) => {
    const low = start + (min - 1 - start) * freedom
    const high = start + (max + 2 - start) * freedom
    return Math.max(low, Math.min(high, v))
  }
  return {
    x: limit(view.x, fit.x, area.minX, area.maxX),
    z: limit(view.z, fit.z, area.minZ, area.maxZ),
    zoom,
  }
}

export function elasticZoom(value: number, minimum: number, reduced: boolean) {
  if (value >= minimum) return Math.min(96, value)
  if (reduced) return minimum
  const excess = 1 - value / minimum
  return minimum * (1 - excess / (1 + 10 * excess))
}

export function atlasWindow(area: Extent, x: number, z: number, span: number, fitted = false) {
  const view = windowAt(x, z, span)
  if ((!area.complete && !fitted) || view.radius < 128) return view
  // A small screen may put the overview off-center to avoid the action dock.
  const midX = Math.floor((area.minX + area.maxX + 1) / 2)
  const midZ = Math.floor((area.minZ + area.maxZ + 1) / 2)
  const radius = Math.max(midX - area.minX, midZ - area.minZ)
  if (radius > 128 || Math.max(Math.abs(x - midX), Math.abs(z - midZ)) > span / 2)
    return view
  // When the count is incomplete use all of the available window to find new edges.
  return { x: midX, z: midZ, radius: area.complete ? Math.min(128, Math.max(8, radius + 4)) : 128 }
}

type WindowRequest = ReturnType<typeof windowAt> | undefined

// A recovery must wait for a read started after the quote failed. A pan can
// supersede that read, in which case the next window completes the recovery.
export function atlasPoll(read: () => Promise<'updated' | 'failed' | 'stale'>) {
  let running = false
  let again = false
  let stopped = false
  let waiting: ((updated: boolean) => void) | undefined
  let recovery: Promise<boolean> | undefined

  async function poll() {
    if (stopped) return
    if (running) {
      again = true
      return
    }
    running = true
    do {
      again = false
      const complete = waiting
      const result = await read().catch(() => 'failed')
      if (complete && !stopped && result !== 'stale') {
        waiting = undefined
        recovery = undefined
        complete(result === 'updated')
      }
    } while (again && !stopped)
    running = false
  }
  return {
    poll,
    refresh() {
      if (stopped) return Promise.resolve(false)
      if (!recovery) {
        recovery = new Promise<boolean>((resolve) => {
          waiting = resolve
        })
        void poll()
      }
      return recovery
    },
    stop() {
      stopped = true
      waiting?.(false)
    },
  }
}

// A distant jump can show a small, fully verified frame before its surroundings.
// Never combine two snapshots, even when both arrived during the same gesture.
export async function loadAtlasWindow(
  view: WindowRequest,
  previous: GenesisSnapshot['viewport'],
  read: (step: WindowRequest) => Promise<GenesisSnapshot>,
  current: () => boolean,
  publish: (snapshot: GenesisSnapshot) => void,
) {
  const distant = view && view.radius > 16 && previous && !inside(previous, view)
  const steps = distant ? [{ ...view, radius: 8 }, view] : [view]
  for (const step of steps) {
    if (!current()) return
    const snapshot = await read(step)
    if (!current()) return
    publish(snapshot)
  }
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
