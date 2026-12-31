import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import {
  deposit,
  landscape,
  type Landscape,
  type TreeAppearance,
} from '@myaiworld/assets/models.js'
import { SIDE, type Parcel } from '../app/sceneParcel'
import { attachCurrent, surveyedGround, tileFor } from './survey'
import { Geometry } from './geometry'
import { bindScenery, type SceneClock } from './scenery'
import { deposits, reconcile, streamOrder, surfaceKey } from './parcelLayout'

// Geometry is baked relative to the origin at build time. Rebase by translating
// retained meshes, never by re-uploading their vertices.
function build(
  scene: Scene,
  p: Parcel,
  near: Parcel[],
  trees: TreeAppearance,
  land?: Landscape,
  clock?: SceneClock,
) {
  const meshes: Mesh[] = []
  const canopy: { mesh: Mesh; x: number; z: number }[] = []
  const dispose = () => meshes.forEach((mesh) => mesh.dispose(false, true))
  try {
    const batch = new Geometry()
    const tile = tileFor(p, land)
    if (tile) surveyedGround(batch, tile, p, near)
    else landscape(batch, p, near, land)
    for (const n of reconcile(deposits(p), p, new Set())) {
      if (n.kind === 'wood' && Math.max(Math.abs(p.dx), Math.abs(p.dz)) <= SIDE) {
        const g = new Geometry()
        deposit(g, n, p, trees, land, 'near', tile)
        const mesh = g.build(scene, 'near tree')
        meshes.push(mesh)
        bindScenery(mesh, p, near, land, clock, n)
        canopy.push({ mesh, x: n.x, z: n.z })
      } else
        deposit(
          batch,
          n,
          p,
          trees,
          land,
          Math.max(Math.abs(p.dx), Math.abs(p.dz)) > SIDE ? 'far' : 'near',
          tile,
        )
    }
    const ground = batch.build(scene, 'neighbor terrain')
    meshes.push(ground)
    if (tile) attachCurrent(ground, p, tile, clock)
    else bindScenery(ground, p, near, land, clock)
  } catch (error) {
    dispose()
    throw error
  }
  return {
    dispose,
    canopy,
    place(next?: Parcel) {
      for (const mesh of meshes) {
        mesh.setEnabled(!!next)
        if (next) mesh.position.set(next.dx - p.dx, 0, next.dz - p.dz)
      }
    },
  }
}

export function parcelStream(scene: Scene, report?: (failed: boolean) => void, clock?: SceneClock) {
  const failed = new Set<number>()
  const cache = new Map<number, { key: string; tile: ReturnType<typeof build> }>()
  let queue: Parcel[] = []
  let near: Parcel[] = []
  let version = 0
  const canopy = new Map<Mesh, { x: number; z: number }>()
  let ground: ReadonlyMap<string, unknown> | undefined
  let leaves: ReadonlyMap<string, unknown> | undefined
  const signature = (p: Parcel) => {
    const id = p.x + ',' + p.z
    return [
      version,
      Math.max(Math.abs(p.dx), Math.abs(p.dz)) <= SIDE,
      surfaceKey(p, near),
      JSON.stringify(ground?.get(id)),
      JSON.stringify(leaves?.get(id)),
    ].join(':')
  }
  function place(p: Parcel) {
    const entry = cache.get(p.id)
    if (!entry) return
    entry.tile.place(p)
    for (const t of entry.tile.canopy) canopy.set(t.mesh, { x: t.x + p.dx, z: t.z + p.dz })
  }
  return {
    canopy,
    ready: (p: Parcel) => cache.has(p.id),
    update(
      next: Parcel[],
      heading: { x: number; z: number },
      changed = false,
      environment?: ReadonlyMap<string, unknown>,
      canopyEnvironment?: ReadonlyMap<string, unknown>,
    ) {
      near = next
      if (changed) version++
      if (changed || environment || canopyEnvironment) {
        ground = environment
        leaves = canopyEnvironment
      }
      const visible = new Map(next.map((p) => [p.id, p]))
      for (const id of failed) {
        const p = visible.get(id)
        if (!p || (!p.dx && !p.dz) || signature(p) === cache.get(id)?.key) {
          failed.delete(id)
          if (!failed.size) report?.(false)
        }
      }
      canopy.clear()
      for (const [id, entry] of cache) {
        const p = visible.get(id)
        if (!p) {
          entry.tile.dispose()
          cache.delete(id)
        } else if (p.dx || p.dz) place(p)
        else entry.tile.place()
      }
      queue = streamOrder(near, heading).filter((p) => cache.get(p.id)?.key !== signature(p))
      // Fill newly visible holes before upgrading existing meshes.
      queue.sort((a, b) => Number(cache.has(a.id)) - Number(cache.has(b.id)))
    },
    next(trees: TreeAppearance, land?: Landscape) {
      const p = queue.shift()
      if (!p) return false
      let tile: ReturnType<typeof build>
      try {
        tile = build(scene, p, near, trees, land, clock)
      } catch {
        // Keep the last good mesh. A refresh requeues missing tiles.
        failed.add(p.id)
        report?.(true)
        return false
      }
      if (failed.delete(p.id) && !failed.size) report?.(false)
      const prev = cache.get(p.id)
      if (prev) {
        for (const t of prev.tile.canopy) canopy.delete(t.mesh)
        prev.tile.dispose()
      }
      cache.set(p.id, { key: signature(p), tile })
      place(p)
      return true
    },
  }
}
