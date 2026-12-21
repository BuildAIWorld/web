import { expeditionShader } from '../../../../assets/system/effects/expedition.js'
import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Geometry } from '../geometry'

// One quad for the full chart. Coordinates denote cell centres, not corners.
export function chart(scene: Scene, side: number) {
  const a = -side / 2 - 0.5,
    b = a + side
  const plane = new Geometry()
  plane.face(
    [
      [a, -0.04, a],
      [b, -0.04, a],
      [b, -0.04, b],
      [a, -0.04, b],
    ],
    '#ffffff',
  )
  const mesh = plane.build(scene, 'matrix')
  mesh.material?.dispose()
  const shader = new ShaderMaterial('chart grid', scene, expeditionShader(a, side), {
    attributes: ['position'],
    uniforms: ['worldViewProjection'],
  })
  shader.backFaceCulling = false
  mesh.material = shader
}
