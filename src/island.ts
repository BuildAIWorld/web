import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import '@babylonjs/core/Culling/ray'
import { key, type Cell, type World } from '@myaiworld/protocol'

type Point = [number, number, number]
// Flat faces are batched into a single mesh, with baked lighting for the preview.
class Geometry {
  data = new VertexData()
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []
  face(points: Point[], hex: string, light = 1) {
    const start = this.positions.length / 3,
      c = Color3.FromHexString(hex)
    for (const point of points) {
      this.positions.push(...point)
      this.colors.push(c.r * light, c.g * light, c.b * light, 1)
    }
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i)
  }
  // Stack polygon rings. Square rings are aligned to the land grid.
  tier(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    top: number,
    color: string,
    n = 4,
    aspect = 1,
  ) {
    const ring = (size: number, dy: number): Point[] =>
      Array.from({ length: n }, (_, i) => {
        const angle = ((i + 0.5) * Math.PI * 2) / n,
          r = size / (n === 4 ? Math.SQRT2 : 2)
        return [x + Math.cos(angle) * r, y + dy, z + Math.sin(angle) * r * aspect]
      })
    const bottom = ring(w, 0),
      cap = ring(top, h)
    if (top) this.face(cap, color)
    if (h > 0)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        this.face(
          [bottom[i]!, cap[i]!, cap[j]!, bottom[j]!],
          color,
          0.78 + 0.15 * Math.sin((2 * Math.PI * j) / n - 1.1),
        )
      }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    this.tier(x, y, z, w, h, w, color, 4, d / w)
  }
  build(scene: Scene, name: string) {
    const mesh = new Mesh(name, scene)
    this.data.positions = this.positions
    this.data.colors = this.colors
    this.data.indices = this.indices
    this.data.applyToMesh(mesh)
    const mat = new StandardMaterial(name, scene)
    mat.backFaceCulling = false
    mat.disableLighting = true
    mat.emissiveColor = Color3.White()
    mesh.material = mat
    mesh.isPickable = false
    return mesh
  }
}

function landscape(world: World, scene: Scene) {
  const g = new Geometry()
  let seed = 24680
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Water glints, foam and submerged sand banks.
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 46 - 23,
      z = rand() * 38 - 19
    g.box(
      x,
      -0.04,
      z,
      0.08 + rand() * 0.42,
      0,
      0.02 + rand() * 0.03,
      rand() < 0.4 ? '#d3faf7' : '#83dadf',
    )
  }
  const known = new Set(world.explored.map(key))
  const edge = (x: number, z: number) => !known.has(key({ x, z }))
  function pine(x: number, y: number, z: number, h: number) {
    g.tier(x + 0.045, y + 0.005, z + 0.05, 0.56 * h, 0, 0.56 * h, '#64995b', 8, 0.75)
    g.box(x, y, z, 0.085, h * 0.4, 0.085, '#885132')
    const foliage =
      rand() < 0.5 ? ['#167560', '#229368', '#42ad6b'] : ['#1b6d5c', '#258466', '#359776']
    foliage.forEach((color, i) =>
      g.tier(x, y + h * (0.18 + i * 0.22), z, (0.62 - 0.1 * i) * h, h * 0.48, 0, color, 7),
    )
  }
  function house(x: number, y: number, z: number) {
    g.box(x, y, z, 0.68, 0.49, 0.55, '#fff0ca')
    g.tier(x, y + 0.49, z, 0.88, 0.38, 0.3, '#f66939', 4, 0.86)
    g.box(x + 0.21, y + 0.57, z + 0.04, 0.1, 0.36, 0.1, '#854135')
    g.box(x, y, z - 0.282, 0.16, 0.32, 0.03, '#6c4436')
    for (const side of [-1, 1])
      g.box(x + side * 0.2, y + 0.18, z - 0.283, 0.09, 0.13, 0.03, '#397080')
    g.box(x + 0.348, y + 0.17, z, 0.03, 0.14, 0.22, '#397080')
  }
  const heights = new Map<string, number>()
  for (const cell of world.explored) {
    const { x, z } = cell
    const coast = edge(x + 1, z) || edge(x - 1, z) || edge(x, z + 1) || edge(x, z - 1)
    const y = coast ? 0.16 : 0.38 + Math.max(0, Math.round((z - 1) * 0.6)) * 0.16
    heights.set(key(cell), y)
    g.box(x, -0.08, z, 1, 0.24, 1, '#ffda94')
    if (!coast) g.box(x, 0.16, z, 1, y - 0.16, 1, rand() < 0.55 ? '#a4d866' : '#99ce61')
    if (x === 3 && z === -2) {
      g.tier(x, y, z, 0.78, 0.22, 0.68, '#a79a85', 8)
      for (let i = 0; i < 5; i++)
        g.tier(
          x,
          y + 0.22 + i * 0.35,
          z,
          0.61 - 0.045 * i,
          0.35,
          0.565 - 0.045 * i,
          i % 2 ? '#fb5534' : '#fff6df',
          10,
        )
      g.tier(x, y + 1.97, z, 0.74, 0.11, 0.74, '#354f5e', 10)
      g.tier(x, y + 2.08, z, 0.45, 0.33, 0.45, '#ffde83', 8)
      g.tier(x, y + 2.41, z, 0.74, 0.35, 0.05, '#ff5b3c', 10)
      g.box(x, y + 2.76, z, 0.04, 0.49, 0.04, '#405159')
      g.box(x + 0.21, y + 3.03, z, 0.42, 0.21, 0.045, '#ff6941')
    } else if (z >= 1 && z <= 3 && x >= -4 && x <= 1) {
      // Mountain range is drawn below.
    } else if (!coast && ((z === -1 && x >= -3 && x <= 1) || (x === 1 && z < 1))) {
      g.box(x, y + 0.003, z, 0.99, 0, 0.97, '#e9c37e')
    } else if (!coast && ((z === 0 && x >= -3 && x <= 0) || (z === -2 && x >= -2 && x <= 0))) {
      house(x, y, z)
    } else if (!coast && rand() < 0.72) {
      const h = 0.6 + rand() * 0.65
      pine(x - 0.12, y, z - 0.1, h)
      if (rand() < 0.56) pine(x + 0.26, y, z + 0.23, h * 0.67)
    } else if (rand() < 0.52) {
      g.tier(x + 0.2, y, z, 0.33, 0.23, 0.19, coast ? '#e7bc81' : '#9aac98', 6)
      g.tier(x - 0.08, y, z - 0.08, 0.2, 0.13, 0.15, coast ? '#fff1c1' : '#afb599', 6)
    }
  }
  for (const [x, z, w, h] of [
    [-3.1, 1.7, 3.2, 2.9],
    [-1.2, 2.3, 4.3, 4.1],
    [0.65, 1.9, 2.8, 2.65],
  ] as const) {
    g.tier(x, 0.38, z, w, h * 0.32, w * 0.67, '#74926d', 8)
    g.tier(x, 0.38 + h * 0.32, z, w * 0.67, h * 0.38, w * 0.31, '#88949b', 8)
    g.tier(x, 0.38 + h * 0.7, z, w * 0.32, h * 0.3, 0.06, '#faffff', 8)
  }
  g.build(scene, 'terrain')
  return heights
}

export function island(canvas: HTMLCanvasElement, world: World, pick: (id: string) => void) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString('#60c5d2ff')
  const camera = new FreeCamera('view', new Vector3(12, 19, -22), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const heights = landscape(world, scene)
  let rotation = 0.52,
    zoom = 1
  const frame = () => {
    const aspect = canvas.clientWidth / canvas.clientHeight
    const w = Math.max(19, aspect * 15) / zoom
    camera.orthoLeft = -w / 2
    camera.orthoRight = w / 2
    camera.orthoTop = w / aspect / 2
    camera.orthoBottom = -w / aspect / 2
    camera.position.set(Math.sin(rotation) * 24, 20, -Math.cos(rotation) * 24)
    camera.setTarget(new Vector3(0, 0.55, 0))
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
  let overlay: Mesh | undefined
  function draw() {
    overlay?.dispose(false, true)
    const g = new Geometry()
    for (const { x, z } of world.frontier) {
      const id = key({ x, z }),
        active = selected.includes(id)
      if (!showGrid && !active) continue
      const shade = active ? '#ffb549' : hover === id ? '#f4fffd' : '#9dece7'
      g.box(x, 0, z, 0.976, 0, 0.976, shade)
      if (!active) g.box(x, 0.009, z, 0.905, 0, 0.905, hover === id ? '#80e5ea' : '#48b2c4')
      g.box(x, 0.018, z, 0.24, 0, 0.043, active ? '#80512c' : '#defdf6')
      if (!active) g.box(x, 0.018, z, 0.043, 0, 0.24, '#defdf6')
    }
    if (showGrid)
      for (const { x, z } of world.explored) {
        const y = heights.get(key({ x, z }))! + 0.008
        g.box(x + 0.49, y, z, 0.014, 0, 0.98, '#ffffff')
        g.box(x, y, z + 0.49, 0.98, 0, 0.014, '#ffffff')
      }
    overlay = g.build(scene, 'overlay')
  }
  draw()
  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const ray = scene.createPickingRay(e.clientX - box.left, e.clientY - box.top, null, camera)
    const p = ray.origin.add(ray.direction.scale(-ray.origin.y / ray.direction.y))
    const cell = key({ x: Math.round(p.x), z: Math.round(p.z) })
    return world.frontier.some((v) => key(v) === cell) && (showGrid || selected.includes(cell))
      ? cell
      : ''
  }
  let drag: { start: number; y: number; angle: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { start: e.clientX, y: e.clientY, angle: rotation }
  }
  canvas.onpointermove = (e) => {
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
    const cell = at(e)
    if (drag && Math.hypot(e.clientX - drag.start, e.clientY - drag.y) < 5 && cell) pick(cell)
    drag = undefined
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
  const scale = (factor: number) => {
    zoom = Math.min(1.55, Math.max(0.7, zoom * factor))
    frame()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(e.deltaY < 0 ? 1.1 : 1 / 1.1)
  }
  engine.runRenderLoop(() => scene.render())
  return {
    scale,
    reset: () => {
      rotation = 0.52
      zoom = 1
      frame()
    },
    update: (cells: string[], grid: boolean) => {
      selected = cells
      showGrid = grid
      draw()
    },
    dispose: () => {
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
