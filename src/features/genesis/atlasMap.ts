import type { Walker } from './neighbors'
import { atlasFigure } from './atlasFigure'
import { drawRoute } from './atlasRoute'
import { surveyChoices, titleState } from '@myaiworld/game-core'
import { replacement } from '../../app/sceneResources.js'
import { watchScene } from '../../app/sceneTrees.js'
import { atmosphereAt } from '../world/sky'
import type { WorldSky } from '../../app/scene'
import type { GenesisClient } from '@myaiworld/vara/game'
import { sunlight } from '@myaiworld/assets/mapArt.js'
import {
  drawTile,
  drawSurvey,
  drawSurveyBurst,
  type Landscape,
  type TreeAppearance,
  builtInTree,
} from '@myaiworld/assets/models.js'
import { worldId, worldPoint, openFrontier, type GenesisSnapshot } from '@myaiworld/vara/game'
import {
  atlasFit,
  atlasStride,
  atlasWindow,
  cell,
  coverage,
  elasticZoom,
  exploredExtent,
  inside,
  loadedChoices,
  originRing,
  residentMarkers,
  revealed,
  settleCamera,
  surveyView,
  traceExploration,
  type Plot,
  type Point,
} from './atlasData'
import { fog, surface } from './atlasFog'
import { naturalSurface } from './travel'

const edges = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const

type Pick = (id: number | undefined, known: boolean, origin: Point, anchor: boolean) => void
export type Atlas = ReturnType<typeof mountAtlas>
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

// A screen-space connection between confirmed ports. Never infer a route from adjacent blue tiles.
function drawChannel(
  g: CanvasRenderingContext2D,
  x: number,
  z: number,
  size: number,
  ports: number,
) {
  const mid = size / 2
  g.save()
  g.beginPath()
  g.rect(x, z, size, size)
  g.clip()
  g.translate(x + mid, z + mid)
  g.beginPath()
  const open = edges.filter((_, side) => ports & (1 << side))
  if (open.length === 2) {
    const [u, v] = open[0]!
    const [a, b] = open[1]!
    g.moveTo(u * mid, v * mid)
    g.quadraticCurveTo(0, 0, a * mid, b * mid)
  } else {
    for (const [u, v] of open) {
      g.moveTo(0, 0)
      g.lineTo(u * mid, v * mid)
    }
  }
  g.lineCap = 'round'
  g.strokeStyle = '#126787'
  g.lineWidth = size * 0.22
  g.stroke()
  g.lineWidth = size * 0.09
  g.strokeStyle = '#98f6ef'
  g.stroke()
  g.restore()
}

type Sector = Point & {
  plots: Plot[]
  rim: Path2D
  preview?: HTMLCanvasElement
}

function index(s: GenesisSnapshot, playing: boolean) {
  const tiles = new Map<number, Plot>()
  for (const p of s.plots) tiles.set(p.id, p)
  const bounds = coverage(s)
  const sectors = new Map<string, Sector>()
  for (const p of s.plots) {
    const x = Math.floor(p.x / 64) * 64,
      z = Math.floor(p.z / 64) * 64,
      k = x + ',' + z
    let sector = sectors.get(k)
    if (!sector) {
      sector = { x, z, plots: [], rim: new Path2D() }
      sectors.set(k, sector)
    }
    sector.plots.push(p)
    traceExploration(sector.rim, bounds, tiles, p)
  }
  const frontier = new Set(
    playing && revealed(s) < s.cap
      ? openFrontier(s.plots).filter(p => inside(bounds, p)).map(p => worldId(p.x, p.z)) : [],
  )
  return {
    tiles,
    sectors,
    frontier,
    bounds,
    base: frontier,
    known: new Set(tiles.keys()),
    mobile: !!s.position,
    centers: s.centers.map(worldPoint),
    cap: s.cap,
  }
}

function drawResident(g: CanvasRenderingContext2D, count: number, self: boolean, grouped: boolean) {
  const ink = '#062837'
  const color = self ? '#ffdb75' : '#89ffe0'
  if (count > 1) {
    const label = String(count)
    const width = 26 + g.measureText(label).width
    g.fillStyle = ink
    g.beginPath()
    g.roundRect(-width / 2, -10, width, 20, 10)
    g.fill()
    g.fillStyle = color
    g.fillText(label, 9, 0)
    g.translate(11 - width / 2, 0)
    g.scale(0.8, 0.8)
  }
  g.fillStyle = color
  g.strokeStyle = ink
  g.lineWidth = 2
  function person() {
    g.beginPath()
    g.roundRect(-8, 0, 16, 9, [8, 8, 2, 2])
    g.fill()
    g.stroke()
    g.beginPath()
    g.arc(0, -4.5, 5, 0, Math.PI * 2)
    g.fill()
    g.stroke()
  }
  if (grouped) {
    g.scale(0.78, 0.78)
    g.translate(5, -1)
    person()
    g.translate(-10, 2)
  }
  person()
  if (self) {
    g.fillStyle = ink
    g.beginPath()
    g.moveTo(-3, 4)
    g.lineTo(3, 4)
    g.lineTo(0, 7)
    g.fill()
  }
}

export type AtlasCamera = Point & {
  zoom: number
  fitted: boolean
  extent: ReturnType<typeof exploredExtent>
}

export function mountAtlas(
  canvas: HTMLCanvasElement,
  scale: HTMLElement,
  s: GenesisSnapshot,
  playing: boolean,
  pick: Pick,
  pan?: (view: ReturnType<typeof atlasWindow>) => void,
  saved?: AtlasCamera,
) {
  const g = canvas.getContext('2d')!,
    sky = fog()
  let block = s.block
  let viewer = s.owner
  let source = s.plots,
    enabled = playing
  let data = index(s, playing),
    selection: number[] = [],
    path: number[] = [],
    hover: Point | undefined
  let via: number[] = [],
    draft: number[] = [],
    focus: number | undefined
  const overlay = document.createElement('canvas')
  overlay.className = 'atlas-route'
  overlay.setAttribute('aria-hidden', 'true')
  canvas.after(overlay)
  const ink = overlay.getContext('2d')!
  let waiting = new Set<number>()
  let paused = false
  const bursts = new Map<number, number>()
  function drawSurveys(now: number) {
    let moving = false
    let i = 0
    for (const id of waiting) {
      const p = worldPoint(id),
        a = screenX(p.x + 0.5),
        b = screenZ(p.z + 0.5)
      const offset = i++ * 576
      if (a < -zoom || b < -zoom || a > width + zoom || b > height + zoom) continue
      drawSurvey(ink, a, b, zoom, paused || reduced ? 840 : now + offset)
      if (zoom >= 24 && !paused) moving = true
    }
    for (const [id, start] of bursts) {
      const t = (now - start) / 1100
      if (t >= 1 || reduced || paused) {
        bursts.delete(id)
        continue
      }
      const p = worldPoint(id)
      drawSurveyBurst(
        ink,
        screenX(p.x + 0.5),
        screenZ(p.z + 0.5),
        Math.max(20, zoom),
        Math.max(0, t),
      )
    }
    return moving || bursts.size > 0
  }
  let animation = 0,
    lastPaint = 0
  function animate(time: number) {
    animation = 0
    if (time && time - lastPaint < 32) {
      animation = requestAnimationFrame(animate)
      return
    }
    lastPaint = time
    ink.clearRect(0, 0, width, height)
    const moving = drawSurveys(time || performance.now())
    if (!reduced && (moving || focus !== undefined || (!path.length && draft.length)))
      animation = requestAnimationFrame(animate)
    drawRoute(
      ink,
      (id) => {
        const p = worldPoint(id)
        return { x: screenX(p.x + 0.5), z: screenZ(p.z + 0.5) }
      },
      zoom,
      path.length ? path : draft,
      !!path.length,
      via,
      focus,
      reduced ? 0 : time || performance.now(),
    )
  }
  let extent = exploredExtent(s, saved?.extent)
  let fitted = saved?.fitted ?? true
  let wheelTimer = 0
  let width = 0,
    height = 0,
    zoom = saved?.zoom ?? 0,
    x = saved?.x ?? 0,
    z = saved?.z ?? 0,
    frame = 0
  let people: Walker[] = []
  let serial = s.person?.serial
  let model = s.person?.model
  let home = s.position?.id ?? s.person?.tile
  const figure = atlasFigure(overlay, render)
  // Animate a single halo without repainting the entire atlas on idle frames.
  const halo = document.createElement('span')
  halo.className = 'atlas-self-glow'
  halo.hidden = true
  halo.setAttribute('aria-hidden', 'true')
  canvas.after(halo)
  let changes: { id: number; label: string }[] = []
  let changedAt = 0
  let weather: WorldSky | undefined
  let forecast: { client: GenesisClient; at: string } | undefined
  const channels = new Map<number, number>()
  async function waterways(
    client: GenesisClient,
    at: string,
    token: number,
    dx: number,
    dz: number,
  ) {
    if (zoom < 17) return
    const visible: Plot[] = []
    for (let u = Math.floor(x - dx); u < x + dx; u++) {
      for (let v = Math.floor(z - dz); v < z + dz; v++) {
        const id = cell(u, v)
        if (id === undefined || channels.has(id)) continue
        const p = data.tiles.get(id)
        if (!p || p.elevation > 0) continue
        // Skip open water away from rivers. Only a verified surface can supply ports.
        if (
          p.elevation === -2 ||
          edges.some(([a, b]) => {
            const neighbor = cell(u + a, v + b)
            return neighbor !== undefined && data.tiles.get(neighbor)?.elevation === -2
          })
        )
          visible.push(p)
      }
    }
    for (let i = 0; i < visible.length && token === request; i += 4) {
      const batch = visible.slice(i, i + 4)
      const results = await Promise.allSettled(batch.map((p) => naturalSurface(client, at, p)))
      if (token !== request) return
      results.forEach((row, j) => {
        if (row.status === 'fulfilled') channels.set(batch[j]!.id, row.value.ports)
      })
      render()
    }
  }
  let timer = 0,
    request = 0,
    area = ''
  function schedule() {
    if (!forecast || !zoom || flight || fingers.size || wheelTimer) return
    const { client, at } = forecast
    const dx = width / (2 * zoom),
      dz = height / (2 * zoom)
    const next = [
      at,
      zoom >= 17,
      Math.floor(x - dx),
      Math.ceil(x + dx),
      Math.floor(z - dz),
      Math.ceil(z + dz),
    ].join('/')
    if (next === area) return
    area = next
    const token = ++request
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      void waterways(client, at, token, dx, dz)
      void atmosphereAt(client, at, x, z, dx, dz)
        .then((value) => {
          if (request === token) {
            weather = value
            render()
          }
        })
        .catch(() => {
          if (request === token) {
            weather = undefined
            render()
          }
        })
    }, 140)
  }
  let labelTimer = 0
  const motion = matchMedia('(prefers-reduced-motion:reduce)')
  let reduced = motion.matches
  function updateMotion() {
    reduced = motion.matches
    render()
  }
  motion.addEventListener('change', updateMotion)
  const screenX = (v: number) => width / 2 + (v - x) * zoom
  const screenZ = (v: number) => height / 2 + (v - z) * zoom
  const world = (a: number, b: number) => ({
    x: x + (a - width / 2) / zoom,
    z: z + (b - height / 2) / zoom,
  })
  const fingers = new Map<number, Point>()
  let flight: { start: number; duration: number; from: Point; to: Point; before: number; after: number } | undefined
  function marker(p: Point, n: number) {
    const a = screenX(p.x + 0.5),
      b = screenZ(p.z + 0.5)
    if (a < -40 || a > width + 40 || b < -40 || b > height + 40) return
    const { radius, label } = originRing(zoom)
    g.save()
    g.translate(a, b)
    g.beginPath()
    g.arc(0, 0, radius, 0, 2 * Math.PI)
    g.lineWidth = 3
    g.strokeStyle = '#08253999'
    g.stroke()
    g.lineWidth = 1.3
    g.strokeStyle = '#a3ffe9'
    g.shadowColor = '#60ffdc'
    g.shadowBlur = 8
    g.stroke()
    const text = String(n).padStart(2, '0')
    g.font = 'bold 12px monospace'
    g.textAlign = 'center'
    g.shadowColor = '#031529'
    g.shadowBlur = 3
    g.lineWidth = 3
    g.strokeStyle = '#082539c9'
    g.strokeText(text, 0, label)
    g.fillStyle = '#d9fffa'
    g.fillText(text, 0, label)
    g.restore()
  }
  function explorationRim() {
    // Paint under terrain and all interactive layers. Keep the stroke in CSS pixels.
    const outline = new Path2D()
    for (const sector of data.sectors.values()) {
      if (
        screenX(sector.x + 64) < -12 ||
        screenZ(sector.z + 64) < -12 ||
        screenX(sector.x) > width + 12 ||
        screenZ(sector.z) > height + 12
      ) continue
      outline.addPath(sector.rim)
    }
    g.save()
    g.translate(screenX(0), screenZ(0))
    g.scale(zoom, zoom)
    g.lineCap = 'round'
    g.shadowColor = '#66ffdf'
    g.shadowBlur = 8 * Math.min(2, devicePixelRatio)
    g.strokeStyle = '#a4ffe7'
    g.globalAlpha = clamp(zoom / 5, 0.14, 0.9)
    g.lineWidth = clamp(zoom * 0.55, 0.6, 3) / zoom
    g.stroke(outline)
    g.restore()
  }
  function overview(sector: Sector) {
    if (sector.preview) return sector.preview
    // Sample the same asset palette as the midrange view without baking in icons.
    const ctx = surface(64)
    const size = 16
    ctx.scale(1 / size, 1 / size)
    for (const p of sector.plots) {
      const a = (p.x - sector.x) * size
      const b = (p.z - sector.z) * size
      drawTile(ctx, p, a, b, size, titleState(p, block, viewer), trees, land)
    }
    return (sector.preview = ctx.canvas)
  }
  function atmosphere() {
    if (weather) sunlight(g, width, height, weather, ((width / zoom) * 18000000) / 524288)
    const vignette = g.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.24,
      width / 2,
      height / 2,
      Math.hypot(width, height) * 0.55,
    )
    vignette.addColorStop(0, '#74d6f414')
    vignette.addColorStop(1, '#02132ab8')
    g.fillStyle = vignette
    g.fillRect(0, 0, width, height)
  }
  function paint() {
    const w = Math.max(width, height) * 1.3
    const dx = clamp(x * zoom * 0.07, -w * 0.12, w * 0.12),
      dz = clamp(z * zoom * 0.07, -w * 0.12, w * 0.12)
    g.drawImage(sky, (width - w) / 2 - dx, (height - w) / 2 - dz, w, w)
    canvas.classList.toggle('atlas-detail', zoom >= 17)
    atmosphere()
    explorationRim()
    if (zoom < 9) {
      g.imageSmoothingEnabled = zoom < 1
      for (const sector of data.sectors.values()) {
        const a = screenX(sector.x),
          b = screenZ(sector.z),
          r = 64 * zoom
        if (a > width || b > height || a + r < 0 || b + r < 0) continue
        g.drawImage(overview(sector), a, b, r, r)
      }
      g.imageSmoothingEnabled = true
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
          if (tile) {
            drawTile(g, tile, a, b, zoom, titleState(tile, block, viewer), trees, land)
            const ports = channels.get(tile.id)
            if (ports && zoom >= 17) drawChannel(g, a, b, zoom, ports)
          } else if (waiting.has(id)) continue
          else if (data.frontier.has(id)) {
            g.fillStyle = '#114755'
            g.fillRect(a + 1, b + 1, zoom - 2, zoom - 2)
            g.strokeStyle = '#65decb'
            g.lineWidth = 1
            g.strokeRect(a + 1, b + 1, zoom - 2, zoom - 2)
            g.fillStyle = '#b1fff2'
            g.fillRect(a + zoom * 0.36, b + zoom * 0.5 - 1, zoom * 0.28, 2)
            g.fillRect(a + zoom * 0.5 - 1, b + zoom * 0.36, 2, zoom * 0.28)
          } else {
            g.strokeStyle = '#92ffff10'
            g.lineWidth = 1
            g.strokeRect(a, b, zoom, zoom)
          }
        }
    }
    if (zoom < 9) data.centers.forEach((p, i) => marker(p, i + 1))
    if (hover && zoom >= 9) {
      g.strokeStyle = '#edffffab'
      g.lineWidth = 1.5
      g.strokeRect(screenX(hover.x), screenZ(hover.z), zoom, zoom)
    }
    for (const id of selection) {
      g.save()
      if (!data.tiles.has(id)) g.setLineDash([5, 3])
      const p = worldPoint(id),
        a = screenX(p.x + 0.5),
        b = screenZ(p.z + 0.5),
        r = Math.max(zoom, 22)
      g.strokeStyle = '#ffdc86'
      g.lineWidth = 2.4
      g.strokeRect(a - r / 2, b - r / 2, r, r)
      if (!data.tiles.has(id)) {
        g.fillStyle = '#ffaf4a47'
        g.fillRect(a - r / 2, b - r / 2, r, r)
      }
      g.restore()
    }
    // Mark only confirmed positions and publicly revealed results.
    const now = performance.now()
    g.save()
    g.font = 'bold 12px system-ui'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    const points: (Point & { self: boolean })[] = []
    function addResident(id: number, px: number, pz: number, self: boolean) {
      const offset = id === focus || via.includes(id) || id === draft[0] || id === path[0]
      const cx = screenX(px + 0.5)
      const cy = screenZ(pz + 0.5) + (offset ? Math.min(16, zoom * 0.24) : 0)
      if (cx >= 0 && cx <= width && cy >= 0 && cy <= height) points.push({ x: cx, z: cy, self })
    }
    let stride: ReturnType<typeof atlasStride>
    let foundSelf = false
    for (const row of people) {
      const plot = data.tiles.get(row.id)
      if (!plot) continue
      let px = plot.x
      let pz = plot.z
      const self = row.serial === serial
      if (self) foundSelf = true
      if (self && row.route && row.start !== undefined && !reduced) {
        stride = atlasStride(row.route, now - row.start)
        if (stride) {
          px = stride.x
          pz = stride.z
          render()
        }
      } else if (
        row.route?.length &&
        row.start !== undefined &&
        !reduced &&
        now - row.start < 2300
      ) {
        const t = clamp((now - row.start) / 2300, 0, 1) * (row.route.length - 1)
        const i = Math.floor(t)
        const a = worldPoint(row.route[i]!)
        const b = worldPoint(row.route[i + 1] ?? row.id)
        px = a.x + (b.x - a.x) * (t - i)
        pz = a.z + (b.z - a.z) * (t - i)
        render()
      }
      addResident(row.id, px, pz, self)
    }
    if (!foundSelf && serial !== undefined && home !== undefined) {
      const plot = data.tiles.get(home)
      if (plot) addResident(home, plot.x, plot.z, true)
    }
    let showHalo = false,
      showFigure = false
    for (const marker of residentMarkers(points, zoom)) {
      const { x, z, count, self, grouped } = marker
      if (self) {
        if (zoom >= 44 && model !== undefined && model >= 1 && model <= 24) {
          const occupied = !stride && home === focus
          const size = Math.min(84, zoom * (occupied ? 0.72 : 0.94))
          const anchorX = x - (occupied ? zoom * 0.24 : 0)
          const feet = z + (occupied ? zoom * 0.1 : zoom * 0.23)
          showFigure = figure.place(model, anchorX, feet, size, count, stride, reduced)
          if (showFigure) continue
        }
        showHalo = true
        halo.style.transform = 'translate(' + (x - 15) + 'px,' + (z - 15) + 'px)'
      }
      g.save()
      g.translate(x, z)
      drawResident(g, count, self, grouped)
      g.restore()
    }
    if (!showFigure) figure.hide()
    halo.hidden = !showHalo
    if (changes.length && now - changedAt < 2200) {
      const t = reduced ? 0 : (now - changedAt) / 2200
      g.globalAlpha = Math.min(1, 2 - 2 * t)
      for (const change of changes) {
        const p = worldPoint(change.id)
        g.strokeStyle = '#ffe098'
        g.lineWidth = 3
        g.strokeRect(screenX(p.x), screenZ(p.z), zoom, zoom)
        if (!change.label) continue
        const cx = screenX(p.x + 0.5),
          cy = screenZ(p.z + 0.5) - 16 - t * 22
        g.fillStyle = '#062337'
        g.fillRect(cx - 21, cy - 10, 42, 20)
        g.fillStyle = '#ffebbe'
        g.fillText(change.label, cx, cy)
      }
      if (reduced) {
        if (!labelTimer)
          labelTimer = window.setTimeout(() => {
            labelTimer = 0
            render()
          }, 2201)
      } else render()
    }
    g.restore()
    const cells = 2 ** Math.max(0, Math.floor(Math.log2(105 / zoom)))
    cancelAnimationFrame(animation)
    animate(0)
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
        t = clamp((time - f.start) / f.duration, 0, 1),
        k = reduced ? 1 : 1 - (1 - t) ** 3
      zoom = f.before * (f.after / f.before) ** k
      // Interpolate screen displacement so a distant destination never flies off-screen.
      x = f.to.x + ((f.from.x - f.to.x) * (1 - k) * f.before) / zoom
      z = f.to.z + ((f.from.z - f.to.z) * (1 - k) * f.before) / zoom
      if (k === 1) {
        flight = undefined
        if (fitted) frameOverview()
      }
      render()
    }
    if (!canvas.inert && !flight && !fingers.size && !wheelTimer && !frame && zoom > 0 && width && height) {
      pan?.(atlasWindow(extent, x, z, Math.max(width, height) / zoom, fitted))
    }
    schedule()
    paint()
  }
  const fit = () => atlasFit(extent, width, height)
  function travel(to: Point, after: number, duration = 430) {
    window.clearTimeout(wheelTimer)
    wheelTimer = 0
    fitted = false
    flight = { start: performance.now(), duration, from: { x, z }, to, before: zoom, after }
    render()
  }
  function settle() {
    wheelTimer = 0
    if (fingers.size || flight || !zoom) return
    const target = settleCamera(extent, width, height, { x, z, zoom })
    if (target.x !== x || target.z !== z || target.zoom !== zoom)
      travel(target, target.zoom, 250)
    fitted = target.zoom === fit().zoom
    render()
  }
  function frameOverview() {
    const overview = fit()
    x = overview.x
    z = overview.z
    zoom = overview.zoom
  }
  function resize() {
    const d = Math.min(2, devicePixelRatio)
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    canvas.width = Math.round(width * d)
    canvas.height = Math.round(height * d)
    overlay.width = canvas.width
    overlay.height = canvas.height
    ink.setTransform(d, 0, 0, d, 0, 0)
    g.setTransform(d, 0, 0, d, 0, 0)
    if (fitted && !flight) frameOverview()
    else if (!flight && zoom < fit().zoom) settle()
    render()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function magnify(f: number, a = width / 2, b = height / 2) {
    fitted = false
    flight = undefined
    const pin = world(a, b)
    const overview = fit()
    zoom = elasticZoom(zoom * f, overview.zoom, reduced)
    x = pin.x - (a - width / 2) / zoom
    z = pin.z - (b - height / 2) / zoom
    // An off-center pinch can otherwise carry every origin outside the screen until release.
    if (zoom <= overview.zoom) {
      const slack = reduced ? 0 : 0.1 / zoom
      x = clamp(x, overview.x - width * slack, overview.x + width * slack)
      z = clamp(z, overview.z - height * slack, overview.z + height * slack)
    }
    window.clearTimeout(wheelTimer)
    if (!fingers.size) wheelTimer = window.setTimeout(settle, reduced ? 0 : 110)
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
    window.clearTimeout(wheelTimer)
    wheelTimer = 0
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
      const d = distance()
      if (before && d) {
        const aMid = (a!.x + b!.x) / 2, bMid = (a!.z + b!.z) / 2
        x -= (p.x - prev.x) / (2 * zoom)
        z -= (p.z - prev.z) / (2 * zoom)
        magnify(d / before, aMid, bMid)
      }
      return
    }
    if (!dragged && Math.hypot(start.x - p.x, start.z - p.z) < 4) return
    fitted = false
    dragged = true
    hover = undefined
    fingers.set(e.pointerId, p)
    const edge = settleCamera(extent, width, height, { x, z, zoom })
    const move = (v: number, limit: number, d: number) => {
      const delta = d / zoom
      if ((v - limit) * delta < 0) return v + delta
      return v + delta / (1 + Math.abs(v - limit) * zoom / 48)
    }
    x = move(x, edge.x, prev.x - p.x)
    z = move(z, edge.z, prev.z - p.z)
    render()
  }
  canvas.onpointercancel = (e) => {
    dragged = true
    fingers.delete(e.pointerId)
    settle()
  }
  canvas.onpointerleave = () => {
    hover = undefined
    render()
  }
  canvas.onpointerup = (e) => {
    fingers.delete(e.pointerId)
    render()
    if (dragged) return settle()
    if (zoom < fit().zoom) return settle()
    const p = pointer(e),
      q = world(p.x, p.z)
    const hit = cell(Math.floor(q.x), Math.floor(q.z))
    if (hit !== undefined && waiting.has(hit)) {
      pick(hit, false, p, false)
      return
    }
    const marker =
      zoom < 9
        ? data.centers.find(
            (c) => Math.hypot(screenX(c.x + 0.5) - p.x, screenZ(c.z + 0.5) - p.z) < 15,
          )
        : undefined
    const id = marker ? worldId(marker.x, marker.z) : cell(Math.floor(q.x), Math.floor(q.z))
    if (id !== undefined && !inside(data.bounds, worldPoint(id))) {
      const p = worldPoint(id)
      travel({ x: p.x + 0.5, z: p.z + 0.5 }, Math.max(zoom, 16))
      return
    }
    const known = id !== undefined && data.tiles.has(id)
    pick(
      known || (id !== undefined && zoom >= 9 && data.frontier.has(id)) ? id : undefined,
      known,
      p,
      !!marker,
    )
  }
  let land: Landscape | undefined
  let trees: TreeAppearance = builtInTree
  const stopScene = watchScene(canvas, (style, nextLand) =>
    replacement({ trees, land }, { trees: style, land: nextLand }, (value) => {
      if (land !== value.land) {
        for (const sector of data.sectors.values()) sector.preview = undefined
      }
      trees = value.trees
      land = value.land
      // Paint visible symbols in this turn so a drawing failure can undo the group.
      if (width && height) {
        g.save()
        try {
          paint()
        } finally {
          g.restore()
        }
      }
    }),
  )
  return {
    residents(rows: Walker[]) {
      people = rows
      canvas.dataset.residents = String(rows.length)
      render()
    },
    weather(client: GenesisClient, snapshot: GenesisSnapshot) {
      if (forecast?.client !== client || !snapshot.capabilities?.climate) {
        channels.clear()
        area = ''
        request++
        window.clearTimeout(timer)
        render()
      }
      if (snapshot.capabilities?.climate) {
        forecast = { client, at: snapshot.at }
        schedule()
      } else forecast = weather = undefined
    },
    surveys(ids: Set<number>, freeze: boolean) {
      if (
        paused === freeze &&
        ids.size === waiting.size &&
        Array.from(ids).every((id) => waiting.has(id))
      )
        return
      waiting = ids
      paused = freeze
      render()
    },
    locateSurveys() {
      const view = surveyView(waiting, width, height)
      if (view) travel(view.center, view.zoom)
    },
    refresh(next: GenesisSnapshot, canExplore: boolean) {
      const nextHome = next.position?.id ?? next.person?.tile
      if (model !== next.person?.model || viewer !== next.owner || serial !== next.person?.serial) {
        figure.reset()
        model = next.person?.model
        render()
      }
      if (home !== nextHome) {
        home = nextHome
        render()
      }
      if (viewer !== next.owner || serial !== next.person?.serial) {
        waiting = new Set()
        bursts.clear()
        render()
      }
      block = next.block
      if (serial !== next.person?.serial) {
        serial = next.person?.serial
        render()
      }
      if (source === next.plots && enabled === canExplore && viewer === next.owner) return
      viewer = next.owner
      if (source !== next.plots) {
        changes = []
        for (const p of next.plots) {
          const old = data.tiles.get(p.id)
          if (!old && !inside(data.bounds, p)) continue
          if (!old) {
            const revealed = waiting.has(p.id)
            if (revealed && !reduced) bursts.set(p.id, performance.now())
            changes.push({ id: p.id, label: revealed ? '' : '✧' })
          } else if (old.wood > p.wood || old.ore > p.ore)
            changes.push({
              id: p.id,
              label: old.wood > p.wood ? '♧ −' + (old.wood - p.wood) : '◆ −' + (old.ore - p.ore),
            })
        }
        changedAt = performance.now()
      }
      source = next.plots
      enabled = canExplore
      data = index(next, canExplore)
      extent = exploredExtent(next, extent)
      if (!fingers.size && !flight && !wheelTimer) {
        if (fitted) frameOverview()
        else if (zoom < fit().zoom) settle()
      }
      render()
    },
    focus(
      ids: number[],
      route: number[] = [],
      visits: number[] = [],
      start?: number,
      selected?: number,
    ) {
      focus = selected !== undefined && data.tiles.has(selected) ? selected : undefined
      via = visits
      draft = start !== undefined && visits.length ? [start, ...visits] : []
      path = route
      data.frontier =
        enabled && data.mobile
          ? loadedChoices(data.bounds, surveyChoices(
              data.known,
              data.base,
              ids.filter((id) => !data.tiles.has(id)),
              data.cap,
            ))
          : data.base
      selection = ids
      render()
    },
    scale: magnify,
    flyTo(id: number) {
      const p = worldPoint(id)
      travel(
        { x: p.x + 0.5, z: p.z + 0.5 },
        clamp(Math.min(width, height) / 9, id === home ? 48 : 36, 72),
      )
    },
    reset() {
      const overview = fit()
      travel(overview, overview.zoom)
      fitted = true
    },
    camera(): AtlasCamera {
      return { x, z, zoom, fitted, extent }
    },
    dispose() {
      window.clearTimeout(wheelTimer)
      cancelAnimationFrame(animation)
      canvas.classList.remove('atlas-detail')
      overlay.remove()
      motion.removeEventListener('change', updateMotion)
      figure.dispose()
      halo.remove()
      window.clearTimeout(labelTimer)
      request++
      window.clearTimeout(timer)
      stopScene()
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
