import { replacement } from '../app/sceneResources.js'
import { watchScene } from '../app/sceneTrees.js'
import { SIDE } from '../app/sceneParcel.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Geometry } from './geometry'
import { district, districtKey, pitch, type District } from './atlasDistrict'
import { attachCurrent } from './survey'
import {
  locator,
  type Landscape,
  type TreeAppearance,
  builtInTree,
} from '@myaiworld/assets/models.js'

export function relief(canvas: HTMLCanvasElement, firstFrame: () => void) {
  const engine = new Engine(canvas, true, { alpha: true, stencil: false })
  engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('terrain', new Vector3(0, 12, -20), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  let angle = 0.63,
    frame = 0
  const pin = locator(new Geometry()).build(scene, 'locator')
  pin.scaling.setAll(0.7)
  pin.setEnabled(false)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock = { time: 0, wind: 0 }
  let presented = false
  function build(input: District, style: TreeAppearance, palette?: Landscape) {
    const { g, water, ...bounds } = district(input, style, palette)
    const mesh = g.build(scene, 'district')
    try {
      mesh.scaling.set(1 / SIDE, 1 / SIDE, -1 / SIDE)
      for (const { p, tile } of water) attachCurrent(mesh, p, tile, clock)
      mesh.setEnabled(false)
      return { mesh, ...bounds }
    } catch (error) {
      mesh.dispose(false, true)
      throw error
    }
  }
  type Entry = ReturnType<typeof build>
  let active: Entry | undefined
  let cache = new Map<string, Entry>()
  function draw() {
    if (frame || scene.isDisposed) return
    frame = requestAnimationFrame((time) => {
      frame = 0
      if (!active) return
      const { center } = active
      camera.position.set(24 * Math.sin(angle), center + 24 * pitch, -24 * Math.cos(angle))
      camera.setTarget(new Vector3(0, center, 0))
      if (!reduce) {
        clock.time = time / 1000
        pin.rotation.y = (time * Math.PI) / 3000
        pin.position.y = active.pin + 0.035 * Math.sin((time * Math.PI) / 1200)
        draw()
      }
      scene.render()
      if (!presented && active.mesh.isReady(true)) {
        presented = true
        firstFrame()
      }
    })
  }
  function resize() {
    if (!active || !canvas.clientHeight || !canvas.clientWidth) return
    engine.resize()
    const aspect = engine.getRenderWidth() / engine.getRenderHeight()
    camera.orthoRight = Math.max(active.radius, (active.height * aspect) / 2) * 1.07
    camera.orthoLeft = -camera.orthoRight
    camera.orthoTop = camera.orthoRight / aspect
    camera.orthoBottom = -camera.orthoTop
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  let drag: { id: number; x: number } | undefined
  canvas.onpointerdown = (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    // Orbit the camera opposite to the near edge of the model.
    angle -= (e.clientX - drag.x) * 0.016
    drag.x = e.clientX
    draw()
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (drag?.id === e.pointerId) drag = undefined
      }
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  let current: District | undefined
  function activate(next?: Entry) {
    if (active === next) return
    active?.mesh.setEnabled(false)
    active = next
    pin.setEnabled(!!next)
    if (!next) return
    next.mesh.setEnabled(true)
    pin.position.y = next.pin
    resize()
    scene.executeWhenReady(draw)
  }
  function show(tiles: District['tiles'], survey?: District['survey']) {
    const input = { tiles, survey }
    const token = districtKey(input)
    const next = cache.get(token) ?? build(input, trees, land)
    current = input
    activate(next)
    cache.delete(token)
    cache.set(token, next)
    if (cache.size > 6) {
      const first = cache.keys().next().value!
      cache.get(first)!.mesh.dispose(false, true)
      cache.delete(first)
    }
  }
  const stopScene = watchScene(canvas, (style, nextLand) => {
    const next = new Map<string, Entry>()
    const entry = current && build(current, style, nextLand)
    if (current && entry) next.set(districtKey(current), entry)
    return replacement(
      { trees, land, active, cache },
      { trees: style, land: nextLand, active: entry, cache: next },
      (state) => {
        trees = state.trees
        land = state.land
        cache = state.cache
        activate(state.active)
      },
      (state) => {
        for (const entry of state.cache.values()) entry.mesh.dispose(false, true)
      },
    )
  })
  return {
    show,
    dispose() {
      stopScene()
      observer.disconnect()
      canvas.onpointerdown = canvas.onpointermove = null
      canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = null
      cancelAnimationFrame(frame)
      scene.dispose()
      engine.dispose()
    },
  }
}
