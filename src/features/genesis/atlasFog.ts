import { paintFog, fogSize as size } from '../../../../assets/system/maps/fog.js'
export function surface(size: number) {
  const element = document.createElement('canvas')
  element.width = element.height = size
  return element.getContext('2d')!
}
// Two small reusable textures. No coordinates or hidden terrain come from the fog.
let textures: { sky: HTMLCanvasElement; chart: HTMLCanvasElement } | undefined
export function fog() {
  if (textures) return textures
  const sky = surface(size),
    chart = surface(size)
  const cloud = sky.createImageData(size, size),
    ink = chart.createImageData(size, size)
  paintFog(cloud, ink)
  sky.putImageData(cloud, 0, 0)
  chart.putImageData(ink, 0, 0)
  textures = { sky: sky.canvas, chart: chart.canvas }
  return textures
}
