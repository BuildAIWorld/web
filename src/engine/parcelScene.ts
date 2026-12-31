import { bindScenery, footOffsets, terrainHit, type SceneClock } from './scenery'
import { attachCurrent, immersionAt, surveyedGround, tileFor, walkSurface } from './survey'
import { freeStart, resourceRadius, rockTop, slidePastRocks } from './rockContact'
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
  illumination,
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
import { immersion, locomotion } from './locomotion'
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
  // Validate the complete window before creating GPU resources.
  tileFor(parcels[0]!)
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
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock: SceneClock = { time: 0, wind: 1, reduced: !motion }
  const stream = parcelStream(scene, streamFailure, clock)
  const heading = { x: 0, z: 1 }
  let pending: Parcel | undefined
  let signature = ''
  let home = parcels.find((p) => !p.dx && !p.dz)!
  const walker = explorer(scene, model)
  const gait = locomotion(walker.stride)
  const crowd = neighbors(scene, canvas, motion)
  const sky = atmosphere(
    scene,
    motion,
    canvas.clientWidth < 680 || navigator.hardwareConcurrency <= 4,
  )
  const startTime = performance.now()
  let gesture: Gesture | undefined = arrival && motion ? 'wave' : undefined,
    until = 2.4
  const motes = arrival && motion ? arrivalLight(new Geometry()) : undefined
  const sparks = motes?.build(scene, 'birth light')
  if (sparks?.material) sparks.material.alphaMode = Engine.ALPHA_ADD
  const shadow = contactShadow(new Geometry())
  const shade = shadow.build(scene, 'contact shadow')
  shade.visibility = 0.48
  shade.parent = walker.root
  walker.root.rotation.y = Math.PI - 0.38
  walker.root.position.y = walkSurface(home).sample(0, 0).height
  let focus: Node | undefined
  let slots = deposits(home)
  const removed = new Set<Node>()
  const elements = new Map<Mesh, Node>()
  let foliage = new Map<Mesh, { x: number; z: number; hit?: Mesh }>()
  let scenery: Mesh | undefined
  const halo = selectedDeposit(new Geometry())
  const ring = halo.build(scene, 'selected deposit')
  function placeRing(n: Node) {
    const surface = walkSurface(home, land, parcels)
    const heights = halo.positions.slice()
    for (let i = 0; i < heights.length; i += 3)
      heights[i + 1] =
        heights[i + 1]! + surface.sample(n.x + heights[i]!, n.z + heights[i + 2]!).height
    ring.setVerticesData('position', heights)
    ring.position.set(n.x, 0, n.z)
  }
  ring.setEnabled(false)
  function select(n?: Node) {
    focus = n
    ring.setEnabled(!!n)
    if (n) placeRing(n)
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

  function prepareTrees(style: TreeAppearance, appearance?: Landscape) {
    const next = new Map<Mesh, { x: number; z: number; hit?: Mesh }>()
    try {
      for (const { node, plot, hit } of treeParts) {
        const part = new Geometry()
        deposit(part, node, plot, style, appearance, 'near', tileFor(plot, appearance))
        const mesh = part.build(scene, 'tree model')
        next.set(mesh, { x: node.x + plot.dx, z: node.z + plot.dz, hit })
        bindScenery(mesh, plot, parcels, appearance, clock, node)
      }
    } catch (error) {
      disposeTrees(next)
      throw error
    }
    return replacement(
      { foliage, trees },
      { foliage: next, trees: style },
      (state) => {
        foliage = state.foliage
        trees = state.trees
        dirty = true
      },
      (state) => disposeTrees(state.foliage),
    )
  }

  const oreParts: { node: Node; plot: Parcel; hit: Mesh }[] = []
  function prepareLandscape(appearance?: Landscape) {
    const g = new Geometry()
    const tile = tileFor(home, appearance)
    if (tile) surveyedGround(g, tile, home, parcels, !follow)
    else landscape(g, home, parcels, appearance, !follow)
    for (const { node, plot } of oreParts)
      deposit(g, node, plot, undefined, appearance, 'near', tile)
    const mesh = g.build(scene, 'landscape')
    try {
      if (tile) attachCurrent(mesh, home, tile, clock)
      else bindScenery(mesh, home, parcels, appearance, clock)
    } catch (error) {
      mesh.dispose(false, true)
      throw error
    }
    return replacement(
      { land, scenery },
      { land: appearance, scenery: mesh },
      (state) => {
        land = state.land
        scenery = state.scenery
        const floor = tileFor(home, land) ?? walkSurface(home, land)
        for (const [hit, node] of elements) hit.position.y = floor.sample(node.x, node.z).height
        if (focus) placeRing(focus)
        dirty = true
      },
      (state) => state.scenery?.dispose(false, true),
    )
  }

  function refresh(near: Parcel[]) {
    const next = near.find((p) => !p.dx && !p.dz)!
    tileFor(next, land)
    const moved = next.id !== home.id
    const entering = !signature || (moved && pending?.id !== next.id)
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
        gait.reset()
        groundY = walkSurface(next, land).sample(0, 0).height
        pos.set(0, groundY, 0)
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
    if (entering) {
      const start = freeStart(near, land, active)
      if (start) {
        groundY = walkSurface(home, land).sample(start.x, start.z).height
        pos.set(start.x, groundY, start.z)
      }
    }
    if (focus && !active.includes(focus)) select()
    for (const node of active) {
      const part = new Geometry()
      // Bake the invariant harvest hull at zero and translate it on surface updates.
      deposit(part, node, { ...home, elevation: 1 }, undefined, undefined, 'hit')
      const mesh = part.build(scene, node.kind)
      mesh.isPickable = true
      mesh.visibility = 0
      elements.set(mesh, node)
      if (node.kind === 'wood') treeParts.push({ node, plot: home, hit: mesh })
      else oreParts.push({ node, plot: home, hit: mesh })
    }
    const surface = prepareLandscape(land)
    surface.commit()
    surface.release()
    const initial = prepareTrees(trees, land)
    initial.commit()
    initial.release()
  }
  let follow = false,
    angle = -0.38,
    pitch = 0.91,
    distance = 1,
    dirty = true,
    travelled = 0
  let destination: { x: number; z: number } | undefined
  const keys = new Set<string>()
  const inputLocked = () =>
    locked() ||
    !!document.querySelector('dialog[open]') ||
    !!document.activeElement?.closest('input, textarea, select, [contenteditable=true]')
  function waterDepth() {
    if (!walker.articulated) return 0
    const plot = pending ?? home
    const tile = tileFor(plot, land)
    if (tile) return immersionAt(tile, pos.x - plot.dx, pos.z - plot.dz)
    if (home.elevation > 0) return 0
    const frozen = land?.environment?.get(home.x + ',' + home.z)?.waterIce === 10000
    return immersion(parcels, pos.x, pos.z, frozen)
  }
  const down = (e: KeyboardEvent) => {
    if (inputLocked() || e.metaKey || e.altKey || e.ctrlKey) return
    if (e.code === 'Space') {
      if (
        !walker.articulated ||
        e.defaultPrevented ||
        e.isComposing ||
        document.activeElement?.closest('button, a, [role=button], [contenteditable]')
      )
        return
      e.preventDefault()
      if (!e.repeat && !keys.has(e.code) && gait.jump(groundY, waterDepth())) dirty = true
      keys.add(e.code)
      return
    }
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
  const step = (dt: number, metresPerSecond: number) => {
    travelled = 0
    if (pending || (!destination && !keys.size)) return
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
      return
    }
    const speed = Math.min(metresPerSecond * dt, len) / len
    heading.x = dx / len
    heading.z = dz / len
    const prevX = pos.x,
      prevZ = pos.z
    const next = { x: pos.x + dx * speed, z: pos.z + dz * speed }
    for (const n of elements.values()) {
      const a = next.x - n.x,
        b = next.z - n.z,
        d = Math.hypot(a, b)
      const min = resourceRadius(n)
      if (d >= min || !d) continue
      next.x = n.x + (a * min) / d
      next.z = n.z + (b * min) / d
      if (destination && Math.hypot(next.x - prevX, next.z - prevZ) < 0.004) destination = undefined
    }
    // Clamp unknown edges first so the final edge slide cannot enter a rock.
    const edge = boundary(parcels, pos, next)
    slidePastRocks(parcels, land, pos, next)
    const crossing = edge && boundary(parcels, pos, next)
    if (crossing && !stream.ready(crossing)) return
    pos.x = next.x
    pos.z = next.z
    if (crossing) {
      pending = crossing
      select()
    } else if (prevX === pos.x && prevZ === pos.z) {
      destination = undefined
      dirty = true
      return
    }
    travelled = Math.hypot(pos.x - prevX, pos.z - prevZ)
    if (travelled < 0.0001 && !crossing) return
    const turn = Math.atan2(pos.x - prevX, pos.z - prevZ) - walker.root.rotation.y
    walker.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 16))
    if (crossing) visit(crossing)

    dirty = true
  }
  let groundY = pos.y
  function render() {
    if (stream.next(trees, land)) dirty = true
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05)
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight')
    step(dt, gait.speed(dt, run))
    const surface = walkSurface(home, land, parcels)
    const here = surface.sample(pos.x, pos.z)
    const floor = here.height
    if (surface.sloped || (floor === 0 && groundY >= 0)) groundY = floor
    else if (groundY !== floor) {
      groundY =
        Math.abs(floor - groundY) < 0.002
          ? floor
          : groundY + (floor - groundY) * Math.min(1, dt * 14)
      dirty = true
    }
    const t = (performance.now() - startTime) / 1000
    const action = gait.advance(dt, travelled, groundY, waterDepth())
    if (action.active || (motion && action.water > 0)) dirty = true
    const lift = action.rise * (motion ? 1 : 0.32)
    pos.y = groundY + lift
    shade.position.y = -lift / walker.root.scaling.y
    shade.visibility = (0.48 * (1 - action.water)) / (1 + lift)
    if (motion) {
      clock.time = t
      clock.wake = [
        home.x * SIDE + pos.x,
        home.z * SIDE + pos.z,
        walker.root.rotation.y,
        action.water * (0.28 + 0.72 * action.moving),
      ]
    }
    if (gesture && t > until) {
      gesture = undefined
      dirty = true
    }
    if (sparks && !sparks.isDisposed()) {
      const spread = Math.max(0, 1 - t / 2.4) ** 1.4
      const reveal = Math.min(1, Math.max(0, (t - 0.3) / 1.15))
      for (const mesh of walker.root.getChildMeshes())
        mesh.visibility = (mesh === shade ? shade.visibility : 1) * reveal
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
      const yaw = walker.root.rotation.y
      const across = here.dx * Math.cos(yaw) - here.dz * Math.sin(yaw)
      const forward = here.dx * Math.sin(yaw) + here.dz * Math.cos(yaw)
      shade.rotation.x = -Math.atan(forward)
      shade.rotation.z = Math.atan(across)
      const feet = footOffsets(surface, pos.x, pos.z, yaw, walker.root.scaling.y, floor)
      const duration = gesture === 'wave' ? 2.4 : 1.6
      const weight = Math.max(0, Math.min(1, (until - t) * 5, (t - until + duration) * 7))
      walker.pose(
        motion ? t : 0,
        motion ? (action.moving ? action.phase : 0) : 0,
        motion ? gesture : undefined,
        action.runWeight > 0.5,
        weight,
        feet,
        {
          ...action,
          moving: motion ? action.moving : 0,
          ground: surface.sloped
            ? (side, front) => {
                const x = pos.x + side * Math.cos(yaw) + front * Math.sin(yaw)
                const z = pos.z - side * Math.sin(yaw) + front * Math.cos(yaw)
                return (surface.sample(x, z).height - floor) / walker.root.scaling.y
              }
            : undefined,
        },
      )
      if ((follow && motion) || gesture) dirty = true
    }
    if (
      !dirty &&
      !sky.active() &&
      !crowd.active() &&
      !(motion && (foliage.size || stream.canopy.size || parcels.some((p) => p.elevation <= 0)))
    )
      return
    const ratio = Math.max(0.2, canvas.clientWidth / Math.max(1, canvas.clientHeight))
    const radius = distance * (follow ? 6.5 : Math.max(32, 32 / ratio))
    // A shared sea-level datum keeps the camera above high plateaus across rebases.
    const target = new Vector3(
      pos.x,
      follow
        ? groundY + 1.1 + (motion ? 0.21 * lift : 0) - 0.57 * action.water
        : home.survey
          ? groundY
          : 0,
      pos.z,
    )
    camera.position.set(
      target.x + radius * Math.cos(pitch) * Math.sin(angle),
      target.y + radius * Math.sin(pitch),
      target.z - radius * Math.cos(pitch) * Math.cos(angle),
    )
    if (follow || home.survey) {
      // Raise the eye only when the terrain intersects the current sight line.
      const samples = follow && home.survey ? Math.max(10, Math.ceil(radius / 0.22)) : 10
      for (let i = 2; i <= samples; i++) {
        const f = i / samples
        const x = target.x + (camera.position.x - target.x) * f
        const z = target.z + (camera.position.z - target.z) * f
        const p = parcels.find(
          (q) => Math.abs(x - q.dx) <= SIDE / 2 && Math.abs(z - q.dz) <= SIDE / 2,
        )
        if (!p || (!p.survey && (p.elevation < 3 || p.prepared))) continue
        const surfaceY = walkSurface(p, land).sample(x - p.dx, z - p.dz).height
        const ground = follow ? Math.max(surfaceY, rockTop(parcels, land, x, z, 0.13)) : surfaceY
        camera.position.y = Math.max(camera.position.y, target.y + (ground + 0.32 - target.y) / f)
      }
    }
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
    const light = sky.draw(t, target, radius)
    clock.light = [light.red, light.green, light.blue, light.haze]
    crowd.draw(land)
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
    const ray = scene.createPickingRay(x, y, null, camera)
    const nearest = terrainHit(ray, parcels, land)
    // Keep harvest priority at contact without selecting through a ridge.
    if (hit && node && (!nearest || hit.distance <= nearest.distance + 0.03)) {
      select(node)
      return
    }
    select()
    if (!nearest) return
    const target = nearest.plot
    if (!follow && (target.dx || target.dz)) visit(target)
    else {
      const { x, z } = ray.origin.add(ray.direction.scale(nearest.distance))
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
      clock.wind = Math.max(-2, Math.min(2, value ? illumination(value).wind : 1))
      dirty = true
    },
    refresh(next: Parcel[]) {
      refresh(next)
    },
    act(action: 'wood' | 'ore' | 'buy' | 'prepare') {
      if (!motion) return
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
