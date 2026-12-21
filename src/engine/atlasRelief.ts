import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Geometry } from './geometry'
import { model, type Area } from '../../../assets/system/terrain/relief.js'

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
        active = model(new Geometry(), tiles).build(scene, 'district')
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
