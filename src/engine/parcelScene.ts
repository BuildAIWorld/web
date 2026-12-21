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
} from '@myaiworld/assets/models.js'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Culling/ray'
import { Geometry } from './geometry'
import type { Parcel, Node } from '../app/sceneParcel'
import { deposits, reconcile } from './parcelLayout'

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
  const home = parcels.find((p) => !p.dx && !p.dz)!
  const walker = explorer(scene, model)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const startTime = performance.now()
  let gesture: Gesture | undefined = arrival ? 'wave' : undefined,
    until = 2.4
  const motes = arrival && motion ? arrivalLight(new Geometry()) : undefined
  const sparks = motes?.build(scene, 'birth light')
  const shadow = contactShadow(new Geometry())
  const shade = shadow.build(scene, 'contact shadow')
  shade.visibility = 0.48
  shade.parent = walker.root
  walker.root.rotation.y = Math.PI - 0.38
  const afloat = home.elevation <= 0
  walker.root.setEnabled(!afloat)
  let focus: Node | undefined
  const slots = deposits(home)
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
  type TreePart = { node: Node; plot: Parcel; hit?: Mesh; batched?: boolean }
  const treeParts: TreePart[] = []
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  let distant: Mesh | undefined

  function disposeTrees(parts: typeof foliage, batch?: Mesh) {
    for (const [mesh, { hit }] of parts) if (mesh !== hit) mesh.dispose(false, true)
    parts.clear()
    batch?.dispose(false, true)
  }
  function clearTrees() {
    disposeTrees(foliage, distant)
    distant = undefined
  }

  function prepareTrees(style: TreeAppearance, appearance?: Landscape, fresh = false) {
    const batch = new Geometry()
    const next = new Map<Mesh, { x: number; z: number; hit?: Mesh }>()
    let combined: Mesh | undefined
    const colors = new Map<Mesh, number[]>()
    const original = new Map<Mesh, number[]>()
    const visibility = new Map<Mesh, number>()
    try {
      for (const { node, plot, hit, batched } of treeParts) {
        if (batched) {
          deposit(batch, node, plot, style, appearance)
          continue
        }
        if (hit) visibility.set(hit, hit.visibility)
        if (hit && fresh && !('models' in style)) {
          next.set(hit, { x: node.x, z: node.z, hit })
          continue
        }
        const part = new Geometry()
        deposit(part, node, plot, style, appearance)
        const reuse = hit && !('models' in style)
        const mesh = reuse ? hit : part.build(scene, hit ? 'tree model' : 'adjacent tree')
        if (reuse) {
          original.set(mesh, Array.from(mesh.getVerticesData('color')!))
          colors.set(mesh, part.colors)
        }
        next.set(mesh, { x: node.x + plot.dx, z: node.z + plot.dz, hit })
      }
      if (batch.positions.length) combined = batch.build(scene, 'distant trees')
    } catch (error) {
      disposeTrees(next, combined)
      throw error
    }
    const previous = { foliage, distant, trees, colors: original }
    const candidate = { foliage: next, distant: combined, trees: style, colors }
    return replacement(
      previous,
      candidate,
      (state) => {
        foliage = state.foliage
        distant = state.distant
        trees = state.trees
        dirty = true
        if (state === previous) {
          for (const [mesh, value] of visibility) mesh.visibility = value
        } else {
          for (const [mesh, { hit }] of foliage) if (hit) hit.visibility = mesh === hit ? 1 : 0
        }
        for (const [mesh, data] of state.colors) mesh.setVerticesData('color', data)
      },
      (state) => disposeTrees(state.foliage, state.distant),
    )
  }

  const oreParts: { node: Node; plot: Parcel; hit?: Mesh }[] = []
  function prepareLandscape(appearance?: Landscape) {
    const g = new Geometry()
    for (const p of parcels) landscape(g, p, parcels, appearance)
    for (const { node, plot, hit } of oreParts) {
      if (appearance?.rocks || !hit) deposit(g, node, plot, undefined, appearance)
    }
    return replacement(
      { land, scenery },
      { land: appearance, scenery: g.build(scene, 'landscape') },
      (state) => {
        land = state.land
        scenery = state.scenery
        for (const { hit } of oreParts) if (hit) hit.visibility = land?.rocks ? 0 : 1
        dirty = true
      },
      (state) => state.scenery?.dispose(false, true),
    )
  }

  function refresh(near: Parcel[]) {
    clearTrees()
    for (const mesh of elements.keys()) mesh.dispose(false, true)
    elements.clear()
    oreParts.length = 0
    treeParts.length = 0
    for (const p of near) {
      if (!p.dx && !p.dz) {
        const active = reconcile(slots, p, removed, focus)
        if (focus && !active.includes(focus)) select()
        for (const node of active) {
          const part = new Geometry()
          deposit(
            part,
            node,
            p,
            'models' in trees ? builtInTree : trees,
            node.kind === 'wood' ? land : undefined,
          )
          const mesh = part.build(scene, node.kind)
          mesh.isPickable = true
          elements.set(mesh, node)
          if (node.kind === 'wood') treeParts.push({ node, plot: p, hit: mesh })
          else oreParts.push({ node, plot: p, hit: mesh })
        }
      } else {
        for (const node of reconcile(deposits(p), p, new Set())) {
          if (node.kind === 'ore') oreParts.push({ node, plot: p })
          else
            treeParts.push({
              node,
              plot: p,
              batched: Math.max(Math.abs(node.x + p.dx), Math.abs(node.z + p.dz)) >= 15,
            })
        }
      }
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
  const down = (e: KeyboardEvent) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add(e.code)
    if (document.querySelector('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey) return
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
    if (afloat) return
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
    const prevX = pos.x,
      prevZ = pos.z
    pos.x = clamp(pos.x + dx * speed, -7.65, 7.65)
    pos.z = clamp(pos.z + dz * speed, -7.65, 7.65)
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
    step(Math.min(engine.getDeltaTime() / 1000, 0.05))
    const t = (performance.now() - startTime) / 1000
    if (gesture && t > until) {
      gesture = undefined
      dirty = true
    }
    const landing = arrival && motion ? Math.max(0, 1 - t / 2.4) ** 3 : 0
    if (sparks && !sparks.isDisposed()) {
      if (t >= 2.4) {
        sparks.dispose(false, true)
        for (const mesh of walker.root.getChildMeshes()) mesh.visibility = mesh === shade ? 0.48 : 1
      } else {
        sparks.rotation.y = t * 2.2
        sparks.scaling.x = sparks.scaling.z = 0.56 + landing * 4 + t * 0.33
        sparks.position.y = landing * 9
        sparks.visibility = Math.min(1, (2.4 - t) * 1.25)
        for (const mesh of walker.root.getChildMeshes())
          mesh.visibility = Math.min(mesh === shade ? 0.48 : 1, Math.max(0, (t - 0.3) * 1.65))
        dirty = true
      }
    }
    if (!afloat && (follow || dirty || gesture)) {
      walker.pose(motion ? t : 0, phase, motion ? gesture : undefined)
      if ((follow && motion) || gesture) dirty = true
    }
    if (!dirty) return
    const ratio = Math.max(0.2, canvas.clientWidth / Math.max(1, canvas.clientHeight))
    const radius = distance * (follow ? 6.5 + landing * 32 : Math.max(32, 32 / ratio))
    const target = follow ? new Vector3(pos.x, 1.1, pos.z) : new Vector3(0, 0, 0)
    const tilt = pitch + landing * 0.8
    camera.position.set(
      target.x + radius * Math.cos(tilt) * Math.sin(angle),
      target.y + radius * Math.sin(tilt),
      target.z - radius * Math.cos(tilt) * Math.cos(angle),
    )
    camera.setTarget(target)
    // Fade trees between the traveler and the camera, including across parcel edges.
    for (const [mesh, n] of foliage) {
      const x = n.x - pos.x,
        z = n.z - pos.z
      const forward = x * Math.sin(angle) - z * Math.cos(angle)
      const side = Math.abs(x * Math.cos(angle) + z * Math.sin(angle))
      const height = forward * Math.tan(pitch)
      const blocked =
        !afloat && forward > 0 && forward < radius * Math.cos(pitch) + 0.8 && height < 4
      mesh.visibility = blocked ? clamp((side - 0.8) / 0.7, 0.14, 1) : 1
      if (n.hit) n.hit.isPickable = mesh.visibility > 0.4
    }
    camera.maxZ = radius + 80
    scene.fogStart = radius + 2
    scene.fogEnd = radius + 21
    scene.render()
    dirty = !scene.isReady()
  }
  const zoom = (k: number) => {
    distance = clamp(distance * k, follow ? 0.5 : 0.28, 1.52)
    dirty = true
  }
  function tap(x: number, y: number) {
    if (locked()) return
    const hit = scene.pick(x, y)
    const node = hit?.pickedMesh instanceof Mesh && elements.get(hit.pickedMesh)
    if (node) {
      select(node)
      return
    }
    const ray = scene.createPickingRay(x, y, null, camera)
    if (ray.direction.y >= -0.001) return
    const point = ray.origin.add(
      ray.direction.scale((groundY(home) - ray.origin.y) / ray.direction.y),
    )
    const p = parcels.find((q) => Math.abs(q.dx - point.x) < 8 && Math.abs(q.dz - point.z) < 8)
    if (p && (p.dx || p.dz)) {
      visit(p)
      return
    }
    select()
    if (p && !afloat)
      destination = { x: clamp(point.x, -7.65, 7.65), z: clamp(point.z, -7.65, 7.65) }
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
    refresh(next: Parcel[]) {
      parcels = next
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
      follow = walk && !afloat
      distance = 1
      pitch = follow ? 0.46 : 0.91
      angle = -0.38
      dirty = true
    },
    dispose() {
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
