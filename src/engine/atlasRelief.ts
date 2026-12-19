import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Geometry } from './geometry'
import { terrain, hash, plainDetails, type TerrainPlot } from '../app/sceneTerrain'

export type Area = { x: number; z: number; plot: TerrainPlot }[]
function model(tiles: Area) {
  const g = new Geometry()
  for (const { x, z: row, plot: p } of tiles) {
    const z = -row,
      y = Math.max(0, p.elevation) * 0.17
    const water = p.elevation <= 0
    const depth = 0.52 + hash(p.x, p.z) * 0.43
    g.tier(x, -depth, z, 0.64, depth - 0.2, 1, '#264761')
    g.box(x, -0.2, z, 1, y + 0.14, 1, water ? '#15789a' : '#925b42')
    g.box(x, y - 0.07, z, 0.998, 0.07, 0.998, terrain(p))
    if (water) {
      for (let j = 0; j < 4; j++)
        g.box(
          x + hash(p.x, j) * 0.7 - 0.35,
          0.005,
          z + hash(p.z, j) * 0.8 - 0.4,
          0.18,
          0,
          0.019,
          '#9de9f5',
        )
    } else if (p.prepared) {
      for (let j = -2; j <= 2; j++) g.box(x + j * 0.16, y, z, 0.11, 0.04, 0.78, '#986744')
    } else if (p.elevation >= 3) {
      g.tier(x, y, z, 0.94, 0.65, 0.36, '#778b9e', 7)
      g.tier(x, y + 0.64, z, 0.38, 0.26, 0.06, '#f5faff', 7)
    } else {
      const { trees, rocks } = plainDetails(p)
      for (const tree of trees) {
        const u = x + tree.x,
          v = z + tree.z,
          h = tree.height
        g.tier(u, y + 0.006, v, 0.42, 0, 0.42, '#528850', 7, 0.72)
        g.box(u, y, v, 0.065, 0.19, 0.065, '#905534')
        g.tier(u, y + 0.13, v, 0.47, h * 0.66, 0, '#125f50', 7)
        g.tier(u, y + h * 0.43, v, 0.34, h * 0.62, 0, '#4ab46e', 7)
      }
      for (const rock of rocks) g.tier(x + rock.x, y, z + rock.z, 0.16, 0.13, 0.09, '#acbac4', 6)
    }
    if (!x && !z) {
      for (const d of [-0.48, 0.48]) {
        g.box(d, y + 0.01, 0, 0.04, 0.025, 1, '#ffe589')
        g.box(0, y + 0.01, d, 1, 0.025, 0.04, '#ffe589')
      }
      g.box(0, y, 0, 0.03, 1.46, 0.03, '#ffefac')
      g.face(
        [
          [0, y + 1.46, 0],
          [0.67, y + 1.31, 0],
          [0, y + 1.14, 0],
        ],
        '#ff733d',
      )
    }
  }
  return g
}

export function relief(canvas: HTMLCanvasElement, firstFrame: () => void) {
  const engine = new Engine(canvas, true, { alpha: true, stencil: false })
  engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('terrain', new Vector3(0, 12, -20), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  let angle = 0.63,
    frame = 0,
    previous = 0,
    active: Mesh | undefined
  let presented = false
  const cache = new Map<string, Mesh>()
  function draw() {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      camera.position.set(18 * Math.sin(angle), 13, -18 * Math.cos(angle))
      camera.setTarget(new Vector3(0, 0.17, 0))
      scene.render()
      if (!presented && active?.isReady(true)) {
        presented = true
        firstFrame()
      }
    })
  }
  function resize() {
    if (!active) return
    engine.resize()
    camera.orthoTop = (camera.orthoRight! * engine.getRenderHeight()) / engine.getRenderWidth()
    camera.orthoBottom = -camera.orthoTop
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  canvas.onpointerdown = (e) => {
    previous = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    angle += (e.clientX - previous) * 0.016
    previous = e.clientX
    draw()
  }
  return {
    show(tiles: Area) {
      const token = tiles
        .map(({ x, z, plot: p }) => [x, z, p.id, p.elevation, p.prepared, p.wood, p.ore].join('/'))
        .join(';')
      active?.setEnabled(false)
      active = cache.get(token)
      if (!active) {
        active = model(tiles).build(scene, 'district')
        if (cache.size >= 6) {
          const first = cache.keys().next().value!
          cache.get(first)!.dispose(false, true)
          cache.delete(first)
        }
        cache.set(token, active)
      }
      active.setEnabled(true)
      camera.orthoRight = Math.max(3.2, ...tiles.map(({ x, z }) => Math.hypot(x, z) + 1.1))
      camera.orthoLeft = -camera.orthoRight
      resize()
      scene.executeWhenReady(draw)
    },
    dispose() {
      observer.disconnect()
      canvas.onpointerdown = canvas.onpointermove = null
      cancelAnimationFrame(frame)
      scene.dispose()
      engine.dispose()
    },
  }
}
