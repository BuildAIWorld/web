import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Culling/ray'
import { key } from '@myaiworld/game-core'

import type { MountScene } from '../app/scene'
import { Geometry } from './geometry'
import { landscape } from './official/landscape'

export const island: MountScene = (canvas, world, pick) => {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString('#60c5d2ff')
  const camera = new FreeCamera('view', new Vector3(12, 19, -22), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const heights = landscape(world, scene)
  let rotation = 0.52,
    zoom = 1
  const frame = () => {
    const aspect = canvas.clientWidth / canvas.clientHeight
    const w = Math.max(19, aspect * 15) / zoom
    camera.orthoLeft = -w / 2
    camera.orthoRight = w / 2
    camera.orthoTop = w / aspect / 2
    camera.orthoBottom = -w / aspect / 2
    camera.position.set(Math.sin(rotation) * 24, 20, -Math.cos(rotation) * 24)
    camera.setTarget(new Vector3(0, 0.55, 0))
  }
  const resize = new ResizeObserver(() => {
    engine.resize()
    frame()
  })
  resize.observe(canvas)
  frame()
  let selected: readonly string[] = [],
    hover = '',
    showGrid = true
  let overlay: Mesh | undefined
  function draw() {
    overlay?.dispose(false, true)
    const g = new Geometry()
    for (const { x, z } of world.frontier) {
      const id = key({ x, z }),
        active = selected.includes(id)
      if (!showGrid && !active) continue
      const shade = active ? '#ffb549' : hover === id ? '#f4fffd' : '#9dece7'
      g.box(x, 0, z, 0.976, 0, 0.976, shade)
      if (!active) g.box(x, 0.009, z, 0.905, 0, 0.905, hover === id ? '#80e5ea' : '#48b2c4')
      g.box(x, 0.018, z, 0.24, 0, 0.043, active ? '#80512c' : '#defdf6')
      if (!active) g.box(x, 0.018, z, 0.043, 0, 0.24, '#defdf6')
    }
    if (showGrid)
      for (const { x, z } of world.explored) {
        const y = heights.get(key({ x, z }))! + 0.008
        g.box(x + 0.49, y, z, 0.014, 0, 0.98, '#ffffff')
        g.box(x, y, z + 0.49, 0.98, 0, 0.014, '#ffffff')
      }
    overlay = g.build(scene, 'overlay')
  }
  draw()
  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const ray = scene.createPickingRay(e.clientX - box.left, e.clientY - box.top, null, camera)
    const p = ray.origin.add(ray.direction.scale(-ray.origin.y / ray.direction.y))
    const cell = key({ x: Math.round(p.x), z: Math.round(p.z) })
    return world.frontier.some((v) => key(v) === cell) && (showGrid || selected.includes(cell))
      ? cell
      : ''
  }
  let drag: { start: number; y: number; angle: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { start: e.clientX, y: e.clientY, angle: rotation }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      rotation = drag.angle - (e.clientX - drag.start) * 0.008
      frame()
      return
    }
    const cell = at(e)
    if (hover !== cell) {
      hover = cell
      canvas.style.cursor = cell ? 'pointer' : 'grab'
      draw()
    }
  }
  canvas.onpointerup = (e) => {
    const cell = at(e)
    if (drag && Math.hypot(e.clientX - drag.start, e.clientY - drag.y) < 5 && cell) pick(cell)
    drag = undefined
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
  const scale = (factor: number) => {
    zoom = Math.min(1.55, Math.max(0.7, zoom * factor))
    frame()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(e.deltaY < 0 ? 1.1 : 1 / 1.1)
  }
  engine.runRenderLoop(() => scene.render())
  return {
    scale,
    reset: () => {
      rotation = 0.52
      zoom = 1
      frame()
    },
    update: (cells, grid) => {
      selected = cells
      showGrid = grid
      draw()
    },
    dispose: () => {
      resize.disconnect()
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onwheel =
          null
      engine.dispose()
    },
  }
}
