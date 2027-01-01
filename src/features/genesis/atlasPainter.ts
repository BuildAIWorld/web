import * as art from '@myaiworld/assets/mapArt.js'
import {
  drawTile,
  type Landscape,
  type TreeAppearance,
  type Tenure,
} from '@myaiworld/assets/models.js'
import { sides as edges, type Rows, type Vertex } from './atlasProjection'
import type { AtlasStyle } from './atlasStyle'

type Layer = {
  mode: AtlasStyle
  rows?: Rows
  vertex?: Vertex
  cornersDm?: Rows
  ports?: number
  outlet?: number
  banks?: number
}

// Narrow optional capability at one boundary. Older published packages only
// have drawTile. Neither the map controller nor preferences depend on a version.
type Painter = (
  g: CanvasRenderingContext2D,
  p: Parameters<typeof drawTile>[1],
  x: number,
  z: number,
  size: number,
  owner: Tenure,
  trees: TreeAppearance,
  land: Landscape | undefined,
  layer: Layer,
) => void
function painter(module: typeof art & { drawAtlasTile?: Painter }): Painter | undefined {
  return module.drawAtlasTile
}
const paintAtlas = painter(art)
export const supportsStyles = !!paintAtlas

export const drawGround: Painter = (g, p, x, z, size, owner, trees, land, layer) => {
  if (paintAtlas) {
    const { id, x: u, z: v, wood, ore, elevation, prepared } = p
    paintAtlas(
      g,
      { id, x: u, z: v, wood, ore, elevation, prepared },
      x,
      z,
      size,
      owner,
      trees,
      land,
      layer,
    )
    return
  }
  // The previous tile API reserves a fixed pixel gutter even in the overview.
  if (size === 1) {
    g.save()
    g.scale(1 / 16, 1 / 16)
    drawTile(g, p, x * 16, z * 16, 16, owner, trees, land)
    g.restore()
    return
  }
  drawTile(g, p, x, z, size, owner, trees, land)
  if (layer.ports && size >= 17) drawChannel(g, x, z, size, layer.ports)
}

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
