import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Ray } from '@babylonjs/core/Culling/ray'
import {
  parcelSurface,
  surfaceMotion,
  waterPaint,
  type Landscape,
} from '@myaiworld/assets/models.js'
import { SIDE, type Parcel, type Node } from '../app/sceneParcel'

export type SceneClock = { time: number; wind: number; wake?: Four }
type Four = [number, number, number, number]

// Keep Babylon's vertex colours, fog, atmosphere and occlusion fading. The
// trusted SDK supplies the two shader hooks. No downloaded text enters GLSL.
class SurfacePlugin extends MaterialPluginBase {
  private clock: SceneClock
  private anchor: Four
  private edges: Four
  private origin: [number, number]
  constructor(
    material: Material,
    clock: SceneClock,
    anchor: Four,
    edges: Four,
    origin: [number, number],
  ) {
    super(material, 'surfaceMotion', 180, {}, true, true)
    this.clock = clock
    this.anchor = anchor
    this.edges = edges
    this.origin = origin
  }
  getClassName() {
    return 'ParcelSurfaceMotion'
  }
  getCustomCode(type: string) {
    if (type === 'vertex') return surfaceMotion.vertex
    const hooks = surfaceMotion.fragment
    const wake =
      'swimmer' in surfaceMotion && typeof surfaceMotion.swimmer === 'string'
        ? surfaceMotion.swimmer
        : ''
    return { ...hooks, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: hooks.CUSTOM_FRAGMENT_UPDATE_DIFFUSE + wake }
  }
  getUniforms() {
    const names = ['artAnchor', 'artEdges', 'artClock', 'artWake']
    const fallback = names.map((n) => 'uniform vec4 ' + n + ';').join('\n')
    return {
      ubo: names.map((name) => ({ name, size: 4, type: 'vec4' })),
      vertex: fallback,
      fragment: fallback,
    }
  }
  bindForSubMesh(buffer: UniformBuffer) {
    buffer.updateFloat4('artClock', this.clock.time, ...this.origin, this.clock.wind)
    buffer.updateFloat4('artWake', ...(this.clock.wake ?? ([0, 0, 0, 0] as Four)))
    buffer.updateFloat4('artAnchor', ...this.anchor)
    buffer.updateFloat4('artEdges', ...this.edges)
  }
}

export function bindScenery(
  mesh: Mesh,
  p: Parcel,
  visible: Parcel[],
  land: Landscape | undefined,
  clock?: SceneClock,
  tree?: Node,
) {
  if (!mesh.material || !clock) return
  const water = tree ? undefined : waterPaint(land, p)
  if (!tree && (!water || water.ice === 1)) return
  const x = tree?.x ?? 0,
    z = tree?.z ?? 0
  const y = parcelSurface(p, land).sample(x, z).height
  const kind = water?.motion ?? -1
  const edge = (a: number, b: number) =>
    visible.some((q) => q.dx === p.dx + a * SIDE && q.dz === p.dz + b * SIDE && q.elevation > 0)
      ? 0
      : SIDE
  const edges: Four = tree ? [0, 0, 0, 0] : [edge(-1, 0), edge(1, 0), edge(0, -1), edge(0, 1)]
  new SurfacePlugin(mesh.material, clock, [p.dx + x, y, p.dz + z, kind], edges, [
    p.x * SIDE + x,
    p.z * SIDE + z,
  ])
}

// At a triangle seam the two soles can stand on different gradients.
export function footOffsets(
  surface: ReturnType<typeof parcelSurface>,
  x: number,
  z: number,
  yaw: number,
  scale: number,
  base: number,
) {
  if (!surface.sloped) return
  const u = 0.125 * Math.cos(yaw),
    v = 0.125 * Math.sin(yaw)
  return [
    (surface.sample(x - u, z + v).height - base) / scale,
    (surface.sample(x + u, z - v).height - base) / scale,
  ] as const
}

// The SDK describes local faces. Ray construction and closest-hit selection
// belong to the client, independent of mesh batching and decorative details.
export function terrainHit(ray: Ray, parcels: Parcel[], land?: Landscape) {
  let distance = ray.length,
    plot: Parcel | undefined
  const vertices = [new Vector3(), new Vector3(), new Vector3()] as const
  for (const p of parcels) {
    const surface = parcelSurface(p, land)
    if (surface.sloped) {
      const half = SIDE / 2
      vertices[0].set(p.dx - half, 0, p.dz - half)
      // The bounded terrain models fit inside a parcel-sized cube.
      vertices[1].set(p.dx + half, SIDE, p.dz + half)
      if (!ray.intersectsBoxMinMax(vertices[0], vertices[1])) continue
      surface.triangles((a, b, c) => {
        vertices[0].set(a[0] + p.dx, a[1], a[2] + p.dz)
        vertices[1].set(b[0] + p.dx, b[1], b[2] + p.dz)
        vertices[2].set(c[0] + p.dx, c[1], c[2] + p.dz)
        const hit = ray.intersectsTriangle(...vertices)
        if (hit && hit.distance >= 0 && hit.distance < distance) {
          distance = hit.distance
          plot = p
        }
      })
    } else if (ray.direction.y < -0.001) {
      const t = (surface.sample(0, 0).height - ray.origin.y) / ray.direction.y
      if (t < 0 || t >= distance) continue
      if (
        Math.abs(ray.origin.x + t * ray.direction.x - p.dx) > SIDE / 2 ||
        Math.abs(ray.origin.z + t * ray.direction.z - p.dz) > SIDE / 2
      )
        continue
      distance = t
      plot = p
    }
  }
  return plot ? { plot, distance } : undefined
}
