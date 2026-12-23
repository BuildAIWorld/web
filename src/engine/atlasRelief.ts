import { replacement } from '../app/sceneResources.js'
import { watchScene } from '../app/sceneTrees.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Geometry } from './geometry'
import {
  locator,
  model,
  type Landscape,
  type TreeAppearance,
  builtInTree,
  type Area,
} from '@myaiworld/assets/models.js'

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
  const pin = locator(new Geometry()).build(scene, 'locator')
  pin.setEnabled(false)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let base = 0
  let presented = false
  let cache = new Map<string, Mesh>()
  function draw() {
    if (frame) return
    frame = requestAnimationFrame((time) => {
      frame = 0
      camera.position.set(18 * Math.sin(angle), 13, -18 * Math.cos(angle))
      camera.setTarget(new Vector3(0, 0.17, 0))
      if (!reduce && active) {
        pin.rotation.y = (time * Math.PI) / 3000
        pin.position.y = base + 0.065 * Math.sin((time * Math.PI) / 1200)
        draw()
      }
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
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  let current: Area | undefined
  function cacheKey(tiles: Area) {
    return tiles
      .map(({ x, z, plot: p, tenure }) =>
        [x, z, tenure, p.id, p.elevation, p.prepared, p.wood, p.ore].join('/'),
      )
      .join(';')
  }
  function show(tiles: Area) {
    const token = cacheKey(tiles)
    const next =
      cache.get(token) ?? model(new Geometry(), tiles, trees, land).build(scene, 'district')
    const center = tiles.find(({ x, z }) => !x && !z)
    pin.setEnabled(!!center)
    if (center) {
      const elevation = center.plot.elevation
      base =
        Math.max(0, elevation) * 0.17 + (elevation >= 3 ? 1.02 : center.plot.wood ? 0.73 : 0.18)
      pin.position.y = base
    }
    current = tiles
    active?.setEnabled(false)
    active = next
    if (!cache.has(token)) {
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
  }
  const stopScene = watchScene(canvas, (style, nextLand) => {
    const next = new Map<string, Mesh>()
    const mesh = current
      ? model(new Geometry(), current, style, nextLand).build(scene, 'district')
      : undefined
    if (current && mesh) next.set(cacheKey(current), mesh)
    return replacement(
      { trees, land, active, cache },
      { trees: style, land: nextLand, active: mesh, cache: next },
      (state) => {
        trees = state.trees
        land = state.land
        cache = state.cache
        active = state.active
        if (active) {
          draw()
          scene.executeWhenReady(draw)
        }
      },
      (state) => {
        for (const entry of state.cache.values()) entry.dispose(false, true)
      },
    )
  })
  return {
    show,
    dispose() {
      stopScene()
      observer.disconnect()
      canvas.onpointerdown = canvas.onpointermove = null
      cancelAnimationFrame(frame)
      scene.dispose()
      engine.dispose()
    },
  }
}
