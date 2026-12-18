import type { Site, Node } from '../app/sceneParcel.js'

export function seeded(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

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
