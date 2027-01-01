import assets from '@myaiworld/assets/package.json' with { type: 'json' }
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import {
  currentShader,
  parcelSurface,
  surveyedSurface,
  type Landscape,
  type SurveyedTile,
} from '@myaiworld/assets/models.js'
import { SIDE, axes, type Parcel, type SurveyWindow } from '../app/sceneParcel'
import type { Geometry } from './geometry'
import type { SceneClock } from './scenery'

// One shared-edge pass per window and appearance. Weather replacements can roll back
// to the previous palette without invalidating the surface still displayed.
const windows = new WeakMap<SurveyWindow, WeakMap<Landscape, SurveyedTile[]>>()
const defaults: Landscape = {}
export function tileFor(p: Parcel, land?: Landscape) {
  const window = p.survey
  if (!window) return
  let cache = windows.get(window)
  if (!cache) {
    cache = new WeakMap()
    windows.set(window, cache)
  }
  let tiles = cache.get(land ?? defaults)
  if (!tiles) {
    tiles = surveyedSurface(window.plots, 0, land, window.halo)
    cache.set(land ?? defaults, tiles)
  }
  const tile = tiles.find((t) => t.x === p.x && t.z === p.z)
  if (!tile) throw Error('Missing rendered surface')
  return tile
}

const half = SIDE / 2
const limit = (v: number) => Math.max(-half, Math.min(half, v))

// The rig sinks relative to the visible water plane. A foot or a pending
// crossing can be outside the focused parcel for the duration of a read.
export function walkSurface(p: Parcel, land?: Landscape, parcels?: Parcel[]) {
  const tile = tileFor(p, land)
  if (!tile) return parcelSurface(p, land)
  return {
    sloped: true,
    sample(x: number, z: number) {
      const q =
        (Math.abs(x) > half || Math.abs(z) > half) &&
        parcels?.find((q) => Math.abs(x + p.dx - q.dx) <= half && Math.abs(z + p.dz - q.dz) <= half)
      const t = (q && tileFor(q, land)) || tile
      const u = limit(x + (p.x - t.x) * SIDE),
        v = limit(z + (p.z - t.z) * SIDE)
      const s = t.sample(u, v)
      if (s.water === null) return s
      const rise = (a: number, b: number) => {
        const point = t.sample(a, b)
        return (point.water ?? point.height) - s.water!
      }
      const du = u > half - 0.01 ? -0.01 : 0.01,
        dv = v > half - 0.01 ? -0.01 : 0.01
      return { height: s.water, dx: rise(u + du, v) / du, dz: rise(u, v + dv) / dv }
    },
  }
}

export function immersionAt(tile: SurveyedTile, x: number, z: number) {
  if (tile.paint?.ice === 1) return 0
  const { depth } = tile.sample(limit(x), limit(z))
  return Math.min(1, depth / 0.78)
}

export function surveyedGround(
  g: Geometry,
  tile: SurveyedTile,
  p: Parcel,
  near: Parcel[],
  survey = false,
) {
  // Cover and the indexed ground both start in plot space.
  const normals: number[] = []
  for (const { position, color, normal } of tile.ground) {
    const c = Color3.FromHexString(color)
    g.positions.push(...position)
    g.colors.push(c.r, c.g, c.b, 1)
    normals.push(...normal)
  }
  g.indices.push(...tile.indices)
  g.data.normals = normals
  // A rollback to 1.2.0 would bring back large slabs in the slope cover batch.
  const legacySlabs = assets.version === '1.2.0' && (p.elevation === 3 || p.elevation === 4)
  if (!legacySlabs) tile.details(g, Math.max(Math.abs(p.dx), Math.abs(p.dz)) > SIDE)
  if (survey) {
    // Follow the existing joined-title boundary, including on slopes and water.
    const y = (x: number, z: number) => {
      const s = tile.sample(x, z)
      return s.water ?? s.height
    }
    for (const [sx, sz] of axes) {
      if (near.some((q) => q.joined && q.dx === sx * SIDE && q.dz === sz * SIDE)) continue
      for (let i = -7.5; i < half; i++) {
        const x = sx * 7.94 + i * sz,
          z = sz * 7.94 + i * sx
        const point = (a: number, b: number): [number, number, number] => [a, y(a, b) + 0.045, b]
        g.face(
          [
            point(x - 0.38 * sz, z - 0.38 * sx),
            point(x + 0.38 * sz, z + 0.38 * sx),
            point(x + 0.38 * sz - 0.07 * sx, z + 0.38 * sx - 0.07 * sz),
            point(x - 0.38 * sz - 0.07 * sx, z - 0.38 * sx - 0.07 * sz),
          ],
          '#cffff1',
        )
      }
      for (const offset of [-7.86, 0, 7.86]) {
        const x = sx * 7.86 + offset * sz,
          z = sz * 7.86 + offset * sx,
          base = y(x, z)
        g.box(x, base, z, 0.19, 0.65, 0.19, '#354d54')
        g.box(x, base + 0.45, z, 0.205, 0.12, 0.205, '#62ffe1')
        g.box(x, base + 0.65, z, 0.21, 0.06, 0.21, '#f9ffff')
      }
    }
  }
  for (let i = 0; i < g.positions.length; i += 3) {
    g.positions[i]! += p.dx
    g.positions[i + 2]! += p.dz
  }
}

export function attachCurrent(parent: Mesh, p: Parcel, tile: SurveyedTile, clock?: SceneClock) {
  const { water, paint } = tile
  if (!water.length || !paint) return
  const scene = parent.getScene()
  const mesh = new Mesh('directed water', scene)
  mesh.parent = parent
  mesh.isPickable = false
  mesh.position.set(p.dx, 0, p.dz)
  const data = new VertexData()
  data.positions = water.flatMap((v) => v.position)
  data.indices = water.map((_, i) => i)
  data.applyToMesh(mesh)
  mesh.setVerticesData(
    'current',
    water.flatMap((v) => v.current),
    false,
    4,
  )
  const mat = new ShaderMaterial('river current', scene, currentShader, {
    attributes: ['position', 'current'],
    uniforms: [
      'worldViewProjection',
      'origin',
      'shallow',
      'deep',
      'seconds',
      'ice',
      'snow',
      'swell',
      'wake',
      'atmosphere',
    ],
  })
  mesh.material = mat
  mat.backFaceCulling = false
  const x = p.x * SIDE,
    z = p.z * SIDE
  const wake = new Vector4(),
    light = new Vector4()
  mat
    .setVector2('origin', new Vector2(x % 64, z % 64))
    .setColor3('shallow', Color3.FromHexString(paint.colors[0]))
    .setColor3('deep', Color3.FromHexString(paint.colors[1]))
    .setFloat('ice', paint.ice)
    .setFloat('snow', paint.snow)
    .setFloat('swell', p.elevation === 0 ? 1 : 0)
  mesh.onBeforeBindObservable.add(() => {
    const w = clock?.wake
    if (w) wake.set(w[0] - x, w[1] - z, w[2], w[3])
    else wake.setAll(0)
    if (clock?.light) light.set(...clock.light)
    mat
      .setFloat('seconds', clock?.time ?? 0)
      .setVector4('wake', wake)
      .setVector4('atmosphere', light)
  })
}
