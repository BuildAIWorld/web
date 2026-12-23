import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { atlasRest } from '@myaiworld/assets/models.js'
import { explorer } from './character'

// The local canvas is square. Foot level projects to 78% of its height.
export function atlasActor(canvas: HTMLCanvasElement, model: number, ready: () => void) {
  const engine = new Engine(canvas, true, { alpha: true, stencil: false })
  try {
    engine.setSize(160, 160)
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)
    const camera = new FreeCamera('atlas', new Vector3(0, 6.91, -6), scene)
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    camera.orthoLeft = camera.orthoBottom = -1.15
    camera.orthoRight = camera.orthoTop = 1.15
    camera.setTarget(new Vector3(0, 0.91, 0))
    const actor = explorer(scene, model)
    const home = Math.PI - 0.42
    let facing = home,
      last = 0,
      frame = 0,
      step = 0,
      heading: number | undefined,
      still = false,
      stoppedAt = 0
    function draw(now: number) {
      frame = 0
      const elapsed = now - last
      if (!still) frame = requestAnimationFrame(draw)
      if (!still && elapsed < (heading === undefined ? 40 : 16)) return
      last = now
      const t = still ? 0 : now / 1000
      const weight = still
        ? 1
        : heading !== undefined
          ? 0
          : Math.min(1, Math.max(0, now - stoppedAt) / 420)
      const idle = atlasRest(t)
      const target = heading ?? home
      const delta = target - facing
      const speed = heading === undefined ? 4 : 21
      facing = still
        ? home
        : facing +
          Math.atan2(Math.sin(delta), Math.cos(delta)) *
            (1 - Math.exp((-speed * Math.min(100, elapsed)) / 1000))
      actor.pose(t, still ? 0 : step * (1 - weight))
      actor.root.rotation.y = facing + idle.look * weight
      actor.root.rotation.z = idle.lean * weight
      actor.root.position.y = idle.lift * weight
      scene.render()
    }
    let disposed = false
    scene.executeWhenReady(() => {
      if (!disposed) ready()
    })
    return {
      show(yaw: number | undefined, phase: number, reduced: boolean) {
        if (yaw !== undefined) {
          step = phase
        } else if (heading !== undefined) {
          // Settle from the current swing without unwinding earlier strides.
          step = Math.asin(Math.sin(step))
          stoppedAt = performance.now()
        }
        heading = yaw
        still = reduced
        if (!frame) frame = requestAnimationFrame(draw)
      },
      hide() {
        cancelAnimationFrame(frame)
        frame = 0
      },
      dispose() {
        disposed = true
        cancelAnimationFrame(frame)
        scene.dispose()
        engine.dispose()
      },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}
