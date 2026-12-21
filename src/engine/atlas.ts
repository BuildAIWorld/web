import { drawStructure } from './structure'
import { Geometry } from './geometry'
import { sail, bobInHarbor } from '../../../assets/system/vehicles/sail.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import '@babylonjs/core/Culling/ray'
import { landmark, ocean } from '../../../assets/system/scenes/archipelago.js'
import type { MountAtlas } from '../app/scene'

export const mountAtlas: MountAtlas = (canvas, targets, enter, view, save) => {
  const engine = new Engine(canvas, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString('#64c8d9ff')
  const camera = new FreeCamera('chart', new Vector3(0, 19, -24), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.setTarget(Vector3.Zero())
  ocean(new Geometry()).build(scene, 'sea')
  const divided = targets.some((t) => t.id === 'aurora')
  const boats = [
    sail(new Geometry()).build(scene, 'north'),
    sail(new Geometry()).build(scene, 'south'),
  ]
  const islands = targets.map((target) => {
    const id = target.id!
    const mesh = landmark(new Geometry(), id, drawStructure).build(scene, id)
    mesh.isPickable = !target.locked
    return { mesh, target }
  })
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let angle = view?.angle ?? -0.26,
    zoom = Math.min(view?.zoom ?? 1, 1.35)
  let entering = 1
  let halfWidth = 0,
    halfHeight = 0
  function frame(factor: number) {
    camera.orthoLeft = -halfWidth * factor
    camera.orthoRight = halfWidth * factor
    camera.orthoTop = halfHeight * factor
    camera.orthoBottom = -halfHeight * factor
  }
  const start = performance.now()
  const tilt = 19 / Math.hypot(19, 24)
  function layout() {
    engine.resize()
    const rect = canvas.getBoundingClientRect(),
      w = rect.width,
      h = rect.height,
      unit = Math.min(w / 20, h / 15)
    if (!unit) return
    halfWidth = w / 2 / unit
    halfHeight = h / 2 / unit
    frame(1)
    for (const { target, mesh } of islands) {
      const box = target.bounds()
      mesh.position.set(
        (box.left + box.width / 2 - rect.left - w / 2) / unit,
        0,
        (h / 2 - box.top + rect.top - box.height / 2) / unit / tilt,
      )
      mesh.scaling.setAll((box.width / 10 / unit) * zoom)
    }
    boats[0]!.position.set(
      (w * (divided ? 0.37 : 0.34)) / unit,
      0.05,
      (-h * (divided ? 0.36 : 0.29)) / unit / tilt,
    )
    boats[1]!.position.set(
      (divided ? 0 : -w * 0.25) / unit,
      0.05,
      (h * (divided ? 0.21 : 0.14)) / unit / tilt,
    )
  }
  const resize = new ResizeObserver(layout)
  resize.observe(canvas)
  layout()
  function spin() {
    for (const { mesh } of islands) mesh.rotation.y = angle
  }
  spin()
  const hit = (e: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect()
    return scene.pick(e.clientX - bounds.left, e.clientY - bounds.top)?.pickedMesh?.name
  }
  let down: { x: number; y: number; angle: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    down = { x: e.clientX, y: e.clientY, angle }
  }
  canvas.onpointermove = (e) => {
    if (!down) {
      canvas.style.cursor = hit(e) ? 'pointer' : 'grab'
      return
    }
    angle = down.angle + (e.clientX - down.x) * 0.009
    spin()
  }
  canvas.onpointerup = (e) => {
    if (!down) return
    const clicked = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6
    down = undefined
    save({ angle, zoom })
    const id = clicked && hit(e)
    if (id) enter(id)
  }
  canvas.onpointercancel = () => {
    down = undefined
  }
  const scale = (factor: number) => {
    zoom = Math.min(1.35, Math.max(0.72, zoom * factor))
    layout()
    save({ angle, zoom })
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(e.deltaY < 0 ? 1.07 : 1 / 1.07)
  }
  engine.runRenderLoop(() => {
    if (!reduce) {
      const elapsed = (performance.now() - start) / 1000
      if (entering > 0) {
        entering = Math.pow(1 - Math.min(elapsed / 0.62, 1), 3)
        frame(1 + entering * 0.22)
      }
      bobInHarbor(boats, elapsed)
    }
    scene.render()
  })
  return {
    scale,
    reset() {
      angle = -0.26
      zoom = 1
      spin()
      scale(1)
    },
    dispose() {
      resize.disconnect()
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointermove =
        canvas.onpointercancel =
        canvas.onwheel =
          null
      engine.dispose()
    },
  }
}
