import type { GenesisClient } from '@myaiworld/vara/game'
import { cell, type Plot } from './atlasData.js'
import { naturalSurface, type SurfaceScope } from './travel.js'
import { sides } from './atlasProjection.js'

type Surface = Awaited<ReturnType<typeof naturalSurface>>
type View = { x: number; z: number; dx: number; dz: number }
export function atlasSurfaces(render: () => void) {
  let client: GenesisClient | undefined
  let scope: SurfaceScope | undefined
  let generation = 0,
    running = false
  let queue: Plot[] = []
  let at = ''
  const cache = new Map<number, Surface>()
  const vertices = new Map<number, number>()
  const key = (x: number, z: number) => x * 1048577 + z
  const vertex = (x: number, z: number) => vertices.get(key(x, z))
  let datum = 0
  let needDatum = true

  function reset(next?: GenesisClient, protocol?: SurfaceScope) {
    if (client === next && scope?.world === protocol?.world && scope?.terrain === protocol?.terrain)
      return false
    generation++
    client = next
    scope = protocol
    queue = []
    cache.clear()
    vertices.clear()
    datum = 0
    return true
  }

  function remember(p: Plot, s: Surface) {
    if (s.cornersDm && (s.cornersDm.length !== 4 || !s.cornersDm.every(Number.isFinite))) return
    if (cache.size >= 8192) cache.delete(cache.keys().next().value!)
    cache.set(p.id, s)
    if (!s.cornersDm) return
    for (let i = 0; i < 4; i++) {
      const k = key(p.x + (i % 2), p.z + (i >> 1))
      if (vertices.size >= 32768) vertices.delete(vertices.keys().next().value!)
      vertices.set(k, s.cornersDm[i]!)
    }
  }

  // A single pool across view changes. An obsolete batch can finish but cannot
  // overwrite a different world or evict the new viewport's work.
  async function drain() {
    if (running) return
    running = true
    try {
      while (client && queue.length) {
        const token = generation,
          source = client,
          block = at,
          protocol = scope
        const batch = queue.splice(0, 4)
        const results = await Promise.allSettled(
          batch.map((p) => naturalSurface(source, block, p, protocol)),
        )
        if (token !== generation) continue
        let changed = false
        results.forEach((row, i) => {
          if (row.status !== 'fulfilled') return
          if (needDatum && Number.isFinite(row.value.heightDm)) {
            datum = row.value.heightDm
            needDatum = false
          }
          remember(batch[i]!, row.value)
          changed = true
        })
        if (changed) render()
      }
    } finally {
      running = false
    }
  }
  function cancel() {
    generation++
    queue = []
  }
  function read(block: string, tiles: ReadonlyMap<number, Plot>, view: View, all: boolean) {
    cancel()
    at = block
    const { x, z, dx, dz } = view
    const previous = datum
    let nearest = Infinity
    const distance = (p: Plot) => (p.x + 0.5 - x) ** 2 + (p.z + 0.5 - z) ** 2
    for (let u = Math.floor(x - dx); u < x + dx; u++)
      for (let v = Math.floor(z - dz); v < z + dz; v++) {
        const id = cell(u, v)
        const p = id === undefined ? undefined : tiles.get(id)
        if (!p) continue
        const existing = cache.get(p.id)
        if (existing) {
          if (distance(p) < nearest && Number.isFinite(existing.heightDm)) {
            nearest = distance(p)
            datum = existing.heightDm
          }
          continue
        }
        if (
          !all &&
          (p.elevation > 0 ||
            (p.elevation !== -2 &&
              !sides.some(([a, b]) => {
                const neighbor = cell(u + a, v + b)
                return neighbor !== undefined && tiles.get(neighbor)?.elevation === -2
              })))
        )
          continue
        queue.push(p)
      }
    queue.sort((a, b) => distance(a) - distance(b))
    needDatum = !Number.isFinite(nearest)
    if (previous !== datum) render()
    void drain()
  }
  return { reset, read, cancel, vertex, get: (id: number) => cache.get(id), datum: () => datum }
}
