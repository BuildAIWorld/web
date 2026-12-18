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
import { deposit, explorer, landscape, groundY } from './parcelArt'

type Pick = (node?: Node) => void
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export function mountParcel(
  canvas: HTMLCanvasElement,
  parcels: Parcel[],
  pick: Pick,
  visit: (p: Parcel) => void,
  locked: () => boolean,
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
  const walker = explorer(scene)
  const afloat = home.elevation <= 0
  walker.root.setEnabled(!afloat)
  let focus: Node | undefined
  const slots = deposits(home)
  const removed = new Set<Node>()
  const elements = new Map<Mesh, Node>()
  const foliage = new Map<Mesh, { x: number; z: number }>()
  let scenery: Mesh | undefined
  const halo = new Geometry()
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20
    halo.box(Math.cos(a) * 0.88, 0.08, Math.sin(a) * 0.88, 0.1, 0.04, 0.1, '#fff69d')
  }
  const ring = halo.build(scene, 'selected deposit')
  ring.setEnabled(false)
  function select(n?: Node) {
    focus = n
    ring.setEnabled(!!n)
    if (n) ring.position.set(n.x, groundY(home), n.z)
    pick(n)
    dirty = true
  }
  function refresh(near: Parcel[]) {
    const g = new Geometry()
    for (const mesh of elements.keys()) mesh.dispose(false, true)
    elements.clear()
    for (const mesh of foliage.keys()) if (!mesh.isDisposed()) mesh.dispose(false, true)
    foliage.clear()
    scenery?.dispose(false, true)
    for (const p of near) {
      landscape(g, p, near)
      if (!p.dx && !p.dz) {
        const active = reconcile(slots, p, removed, focus)
        if (focus && !active.includes(focus)) select()
        for (const node of active) {
          const part = new Geometry()
          deposit(part, node, p)
          const mesh = part.build(scene, node.kind)
          mesh.isPickable = true
          elements.set(mesh, node)
          if (node.kind === 'wood') foliage.set(mesh, node)
        }
      } else {
        for (const n of reconcile(deposits(p), p, new Set())) {
          const x = n.x + p.dx,
            z = n.z + p.dz
          if (n.kind === 'wood' && Math.max(Math.abs(x), Math.abs(z)) < 15) {
            const part = new Geometry()
            deposit(part, n, p)
            foliage.set(part.build(scene, 'adjacent tree'), { x, z })
          } else deposit(g, n, p)
        }
      }
    }
    scenery = g.build(scene, 'landscape')
    dirty = true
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
        walker.step(0)
        dirty = true
      }
      return
    }
    const speed = Math.min(4.2 * dt, len) / len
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
    walker.root.rotation.y = Math.atan2(dx, dz)
    phase += dt * 10
    walker.step(phase)
    dirty = true
  }
  function render() {
    step(Math.min(engine.getDeltaTime() / 1000, 0.05))
    if (!dirty) return
    const ratio = Math.max(0.2, canvas.clientWidth / Math.max(1, canvas.clientHeight))
    const radius = distance * (follow ? 6.5 : Math.max(32, 32 / ratio))
    const target = follow ? new Vector3(pos.x, 1.1, pos.z) : new Vector3(0, 0, 0)
    camera.position.set(
      target.x + radius * Math.cos(pitch) * Math.sin(angle),
      target.y + radius * Math.sin(pitch),
      target.z - radius * Math.cos(pitch) * Math.cos(angle),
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
      mesh.isPickable = elements.has(mesh) && mesh.visibility > 0.4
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
  engine.runRenderLoop(render)
  return {
    refresh(next: Parcel[]) {
      parcels = next
      refresh(next)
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
