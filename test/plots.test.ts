import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawResources } from '@myaiworld/assets/models.js'
import { outline, pickSurface } from '../src/engine/plots.js'

test('the nearest raised parcel wins over the sea plane, including exposed cliff faces', () => {
  const origin = { x: 0, y: 2, z: -1 }
  const direction = { x: 1, y: -1, z: 0 }
  const high = { x: 1, y: 1, z: -1 }
  const low = { x: 2, y: 0.15, z: -1 }
  assert.equal(pickSurface(origin, direction, [low, high]), '1,-1')
  assert.equal(pickSurface(origin, direction, [high, low]), '1,-1')
  assert.equal(pickSurface(origin, direction, []), '2,-1')
  assert.equal(pickSurface(origin, { x: 0, y: 1, z: 0 }, [high]), undefined)
  // A ray hits the side of the cliff below its top.
  assert.equal(
    pickSurface(origin, { x: 0.8, y: -1, z: 0 }, [
      { ...high, y: 1.6 },
      { ...low, x: 1, z: 0 },
    ]),
    '1,-1',
  )
  assert.equal(pickSurface(origin, { x: -1, y: -1, z: 0 }, [{ x: -1, y: 1, z: 0 }]), '-2,-1')
})

test('only remaining resources on revealed dry land add geometry', () => {
  const heights = new Map([
    ['1,2', 0.33],
    ['2,2', 0.015],
  ])
  const draw = (wood: number, ore: number, x = 1) => {
    const parts: string[] = []
    drawResources(
      {
        face() {
          parts.push('face')
        },
        box() {
          parts.push('box')
        },
        tier() {
          parts.push('tier')
        },
      },
      heights,
      [{ x, z: 2, wood, ore }],
      false,
    )
    return parts
  }
  assert.deepEqual(draw(0, 0), [])
  assert.deepEqual(draw(0, 1), ['tier'])
  assert.deepEqual(draw(1, 0), ['box', 'tier', 'tier', 'tier'])
  assert.deepEqual(draw(1, 1), [...draw(1, 0), ...draw(0, 1)])
  assert.deepEqual(draw(0, 1, 2), [])
  assert.deepEqual(draw(3, 1, 3), [])
})

test('the focused plot has corner markers and a distinct border from its neighbors', () => {
  const colors = (active: boolean) => {
    const painted: string[] = []
    outline(
      {
        box(...args) {
          painted.push(args[6])
        },
      },
      { x: 1, z: 2 },
      0.33,
      active,
    )
    return painted
  }
  const neighbors = colors(false),
    active = colors(true)
  assert.equal(neighbors.length, 4)
  assert.equal(active.length, 8)
  assert.ok(active.every((c) => !neighbors.includes(c)))
})
