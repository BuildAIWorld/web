import assert from 'node:assert/strict'
import test from 'node:test'
import { guardPageZoom } from '../src/ui/pageZoom.js'

test('global zoom guard preserves game input, scrolling, editing and cleanup', () => {
  const target = new EventTarget()
  const release = guardPageZoom(target as Window)
  const allowed = (type: string, data: object = {}) =>
    target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), data))
  let wheelEvents = 0
  target.addEventListener('wheel', () => {
    wheelEvents++
  })
  for (const modifier of ['ctrlKey', 'metaKey']) {
    for (const key of ['+', '-', '=', '0'])
      assert.equal(allowed('keydown', { [modifier]: true, key }), false)
    for (const code of ['NumpadAdd', 'NumpadSubtract', 'Numpad0', 'Digit0', 'Equal', 'Minus']) {
      assert.equal(allowed('keydown', { [modifier]: true, code }), false)
    }
    assert.equal(allowed('keydown', { [modifier]: true, key: 'v' }), true)
    assert.equal(allowed('wheel', { [modifier]: true }), false)
  }
  assert.equal(allowed('wheel'), true)
  assert.equal(wheelEvents, 3)
  assert.equal(allowed('keydown', { key: '+' }), true)
  assert.equal(allowed('keydown', { key: '=', ctrlKey: true, altKey: true }), true)
  assert.equal(allowed('touchmove', { touches: [{}] }), true)
  assert.equal(allowed('touchmove', { touches: [{}, {}] }), false)
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
    assert.equal(allowed(type), false)
  assert.equal(allowed('pointermove'), true)
  release()
  assert.equal(allowed('wheel', { ctrlKey: true }), true)
  assert.equal(allowed('keydown', { metaKey: true, key: '+' }), true)
})
