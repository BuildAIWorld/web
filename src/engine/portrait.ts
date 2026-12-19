import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { PortraitView } from '../app/scenePortrait'
import { headTarget } from './portraitGaze'
import { explorer } from './character'
import { Geometry } from './geometry'

export function portrait(canvas: HTMLCanvasElement, view: PortraitView = 'birth') {
  const engine = new Engine(canvas, true, { alpha: true, stencil: false }, true)
  engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('portrait', new Vector3(0, 1.34, 4.25), scene)
  camera.setTarget(new Vector3(0, 0.88, 0))
  const stand = new Geometry()
  stand.tier(0, -0.104, 0, 1.86, 0.07, 1.98, '#1da392', 48)
  stand.tier(0, -0.034, 0, 1.98, 0.016, 1.98, '#8affed', 48)
  stand.tier(0, -0.018, 0, 1.974, 0.018, 1.9, '#244453', 48)
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    stand.box(
      0.83 * Math.sin(a),
      0.002,
      0.83 * Math.cos(a),
      0.027,
      0.006,
      0.027,
      i % 4 ? '#40868a' : '#ecdd93',
    )
  }
  stand.build(scene, 'plinth')
  const sparks = new Geometry()
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996,
      r = 0.62 + (i % 9) * 0.037
    sparks.tier(
      Math.cos(a) * r,
      ((i * 37) % 91) / 43,
      Math.sin(a) * r,
      0.025 + (i % 4) * 0.006,
      0.041,
      0,
      i % 4 ? '#83fff1' : '#ffe8a6',
    )
  }
  const halo = sparks.build(scene, 'stardust')
  halo.setEnabled(false)
  const ring = new Geometry()
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32
    ring.box(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72, 0.044, 0.017, 0.044, '#acfff3')
  }
  const scan = ring.build(scene, 'formation')
  scan.setEnabled(false)
  let phase: 'idle' | 'forming' | 'born' = 'idle',
    changed = 0
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let avatar: ReturnType<typeof explorer> | undefined,
    start = 0,
    yaw = -0.36,
    x = 0
  let pointer: { x: number; y: number } | undefined
  let drag: number | undefined
  let headYaw = 0,
    headPitch = 0
  function resizeCamera() {
    engine.resize()
    const closeup = view === 'closeup'
    const scale = avatar?.root.scaling.y ?? 1
    // Leave room for tall hats when the head tilts, keeping the shoulders in frame.
    const crown = avatar?.face.getBoundingInfo().boundingBox.maximum.y ?? 0
    const extra = Math.max(0, crown - 0.65)
    camera.setTarget(new Vector3(0, closeup ? (1.23 + extra * 0.52) * scale : 0.88, 0))
    camera.fov = closeup
      ? (0.306 + extra * 0.27) * scale
      : Math.max(0.65, (0.54 * canvas.clientHeight) / Math.max(canvas.clientWidth, 1))
  }
  const resize = new ResizeObserver(resizeCamera)
  resize.observe(canvas)

  const resetLook = () => {
    pointer = undefined
  }
  function follow(e: PointerEvent) {
    if (motion.matches || e.pointerType !== 'mouse' || drag !== undefined) return resetLook()
    const rect = canvas.getBoundingClientRect()
    pointer = {
      x: e.clientX - rect.left - rect.width * 0.5,
      y: e.clientY - rect.top - rect.height * (view === 'closeup' ? 0.4 : 0.34),
    }
  }
  const tracking = view !== 'birth'
  if (tracking) {
    window.addEventListener('pointermove', follow, { passive: true })
    document.addEventListener('pointerleave', resetLook)
    window.addEventListener('blur', resetLook)
  }
  canvas.onpointerdown = (e) => {
    if (view === 'closeup' || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = e.pointerId
    resetLook()
    x = e.clientX
  }
  canvas.onlostpointercapture = () => {
    drag = undefined
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag) return
    yaw += (e.clientX - x) * 0.013
    x = e.clientX
  }
  engine.runRenderLoop(() => {
    if (!avatar) return
    const reduced = motion.matches
    const t = reduced ? 0 : (performance.now() - start) / 1000
    avatar.root.rotation.y = yaw + (tracking ? 0.025 : 0.089) * Math.sin(t)
    const age = (performance.now() - changed) / 1000
    const forming = phase === 'forming'
    const visible = !reduced && (forming || (phase === 'born' && age < 1.6))
    halo.setEnabled(visible)
    scan.setEnabled(!reduced && forming)
    if (visible) {
      halo.rotation.y = t * 0.95
      halo.scaling.x = halo.scaling.z = forming ? 1 : 1 + age
      halo.position.y = forming ? 0.17 * Math.sin(t * 2) : age * 1.4
      scan.position.y = 0.96 + 0.94 * Math.sin(t * 2.2)
    }
    avatar.root.position.y = reduced
      ? 0
      : forming
        ? 0.13 + 0.07 * Math.sin(t * 3)
        : phase === 'born'
          ? Math.max(0, 0.13 - age * 0.35)
          : 0
    avatar.pose(
      t,
      0,
      reduced
        ? undefined
        : phase === 'born'
          ? 'celebrate'
          : view !== 'closeup' && t < 1
            ? 'wave'
            : undefined,
    )
    if (tracking && !reduced) {
      const target = pointer && headTarget(pointer.x, pointer.y, avatar.root.rotation.y)
      const ease = 1 - Math.exp(-Math.min(64, engine.getDeltaTime()) / (target ? 105 : 175))
      headYaw += ((target?.yaw ?? avatar.face.rotation.y * 0.32) - headYaw) * ease
      headPitch += ((target?.pitch ?? avatar.face.rotation.x) - headPitch) * ease
      avatar.face.rotation.y = headYaw
      avatar.face.rotation.x = headPitch
    }
    scene.render()
  })
  return {
    frame(next: PortraitView) {
      if (next === view) return
      view = next
      yaw = -0.36
      resetLook()
      resizeCamera()
    },
    stage(next: typeof phase) {
      if (phase === next) return
      phase = next
      changed = performance.now()
      for (const part of avatar?.root.getChildMeshes() ?? [])
        part.visibility = next === 'forming' ? 0.56 : 1
    },
    show(id: number) {
      avatar?.root.dispose(false, true)
      avatar = explorer(scene, id)
      resizeCamera()
      start = performance.now()
    },
    dispose() {
      resize.disconnect()
      canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null
      window.removeEventListener('pointermove', follow)
      document.removeEventListener('pointerleave', resetLook)
      window.removeEventListener('blur', resetLook)
      engine.dispose()
    },
  }
}

// Render all 24 actual models once in one orthographic scene. Buttons crop the shared sheet.
let sheet: Promise<string> | undefined
export function portraitSheet() {
  return (sheet ??= renderSheet().catch((error) => {
    sheet = undefined
    throw error
  }))
}
async function renderSheet() {
  const canvas = document.createElement('canvas')
  canvas.width = 6 * 152
  canvas.height = 4 * 152
  const engine = new Engine(canvas, true, {
    alpha: true,
    stencil: false,
    preserveDrawingBuffer: true,
  })
  try {
    engine.setSize(canvas.width, canvas.height)
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)
    const camera = new FreeCamera('gallery', new Vector3(0, 0, 24), scene)
    camera.setTarget(Vector3.Zero())
    camera.mode = FreeCamera.ORTHOGRAPHIC_CAMERA
    const size = 2.3
    camera.orthoRight = size * 3
    camera.orthoLeft = -size * 3
    camera.orthoTop = size * 2
    camera.orthoBottom = -size * 2
    for (let i = 0; i < 24; i++) {
      const actor = explorer(scene, i + 1)
      actor.root.position.set((2.5 - (i % 6)) * size, (1.5 - Math.floor(i / 6)) * size - 0.94, 0)
      actor.root.rotation.y = -0.25
      actor.pose(0)
    }
    await scene.whenReadyAsync()
    scene.render()
    return canvas.toDataURL('image/webp', 0.91)
  } finally {
    engine.dispose()
  }
}
