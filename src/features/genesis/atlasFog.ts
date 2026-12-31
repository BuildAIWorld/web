import { paintFog, fogSize as size } from '@myaiworld/assets/models.js'

export function surface(size: number) {
  const element = document.createElement('canvas')
  element.width = element.height = size
  return element.getContext('2d')!
}
let sky: HTMLCanvasElement | undefined
export function fog() {
  if (sky) return sky
  const layer = surface(size)
  const cloud = layer.createImageData(size, size)
  // The assets API also fills a chart buffer. Only keep the cloud texture.
  paintFog(cloud, layer.createImageData(size, size))
  layer.putImageData(cloud, 0, 0)
  // Compress bright cloud banks so they cannot read as geographic features.
  layer.fillStyle = '#18344f88'
  layer.fillRect(0, 0, size, size)
  return (sky = layer.canvas)
}
