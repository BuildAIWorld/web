import { expandBlueprint, type Blueprint } from '@myaiworld/game-core'
import { type Geometry, surfaceColor } from '@myaiworld/assets/models.js'

export function drawStructure(
  g: Pick<Geometry, 'tier'>,
  plan: Blueprint,
  x: number,
  y: number,
  z: number,
) {
  for (const part of expandBlueprint(plan)) {
    g.tier(
      x + part.x,
      y + part.y,
      z + part.z,
      part.width,
      part.height,
      part.topWidth,
      surfaceColor(part.surface),
      4,
      part.depth / part.width,
    )
  }
}
