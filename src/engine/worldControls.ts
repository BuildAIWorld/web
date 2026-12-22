import type { Region } from '../app/scene.js'
import { continents, facing, rad, regions, wrap } from '../app/sceneGlobe.js'

type Position = { x: number; y: number }
export function worldControls(
  canvas: HTMLCanvasElement,
  hit: (e: PointerEvent) => Region | undefined,
  enter: () => void,
) {
  const pointers = new Map<number, Position>()
  let click: Position | undefined
  const view = { x: 0, y: 0, zoom: 1 }
  const orbit = { yaw: 0, pitch: 0 }
  let saved: typeof view | undefined
  let target: Region | undefined
  let current: Region | undefined = 'Vara'
  let velocity = 0,
    movedAt = 0
  function focus() {
    current = facing(orbit.yaw, orbit.pitch + continents.Vara.north * rad, current)
    return current
  }
  // A horizontal sweep follows the illustrated latitudes. A vertical drag
  // adds an offset, so players can still look around either pole.
  function track(yaw: number) {
    let weight = 0,
      sum = 0
    for (const id of regions) {
      const point = continents[id]
      const w = Math.max(0, Math.cos(yaw - point.east * rad)) ** 2
      weight += w
      sum += point.north * rad * w
    }
    return weight ? sum / weight : 0
  }
  function rotate(dx: number, dy: number) {
    const yaw = wrap(orbit.yaw + dx)
    const pitch = orbit.pitch + dy + track(yaw) - track(orbit.yaw)
    orbit.pitch = Math.max(-2.22, Math.min(0.83, pitch))
    orbit.yaw = yaw
  }
  function step(direction: number) {
    velocity = 0
    const from = target ?? focus()
    const index = from ? regions.indexOf(from) : 0
    target = regions[(index + direction + regions.length) % regions.length]
  }
  function toggle() {
    if (saved && focus() !== 'Vara') return
    velocity = 0
    target = undefined
    if (saved) {
      Object.assign(view, saved)
      saved = undefined
    } else {
      saved = { ...view }
      view.zoom = 0.48
    }
  }
  function orient() {
    velocity = 0
    target = undefined
    orbit.yaw = orbit.pitch = 0
    if (!saved) Object.assign(view, { x: 0, y: 0, zoom: 1 })
  }
  // Keep raw gesture displacement separate from the rubber-banded camera.
  // Applying resistance per pointer event would make it depend on input rate.
  const camera = { x: 0, y: 0, zoom: 1 }
  let radiusX = 0.5,
    radiusY = 0.5
  function frame(dt: number, reducedMotion: boolean) {
    if (saved) {
      if (reducedMotion) velocity = 0
      if (!pointers.size && Math.abs(velocity) > 0.01) {
        const decay = Math.exp(-8 * dt)
        rotate((velocity * (1 - decay)) / 8, 0)
        velocity *= decay
      }
      if (target) {
        const point = continents[target]
        const dx = wrap(point.east * rad - orbit.yaw)
        const dy = (point.north - continents.Vara.north) * rad - orbit.pitch
        const done = reducedMotion || Math.hypot(dx, dy) < 0.001
        const amount = done ? 1 : 1 - Math.exp(-9 * dt)
        orbit.yaw = wrap(orbit.yaw + amount * dx)
        orbit.pitch += amount * dy
        if (done) target = undefined
      }
      return Object.assign(camera, view)
    }
    const limit = Math.max(0.12, 1 - 0.69 / view.zoom)
    const distance = Math.hypot(view.x / radiusX, view.y / radiusY)
    if (distance <= limit) return Object.assign(camera, view)
    const excess = distance - limit
    const slack = 0.23 / view.zoom
    const stretch = (slack * excess) / (slack + excess)
    const factor = (limit + stretch) / distance
    camera.x = view.x * factor
    camera.y = view.y * factor
    camera.zoom = view.zoom
    if (!pointers.size) {
      // Decay the visible excursion, then invert the rubber band for the next frame.
      const remaining = reducedMotion ? 0 : stretch * Math.exp(-12 * dt)
      const raw = remaining < 0.0002 ? 0 : (remaining * slack) / (slack - remaining)
      const ratio = (limit + raw) / distance
      view.x *= ratio
      view.y *= ratio
    }
    return camera
  }
  const relative = (e: MouseEvent) => {
    const box = canvas.getBoundingClientRect()
    return {
      x: (e.clientX - box.left) / box.width - 0.5,
      y: (e.clientY - box.top) / box.height - 0.5,
    }
  }
  function change(from: Position, to: Position, factor: number) {
    if (saved) {
      rotate(
        (from.x - to.x) * Math.PI * 1.45 * Math.max(1, canvas.clientWidth / canvas.clientHeight),
        (to.y - from.y) * Math.PI,
      )
      if (factor > 1) toggle()
      return
    }
    if (view.zoom * factor < 0.76) return toggle()
    const zoom = Math.min(4.5, view.zoom * factor)
    // Offsets are in fractions of the initial viewport, independent of DPR.
    view.x += from.x / view.zoom - to.x / zoom
    view.y += from.y / view.zoom - to.y / zoom
    view.zoom = zoom
  }
  function gesture() {
    const [a, b] = Array.from(pointers.values())
    if (!a) throw new Error('Missing pointer')
    return b
      ? {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          span: Math.max(
            1,
            Math.hypot((a.x - b.x) * canvas.clientWidth, (a.y - b.y) * canvas.clientHeight),
          ),
        }
      : { ...a, span: 1 }
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    const at = relative(e)
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1)
    change(at, at, Math.exp(-Math.max(-0.32, Math.min(0.32, delta * 0.002))))
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    velocity = 0
    target = undefined
    movedAt = e.timeStamp
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, relative(e))
    click = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : undefined
  }
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'touch' || pointers.size) return
      const id = saved ? undefined : hit(e)
      canvas.style.cursor = id === 'Vara' ? 'pointer' : 'grab'
      return
    }
    if (click && Math.hypot(e.clientX - click.x, e.clientY - click.y) < 6) return
    click = undefined
    canvas.style.cursor = 'grabbing'
    const before = gesture()
    pointers.set(e.pointerId, relative(e))
    const after = gesture()
    const yaw = orbit.yaw
    change(before, after, after.span / before.span)
    if (saved && pointers.size === 1 && e.timeStamp > movedAt) {
      const speed = (wrap(orbit.yaw - yaw) * 1000) / Math.max(8, e.timeStamp - movedAt)
      velocity = Math.max(-3, Math.min(3, speed))
    }
    movedAt = e.timeStamp
  }
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return
    if (e.timeStamp - movedAt > 80) velocity = 0
    canvas.style.cursor = 'grab'
    if (click && Math.hypot(e.clientX - click.x, e.clientY - click.y) < 6) {
      if (saved) {
        click = undefined
        return
      }
      const id = hit(e)
      if (id === 'Vara') enter()
    }
    click = undefined
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (pointers.delete(e.pointerId)) {
      click = undefined
      velocity = 0
    }
  }
  canvas.ondblclick = () => (saved ? toggle() : orient())
  return {
    view,
    orbit,
    step,
    focus,
    toggle,
    orient,
    frame,
    setBounds(x: number, y: number) {
      radiusX = x
      radiusY = y
    },
    dispose() {
      canvas.onpointermove =
        canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onwheel =
        canvas.ondblclick =
          null
    },
  }
}
