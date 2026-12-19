// Renderers only need public terrain fields.
export type TerrainPlot = {
  id: number
  x: number
  z: number
  wood: number
  ore: number
  elevation: number
  prepared: boolean
}
export const loadRelief = () => import('../engine/atlasRelief')
export type Relief = ReturnType<Awaited<ReturnType<typeof loadRelief>>['relief']>
export function terrain(p: TerrainPlot) {
  if (p.prepared) return '#dca568'
  if (p.elevation <= 0) return p.elevation < -1 ? '#247aa8' : '#38b9c6'
  if (p.elevation >= 3) return p.elevation > 3 ? '#e1eef4' : '#a2b4a8'
  return p.wood >= 14 ? '#45aa78' : '#a3cf6a'
}
export function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Shared by the floating relief and the static birthplace miniature.
export function plainDetails(p: TerrainPlot) {
  const trees = Array.from({ length: Math.min(3, Math.ceil(p.wood / 7)) }, (_, j) => ({
    x: [-0.18, 0.22, 0.14][j]!,
    z: [0.13, 0.22, -0.24][j]!,
    height: 0.55 + 0.32 * hash(p.id, j),
  }))
  const rocks = Array.from({ length: Math.min(3, p.ore) }, (_, j) => ({
    x: -0.37 + j * 0.13,
    z: -0.32,
  }))
  return { trees, rocks }
}
