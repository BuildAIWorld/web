import { mistShader } from '../../../../assets/system/effects/mist.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from '../geometry'

// Draw after the ships, particles and terrain. Reconstruct projected map
// coordinates so cloud banks stay anchored to the frontier through every zoom.
export function frontierMist(scene: Scene) {
  const quad = new Geometry()
  quad.face(
    [
      [-1, -1, 0],
      [1, -1, 0],
      [1, 1, 0],
      [-1, 1, 0],
    ],
    '#ffffff',
  )
  const mesh = quad.build(scene, 'frontier')
  mesh.material?.dispose()
  mesh.alwaysSelectAsActiveMesh = true
  mesh.renderingGroupId = 1
  const mist = new ShaderMaterial('mist', scene, mistShader, {
    attributes: ['position'],
    uniforms: ['frame', 'clock', 'radii'],
    needAlphaBlending: true,
  })
  mist.backFaceCulling = false
  mist.disableDepthWrite = true
  mesh.material = mist
  return mist
}
