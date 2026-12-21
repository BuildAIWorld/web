import { replacement } from '../app/sceneResources.js'
import { watchScene } from '../app/sceneTrees.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Culling/ray'
import { key } from '@myaiworld/game-core'
import type { MountScene, SceneResource } from '../app/scene'
import { Geometry } from './geometry'
import { outline, pickSurface } from './plots'
import { parcel, type Landscape, type TreeAppearance, builtInTree } from '@myaiworld/assets/models.js'
import { chart } from './official/expedition'
import { expeditionLayout } from './expeditionLayout'

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const expedition: MountScene = (canvas, world, pick, inspect) => {
  const { full, side, markers, cursor } = world.chart!
  const centers = world.centers!
  const { position, source, zone, extentX, extentZ, groups } = expeditionLayout(
    world.explored,
    world.frontier,
    centers,
    full,
  )
  const engine = new Engine(canvas, true, { alpha: true, stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('atlas', new Vector3(0, 100, -100), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.maxZ = 1500
  const tiles = world.plots!.map((p) => ({
    ...position.get(key(p))!,
    id: key(p),
    original: p,
    private: p.private,
    y: p.elevation <= 0 ? 0.025 : 0.115 + 0.102 * (p.elevation - 1),
  }))
  const sites = new Map(tiles.map((t) => [t.id, t]))
  const frontier = new Set(world.frontier.map(key))
  const origins = centers.map((id) => sites.get(id)!)
  if (full) chart(scene, side)
  let selected: string[] = [],
    hover = '',
    overlay: Mesh | undefined,
    terrain: Mesh | undefined
  let close = false
  const draw = () => {
    overlay?.dispose(false, true)
    const g = new Geometry()
    if (close)
      for (const id of frontier) {
        const { x, z } = position.get(id)!
        const active = selected.includes(id)
        g.box(x, 0, z, 0.955, 0, 0.955, active ? '#ffb348' : hover === id ? '#f7ffe9' : '#52bbbb')
        g.box(x, 0.006, z, 0.92, 0, 0.92, active ? '#d78932' : hover === id ? '#248b96' : '#12465c')
        g.box(x, 0.012, z, 0.21, 0, 0.034, '#dcfff6')
        if (!active) g.box(x, 0.012, z, 0.034, 0, 0.21, '#dcfff6')
      }
    for (const id of [...new Set([...selected, hover])]) {
      const p = sites.get(id)
      if (p) outline(g, p, p.y, selected.includes(id))
    }
    overlay = g.positions.length ? g.build(scene, 'highlight') : undefined
  }
  const defaultAngle = full ? 0 : groups > 3 ? 0.24 : 0.54
  const defaultPitch = full ? 1.18 : 0.685
  const origin = full ? -0.5 : 0
  const overview = () => ({
    x: origin,
    z: origin,
    pitch: defaultPitch,
    angle: defaultAngle,
    scale: 1,
  })
  let target = overview(),
    view = { ...target, scale: 0.86 },
    dirty = true
  let width = 1,
    height = 1,
    unit = 1
  const update = () => {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    const fit = full
      ? Math.min(width * 0.89, (height - 186) / Math.sin(defaultPitch)) / side
      : Math.min(
          (width * 0.91) /
            (2 * (extentX * Math.cos(defaultAngle) + extentZ * Math.sin(defaultAngle)) + 1),
          Math.max(120, height - 168) /
            (2 *
              (extentZ * Math.cos(defaultAngle) + extentX * Math.sin(defaultAngle)) *
              Math.sin(defaultPitch) +
              2.5),
        )
    unit = Math.max(0.2, fit) * view.scale
    const cosa = Math.cos(view.angle),
      sina = Math.sin(view.angle),
      tilt = Math.sin(view.pitch),
      rise = Math.cos(view.pitch)
    const offset = full ? 0 : 0.16
    camera.orthoLeft = -width / (2 * unit)
    camera.orthoRight = -camera.orthoLeft
    camera.orthoBottom = -height / (2 * unit)
    camera.orthoTop = -camera.orthoBottom
    camera.position.set(view.x + 450 * rise * sina, offset + 450 * tilt, view.z - 450 * rise * cosa)
    camera.setTarget(new Vector3(view.x, offset, view.z))
    const detail = full ? unit > Math.min(width / 13, 23) : view.scale > 1.19
    if (detail !== close) {
      close = detail
      draw()
    }
    markers(
      origins.map((p) => {
        const x = p.x - view.x,
          z = p.z - view.z
        return {
          x: width / 2 + unit * (x * cosa + z * sina),
          y: height / 2 - unit * ((z * cosa - x * sina) * tilt + (p.y - offset + 1.09) * rise),
        }
      }),
      close,
    )
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const render = () => {
    if (!dirty) return
    let settled = true
    const k = reduce ? 1 : 1 - Math.exp(-clamp(engine.getDeltaTime(), 8, 50) / 113)
    for (const axis of ['x', 'z', 'angle', 'pitch', 'scale'] as const) {
      const delta = target[axis] - view[axis]
      if (Math.abs(delta) < 0.0001) view[axis] = target[axis]
      else {
        view[axis] += k * delta
        settled = false
      }
    }
    update()
    scene.render()
    dirty = !settled || !scene.isReady()
  }
  const resize = new ResizeObserver(() => {
    engine.resize()
    dirty = true
  })
  resize.observe(canvas)
  update()
  engine.runRenderLoop(render)
  const bound = () => {
    if (!full) {
      let nearest = tiles[0]!,
        distance = Infinity
      for (const tile of tiles) {
        const d = Math.hypot(target.x - tile.x, target.z - tile.z)
        if (d < distance) {
          nearest = tile
          distance = d
        }
      }
      const reach = Math.max(1.3, (Math.min(width, height) / unit) * 0.32)
      if (distance > reach) {
        target.x = nearest.x + ((target.x - nearest.x) * reach) / distance
        target.z = nearest.z + ((target.z - nearest.z) * reach) / distance
      }
    }
    const limit = full ? side / 2 : Math.max(extentX, extentZ) + 1
    target.x = clamp(target.x, -limit, limit)
    target.z = clamp(target.z, -limit, limit)
  }
  function scale(factor: number, x = width / 2, y = height / 2) {
    const next = clamp(
      target.scale * factor,
      0.75,
      full ? 180 : Math.max(6, extentX + 1, extentZ + 1),
    )
    if (next <= 1 && factor < 1) {
      target.x = target.z = origin
      target.scale = next
      dirty = true
      return
    }
    const shift = (1 - target.scale / next) / unit
    const dx = (x - width / 2) * shift,
      dz = ((height / 2 - y) * shift) / Math.sin(view.pitch)
    target.x += dx * Math.cos(view.angle) - dz * Math.sin(view.angle)
    target.z += dx * Math.sin(view.angle) + dz * Math.cos(view.angle)
    target.scale = next
    bound()
    dirty = true
  }
  const flyTo = (id: string) => {
    const p = position.get(id)
    if (!p) return
    target = {
      ...target,
      x: p.x,
      z: p.z,
      scale: Math.min(122, Math.min(width, height - 120) / 6.6 / (unit / view.scale)),
      pitch: 0.82,
    }
    dirty = true
  }
  const hit = (e: PointerEvent, track = false) => {
    const rect = canvas.getBoundingClientRect()
    const ray = scene.createPickingRay(e.clientX - rect.left, e.clientY - rect.top, null, camera)
    const k = pickSurface(ray.origin, ray.direction, tiles)
    if (track) {
      const [x, z] = (k ?? '').split(',').map(Number)
      const visible =
        full && unit >= 7 && x! >= -side / 2 && x! < side / 2 && z! >= -side / 2 && z! < side / 2
      cursor(
        Math.min(e.offsetX + 16, width - 95),
        Math.max(0, e.offsetY - 34),
        visible ? k : undefined,
      )
    }
    return k ? source.get(k) : undefined
  }
  const fingers = new Map<number, PointerEvent>()
  let start: PointerEvent | undefined,
    moved = false
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerleave = () => {
    cursor(0, 0)
    hover = ''
    draw()
    dirty = true
  }
  canvas.onpointerdown = (e) => {
    cursor(0, 0)
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, e)
    start = e
    moved = fingers.size > 1
  }
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId)
    if (!prev) {
      const id = hit(e, true) ?? ''
      const next = sites.has(id) || (close && frontier.has(id)) ? id : ''
      if (hover !== next) {
        hover = next
        canvas.style.cursor = hover ? 'pointer' : 'grab'
        draw()
        dirty = true
      }
      return
    }
    const other = [...fingers.values()].find((p) => p.pointerId !== e.pointerId)
    if (other) {
      const a = Math.atan2(prev.clientY - other.clientY, prev.clientX - other.clientX)
      const b = Math.atan2(e.clientY - other.clientY, e.clientX - other.clientX)
      const dist = (p: PointerEvent) =>
        Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
      target.angle += Math.atan2(Math.sin(b - a), Math.cos(b - a))
      scale(
        dist(e) / Math.max(1, dist(prev)),
        (e.clientX + other.clientX) / 2,
        (e.clientY + other.clientY) / 2,
      )
      const dx = (e.clientX - prev.clientX) / 2,
        dz = (e.clientY - prev.clientY) / 2 / Math.sin(view.pitch)
      target.x -= (dx * Math.cos(view.angle) + dz * Math.sin(view.angle)) / unit
      target.z += (-dx * Math.sin(view.angle) + dz * Math.cos(view.angle)) / unit
      bound()
    } else if (start) {
      if (!moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 4) return
      moved = true
      const dx = e.clientX - prev.clientX,
        dy = e.clientY - prev.clientY
      const orbit = (e.shiftKey || e.buttons === 2) === full
      if (orbit) {
        target.angle -= dx * 0.008
        target.pitch = clamp(target.pitch + dy * 0.005, 0.32, 1.48)
      } else {
        const dz = dy / Math.sin(view.pitch)
        target.x -= (dx * Math.cos(view.angle) + dz * Math.sin(view.angle)) / unit
        target.z += (-dx * Math.sin(view.angle) + dz * Math.cos(view.angle)) / unit
        bound()
      }
      dirty = true
    }
    fingers.set(e.pointerId, e)
  }
  canvas.onpointercancel = (e) => {
    fingers.delete(e.pointerId)
    start = undefined
    moved = true
  }
  canvas.onpointerup = (e) => {
    fingers.delete(e.pointerId)
    if (
      start &&
      !moved &&
      e.button === 0 &&
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 5
    ) {
      const id = hit(e)
      if (id) {
        if (!close) flyTo(id)
        if (sites.has(id)) inspect(id)
        else if (close) pick(id)
      }
    }
    if (!fingers.size) start = undefined
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(Math.exp(-clamp(e.deltaY, -150, 150) * 0.0025), e.offsetX, e.offsetY)
  }
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  let latest: readonly SceneResource[] = []
  function buildTerrain(
    rows: readonly SceneResource[],
    style: TreeAppearance,
    appearance?: Landscape,
  ) {
    const stocks = new Map(rows.map((p) => [key(p), p]))
    const g = new Geometry()
    for (const p of tiles) {
      const stock = stocks.get(p.id)
      const seed =
        Math.imul((stock?.x ?? p.x) + 137, 83917) + Math.imul((stock?.z ?? p.z) + 131, 9511)
      parcel(
        g,
        p.x,
        p.z,
        p.y,
        zone.get(p.id)!,
        seed,
        p.private,
        stock?.wood ?? 0,
        stock?.ore ?? 0,
        !full,
        tiles.length < 1500,
        stock?.prepared,
        style,
        p.original,
        appearance,
      )
    }
    return g.build(scene, 'unclaimed')
  }
  const stopScene = watchScene(canvas, (style, nextLand) => {
    const changed = land !== nextLand || latest.some((site) => site.wood > 0)
    const next = changed ? buildTerrain(latest, style, nextLand) : terrain
    return replacement(
      { trees, land, terrain },
      { trees: style, land: nextLand, terrain: next },
      (state) => {
        trees = state.trees
        land = state.land
        terrain = state.terrain
        dirty = true
      },
      (state) => {
        if (changed) state.terrain?.dispose(false, true)
      },
    )
  })
  return {
    flyTo,
    scale,
    rotate(angle) {
      target.angle += angle
      dirty = true
    },
    reset() {
      target = overview()
      dirty = true
    },
    restore() {
      target = overview()
      dirty = true
    },
    resources(rows) {
      latest = rows
      const previous = terrain
      terrain = buildTerrain(rows, trees, land)
      previous?.dispose(false, true)
      dirty = true
    },
    update(ids) {
      selected = [...ids]
      draw()
      dirty = true
    },
    focus(_, group) {
      if (group.length) {
        selected = [...group]
        draw()
        dirty = true
      }
    },
    dispose() {
      stopScene()
      resize.disconnect()
      canvas.onpointerleave =
        canvas.oncontextmenu =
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
