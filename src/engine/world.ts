import { replacement } from '../app/sceneResources.js'
import { drawStructure } from './structure'
import { Geometry } from './geometry'
import { sail, crossSea, terrain, cottage, drawCottage } from '@myaiworld/assets/models.js'
import { globe } from './official/globe'
import { frontierMist } from './official/mist'
import { life } from './official/life'
import '@babylonjs/core/Meshes/instancedMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { regions as continentIds } from '../app/sceneGlobe'
import { worldControls } from './worldControls'
import { tide } from './official/tide'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import '@babylonjs/core/Culling/ray'
import type { MountWorld, Region } from '../app/scene'
import { watchCottage } from './cottage'
import type { Blueprint } from '@myaiworld/game-core'

export const mountWorld: MountWorld = (canvas, positionLabels, enter, navigation) => {
  const engine = new Engine(canvas, true)
  engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString('#52c4d6ff')
  const camera = new FreeCamera('world', new Vector3(0, 45, -48), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.setTarget(Vector3.Zero())
  scene.skipPointerMovePicking = true
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogColor = new Color3(0.71, 0.88, 0.98)
  const world = new TransformNode('world', scene)
  const sea = tide(scene)
  sea.mesh.parent = world
  const sky = new HemisphericLight('sky', Vector3.Up(), scene)
  sky.intensity = 0.79
  sky.diffuse = new Color3(0.87, 0.94, 1.05)
  sky.groundColor = new Color3(0.84, 0.88, 1)
  const sun = new DirectionalLight('sun', new Vector3(0.68, -1, 0.48), scene)
  sun.position = new Vector3(-20.4, 30, -14.4)
  sun.diffuse = new Color3(1, 0.91, 0.74)
  sun.intensity = 0.57
  sun.shadowFrustumSize = 38
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 85
  const shadows = new ShadowGenerator(2048, sun)
  shadows.usePercentageCloserFiltering = true
  shadows.bias = 0.00035
  shadows.normalBias = 0.018
  shadows.filteringQuality = ShadowGenerator.QUALITY_LOW
  const regions = new Map<AbstractMesh, Region>()
  function build(shape: Geometry, id: Region, name: string = id) {
    const normals: number[] = []
    VertexData.ComputeNormals(shape.positions, shape.indices, normals)
    // Horizontal caps from earcut and the tier builder use opposite windings.
    for (let i = 0; i < normals.length; i += 3) {
      if (normals[i + 1]! <= 0) {
        normals[i] = -normals[i]!
        normals[i + 1] = -normals[i + 1]!
        normals[i + 2] = -normals[i + 2]!
      }
    }
    shape.data.normals = normals
    const mesh = shape.build(scene, name)
    mesh.parent = world
    const mat = mesh.material as StandardMaterial
    mat.disableLighting = false
    mat.emissiveColor = Color3.Black()
    mat.specularColor = Color3.Black()
    mesh.receiveShadows = true
    shadows.addShadowCaster(mesh)
    mesh.isPickable = true
    regions.set(mesh, id)
    return mesh
  }
  const placements: [number, number, number, number][] = []
  for (const id of continentIds)
    build(
      terrain(new Geometry(), id, drawStructure, (...point) => placements.push(point)),
      id,
    )

  function houses(plans: readonly Blueprint[]) {
    const shape = new Geometry()
    for (const [i, [x, y, z, scale]] of placements.entries()) {
      const plan = plans[i % plans.length]!
      drawCottage(shape, drawStructure, plan, x, y, z, scale)
    }
    return build(shape, 'Vara', 'cottages')
  }
  let village = houses([cottage])
  // Pages has no world node. Render only the built-in cottages.
  const stopUpdates =
    import.meta.env.MODE === 'pages'
      ? undefined
      : watchCottage(
          (plans) =>
            replacement(
              village,
              houses(plans),
              (mesh) => {
                village = mesh
                shadows.getShadowMap()?.resetRefreshCounter()
              },
              (mesh) => {
                regions.delete(mesh)
                shadows.removeShadowCaster(mesh)
                mesh.dispose(false, true)
              },
            ),
          canvas,
        )
  const animate = life(scene, world)
  const shadowMap = shadows.getShadowMap()!
  const boats = [
    sail(new Geometry()).build(scene, 'west'),
    sail(new Geometry()).build(scene, 'east'),
  ]
  const mist = frontierMist(scene)
  const frame = new Vector4()
  const controls = worldControls(canvas, hit, enter)
  const planet = globe(scene, navigation)
  if (navigation) controls.toggle()
  let lastFocus: Region | undefined
  let blend = navigation ? 1 : 0,
    lastBearing = NaN,
    globeMode = false
  if (navigation) {
    navigation.step = controls.step
    navigation.toggle = controls.toggle
    navigation.orient = controls.orient
  }
  let radiusX = 1,
    radiusY = 1
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let start = 0,
    portrait = false,
    width = 1,
    height = 1
  let previousView: [number, number, number] | undefined
  let diameter = 0,
    lastAlpha = NaN
  function layout() {
    previousView = undefined
    lastAlpha = NaN
    engine.resize()
    diameter = navigation?.diameter() || Math.min(canvas.clientWidth, canvas.clientHeight) * 0.74
    const aspect = canvas.clientWidth / canvas.clientHeight
    portrait = aspect < 0.9
    width = portrait ? Math.max(7.85, 12 * aspect) : Math.max(14.45, 7.9 * aspect)
    camera.position.y = portrait ? 76 : 42
    camera.setTarget(Vector3.Zero())
    scene.fogStart = camera.position.length() - 1
    scene.fogEnd = scene.fogStart + 27
    sea.water.setFloat('portrait', portrait ? 1 : 0)
    height = width / aspect
    radiusX = portrait ? 8.35 : 14.25
    radiusY = portrait ? 12.4 : 7.65
    mist.setVector2('radii', new Vector2(radiusX, radiusY))
    controls.setBounds(radiusX / (2 * width), radiusY / (2 * height))
    world.rotation.y = portrait ? -Math.PI / 2 : 0
    shadowMap.refreshRate = 0
    shadowMap.resetRefreshCounter()
  }
  layout()
  const resize = new ResizeObserver(layout)
  resize.observe(canvas)
  function hit(e: PointerEvent): Region | undefined {
    if (blend > 0.05) return
    const box = canvas.getBoundingClientRect()
    const x =
      camera.orthoLeft! +
      ((camera.orthoRight! - camera.orthoLeft!) * (e.clientX - box.left)) / box.width
    const y =
      camera.orthoTop! -
      ((camera.orthoTop! - camera.orthoBottom!) * (e.clientY - box.top)) / box.height -
      1
    if (Math.hypot(x / radiusX, y / radiusY) > 1.23) return
    const mesh = scene.pick(e.clientX - box.left, e.clientY - box.top)?.pickedMesh
    return mesh ? regions.get(mesh) : undefined
  }
  engine.runRenderLoop(() => {
    const now = performance.now()
    if (!start) start = now
    const t = motion.matches ? 0 : (now - start) / 1000
    const progress = motion.matches ? 1 : Math.min(t / 1.85, 1)
    const distance = 1 + 1.15 * (1 - progress) ** 3 * (1 + 3 * progress)
    const { x, y, zoom } = controls.frame(engine.getDeltaTime() / 1000, motion.matches)
    const spherical = zoom < 0.76
    const goal = spherical ? 1 : 0
    const delta = motion.matches ? 1 : Math.min(0.15, engine.getDeltaTime() / 720)
    blend += Math.max(-delta, Math.min(delta, goal - blend))
    const alpha = blend * blend * (3 - 2 * blend)
    if (alpha !== lastAlpha) {
      const expansion = (1 - alpha) ** 2 * Math.hypot(canvas.clientWidth, canvas.clientHeight)
      canvas.style.setProperty('--expansion', expansion + 'px')
      lastAlpha = alpha
    }
    const bearing = spherical ? 0 : portrait ? -90 : 0
    const focus = spherical ? controls.focus() : 'Vara'
    if (spherical !== globeMode || bearing !== lastBearing || focus !== lastFocus) {
      navigation?.changed(spherical, bearing, focus)
      lastFocus = focus
      lastBearing = bearing
      globeMode = spherical
    }
    const climate = navigation?.sky
    planet(
      alpha,
      canvas.clientWidth,
      canvas.clientHeight,
      diameter,
      controls.orbit.yaw,
      controls.orbit.pitch,
      t,
      climate,
    )
    if (climate) {
      const elevation = climate.daylight / 2 - Math.abs(climate.local - 43200000)
      const day = Math.max(0, Math.min(1, 0.5 + elevation / 7200000))
      sky.intensity = 0.41 + 0.38 * day
      sun.intensity = 0.08 + 0.49 * day
      const east = -Math.sin(climate.hourAngle)
      const north = Math.sin(climate.declination) - 0.57 * Math.cos(climate.hourAngle)
      sun.position.set(30 * (portrait ? -north : east), 30, 30 * (portrait ? east : north))
      sun.direction.copyFrom(sun.position).scaleInPlace(-1 / 30)
    } else {
      sky.intensity = 0.79
      sun.intensity = 0.57
    }
    world.setEnabled(alpha < 1)
    const scale = distance / zoom
    camera.orthoLeft = width * (2 * x - scale)
    camera.orthoRight = width * (2 * x + scale)
    camera.orthoTop = height * (scale - 2 * y) + 1
    camera.orthoBottom = height * (-scale - 2 * y) + 1
    mist.setVector4(
      'frame',
      frame.set(2 * width * x, -2 * height * y, width * scale, height * scale),
    )
    mist.setFloat('clock', t)
    animate(t)
    sea.water.setFloat('time', t)
    crossSea(boats, t, portrait)
    scene.render()
    // Project landmarks in CSS pixels, using the camera that drew this frame.
    if (
      progress < 1 ||
      (previousView && previousView[0] === x && previousView[1] === y && previousView[2] === zoom)
    )
      return
    previousView = [x, y, zoom]
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const viewport = camera.viewport.toGlobal(w, h)
    const project = (px: number, py: number, pz: number) =>
      Vector3.Project(
        new Vector3(px, py, pz),
        world.getWorldMatrix(),
        scene.getTransformMatrix(),
        viewport,
      )
    positionLabels(
      {
        Vara: portrait ? project(0.12, 0.55, -1.5) : project(-2.45, 0.42, -4.06),
        Ethereum: project(-10.7, 0.48, 3.35),
        BSC: project(11.52, 0.55, -5.46),
      },
      w,
      h,
      portrait,
    )
  })
  return () => {
    stopUpdates?.()
    resize.disconnect()
    controls.dispose()
    engine.dispose()
  }
}
