import { tideShader } from '../../../../assets/system/effects/tide.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from '../geometry'
import { coast } from '../../../../assets/system/terrain/atlas.js'

// Encode distance to the beach once. The shader uses it for both the colour
// of the seabed and the advancing wave front, in map coordinates.
export function tide(scene: Scene) {
  const depth = new DynamicTexture('bathymetry', 1536, scene, false)
  const ctx = depth.getContext()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 1536, 1536)
  ctx.translate(768, 768)
  ctx.scale(24, 24)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const ring of Object.values(coast)) {
    ctx.moveTo(...ring[0]!)
    for (const [x, z] of ring) ctx.lineTo(x, z)
    ctx.closePath()
  }
  for (let i = 96; i >= 0; i--) {
    ctx.lineWidth = 0.72 + i * 0.075
    ctx.strokeStyle = 'rgb(' + Math.round(255 * (1 - i / 96)) + ',0,0)'
    ctx.stroke()
  }
  ctx.fillStyle = '#f00'
  ctx.fill()
  depth.update(false)
  depth.wrapU = depth.wrapV = 0
  const plane = new Geometry()
  plane.face(
    [
      [-65, 0, -65],
      [65, 0, -65],
      [65, 0, 65],
      [-65, 0, 65],
    ],
    '#ffffff',
  )
  const mesh = plane.build(scene, 'ocean')
  mesh.material?.dispose()
  const water = new ShaderMaterial('current', scene, tideShader, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'time', 'portrait'],
    samplers: ['depthMap'],
  })
  water.backFaceCulling = false
  water.setTexture('depthMap', depth)
  mesh.material = water
  return { mesh, water }
}
