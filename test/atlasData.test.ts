import { atlasSymbols } from '@myaiworld/assets/models.js'
import { genesisCopy } from '../src/features/genesis/copy.js'
import { drawRoute } from '../src/features/genesis/atlasRoute.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  atlasStride,
  pendingCells,
  surveyView,
  cell,
  residentMarkers,
  sample,
  removeVisit,
} from '../src/features/genesis/atlasData.js'

test('relief samples only revealed cells, including across the genesis seam', () => {
  const plots = new Map<number, { x: number; z: number }>()
  const origin = cell(127, 127)!
  for (let z = 123; z <= 131; z++) for (let x = 123; x <= 131; x++) plots.set(cell(x, z)!, { x, z })
  const area = sample(plots, origin)
  assert.equal(area.length, 69)
  assert.ok(area.some((t) => t.plot.x === 128 && t.plot.z === 128))
  assert.ok(area.every((t) => t.x * t.x + t.z * t.z <= 20))
  plots.delete(cell(128, 128)!)
  assert.equal(sample(plots, origin).length, 68)
  plots.delete(origin)
  assert.deepEqual(sample(plots, origin), [])
})
test('relief cannot cross a coordinate wrap or infer missing cells', () => {
  const corner = cell(-524288, 0)!
  const plots = new Map([[corner, { x: -524288, z: 0 }]])
  assert.equal(sample(plots, corner).length, 1)
  assert.equal(cell(-524289, 0), undefined)
  assert.equal(cell(524288, 0), undefined)
})

test('single and shared plots include the local resident exactly once', () => {
  const other = { x: 35, z: 0, self: false }
  const me = { x: 0, z: 0, self: true }
  assert.deepEqual(residentMarkers([other, me, { ...me, self: false }], 48), [
    { ...other, count: 1, grouped: false },
    { ...me, count: 2, grouped: false },
  ])
})

test('crowded neighbors combine without moving the local anchor or losing residents', () => {
  const me = { x: 63, z: 23, self: true }
  const other = { x: 74, z: 25, self: false }
  const far = { x: 140, z: 25, self: false }
  const points = [other, me, other, far]
  assert.deepEqual(residentMarkers(points, 11), [
    { ...me, count: 3, grouped: true },
    { ...far, count: 1, grouped: false },
  ])
  const enlarged = points.map(({ x, z, self }) => ({ x: x * 4, z: z * 4, self }))
  assert.equal(residentMarkers(enlarged, 44).length, 3)
  assert.deepEqual(residentMarkers([], 1), [])
})

test('adjacent single residents stay separate at normal scale and group at a distance', () => {
  const pair = (zoom: number) =>
    residentMarkers(
      [
        { x: 0, z: 0, self: false },
        { x: zoom, z: 0, self: false },
      ],
      zoom,
    )
  assert.equal(pair(32).length, 2)
  assert.deepEqual(pair(17), [{ x: 0, z: 0, self: false, count: 2, grouped: true }])
})

test('waypoint edits preserve ordered revisits but collapse consecutive duplicates', () => {
  const via = [7, 8, 9]
  assert.deepEqual(removeVisit(6, via, 1), [7, 9])
  assert.deepEqual(removeVisit(6, [7, 8, 7], 1), [7])
  assert.deepEqual(removeVisit(6, [7, 6, 9], 0), [9])
  assert.deepEqual(removeVisit(6, [7, 8, 7, 9], 3), [7, 8, 7])
  assert.deepEqual(via, [7, 8, 9])
})

test('draft links visits in order while the solid quote follows the supplied path', () => {
  const lines: number[] = []
  const dashes: number[][] = []
  const labels: string[] = []
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    stroke() {},
    fill() {},
    arc() {},
    roundRect() {},
    lineTo(x: number) {
      lines.push(x)
    },
    setLineDash(pattern: number[]) {
      dashes.push(pattern)
    },
    measureText() {
      return { width: 12 }
    },
    fillText(text: string) {
      labels.push(text)
    },
  } as unknown as CanvasRenderingContext2D
  const project = (x: number) => ({ x, z: 0 })
  drawRoute(context, project, 12, [0, 2, 3, 2], false, [2, 3, 2], undefined, 0)
  assert.deepEqual(lines, [0, 2, 3, 2])
  assert.deepEqual(labels, ['1·3', '2'])
  assert.deepEqual(dashes, [[7, 7], []])
  lines.length = dashes.length = 0
  drawRoute(context, project, 12, [0, 1, 2, 3, 2], true, [2, 3, 2], undefined, 0)
  assert.deepEqual(lines, [0, 1, 2, 3, 2])
  assert.deepEqual(dashes, [[]])
})

test('pending surveys are independent of frontier and exclude already public plots', () => {
  const known = new Map([[0, true]])
  assert.deepEqual([...pendingCells([1, 0, 1, 2], known)], [1, 2])
  known.set(1, true)
  assert.deepEqual([...pendingCells([1, 2], known)], [2])
  assert.deepEqual([...pendingCells([], known)], [])
})

test('survey view fits a batch across the ID seam and handles a single pending cell', () => {
  const a = cell(127, 0)!,
    b = cell(132, 0)!
  assert.equal(surveyView(new Set(), 390, 844), undefined)
  assert.deepEqual(surveyView(new Set([a]), 390, 844), { center: { x: 127.5, z: 0.5 }, zoom: 96 })
  const view = surveyView(new Set([a, b]), 390, 844)!
  assert.equal(view.center.x, 130)
  assert.ok(view.zoom * 6 < 390)
})

test('resident stride turns on the verified corner and stops at the destination', () => {
  const path = [cell(127, 0)!, cell(128, 0)!, cell(128, 1)!]
  assert.equal(atlasStride(path, -5), undefined)
  const east = atlasStride(path, 485)!
  assert.equal(east.x, 127.5)
  assert.equal(east.z, 0)
  assert.equal(east.yaw, Math.PI / 2)
  const south = atlasStride(path, 1455)!
  assert.equal(south.x, 128)
  assert.equal(south.z, 0.5)
  assert.equal(south.yaw, Math.PI)
  assert.ok(south.phase > east.phase)
  assert.equal(atlasStride(path, 1940), undefined)
  assert.equal(atlasStride([path[0]!], 0), undefined)
})

test('each atlas locale distinguishes unowned land, open sales and owner listings', () => {
  for (const copy of Object.values(genesisCopy)) {
    assert.ok(copy.legend.trim())
    assert.deepEqual(Object.keys(copy.landKey).sort(), Object.keys(atlasSymbols).sort())
    assert.equal(new Set(Object.values(copy.landKey)).size, 4)
    assert.notEqual(copy.landKey.public, copy.available)
    assert.notEqual(copy.priority, copy.available)
    assert.notEqual(copy.landKey.listed, copy.available)
  }
})
