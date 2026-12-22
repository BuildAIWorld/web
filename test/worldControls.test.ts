import { test } from 'node:test'
import assert from 'node:assert/strict'
import { worldControls } from '../src/engine/worldControls.js'

function setup() {
  const canvas = {
    style: {},
    clientWidth: 1000,
    clientHeight: 500,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }),
    setPointerCapture: () => {},
  } as unknown as HTMLCanvasElement
  let visits = 0
  const controls = worldControls(
    canvas,
    (e) => (e.clientX < 800 ? 'Vara' : 'Ethereum'),
    () => visits++,
  )
  return { canvas, controls, visits: () => visits }
}
const pointer = (clientX: number, pointerId = 1) =>
  ({ pointerId, clientX, clientY: 250, button: 0 }) as PointerEvent
test('only clicks on the open continent enter, even if a drag returns to its starting point', () => {
  const { canvas, visits } = setup()
  canvas.onpointerdown!(pointer(100))
  canvas.onpointermove!(pointer(500))
  canvas.onpointermove!(pointer(100))
  canvas.onpointerup!(pointer(100))
  canvas.onpointerdown!(pointer(900))
  canvas.onpointerup!(pointer(900))
  assert.equal(visits(), 0)
  canvas.onpointerdown!(pointer(350))
  canvas.onpointerup!(pointer(350))
  assert.equal(visits(), 1)
})
test('pinching keeps the centre stable and releasing the last finger never enters', () => {
  const { canvas, controls, visits } = setup()
  canvas.onpointerdown!(pointer(400))
  canvas.onpointerdown!(pointer(600, 2))
  canvas.onpointermove!(pointer(300))
  canvas.onpointermove!(pointer(700, 2))
  assert.equal(controls.view.zoom, 2)
  assert.ok(Math.abs(controls.view.x) < 1e-8)
  canvas.onpointerup!(pointer(700, 2))
  canvas.onpointerup!(pointer(300))
  assert.equal(visits(), 0)
})
test('wheel zoom anchors the cursor and drag distance scales with magnification', () => {
  const { canvas, controls } = setup()
  canvas.onwheel!({
    ...pointer(750),
    deltaY: -100,
    deltaMode: 0,
    preventDefault() {},
  } as unknown as WheelEvent)
  const { x, zoom } = controls.view
  assert.ok(zoom > 1)
  assert.equal(x + 0.25 / zoom, 0.25)
  canvas.onpointerdown!(pointer(750))
  canvas.onpointermove!(pointer(650))
  assert.ok(Math.abs(controls.view.x - x - 0.1 / zoom) < 1e-8)
  controls.dispose()
  assert.equal(canvas.onwheel, null)
})

test('dragging into the fog resists overtravel and returns without entering a region', () => {
  const { canvas, controls, visits } = setup()
  controls.setBounds(0.5, 0.5)
  const position = () => controls.frame(1 / 60, false).x
  canvas.onpointerdown!(pointer(900))
  canvas.onpointermove!(pointer(800))
  assert.ok(Math.abs(position() - 0.1) < 1e-8)
  canvas.onpointermove!(pointer(400))
  const first = position()
  canvas.onpointermove!(pointer(0))
  const held = position()
  assert.ok(first > 0.155 && held > first && held - first < 0.05)
  assert.equal(position(), held)
  canvas.onpointerup!(pointer(0))
  let previous = held
  for (let i = 0; i < 60; i++) {
    const current = position()
    assert.ok(current <= previous + 1e-8)
    previous = current
  }
  assert.ok(Math.abs(previous - 0.155) < 1e-8)
  assert.equal(visits(), 0)
})

test('diagonal limits also apply to cancelled gestures and reduced motion', () => {
  const { canvas, controls } = setup()
  controls.setBounds(0.35, 0.55)
  canvas.onpointerdown!(pointer(950))
  canvas.onpointermove!({ ...pointer(50), clientY: 0 } as PointerEvent)
  canvas.onpointercancel!(pointer(50))
  controls.frame(0.016, true)
  const { x, y } = controls.frame(0.016, true)
  assert.ok(Math.abs(Math.hypot(x / 0.35, y / 0.55) - 0.31) < 1e-8)
})

test('sphere rotation keeps the map position and never enters a hidden continent', () => {
  const { canvas, controls, visits } = setup()
  controls.view.x = 0.12
  controls.view.zoom = 2
  controls.toggle()
  canvas.onpointerdown!(pointer(120))
  canvas.onpointermove!(pointer(420))
  canvas.onpointerup!(pointer(420))
  assert.notEqual(controls.orbit.yaw, 0)
  canvas.onpointerdown!(pointer(120))
  canvas.onpointerup!(pointer(120))
  assert.equal(visits(), 0)
  controls.orient()
  assert.equal(controls.orbit.yaw, 0)
  controls.toggle()
  assert.deepEqual(controls.view, { x: 0.12, y: 0, zoom: 2 })
})

test('a full horizontal orbit follows each coast and can be interrupted', () => {
  const { canvas, controls } = setup()
  controls.toggle()
  const distance = (500 * 2) / (3 * 1.45)
  for (const id of ['BSC', 'Ethereum', 'Vara']) {
    canvas.onpointerdown!(pointer(600))
    canvas.onpointermove!(pointer(600 - distance))
    canvas.onpointerup!(pointer(600 - distance))
    assert.equal(controls.focus(), id)
  }
  controls.step(-1)
  controls.frame(0.02, false)
  const angle = controls.orbit.yaw
  canvas.onpointerdown!(pointer(600))
  controls.frame(1, false)
  assert.equal(controls.orbit.yaw, angle)
})

test('closed regions block all globe exits and arrows wrap in reduced motion', () => {
  const { canvas, controls } = setup()
  controls.toggle()
  for (const id of ['Ethereum', 'BSC']) {
    controls.step(-1)
    controls.frame(0.016, true)
    assert.equal(controls.focus(), id)
    controls.toggle()
    canvas.ondblclick!({} as MouseEvent)
    canvas.onwheel!({
      ...pointer(500),
      deltaY: -100,
      deltaMode: 0,
      preventDefault() {},
    } as unknown as WheelEvent)
    assert.equal(controls.view.zoom, 0.48)
  }
  controls.step(-1)
  controls.frame(0.016, true)
  assert.equal(controls.focus(), 'Vara')
  controls.toggle()
  assert.equal(controls.view.zoom, 1)
})
