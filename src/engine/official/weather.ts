import { illumination, precipitationShader, type Weather } from '@myaiworld/assets/models.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { type Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '../geometry'

function shower(scene: Scene, count: number) {
  const g = new Geometry()
  for (let i = 0; i < count; i++)
    g.face(
      [
        [-1, -1, i],
        [1, -1, i],
        [1, 1, i],
        [-1, 1, i],
      ],
      '#ffffff',
    )
  const mesh = g.build(scene, 'local precipitation')
  mesh.material?.dispose()
  const material = new ShaderMaterial('precipitation', scene, precipitationShader, {
    attributes: ['position'],
    uniforms: ['viewProjection', 'view', 'weather', 'center'],
    needAlphaBlending: true,
  })
  material.backFaceCulling = false
  material.disableDepthWrite = true
  mesh.material = material
  mesh.alwaysSelectAsActiveMesh = true
  return { mesh, material }
}

export function atmosphere(scene: Scene, motion: boolean, small: boolean) {
  let drops: ReturnType<typeof shower> | undefined
  let previous: Weather | undefined
  let from = illumination(),
    to = from,
    light = { ...from },
    start = -Infinity
  const keys = Object.keys(light) as (keyof typeof light)[]
  return {
    set(next?: Weather) {
      const smooth =
        motion &&
        previous &&
        next &&
        next.sky.height >= previous.sky.height &&
        [0, 1].includes(next.air.slot - previous.air.slot)
      from = { ...light }
      to = illumination(next)
      start = smooth ? performance.now() : -Infinity
      previous = next
    },
    active() {
      return motion && (performance.now() - start <= 1300 || to.rain + to.snow + to.storm > 0)
    },
    draw(t: number, target: Vector3, radius: number) {
      const mix = Math.min(1, (performance.now() - start) / 1200)
      for (const key of keys) light[key] = from[key] + mix * (to[key] - from[key])
      const { red, green, blue, haze, wind, rain, snow, storm } = light
      const flash = motion ? storm * 0.23 * Math.max(0, 1 - Math.abs((t % 11) - 8) * 3) : 0
      for (const material of scene.materials)
        if (material instanceof StandardMaterial)
          material.emissiveColor.set(red + flash, green + flash, blue + flash)
      scene.fogColor.set(
        (0.65 + haze * 0.16) * red + flash,
        0.86 * green + flash,
        0.91 * blue + flash,
      )
      const { r, g, b } = scene.fogColor
      scene.clearColor.set(r, g, b, 1)
      scene.fogStart = Math.max(0, radius + 2 - 6 * haze)
      scene.fogEnd = radius + 21 - 12 * haze
      if (motion && rain + snow > 0.001) {
        drops ??= shower(scene, small ? 640 : 1800)
        drops.mesh.setEnabled(true)
        drops.material.setVector3('center', target)
        drops.material.setVector4('weather', new Vector4(t, wind, rain, snow))
      } else drops?.mesh.setEnabled(false)
      return light
    },
  }
}
