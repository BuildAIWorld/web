import { terrain, hash } from '../../app/sceneTerrain'
import { worldId, worldPoint, openFrontier, type GenesisSnapshot } from '@myaiworld/vara/wallet'
import { cell, type Plot, type Point } from './atlasData'
import { fog, surface } from './atlasFog'

type Pick = (id: number | undefined, known: boolean, origin: Point, anchor: boolean) => void
export type Atlas = ReturnType<typeof mountAtlas>
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

// Build one overview pixel per discovered plot. Large stretches of fog have no allocation.
function index(s: GenesisSnapshot, playing: boolean) {
  const tiles = new Map<number, Plot>()
  const sectors = new Map<string, { x: number; z: number; ctx: CanvasRenderingContext2D }>()
  for (const p of s.plots) {
    tiles.set(p.id, p)
    const x = Math.floor(p.x / 64) * 64,
      z = Math.floor(p.z / 64) * 64,
      k = x + ',' + z
    let sector = sectors.get(k)
    if (!sector) {
      sector = { x, z, ctx: surface(64) }
      sectors.set(k, sector)
    }
    sector.ctx.fillStyle = terrain(p)
    sector.ctx.fillRect(p.x - x, p.z - z, 1, 1)
  }
  const frontier = new Set(playing ? openFrontier(s.plots).map((p) => worldId(p.x, p.z)) : [])
  return { tiles, sectors, frontier, centers: s.centers.map(worldPoint), side: s.side, cap: s.cap }
}

export function mountAtlas(
  canvas: HTMLCanvasElement,
  scale: HTMLElement,
  s: GenesisSnapshot,
  playing: boolean,
  pick: Pick,
) {
  const g = canvas.getContext('2d')!,
    { sky, chart } = fog()
  let source = s.plots,
    enabled = playing
  let data = index(s, playing),
    selection: number[] = [],
    hover: Point | undefined
  let fitted = true
  let width = 0,
    height = 0,
    zoom = 0,
    x = 0,
    z = 0,
    frame = 0
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const screenX = (v: number) => width / 2 + (v - x) * zoom
  const screenZ = (v: number) => height / 2 + (v - z) * zoom
  const world = (a: number, b: number) => ({
    x: x + (a - width / 2) / zoom,
    z: z + (b - height / 2) / zoom,
  })
  const fingers = new Map<number, Point>()
  let flight: { start: number; from: Point; to: Point; before: number; after: number } | undefined
  function marker(p: Point, n: number) {
    const a = screenX(p.x + 0.5),
      b = screenZ(p.z + 0.5)
    if (a < -40 || a > width + 40 || b < -40 || b > height + 40) return
    const r = clamp(zoom * 25, 18, 90)
    const glow = g.createRadialGradient(a, b, 0, a, b, r)
    glow.addColorStop(0, '#5effdd77')
    glow.addColorStop(0.5, '#41ffe014')
    glow.addColorStop(1, '#41ffe100')
    g.fillStyle = glow
    g.fillRect(a - r, b - r, r * 2, r * 2)
    g.save()
    g.translate(a, b)
    g.rotate(Math.PI / 4)
    g.lineWidth = 1.4
    g.strokeStyle = '#a3ffe9'
    g.fillStyle = '#0b3145'
    g.shadowColor = '#5dffda'
    g.shadowBlur = 10
    g.fillRect(-7, -7, 14, 14)
    g.strokeRect(-7, -7, 14, 14)
    g.fillStyle = '#73ffdf'
    g.fillRect(-3, -3, 6, 6)
    g.restore()
    if (n) {
      g.font = 'bold 12px monospace'
      g.textAlign = 'center'
      g.fillStyle = '#d9fffa'
      g.fillText(String(n).padStart(2, '0'), a, b + 27)
    }
  }
  function paint() {
    const w = Math.max(width, height) * 1.3
    const dx = clamp(x * zoom * 0.07, -w * 0.12, w * 0.12),
      dz = clamp(z * zoom * 0.07, -w * 0.12, w * 0.12)
    g.drawImage(sky, (width - w) / 2 - dx, (height - w) / 2 - dz, w, w)
    const size = 409.6 * zoom
    if (zoom > 0.04 && zoom < 16) {
      g.globalAlpha = Math.min(1, zoom * 3, (16 - zoom) / 6)
      g.drawImage(chart, screenX(-204.8), screenZ(-204.8), size, size)
      g.globalAlpha = 1
    }
    if (zoom < 9) {
      g.imageSmoothingEnabled = zoom < 1
      for (const sector of data.sectors.values()) {
        const a = screenX(sector.x),
          b = screenZ(sector.z),
          r = 64 * zoom
        if (a > width || b > height || a + r < 0 || b + r < 0) continue
        g.drawImage(sector.ctx.canvas, a, b, r, r)
      }
      g.imageSmoothingEnabled = true
      if (zoom < 0.55) marker({ x: 0, z: 0 }, 0)
      else data.centers.forEach((p, i) => marker(p, i + 1))
    } else {
      const first = world(0, 0),
        last = world(width, height)
      for (let u = Math.floor(first.x); u < last.x; u++)
        for (let v = Math.floor(first.z); v < last.z; v++) {
          const id = cell(u, v)
          if (id === undefined) continue
          const tile = data.tiles.get(id),
            a = screenX(u),
            b = screenZ(v)
          if (tile) drawTile(g, tile, a, b, zoom)
          else if (data.frontier.has(id)) {
            g.fillStyle = '#114755'
            g.fillRect(a + 1, b + 1, zoom - 2, zoom - 2)
            g.strokeStyle = '#65decb'
            g.lineWidth = 1
            g.strokeRect(a + 1, b + 1, zoom - 2, zoom - 2)
            g.fillStyle = '#b1fff2'
            g.fillRect(a + zoom * 0.36, b + zoom * 0.5 - 1, zoom * 0.28, 2)
            g.fillRect(a + zoom * 0.5 - 1, b + zoom * 0.36, 2, zoom * 0.28)
          } else if (Math.max(Math.abs(u + 0.5), Math.abs(v + 0.5)) < 128) {
            g.strokeStyle = '#92ffff12'
            g.lineWidth = 1
            g.strokeRect(a, b, zoom, zoom)
          }
        }
    }
    const vignette = g.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.24,
      width / 2,
      height / 2,
      Math.hypot(width, height) * 0.55,
    )
    vignette.addColorStop(0, '#02132500')
    vignette.addColorStop(1, '#010c1ce6')
    g.fillStyle = vignette
    g.fillRect(0, 0, width, height)
    if (hover && zoom >= 9) {
      g.strokeStyle = '#edffffab'
      g.lineWidth = 1.5
      g.strokeRect(screenX(hover.x), screenZ(hover.z), zoom, zoom)
    }
    for (const id of selection) {
      const p = worldPoint(id),
        a = screenX(p.x + 0.5),
        b = screenZ(p.z + 0.5),
        r = Math.max(zoom, 22)
      g.strokeStyle = '#ffdc86'
      g.lineWidth = 2.4
      g.strokeRect(a - r / 2, b - r / 2, r, r)
      g.fillStyle = '#ffaf4a47'
      g.fillRect(a - r / 2, b - r / 2, r, r)
    }
    const cells = 2 ** Math.max(0, Math.floor(Math.log2(105 / zoom)))
    scale.style.width = cells * zoom + 'px'
    scale.textContent = cells * 16 >= 1000 ? +(cells * 0.016).toFixed(1) + ' km' : cells * 16 + ' m'
  }
  function render() {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function tick(time: number) {
    frame = 0
    if (flight) {
      const f = flight,
        t = clamp((time - f.start) / 430, 0, 1),
        k = reduced ? 1 : 1 - (1 - t) ** 3
      zoom = f.before * (f.after / f.before) ** k
      // Interpolate screen displacement so a distant destination never flies off-screen.
      x = f.to.x + ((f.from.x - f.to.x) * (1 - k) * f.before) / zoom
      z = f.to.z + ((f.from.z - f.to.z) * (1 - k) * f.before) / zoom
      if (k === 1) flight = undefined
      render()
    } else if (!fingers.size) {
      const spring = (v: number, dim: number) => {
        const b = Math.max(0, data.side / 2 + 5 - (dim * 0.13) / zoom)
        const edge = clamp(v, -b, b)
        return reduced || Math.abs(v - edge) * zoom < 0.2 ? edge : edge + (v - edge) * 0.76
      }
      const a = spring(x, width),
        b = spring(z, height)
      if (a !== x || b !== z) {
        x = a
        z = b
        render()
      }
    }
    paint()
  }
  function travel(to: Point, after: number) {
    fitted = false
    flight = { start: performance.now(), from: { x, z }, to, before: zoom, after }
    render()
  }
  const fit = () => Math.min(width * 0.88, Math.max(160, height - 195)) / data.side
  function resize() {
    const d = Math.min(2, devicePixelRatio)
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    canvas.width = Math.round(width * d)
    canvas.height = Math.round(height * d)
    g.setTransform(d, 0, 0, d, 0, 0)
    if (fitted && !flight) zoom = fit()
    render()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function magnify(f: number, a = width / 2, b = height / 2) {
    fitted = false
    flight = undefined
    const pin = world(a, b)
    zoom = clamp(
      zoom * f,
      Math.min(width, height) / (1.12 * Math.max(data.side, Math.sqrt(data.cap))),
      96,
    )
    x = pin.x - (a - width / 2) / zoom
    z = pin.z - (b - height / 2) / zoom
    hover = undefined
    render()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    magnify(Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0019)), e.offsetX, e.offsetY)
  }
  let dragged = false,
    start: Point
  const distance = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a!.x - b!.x, a!.z - b!.z)
  }
  const pointer = (e: PointerEvent) => ({ x: e.offsetX, z: e.offsetY })
  canvas.onpointerdown = (e) => {
    flight = undefined
    canvas.setPointerCapture(e.pointerId)
    start = pointer(e)
    fingers.set(e.pointerId, start)
    dragged = fingers.size > 1
  }
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId),
      p = pointer(e)
    if (!prev) {
      const pos = world(p.x, p.z)
      hover = { x: Math.floor(pos.x), z: Math.floor(pos.z) }
      if (zoom >= 9) render()
      return
    }
    if (fingers.size === 2) {
      const before = distance()
      fingers.set(e.pointerId, p)
      const [a, b] = [...fingers.values()]
      if (before) magnify(distance() / before, (a!.x + b!.x) / 2, (a!.z + b!.z) / 2)
      return
    }
    if (!dragged && Math.hypot(start.x - p.x, start.z - p.z) < 4) return
    fitted = false
    dragged = true
    hover = undefined
    fingers.set(e.pointerId, p)
    const move = (v: number, d: number, dim: number) => {
      const excess = Math.max(0, Math.abs(v) - Math.max(0, data.side / 2 + 5 - (dim * 0.13) / zoom))
      return v + d / zoom / (1 + (excess * zoom) / 48)
    }
    x = move(x, prev.x - p.x, width)
    z = move(z, prev.z - p.z, height)
    render()
  }
  canvas.onpointercancel = (e) => {
    dragged = true
    fingers.delete(e.pointerId)
    render()
  }
  canvas.onpointerleave = () => {
    hover = undefined
    render()
  }
  canvas.onpointerup = (e) => {
    fingers.delete(e.pointerId)
    render()
    if (dragged) return
    const p = pointer(e),
      q = world(p.x, p.z)
    if (zoom < 0.55 && Math.hypot(q.x * zoom, q.z * zoom) < 22) {
      travel({ x: 0, z: 0 }, Math.max(0.9, fit()))
      return
    }
    const marker =
      zoom >= 0.55 && zoom < 9
        ? data.centers.find(
            (c) => Math.hypot(screenX(c.x + 0.5) - p.x, screenZ(c.z + 0.5) - p.z) < 15,
          )
        : undefined
    const id = marker ? worldId(marker.x, marker.z) : cell(Math.floor(q.x), Math.floor(q.z))
    const known = id !== undefined && data.tiles.has(id)
    pick(
      known || (id !== undefined && zoom >= 9 && data.frontier.has(id)) ? id : undefined,
      known,
      p,
      !!marker,
    )
  }
  return {
    refresh(next: GenesisSnapshot, canExplore: boolean) {
      if (source === next.plots && enabled === canExplore) return
      source = next.plots
      enabled = canExplore
      data = index(next, canExplore)
      render()
    },
    focus(ids: number[]) {
      selection = ids
      render()
    },
    scale: magnify,
    flyTo(id: number) {
      const p = worldPoint(id)
      travel({ x: p.x + 0.5, z: p.z + 0.5 }, clamp(Math.min(width, height) / 9, 36, 72))
    },
    reset() {
      travel({ x: 0, z: 0 }, fit())
      fitted = true
    },
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      canvas.onwheel =
        canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onpointerleave =
          null
    },
  }
}

function drawTile(g: CanvasRenderingContext2D, p: Plot, a: number, b: number, r: number) {
  g.fillStyle = terrain(p)
  g.fillRect(a, b, r - 0.7, r - 0.7)
  g.fillStyle = '#ffffff20'
  g.fillRect(a, b, r, 2)
  if (r < 17) return
  g.save()
  g.translate(a, b)
  g.scale(r, r)
  const triangle = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(x - w, y)
    g.lineTo(x, y - h)
    g.lineTo(x + w, y)
    g.fill()
  }
  if (p.prepared) {
    g.fillStyle = '#ffd789'
    for (let j = 0; j < 5; j++) g.fillRect(0.14, 0.16 + 0.14 * j, 0.72, 0.05)
  } else if (p.elevation <= 0) {
    g.fillStyle = '#bbf9ff9c'
    for (let j = 0; j < 5; j++) g.fillRect(0.08 + 0.6 * hash(p.id, j), 0.14 + 0.16 * j, 0.2, 0.028)
  } else if (p.elevation >= 3) {
    triangle(0.38, 0.75, 0.28, 0.45, '#617a86')
    triangle(0.62, 0.78, 0.32, 0.6, '#446780')
    g.fillStyle = '#80a1af'
    g.beginPath()
    g.moveTo(0.3, 0.78)
    g.lineTo(0.62, 0.18)
    g.lineTo(0.58, 0.78)
    g.fill()
    triangle(0.62, 0.39, 0.11, 0.21, '#f4ffff')
  } else {
    for (let i = 0; i < Math.min(6, Math.ceil(p.wood / 4)); i++) {
      const x = 0.2 + 0.6 * hash(p.x + i, p.z),
        z = 0.4 + 0.44 * hash(p.z - i, p.x)
      g.fillStyle = '#133f425c'
      g.beginPath()
      g.ellipse(x + 0.04, z, 0.14, 0.053, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#765333'
      g.fillRect(x - 0.018, z - 0.07, 0.036, 0.1)
      triangle(x, z, 0.13, 0.32, '#175e50')
      triangle(x, z - 0.1, 0.105, 0.24, '#2f8860')
      triangle(x, z - 0.175, 0.073, 0.18, '#63b569')
    }
  }
  if (p.owner) {
    g.fillStyle = '#ffe6b3'
    g.fillRect(0.06, 0.06, 0.11, 0.11)
  }
  g.restore()
}
