import { SIDE, type Parcel, type Site, type Node } from '../app/sceneParcel.js'

import { randomSource as seeded } from '@myaiworld/assets/models.js'

// Nine by nine slots leave a central clearing and a margin at the boundary.
// Stable original amounts keep the other nodes in place after a harvest.
export function deposits(p: Site): Node[] {
  const random = seeded(Math.imul(p.x, 73856093) ^ Math.imul(p.z, 19349663) ^ 83117)
  const slots = Array.from({ length: 81 }, (_, i) => i).filter(
    (i) => Math.abs((i % 9) - 4) > 1 || Math.abs(Math.floor(i / 9) - 4) > 1,
  )
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[slots[i], slots[j]] = [slots[j]!, slots[i]!]
  }
  const result: Node[] = []
  for (const kind of ['wood', 'ore'] as const) {
    const count = p.initial[kind === 'wood' ? 0 : 1]
    for (let slot = 0; slot < count; slot++) {
      const i = slots.pop()
      if (i === undefined) throw Error('Plot resource capacity exceeded')
      const x = ((i % 9) - 4) * 1.68 + (random() - 0.5) * 0.56
      const z = (Math.floor(i / 9) - 4) * 1.68 + (random() - 0.5) * 0.56
      result.push({ kind, slot, x, z })
    }
  }
  return result
}

// The ledger knows amounts, not individual meshes. Prefer the selected slot for
// this visit, and deterministically retire other slots for external updates.
export function reconcile(nodes: Node[], site: Site, removed: Set<Node>, picked?: Node) {
  for (const kind of ['wood', 'ore'] as const) {
    const active = nodes.filter((n) => n.kind === kind && !removed.has(n))
    const delta = active.length - site[kind]
    if (delta <= 0) continue
    let left = delta
    if (picked && active.includes(picked)) {
      removed.add(picked)
      left--
    }
    for (const n of active.reverse()) {
      if (!left) break
      if (!removed.has(n)) {
        removed.add(n)
        left--
      }
    }
  }
  return nodes.filter((n) => !removed.has(n))
}

type Point = { x: number; z: number }

// Cross one shared edge at a time. Carry the overshoot into the next local frame.
export function boundary(parcels: Parcel[], from: Point, to: Point) {
  const half = SIDE / 2
  const dx = Math.abs(to.x) >= half && to.x !== from.x ? Math.sign(to.x) * SIDE : 0
  const dz = Math.abs(to.z) >= half && to.z !== from.z ? Math.sign(to.z) * SIDE : 0
  if (!dx && !dz) return
  const horizontal = dx && parcels.find((p) => p.dx === dx && !p.dz)
  const vertical = dz && parcels.find((p) => p.dz === dz && !p.dx)
  if (dx && !horizontal) to.x = from.x
  if (dz && !vertical) to.z = from.z
  if (horizontal && vertical) {
    const firstX =
      Math.abs((dx / 2 - from.x) * (to.z - from.z)) <= Math.abs((dz / 2 - from.z) * (to.x - from.x))
    if (firstX) to.z = from.z
    else to.x = from.x
    return firstX ? horizontal : vertical
  }
  return horizontal || vertical || undefined
}

export function streamOrder(parcels: Parcel[], heading: Point) {
  const priority = (p: Parcel) =>
    Math.max(Math.abs(p.dx), Math.abs(p.dz)) * 8 -
    (p.dx * heading.x + p.dz * heading.z) +
    Math.hypot(p.dx, p.dz)
  return parcels.filter((p) => p.dx || p.dz).sort((a, b) => priority(a) - priority(b))
}

export function surfaceKey(p: Parcel, near: Parcel[]) {
  const edges = near
    .filter((q) => Math.abs(q.dx - p.dx) + Math.abs(q.dz - p.dz) === SIDE)
    .map(
      (q) =>
        q.id * 4 +
        2 * Number(p.elevation <= 0 && q.elevation > 0) +
        Number(!p.dx && !p.dz && q.joined),
    )
    .sort()
  // Only the surrounding eight records can affect shared corner shading and coast cutouts.
  const context =
    p.survey &&
    [p.survey.plots, p.survey.halo]
      .map((group) =>
        group
          .filter((q) => Math.abs(q.x - p.x) <= 1 && Math.abs(q.z - p.z) <= 1)
          .map((q) => [q.x, q.z, +q.prepared].join(','))
          .sort()
          .join(';'),
      )
      .join('|')
  return [p.id, p.elevation, p.prepared, p.wood, p.ore, ...p.initial, context, ...edges].join('/')
}
