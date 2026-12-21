import { replacement } from '../app/sceneResources.js'
import { watchScene } from '../app/sceneTrees.js'
import { drawStructure } from './structure'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Culling/ray'
import { key } from '@myaiworld/game-core'

import type { MountScene, SceneResource } from '../app/scene'
import { Geometry } from './geometry'
import {
  drawResources,
  type Landscape,
  type TreeAppearance,
  builtInTree,
} from '@myaiworld/assets/models.js'
import { outline, pickSurface } from './plots'
import { landscape } from '@myaiworld/assets/islands.js'

export const island: MountScene = (canvas, world, pick, inspect, changed) => {
  const engine = new Engine(
    canvas,
    true,
    { preserveDrawingBuffer: false, stencil: false, alpha: world.region === 'wilderness' },
    true,
  )
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  const wild = world.region === 'wilderness'
  scene.clearColor = Color4.FromHexString(wild ? '#00182400' : '#60c5d2ff')
  const camera = new FreeCamera('view', new Vector3(12, 19, -22), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const surface = new Geometry()
  const heights = landscape(surface, world, drawStructure)
  let terrain = surface.build(scene, 'terrain')
  const surfaces = world.explored.map((cell) => ({ ...cell, y: heights.get(key(cell))! }))
  const plots = new Map(world.plots?.map((p) => [key(p), p]))
  const frontier = new Set(world.frontier.map(key))
  const center = new Vector3(0, 0.55, 0)
  let focus: string | undefined,
    group: readonly string[] = []
  let rotation = 0.52,
    zoom = wild ? 1.83 : 1
  const frame = () => {
    const aspect = canvas.clientWidth / canvas.clientHeight
    const w = (wild ? Math.max(10, aspect * 10) : Math.max(19, aspect * 15)) / zoom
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
      const shade = active ? '#ffb549' : hover === id ? '#f4fffd' : wild ? '#488190' : '#9dece7'
      g.box(x, 0, z, 0.976, 0, 0.976, shade)
      if (!active)
        g.box(x, 0.009, z, 0.905, 0, 0.905, hover === id ? '#80e5ea' : wild ? '#123e50' : '#48b2c4')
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
  let drag:
    { start: number; y: number; angle: number; x0: number; z0: number; pan: boolean } | undefined
  const pointers = new Map<number, [number, number]>()
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    drag =
      pointers.size > 1
        ? undefined
        : {
            start: e.clientX,
            y: e.clientY,
            angle: rotation,
            x0: center.x,
            z0: center.z,
            pan: wild && !e.shiftKey,
          }
  }
  canvas.onpointermove = (e) => {
    if (pointers.has(e.pointerId)) {
      const before = distance()
      pointers.set(e.pointerId, [e.clientX, e.clientY])
      if (before) {
        scale(distance() / before)
        return
      }
    }
    if (drag?.pan) {
      const unit = (camera.orthoRight! - camera.orthoLeft!) / canvas.clientWidth
      const dx = (e.clientX - drag.start) * unit,
        dz = ((e.clientY - drag.y) * unit * Math.hypot(24, 19.45)) / 19.45
      // Keep the explored coastline within reach even after a long swipe.
      const x = drag.x0 - dx * Math.cos(rotation) - dz * Math.sin(rotation)
      const z = drag.z0 - dx * Math.sin(rotation) + dz * Math.cos(rotation)
      let near = surfaces[0]!
      let best = Infinity
      for (const tile of surfaces) {
        const d = (tile.x - x) ** 2 + (tile.z - z) ** 2
        if (d < best) {
          best = d
          near = tile
        }
      }
      const range = Math.sqrt(best)
      const factor = range > 1 ? (1 + 0.5 * Math.tanh(range - 1)) / range : 1
      center.x = near.x + (x - near.x) * factor
      center.z = near.z + (z - near.z) * factor
      frame()
      return
    }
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
    pointers.delete(e.pointerId)
    const cell = at(e)
    if (drag && Math.hypot(e.clientX - drag.start, e.clientY - drag.y) < 5 && cell) {
      if (plots.has(cell)) inspect(cell)
      else pick(cell)
    } else if (drag) changed({ angle: rotation, zoom })
    drag = undefined
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    drag = undefined
  }
  const scale = (factor: number) => {
    zoom = Math.min(wild ? 4 : focus ? 4 : 1.55, Math.max(0.7, zoom * factor))
    changed({ angle: rotation, zoom })
    frame()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(e.deltaY < 0 ? 1.1 : 1 / 1.1)
  }
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  let stocks: readonly SceneResource[] = []
  function prepareIsland(
    style: TreeAppearance,
    appearance: Landscape | undefined,
    sites: readonly SceneResource[],
  ) {
    const prepared = (rows: readonly SceneResource[]) => rows.filter((p) => p.prepared).map(key)
    const repaint =
      land !== appearance ||
      (!!appearance && sites !== stocks && prepared(sites).join('|') !== prepared(stocks).join('|'))
    const redraw =
      stocks !== sites ||
      sites.some(
        (p) => (trees !== style && p.wood > 0) || (land?.rocks !== appearance?.rocks && p.ore > 0),
      )
    let nextTerrain = terrain
    let next = resources
    if (repaint) {
      const g = new Geometry()
      landscape(g, world, drawStructure, appearance, new Set(prepared(sites)))
      nextTerrain = g.build(scene, 'terrain')
    }
    try {
      if (redraw) {
        const g = new Geometry()
        drawResources(g, heights, sites, world.region === 'solara', style, appearance)
        next = g.positions.length ? g.build(scene, 'resources') : undefined
      }
    } catch (error) {
      if (repaint) nextTerrain.dispose(false, true)
      throw error
    }
    return replacement(
      { trees, land, terrain, resources, stocks },
      { trees: style, land: appearance, terrain: nextTerrain, resources: next, stocks: sites },
      (state) => {
        trees = state.trees
        land = state.land
        terrain = state.terrain
        resources = state.resources
        stocks = state.stocks
      },
      (state) => {
        if (repaint) state.terrain.dispose(false, true)
        if (redraw) state.resources?.dispose(false, true)
      },
    )
  }
  const stopScene = watchScene(canvas, (style, appearance) =>
    prepareIsland(style, appearance, stocks),
  )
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
      if (id !== focus && !wild) {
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
      if (wild) focus = id
      group = nextGroup
      draw()
    },
    resources(sites) {
      const next = sites.map((p) => [key(p), p.wood, p.ore, p.prepared].join(':')).join('|')
      if (next === stockKey) return
      const change = prepareIsland(trees, land, sites)
      change.commit()
      change.release()
      stockKey = next
    },
    restore(view) {
      rotation = view.angle
      zoom = Math.min(wild ? 4 : focus ? 4 : 1.55, view.zoom)
      frame()
    },
    reset: () => {
      center.set(0, 0.55, 0)
      rotation = 0.52
      zoom = wild ? 1.83 : 1
      changed({ angle: rotation, zoom })
      frame()
    },
    update: (cells, grid) => {
      selected = cells
      showGrid = grid
      draw()
    },
    dispose: () => {
      stopScene()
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
