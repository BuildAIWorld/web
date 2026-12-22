import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeMarkers } from '../src/features/world/markers.js'

test('network labels clear the navigation and each other in both orientations', () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 720],
    [1024, 768],
  ] as const) {
    const portrait = width < height
    const markers = placeMarkers(
      {
        Vara: { x: width * 0.52, y: height * 0.62 },
        Ethereum: { x: width * 0.2, y: height * (portrait ? 0.79 : 0.41) },
        BSC: { x: width * 0.88, y: height * (portrait ? 0.23 : 0.76) },
      },
      width,
      height,
      portrait,
    )
    assert.equal(markers.length, 3)
    for (const [i, m] of markers.entries()) {
      assert.ok(m.left >= 0 && m.left + m.size <= width)
      assert.ok(m.bottom >= 100 && m.bottom < height)
      for (const n of markers.slice(0, i)) {
        assert.ok(
          m.left >= n.left + n.size ||
            m.left + m.size <= n.left ||
            Math.abs(m.bottom - n.bottom) >= 40,
        )
      }
    }
  }
})
test('offscreen anchors disappear and near-edge labels flip back into view', () => {
  const markers = placeMarkers(
    { Vara: { x: 950, y: 300 }, BSC: { x: 1030, y: 280 }, Ethereum: { x: 78, y: -1 } },
    1000,
    600,
    false,
  )
  assert.equal(markers.length, 1)
  assert.equal(markers[0]?.id, 'Vara')
  assert.equal(markers[0]?.right, false)
})

test('portrait landmarks leave room for the clock and compass', () => {
  const points = { Vara: { x: 230, y: 437 }, BSC: { x: 330, y: 198 }, Ethereum: { x: 112, y: 666 } }
  const labels = placeMarkers(points, 390, 844, true)
  assert.equal(labels.length, 3)
  for (const marker of labels) assert.ok(marker.bottom <= 746 && marker.bottom >= 146)
})
