import type { Landscape, SurveyedTile } from '@myaiworld/assets/models.js'
import { SIDE, type Parcel, type Node } from '../app/sceneParcel'
import { tileFor } from './survey'

type Point = [number, number, number]
type Face = {
  vertices: Point[]
  left: number
  right: number
  front: number
  back: number
  top: number
}
type Position = { x: number; z: number }

const footprints = new WeakMap<SurveyedTile, Face[]>()
const half = SIDE / 2
const radius = 0.38

// Query the same near-detail faces even when the adjacent mesh is still queued.
// Small chips embedded in the slope remain walkable. Never include the ground batch,
// survey markers or the separately managed resource slots.
function rocks(tile: SurveyedTile) {
  const cached = footprints.get(tile)
  if (cached) return cached
  const faces: Face[] = []
  tile.details({
    tier() {},
    face(vertices) {
      if (!vertices.some(([x, y, z]) => y - tile.sample(x, z).height > 0.18)) return
      const xs = vertices.map((v) => v[0]),
        zs = vertices.map((v) => v[2])
      faces.push({
        vertices,
        left: Math.min(...xs),
        right: Math.max(...xs),
        front: Math.min(...zs),
        back: Math.max(...zs),
        top: Math.max(...vertices.map((v) => v[1])),
      })
    },
  })
  footprints.set(tile, faces)
  return faces
}

// A disc touches a projected face if its centre is inside or within reach of an edge.
// The edge test also covers vertical faces with a degenerate projection.
function touches(face: Face, x: number, z: number, r: number) {
  if (x + r < face.left || x - r > face.right || z + r < face.front || z - r > face.back)
    return false
  let inside = false,
    a = face.vertices.at(-1)!
  for (const b of face.vertices) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      u = x - a[0],
      v = z - a[2]
    const length = dx * dx + dz * dz
    const t = length ? Math.max(0, Math.min(1, (u * dx + v * dz) / length)) : 0
    if ((u - t * dx) ** 2 + (v - t * dz) ** 2 <= r * r) return true
    if (a[2] > z !== b[2] > z && u < (v * dx) / dz) inside = !inside
    a = b
  }
  return inside
}

export function rockTop(
  parcels: Parcel[],
  land: Landscape | undefined,
  x: number,
  z: number,
  reach = radius,
) {
  let top = -Infinity
  for (const p of parcels) {
    const u = x - p.dx,
      v = z - p.dz
    if (
      !p.survey ||
      (p.elevation !== 3 && p.elevation !== 4) ||
      p.prepared ||
      Math.max(Math.abs(u), Math.abs(v)) > half + reach
    )
      continue
    for (const face of rocks(tileFor(p, land)!)) {
      if (face.top > top && touches(face, u, v, reach)) top = face.top
    }
  }
  return top
}

export function resourceRadius(n: Node) {
  return n.kind === 'wood' ? 0.43 : 0.58
}

export function freeStart(parcels: Parcel[], land: Landscape | undefined, nodes: Node[]) {
  if (rockTop(parcels, land, 0, 0) === -Infinity) return
  // Prefer room to take a first step over the first narrow crack between slabs.
  let fallback: Position | undefined
  for (let i = 1; i * 0.16 < half; i++) {
    for (let j = 0; j < 6 * i; j++) {
      const angle = (Math.PI * j) / (3 * i),
        x = 0.16 * i * Math.cos(angle),
        z = 0.16 * i * Math.sin(angle)
      const clear = (extra: number) =>
        rockTop(parcels, land, x, z, radius + extra) === -Infinity &&
        nodes.every((n) => Math.hypot(x - n.x, z - n.z) > resourceRadius(n) + extra)
      if (clear(0.4)) return { x, z }
      if (!fallback && clear(0)) fallback = { x, z }
    }
  }
  return fallback
}

// Called after resource separation and before committing the shared-edge transition.
// The fastest step is 0.21 m. Test both tangent components rather than letting a
// diagonal approach pin the walker against a wall.
export function slidePastRocks(
  parcels: Parcel[],
  land: Landscape | undefined,
  from: Position,
  to: Position,
) {
  const clear = (x: number, z: number) => rockTop(parcels, land, x, z) === -Infinity
  if (clear(to.x, to.z)) return
  const alongX = clear(to.x, from.z)
  if (clear(from.x, to.z) && (!alongX || Math.abs(to.z - from.z) > Math.abs(to.x - from.x)))
    to.x = from.x
  else {
    if (!alongX) to.x = from.x
    to.z = from.z
  }
}
