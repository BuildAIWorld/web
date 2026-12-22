import assert from 'node:assert/strict'
import test from 'node:test'
import { cancelRipple, ripple } from '../src/ui/ripple.js'

function setup() {
  let size = '',
    frames: Keyframe[] = [],
    duration = 0,
    active = false,
    cancelled = 0
  const layer = {
    getBoundingClientRect: () => ({ left: 100, top: 70, width: 80, height: 60 }),
    style: {
      setProperty: (name: string, value: string) => {
        assert.equal(name, '--wave-size')
        size = value
      },
    },
    firstElementChild: {
      animate: (data: Keyframe[], options: KeyframeAnimationOptions) => {
        frames = data
        duration = Number(options.duration)
        active = true
      },
      getAnimations: () =>
        active
          ? [
              {
                cancel() {
                  cancelled++
                  active = false
                },
              },
            ]
          : [],
    },
  } as unknown as HTMLElement
  return {
    layer,
    read: () => ({
      size,
      duration,
      origin: frames[0]?.transform,
      end: frames.at(-1)?.opacity,
      active,
      cancelled,
    }),
  }
}

test('keyboard ripple starts at centre and covers the farthest corner', () => {
  const { layer, read } = setup()
  ripple(layer)
  assert.deepEqual(read(), {
    size: '100px',
    duration: 650,
    origin: 'translate(-10px, -20px) scale(0)',
    end: 0,
    active: true,
    cancelled: 0,
  })
})

test('pointer position is relative to the clip and repeated presses replace the old wave', () => {
  const { layer, read } = setup()
  ripple(layer, { clientX: 100, clientY: 70 })
  assert.equal(read().size, '200px')
  assert.equal(read().origin, 'translate(-100px, -100px) scale(0)')
  ripple(layer, { clientX: 180, clientY: 130 })
  assert.equal(read().origin, 'translate(-20px, -40px) scale(0)')
  assert.equal(read().cancelled, 1)
  cancelRipple(layer)
  assert.equal(read().active, false)
  assert.equal(read().cancelled, 2)
})

test('a missing animation API or a hidden layer does not block native controls', () => {
  const { layer, read } = setup()
  layer.getBoundingClientRect = () => ({ width: 0, height: 0 }) as DOMRect
  ripple(layer)
  assert.equal(read().active, false)
  ripple({
    getBoundingClientRect: () => ({ width: 24, height: 24 }),
    firstElementChild: {},
  } as unknown as HTMLElement)
  cancelRipple(null)
})
