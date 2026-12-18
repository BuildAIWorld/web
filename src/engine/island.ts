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
import { outline, pickSurface, drawResources } from './plots'
import { landscape } from './official/landscape'

export const island: MountScene = (canvas, world, pick, inspect, changed) => {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString('#60c5d2ff')
  const camera = new FreeCamera('view', new Vector3(12, 19, -22), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const heights = landscape(world, scene)
  const surfaces = world.explored.map((cell) => ({ ...cell, y: heights.get(key(cell))! }))
  const plots = new Map(world.plots?.map((p) => [key(p), p]))
  const frontier = new Set(world.frontier.map(key))
  const center = new Vector3(0, 0.55, 0)
  let focus: string | undefined,
    group: readonly string[] = []
  let rotation = 0.52,
    zoom = 1
  const frame = () => {
    const aspect = canvas.clientWidth / canvas.clientHeight
    const w = Math.max(19, aspect * 15) / zoom
    camera.orthoLeft = -w / 2
    camera.orthoRight = w / 2
    camera.orthoTop = w / aspect / 2
    camera.orthoBottom = -w / aspect / 2
    camera.position.set(
      center.x + Math.sin(rotation) * 24,
      center.y + 19.45,
      center.z - Math.cos(rotation) * 24,
    )
    camera.setTarget(center)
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
  let overlay: Mesh | undefined, resources: Mesh | undefined
  let stockKey = ''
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
    for (const id of group) {
      const plot = plots.get(id)
      if (plot) outline(g, plot, heights.get(id)!, id === focus)
    }
    overlay = g.positions.length ? g.build(scene, 'overlay') : undefined
  }
  draw()
  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const ray = scene.createPickingRay(e.clientX - box.left, e.clientY - box.top, null, camera)
    const cell = pickSurface(ray.origin, ray.direction, surfaces)
    return cell &&
      (plots.has(cell) || (frontier.has(cell) && (showGrid || selected.includes(cell))))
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
    if (drag && Math.hypot(e.clientX - drag.start, e.clientY - drag.y) < 5 && cell) {
      if (plots.has(cell)) inspect(cell)
      else pick(cell)
    } else if (drag) changed({ angle: rotation, zoom })
    drag = undefined
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
  const scale = (factor: number) => {
    zoom = Math.min(focus ? 4 : 1.55, Math.max(0.7, zoom * factor))
    changed({ angle: rotation, zoom })
    frame()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(e.deltaY < 0 ? 1.1 : 1 / 1.1)
  }
  engine.runRenderLoop(() => scene.render())
  return {
    scale,
    focus(id, nextGroup) {
      if (
        id === focus &&
        nextGroup.length === group.length &&
        nextGroup.every((value, i) => value === group[i])
      )
        return
      const plot = id ? plots.get(id) : undefined
      if (id !== focus) {
        focus = id
        if (plot) {
          center.set(plot.x, heights.get(key(plot))! + 0.2, plot.z)
          rotation = Math.atan2(plot.x, -plot.z)
          zoom = 2.8
        } else {
          center.set(0, 0.55, 0)
          rotation = 0.52
          zoom = 1
        }
        frame()
      }
      group = nextGroup
      draw()
    },
    resources(sites) {
      const next = sites.map((p) => [key(p), p.wood, p.ore].join(':')).join('|')
      if (next === stockKey) return
      stockKey = next
      resources?.dispose(false, true)
      const g = new Geometry()
      drawResources(g, heights, sites, world.region === 'solara')
      resources = g.positions.length ? g.build(scene, 'resources') : undefined
    },
    restore(view) {
      rotation = view.angle
      zoom = Math.min(focus ? 4 : 1.55, view.zoom)
      frame()
    },
    reset: () => {
      rotation = 0.52
      zoom = 1
      changed({ angle: rotation, zoom })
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
