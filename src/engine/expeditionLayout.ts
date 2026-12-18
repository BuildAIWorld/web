import { key } from '@myaiworld/game-core'
import type { Cell } from '@myaiworld/protocol'

// Keep real neighbours together, including any shared candidate on the frontier.
// Integer translations make hit testing reversible without changing the chain ID.
export function expeditionLayout(
  explored: readonly Cell[],
  frontier: readonly Cell[],
  centers: string[],
  full: boolean,
) {
  const cells = [...explored, ...frontier]
  const remaining = new Map(cells.map((p) => [key(p), p]))
  const groups: Cell[][] = []
  for (const first of [...centers, ...remaining.keys()]) {
    const start = remaining.get(first)
    if (!start) continue
    remaining.delete(first)
    const group = [start]
    for (const { x, z } of group) {
      for (const id of [x + 1 + ',' + z, x - 1 + ',' + z, x + ',' + (z + 1), x + ',' + (z - 1)]) {
        const p = remaining.get(id)
        if (p) {
          remaining.delete(id)
          group.push(p)
        }
      }
    }
    groups.push(group)
  }
  const position = new Map<string, Cell>(),
    source = new Map<string, string>(),
    zone = new Map<string, number>()
  let radius = 2
  for (const g of groups)
    for (const p of g) radius = Math.max(radius, Math.abs(p.x - g[0]!.x), Math.abs(p.z - g[0]!.z))
  // Include the entire frontier in each footprint, even when colonies merge.
  const span = radius * 2 + 1
  const columns = Math.max(1, Math.ceil(Math.sqrt(groups.length)))
  const rows = Math.ceil(groups.length / columns)
  const extentX = Math.ceil(((columns - 1) * span) / 2) + radius
  const extentZ = Math.ceil(((rows - 1) * span) / 2) + radius
  groups.forEach((g, i) => {
    const home = g[0]!
    const row = Math.floor(i / columns)
    const count = Math.min(columns, groups.length - row * columns)
    const dx = full ? 0 : Math.round(((i % columns) - (count - 1) / 2) * span) - home.x
    const dz = full ? 0 : Math.round((row - (rows - 1) / 2) * span) - home.z
    for (const p of g) {
      const cell = { x: p.x + dx, z: p.z + dz }
      position.set(key(p), cell)
      source.set(key(cell), key(p))
      zone.set(key(p), i)
    }
  })
  return { position, source, zone, extentX, extentZ, groups: groups.length }
}
