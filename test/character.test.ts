import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { explorer } from '../src/engine/character.js'
import { headTarget } from '../src/engine/portraitGaze.js'

test('all birth models have distinct geometry, shared movement and disposable rigs', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const shapes = new Set<string>()
    for (let model = 1; model <= 24; model++) {
      const actor = explorer(scene, model)
      shapes.add(JSON.stringify([...scene.meshes.map((m) => m.getVerticesData('position'))]))
      for (const action of [undefined, 'wave', 'celebrate', 'prepare', 'wood', 'ore'] as const) {
        actor.pose(1, 0.4, action)
        for (const part of scene.meshes)
          assert.ok(part.computeWorldMatrix(true).asArray().every(Number.isFinite))
      }
      actor.root.dispose(false, true)
      assert.equal(scene.meshes.length, 0)
    }
    assert.equal(shapes.size, 24)
  } finally {
    engine.dispose()
  }
})

test('portrait gazes toward the cursor, stays within neck limits and yields to a rear view', () => {
  const neutral = headTarget(0, 0, -0.36)
  assert.ok(Math.abs(neutral.yaw - 0.36) < 1e-6)
  assert.ok(headTarget(-100, -100, 0).yaw > 0)
  assert.ok(headTarget(100, 100, 0).yaw < 0)
  assert.ok(headTarget(0, -100, 0).pitch < 0)
  assert.ok(headTarget(0, 100, 0).pitch > 0)
  for (const dx of [-5000, 5000]) {
    const target = headTarget(dx, dx, -0.36)
    assert.ok(Math.abs(target.yaw) <= 0.67 && Math.abs(target.pitch) < 0.3)
  }
  assert.ok(Math.abs(headTarget(200, 0, Math.PI).yaw) === 0)
  assert.ok(Math.abs(headTarget(0, 0, 2 * Math.PI - 0.36).yaw - neutral.yaw) < 1e-6)
})
