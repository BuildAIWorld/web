import { continents, regions, rad } from '../../app/sceneGlobe'
import { coast, globeShader } from '@myaiworld/assets/models.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { WorldNavigation, WorldSky } from '../../app/scene'
import { Geometry } from '../geometry'

export function globe(scene: Scene, navigation?: WorldNavigation) {
  const atlas = new DynamicTexture('illustrated coasts', { width: 2048, height: 1024 }, scene, true)
  const ctx = atlas.getContext()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 2048, 1024)
  ctx.translate(1024, 512)
  ctx.scale(2048 / 360, -1024 / 180)
  for (const id of regions) {
    const point = continents[id]
    ctx.save()
    ctx.translate(point.east, point.north)
    ctx.scale(point.sx, point.sz)
    ctx.translate(-point.x, -point.z)
    ctx.beginPath()
    for (const [x, z] of coast[id]) ctx.lineTo(x, z)
    ctx.closePath()
    ctx.fillStyle = point.open ? '#f00' : '#0f0'
    ctx.fill()
    ctx.restore()
  }
  atlas.update(true)
  const shape = new Geometry()
  shape.face(
    [
      [-1, -1, 0],
      [1, -1, 0],
      [1, 1, 0],
      [-1, 1, 0],
    ],
    '#ffffff',
  )
  const mesh = shape.build(scene, 'planet')
  mesh.material?.dispose()
  mesh.alwaysSelectAsActiveMesh = true
  mesh.renderingGroupId = 2
  const mat = new ShaderMaterial('planet', scene, globeShader, {
    attributes: ['position'],
    uniforms: ['lens', 'orbit', 'sun', 'clouds'],
    samplers: ['atlas'],
    needAlphaBlending: true,
  })
  mat.setTexture('atlas', atlas)
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  mesh.material = mat
  if (navigation) {
    // A mounted scene can still be compiling its first shader.
    mesh.onAfterRenderObservable.addOnce(navigation.firstFrame)
    mat.onError = navigation.failed
  }
  const lens = new Vector4(),
    orbit = new Vector4(),
    sun = new Vector4(),
    clouds = new Vector4()
  return (
    alpha: number,
    width: number,
    height: number,
    diameter: number,
    yaw: number,
    pitch: number,
    t: number,
    sky?: WorldSky,
  ) => {
    mesh.setEnabled(alpha > 0)
    if (!alpha) return
    const aspect = width / height
    const radius = diameter / Math.min(width, height) + 1.82 * (1 - alpha) ** 2
    mat.setVector4(
      'lens',
      lens.set(Math.max(1, aspect) / radius, Math.max(1, 1 / aspect) / radius, alpha, 0),
    )
    mat.setVector4(
      'orbit',
      orbit.set(yaw * alpha, continents.Vara.north * rad + pitch * alpha, t, 0),
    )
    const angle = sky?.hourAngle ?? -0.58
    const tilt = sky?.declination ?? 0.23
    mat.setVector4(
      'sun',
      sun.set(
        -Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
        0,
      ),
    )
    mat.setVector4('clouds', clouds.set(...(sky?.clouds ?? ([0.35, 0.65, 0.35, 0.5] as const))))
  }
}
