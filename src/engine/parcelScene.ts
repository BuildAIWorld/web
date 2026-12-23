import { neighbors } from './neighbors'
import type { NeighborFigure } from '../app/sceneParcel'
import { replacement } from '../app/sceneResources.js'
import { watchScene } from '../app/sceneTrees.js'
import {
  type Landscape,
  type TreeAppearance,
  builtInTree,
  arrivalLight,
  contactShadow,
  selectedDeposit,
  deposit,
  landscape,
  groundY,
  type Gesture,
  type Weather,
} from '@myaiworld/assets/models.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Culling/ray'
import { Geometry } from './geometry'
import { SIDE, type Parcel, type Node } from '../app/sceneParcel'
import { boundary, deposits, reconcile, surfaceKey } from './parcelLayout'
import { parcelStream } from './parcelStream'

import { atmosphere } from './official/weather'
import { explorer } from './character'
type Pick = (node?: Node) => void
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export function mountParcel(
  canvas: HTMLCanvasElement,
  parcels: Parcel[],
  pick: Pick,
  visit: (p: Parcel) => void,
  locked: () => boolean,
  model: number,
  arrival: boolean,
  ready?: () => void,
  streamFailure?: (failed: boolean) => void,
) {
  const engine = new Engine(canvas, true, { stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(1.6, devicePixelRatio))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.65, 0.86, 0.91, 1)
  scene.fogColor = new Color3(0.65, 0.86, 0.91)
  scene.fogMode = Scene.FOGMODE_LINEAR
  const camera = new FreeCamera('survey', new Vector3(0, 18, -14), scene)
  camera.minZ = 0.09
  camera.maxZ = 150
  camera.fov = 0.8
  const stream = parcelStream(scene, streamFailure)
  const heading = { x: 0, z: 1 }
  let pending: Parcel | undefined
  let signature = ''
  let home = parcels.find((p) => !p.dx && !p.dz)!
  const walker = explorer(scene, model)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const crowd = neighbors(scene, canvas, motion)
  const sky = atmosphere(
    scene,
    motion,
    canvas.clientWidth < 680 || navigator.hardwareConcurrency <= 4,
  )
  const startTime = performance.now()
  let gesture: Gesture | undefined = arrival ? 'wave' : undefined,
    until = 2.4
  const motes = arrival && motion ? arrivalLight(new Geometry()) : undefined
  const sparks = motes?.build(scene, 'birth light')
  if (sparks?.material) sparks.material.alphaMode = Engine.ALPHA_ADD
  const shadow = contactShadow(new Geometry())
  const shade = shadow.build(scene, 'contact shadow')
  shade.visibility = 0.48
  shade.parent = walker.root
  walker.root.rotation.y = Math.PI - 0.38
  walker.root.position.y = groundY(home)
  let focus: Node | undefined
  let slots = deposits(home)
  const removed = new Set<Node>()
  const elements = new Map<Mesh, Node>()
  let foliage = new Map<Mesh, { x: number; z: number; hit?: Mesh }>()
  let scenery: Mesh | undefined
  const halo = selectedDeposit(new Geometry())
  const ring = halo.build(scene, 'selected deposit')
  ring.setEnabled(false)
  function select(n?: Node) {
    focus = n
    ring.setEnabled(!!n)
    if (n) ring.position.set(n.x, groundY(home), n.z)
    pick(n)
    dirty = true
  }
  // A tree's original mesh always owns its harvest target, even after a model swap.
  type TreePart = { node: Node; plot: Parcel; hit: Mesh }
  const treeParts: TreePart[] = []
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree

  function disposeTrees(parts: typeof foliage) {
    for (const [mesh, { hit }] of parts) if (mesh !== hit) mesh.dispose(false, true)
    parts.clear()
  }

  function prepareTrees(style: TreeAppearance, appearance?: Landscape, fresh = false) {
    const next = new Map<Mesh, { x: number; z: number; hit?: Mesh }>()
    const colors = new Map<Mesh, number[]>()
    const original = new Map<Mesh, number[]>()
    const visibility = new Map<Mesh, number>()
    try {
      for (const { node, plot, hit } of treeParts) {
        visibility.set(hit, hit.visibility)
        if (fresh && !('models' in style)) {
          next.set(hit, { x: node.x, z: node.z, hit })
          continue
        }
        const part = new Geometry()
        deposit(part, node, plot, style, appearance)
        const reuse = !('models' in style)
        const mesh = reuse ? hit : part.build(scene, 'tree model')
        if (reuse) {
          original.set(mesh, Array.from(mesh.getVerticesData('color')!))
          colors.set(mesh, part.colors)
        }
        next.set(mesh, { x: node.x + plot.dx, z: node.z + plot.dz, hit })
      }
    } catch (error) {
      disposeTrees(next)
      throw error
    }
    const previous = { foliage, trees, colors: original }
    const candidate = { foliage: next, trees: style, colors }
    return replacement(
      previous,
      candidate,
      (state) => {
        foliage = state.foliage
        trees = state.trees
        dirty = true
        if (state === previous) {
          for (const [mesh, value] of visibility) mesh.visibility = value
        } else {
          for (const [mesh, { hit }] of foliage) if (hit) hit.visibility = mesh === hit ? 1 : 0
        }
        for (const [mesh, data] of state.colors) mesh.setVerticesData('color', data)
      },
      (state) => disposeTrees(state.foliage),
    )
  }

  const oreParts: { node: Node; plot: Parcel; hit: Mesh }[] = []
  function prepareLandscape(appearance?: Landscape) {
    const g = new Geometry()
    landscape(g, home, parcels, appearance, !follow)
    if (appearance?.rocks)
      for (const { node, plot } of oreParts) deposit(g, node, plot, undefined, appearance)
    return replacement(
      { land, scenery },
      { land: appearance, scenery: g.build(scene, 'landscape') },
      (state) => {
        land = state.land
        scenery = state.scenery
        for (const { hit } of oreParts) hit.visibility = land?.rocks ? 0 : 1
        dirty = true
      },
      (state) => state.scenery?.dispose(false, true),
    )
  }

  function refresh(near: Parcel[]) {
    const next = near.find((p) => !p.dx && !p.dz)!
    const moved = next.id !== home.id
    if (moved) {
      const crossing = pending?.id === next.id
      if (crossing && pending) {
        pos.x -= pending.dx
        pos.z -= pending.dz
        if (destination) {
          destination.x -= pending.dx
          destination.z -= pending.dz
        }
      } else {
        pos.set(0, groundY(next), 0)
        blur()
      }
      pending = undefined
      select()
      slots = deposits(next)
      removed.clear()
    }
    home = next
    parcels = near
    stream.update(near, heading)
    const key = surfaceKey(home, near)
    if (signature === key) return
    signature = key
    disposeTrees(foliage)
    for (const mesh of elements.keys()) mesh.dispose(false, true)
    elements.clear()
    oreParts.length = 0
    treeParts.length = 0
    const active = reconcile(slots, home, removed, focus)
    if (focus && !active.includes(focus)) select()
    for (const node of active) {
      const part = new Geometry()
      deposit(
        part,
        node,
        home,
        'models' in trees ? builtInTree : trees,
        node.kind === 'wood' ? land : undefined,
      )
      const mesh = part.build(scene, node.kind)
      mesh.isPickable = true
      elements.set(mesh, node)
      if (node.kind === 'wood') treeParts.push({ node, plot: home, hit: mesh })
      else oreParts.push({ node, plot: home, hit: mesh })
    }
    const surface = prepareLandscape(land)
    surface.commit()
    surface.release()
    const initial = prepareTrees(trees, land, true)
    initial.commit()
    initial.release()
  }
  let follow = false,
    angle = -0.38,
    pitch = 0.91,
    distance = 1,
    dirty = true,
    phase = 0
  let destination: { x: number; z: number } | undefined
  const keys = new Set<string>()
  const inputLocked = () =>
    locked() ||
    !!document.querySelector('dialog[open]') ||
    !!document.activeElement?.closest('input, textarea, select, [contenteditable=true]')
  const down = (e: KeyboardEvent) => {
    if (inputLocked() || e.metaKey || e.altKey || e.ctrlKey) return
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add(e.code)
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(
        e.code,
      )
    ) {
      e.preventDefault()
      keys.add(e.code)
      destination = undefined
    }
  }
  const up = (e: KeyboardEvent) => keys.delete(e.code)
  const blur = () => {
    keys.clear()
    destination = undefined
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  const pos = walker.root.position
  const step = (dt: number) => {
    if (pending || (!destination && !keys.size && !phase)) return
    if (inputLocked()) {
      blur()
      return
    }
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    const h = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const v = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
    const dx = destination ? destination.x - pos.x : h * Math.cos(angle) - v * Math.sin(angle)
    const dz = destination ? destination.z - pos.z : v * Math.cos(angle) + h * Math.sin(angle)
    const len = Math.hypot(dx, dz)
    if (len < 0.03) {
      destination = undefined
      if (phase) {
        phase = 0
        dirty = true
      }
      return
    }
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const speed = Math.min((running ? 6.6 : 3.65) * dt, len) / len
    heading.x = dx / len
    heading.z = dz / len
    const prevX = pos.x,
      prevZ = pos.z
    const next = { x: pos.x + dx * speed, z: pos.z + dz * speed }
    const crossing = boundary(parcels, pos, next)
    if (crossing && !stream.ready(crossing)) return
    pos.x = next.x
    pos.z = next.z
    if (crossing) {
      pending = crossing
      select()
      visit(crossing)
    } else if (prevX === pos.x && prevZ === pos.z) {
      destination = undefined
      phase = 0
      dirty = true
      return
    }
    for (const n of elements.values()) {
      const a = pos.x - n.x,
        b = pos.z - n.z,
        d = Math.hypot(a, b)
      const min = n.kind === 'wood' ? 0.43 : 0.58
      if (d >= min || !d) continue
      pos.x = n.x + (a * min) / d
      pos.z = n.z + (b * min) / d
      if (destination && Math.hypot(pos.x - prevX, pos.z - prevZ) < 0.004) destination = undefined
    }
    const turn = Math.atan2(dx, dz) - walker.root.rotation.y
    walker.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 18)
    phase += dt * (running ? 14 : 9)

    dirty = true
  }
  function render() {
    if (stream.next(trees, land)) dirty = true
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05)
    step(dt)
    const floor = groundY(home)
    if (pos.y !== floor) {
      pos.y =
        Math.abs(floor - pos.y) < 0.002 ? floor : pos.y + (floor - pos.y) * Math.min(1, dt * 14)
      dirty = true
    }
    const t = (performance.now() - startTime) / 1000
    if (gesture && t > until) {
      gesture = undefined
      dirty = true
    }
    if (sparks && !sparks.isDisposed()) {
      const spread = Math.max(0, 1 - t / 2.4) ** 1.4
      const reveal = Math.min(1, Math.max(0, (t - 0.3) / 1.15))
      for (const mesh of walker.root.getChildMeshes())
        mesh.visibility = (mesh === shade ? 0.48 : 1) * reveal
      if (t >= 2.4) {
        sparks.dispose(false, true)
      } else {
        sparks.position.copyFrom(pos)
        sparks.position.y += 0.65 * (1 - spread)
        sparks.rotation.y = 2.8 * (1 - spread)
        sparks.scaling.set(0.28 + spread, 0.42 + 0.58 * spread, 0.28 + spread)
        sparks.visibility = Math.min(0.85, t * 4, (2.4 - t) * 1.6)
      }
      dirty = true
    }
    if (follow || dirty || gesture) {
      walker.pose(motion ? t : 0, phase, motion ? gesture : undefined)
      if ((follow && motion) || gesture) dirty = true
    }
    if (!dirty && !sky.active() && !crowd.active()) return
    const ratio = Math.max(0.2, canvas.clientWidth / Math.max(1, canvas.clientHeight))
    const radius = distance * (follow ? 6.5 : Math.max(32, 32 / ratio))
    // Both cameras share the walker's origin shift. Survey stays level over water.
    const target = new Vector3(pos.x, follow ? pos.y + 1.1 : 0, pos.z)
    camera.position.set(
      target.x + radius * Math.cos(pitch) * Math.sin(angle),
      target.y + radius * Math.sin(pitch),
      target.z - radius * Math.cos(pitch) * Math.cos(angle),
    )
    camera.setTarget(target)
    // Fade trees between the traveler and the camera, including across parcel edges.
    function fade(mesh: Mesh, n: { x: number; z: number; hit?: Mesh }) {
      const x = n.x - pos.x,
        z = n.z - pos.z
      const forward = x * Math.sin(angle) - z * Math.cos(angle)
      const side = Math.abs(x * Math.cos(angle) + z * Math.sin(angle))
      const height = forward * Math.tan(pitch)
      const blocked = forward > 0 && forward < radius * Math.cos(pitch) + 0.8 && height < 4
      mesh.visibility = blocked ? clamp((side - 0.8) / 0.7, 0.14, 1) : 1
      if (n.hit) n.hit.isPickable = mesh.visibility > 0.4
    }
    foliage.forEach((n, mesh) => fade(mesh, n))
    stream.canopy.forEach((n, mesh) => fade(mesh, n))
    camera.maxZ = radius + 80
    sky.draw(t, target, radius)
    crowd.draw()
    scene.render()
    dirty = !scene.isReady()
    if (!dirty && ready) {
      ready()
      ready = undefined
    }
  }
  const zoom = (k: number) => {
    distance = clamp(distance * k, follow ? 0.5 : 0.28, 1.52)
    dirty = true
  }
  function tap(x: number, y: number) {
    if (inputLocked() || pending) return
    const hit = scene.pick(x, y)
    const node = hit?.pickedMesh instanceof Mesh && elements.get(hit.pickedMesh)
    if (node) {
      select(node)
      return
    }
    const ray = scene.createPickingRay(x, y, null, camera)
    if (ray.direction.y >= -0.001) return
    select()
    // Pick the nearest actual surface, including water below the land plane.
    let nearest = Infinity
    let target: Parcel | undefined
    for (const p of parcels) {
      const t = (groundY(p) - ray.origin.y) / ray.direction.y
      if (t < 0 || t >= nearest) continue
      const x = ray.origin.x + t * ray.direction.x
      const z = ray.origin.z + t * ray.direction.z
      if (Math.abs(p.dx - x) >= SIDE / 2 || Math.abs(p.dz - z) >= SIDE / 2) continue
      target = p
      nearest = t
    }
    if (!target) return
    if (!follow && (target.dx || target.dz)) visit(target)
    else {
      const { x, z } = ray.origin.add(ray.direction.scale(nearest))
      destination = { x, z }
    }
  }
  const pointers = new Map<number, PointerEvent>()
  let start: PointerEvent | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    start = pointers.size === 1 ? e : undefined
  }
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    if (start && Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) < 5) return
    start = undefined
    const other = [...pointers.values()].find((p) => p.pointerId !== e.pointerId)
    if (other) {
      const span = (a: PointerEvent) =>
        Math.max(2, Math.hypot(other.clientX - a.clientX, other.clientY - a.clientY))
      zoom(span(prev) / span(e))
    } else {
      angle += (e.clientX - prev.clientX) * 0.008
      pitch = clamp(pitch + (e.clientY - prev.clientY) * 0.006, 0.18, 1.53)
      dirty = true
    }
    pointers.set(e.pointerId, e)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (start?.pointerId === e.pointerId) tap(e.offsetX, e.offsetY)
    start = undefined
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    start = undefined
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY, -130, 130) * 0.002))
  }
  const resize = new ResizeObserver(() => {
    engine.resize()
    dirty = true
  })
  resize.observe(canvas)
  refresh(parcels)
  const stopScene = watchScene(canvas, (style, appearance) => {
    // A shift in the weather window alone shouldn't evict every model.
    const newModels =
      ('models' in style ? style.models : style) !== ('models' in trees ? trees.models : trees) ||
      appearance?.ground !== land?.ground ||
      appearance?.rocks !== land?.rocks ||
      appearance?.mountains !== land?.mountains ||
      appearance?.water !== land?.water

    // Tree shadows use the current ground palette. Hit meshes retain their original vertices.
    const canopy =
      trees !== style || land !== appearance ? prepareTrees(style, appearance) : undefined
    try {
      const surface = land !== appearance ? prepareLandscape(appearance) : undefined
      return {
        commit() {
          canopy?.commit()
          surface?.commit()
        },
        rollback() {
          try {
            surface?.rollback()
          } finally {
            canopy?.rollback()
          }
        },
        release() {
          try {
            surface?.release()
          } finally {
            canopy?.release()
            if (surface || canopy)
              stream.update(
                parcels,
                heading,
                newModels,
                appearance?.environment,
                'models' in style ? style.environment : undefined,
              )
          }
        },
      }
    } catch (error) {
      canopy?.rollback()
      throw error
    }
  })
  engine.runRenderLoop(render)
  return {
    residents(rows: NeighborFigure[]) {
      crowd.update(rows, parcels)
      dirty = true
    },
    weather(value?: Weather) {
      sky.set(value)
      dirty = true
    },
    refresh(next: Parcel[]) {
      refresh(next)
    },
    act(action: 'wood' | 'ore' | 'buy' | 'prepare') {
      gesture = action === 'buy' ? 'celebrate' : action
      until = (performance.now() - startTime) / 1000 + 1.6
      dirty = true
    },
    clear() {
      select()
    },
    zoom,
    view(walk: boolean) {
      if (follow !== walk) {
        follow = walk
        const surface = prepareLandscape(land)
        surface.commit()
        surface.release()
      }
      blur()
      distance = follow && canvas.clientWidth < 600 ? 1.4 : 1
      pitch = follow ? 0.46 : 0.91
      angle = -0.38
      dirty = true
    },
    dispose() {
      crowd.dispose()
      stopScene()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      resize.disconnect()
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointercancel =
        canvas.onpointerup =
        canvas.onwheel =
          null
      engine.dispose()
    },
  }
}
