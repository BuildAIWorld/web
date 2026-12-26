import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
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

test('articulated clothing meets in world space at both elbows and knees', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  function edge(mesh: AbstractMesh, y: number) {
    const positions = mesh.getVerticesData('position')!
    const indices: number[] = []
    for (let i = 0; i < positions.length; i += 3)
      if (Math.abs(positions[i + 1]! - y) < 1e-6) indices.push(i)
    assert.ok(indices.length >= 10)
    return () => {
      const world = mesh.computeWorldMatrix(true)
      const data = mesh.getVerticesData('position')!
      return indices.map((i) => Vector3.TransformCoordinates(Vector3.FromArray(data, i), world))
    }
  }
  try {
    const actor = explorer(scene, 1)
    assert.ok(actor.articulated, 'The installed Assets SDK must supply the jointed rig')
    const joints = scene.meshes
      .filter((m) => m.name === 'forearm' || m.name === 'shin')
      .map((m) => ({
        upper: edge(m.parent as AbstractMesh, m.position.y),
        lower: edge(m, 0),
      }))
    assert.equal(joints.length, 4)
    for (let i = 0; i < 72; i++) {
      const phase = (i * Math.PI) / 18
      const swim = Number(i >= 54)
      actor.pose(i / 30, phase, i < 18 ? 'wave' : undefined, i >= 36, 1, [], {
        moving: 1,
        air: 0,
        water: swim,
        swim,
        crouch: 0,
      })
      for (const joint of joints) {
        const upper = joint.upper(),
          lower = joint.lower()
        assert.equal(upper.length, lower.length)
        for (const a of upper) assert.ok(lower.some((b) => Vector3.Distance(a, b) < 1e-6))
      }
    }
  } finally {
    engine.dispose()
  }
})
