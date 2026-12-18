import type { Region } from '../app/scene.js'

type Position = { x: number; y: number }
export function worldControls(
  canvas: HTMLCanvasElement,
  hit: (e: PointerEvent) => Region | undefined,
  enter: () => void,
) {
  const pointers = new Map<number, Position>()
  let click: Position | undefined
  const view = { x: 0, y: 0, zoom: 1 }
  // Keep raw gesture displacement separate from the rubber-banded camera.
  // Applying resistance per pointer event would make it depend on input rate.
  const camera = { x: 0, y: 0, zoom: 1 }
  let radiusX = 0.5,
    radiusY = 0.5
  function frame(dt: number, reducedMotion: boolean) {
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
    const zoom = Math.max(0.7, Math.min(4.5, view.zoom * factor))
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
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, relative(e))
    click = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : undefined
  }
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'touch' || pointers.size) return
      const id = hit(e)
      canvas.style.cursor = id === 'Vara' ? 'pointer' : 'grab'
      return
    }
    if (click && Math.hypot(e.clientX - click.x, e.clientY - click.y) < 6) return
    click = undefined
    canvas.style.cursor = 'grabbing'
    const before = gesture()
    pointers.set(e.pointerId, relative(e))
    const after = gesture()
    change(before, after, after.span / before.span)
  }
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return
    canvas.style.cursor = 'grab'
    if (click && Math.hypot(e.clientX - click.x, e.clientY - click.y) < 6) {
      const id = hit(e)
      if (id === 'Vara') enter()
    }
    click = undefined
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (pointers.delete(e.pointerId)) click = undefined
  }
  canvas.ondblclick = () => Object.assign(view, { x: 0, y: 0, zoom: 1 })
  return {
    view,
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
