import { drawLocator } from '@myaiworld/assets/models.js'
import type { Point } from './atlasData'

// Screen-space UI only. A draft connects visits in order and never estimates a fare.
export function drawRoute(
  g: CanvasRenderingContext2D,
  project: (id: number) => Point,
  zoom: number,
  route: number[],
  quoted: boolean,
  via: number[],
  focus: number | undefined,
  time: number,
) {
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const points = route.map(project)
  if (points.length > 1) {
    g.beginPath()
    for (const p of points) g.lineTo(p.x, p.z)
    g.lineWidth = 7
    g.strokeStyle = '#052737'
    g.stroke()
    g.lineWidth = 3
    g.strokeStyle = '#80ffe0'
    if (!quoted) g.setLineDash([7, 7])
    g.stroke()
    g.setLineDash([])
    if (zoom >= 16)
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!,
          b = points[i]!
        const length = Math.hypot(b.x - a.x, b.z - a.z)
        if (length < 14) continue
        g.save()
        g.translate(a.x, a.z)
        g.rotate(Math.atan2(b.z - a.z, b.x - a.x))
        // Bound work even when waypoints span the whole continent.
        const count = Math.min(24, Math.max(1, Math.floor(length / 54)))
        for (let k = 0; k < count; k++) {
          const t = quoted ? 0.5 : (time / 1450 + 0.5) % 1
          const x = ((k + 0.16 + t * 0.68) * length) / count
          g.beginPath()
          g.moveTo(x - 3, -5)
          g.lineTo(x + 3, 0)
          g.lineTo(x - 3, 5)
          g.strokeStyle = '#092939'
          g.lineWidth = 5
          g.stroke()
          g.strokeStyle = '#fff'
          g.lineWidth = 2.5
          g.stroke()
        }
        g.restore()
      }
    for (const p of [points[0]!, points.at(-1)!]) {
      g.beginPath()
      g.arc(p.x, p.z, 5, 0, 2 * Math.PI)
      g.fillStyle = '#80ffe0'
      g.fill()
    }
  }
  if (focus !== undefined) {
    const p = project(focus)
    drawLocator(g, p.x, p.z, Math.min(1.08, Math.max(0.48, zoom / 88)), time)
  }
  const visits = new Map<number, number[]>()
  via.forEach((id, i) => {
    const list = visits.get(id) ?? []
    list.push(i + 1)
    visits.set(id, list)
  })
  g.font = 'bold 12px system-ui'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  for (const [id, nums] of visits) {
    const p = project(id),
      label = nums.length > 2 ? nums[0] + '…' : nums.join('·')
    const w = Math.max(21, Math.ceil(g.measureText(label).width) + 10)
    const x = p.x + Math.max(0, (zoom - w) / 2 - 3),
      z = p.z + Math.max(0, zoom / 2 - 14)
    g.beginPath()
    g.roundRect(x - w / 2, z - 10, w, 20, 10)
    g.fillStyle = '#06293d'
    g.fill()
    g.strokeStyle = '#a1ffec'
    g.lineWidth = 1.6
    g.stroke()
    g.fillStyle = '#fff'
    g.fillText(label, x, z)
  }
  g.restore()
}
