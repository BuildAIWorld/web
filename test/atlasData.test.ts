import type { GenesisSnapshot } from '@myaiworld/vara/game'
import { atlasSymbols } from '@myaiworld/assets/models.js'
import { genesisCopy } from '../src/features/genesis/copy.js'
import { drawRoute } from '../src/features/genesis/atlasRoute.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  atlasFit,
  atlasPoll,
  atlasWindow,
  elasticZoom,
  exploredExtent,
  loadAtlasWindow,
  settleCamera,
  atlasStride,
  pendingCells,
  surveyView,
  cell,
  originRing,
  residentMarkers,
  traceExploration,
  sample,
  removeVisit,
} from '../src/features/genesis/atlasData.js'

test('survey recovery waits for a new complete window and coalesces refreshes', async () => {
  const reads: ((result: 'updated' | 'stale') => void)[] = []
  const queue = atlasPoll(() => new Promise((resolve) => reads.push(resolve)))
  const running = queue.poll()
  const refresh = queue.refresh()
  assert.equal(queue.refresh(), refresh)
  void queue.poll()
  assert.equal(reads.length, 1)
  reads[0]!('updated')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(reads.length, 2)
  void queue.poll()
  reads[1]!('stale')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(reads.length, 3)
  reads[2]!('updated')
  assert.equal(await refresh, true)
  await running
  queue.stop()
})

test('failed reads allow a manual retry and an old session cannot publish recovery', async () => {
  let count = 0
  const queue = atlasPoll(async () => {
    if (++count === 1) throw Error('RPC')
    return 'updated'
  })
  assert.equal(await queue.refresh(), false)
  assert.equal(count, 1)
  assert.equal(await queue.refresh(), true)
  const late = queue.refresh()
  queue.stop()
  assert.equal(await late, false)
  assert.equal(await queue.refresh(), false)
  assert.equal(count, 3)
})

function outline(points: { x: number; z: number }[], bounds: GenesisSnapshot['viewport']) {
  const loaded = new Map(points.map((p) => [cell(p.x, p.z)!, p]))
  const lines: string[] = []
  let start = ''
  const path = {
    moveTo(x: number, z: number) { start = x + ',' + z },
    lineTo(x: number, z: number) { lines.push(start + ' ' + x + ',' + z) },
  }
  for (const p of points) traceExploration(path, bounds, loaded, p)
  return lines.sort()
}

test('the glowing rim follows revealed cells across storage seams, including negative coordinates', () => {
  const bounds = { minX: -130, maxX: 126, minZ: -2, maxZ: 2 }
  const corridor = Array.from({ length: 131 }, (_, i) => ({ x: i - 65, z: 0 }))
  const lines = outline(corridor, bounds)
  assert.equal(lines.length, 2 * corridor.length + 2)
  assert.deepEqual(lines.filter((s) => s.endsWith(',1') && s.includes(',0 ')), ['-65,0 -65,1', '66,0 66,1'])
  assert.deepEqual(outline(corridor.reverse(), bounds), lines)
  const patch = [-1, 0, 1].flatMap(x => [-1, 0, 1].map(z => ({ x, z })))
  assert.equal(outline(patch, bounds).length, 12)
  assert.equal(outline(patch.filter(p => p.x || p.z), bounds).length, 16)
})

test('unread neighbors and world limits do not produce exploration edges', () => {
  const a = { x: 0, z: 0 }
  const window = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }
  assert.deepEqual(outline([a], window), [])
  assert.deepEqual(outline([a], { ...window, minX: -1 }), ['0,0 0,1'])
  assert.deepEqual(outline([a], { ...window, minX: 1, maxX: 2 }), [])
  assert.deepEqual(outline([{ x: -524288, z: 0 }], { ...window, minX: -524289, maxX: -524288 }), [])
  assert.deepEqual(outline([a, { x: -1, z: 0 }], { ...window, minX: -1 }), [])
})

test('overview rings leave all nine plots and their corners clear before switching to detail', () => {
  for (const zoom of [0.45, 1.5, 2.57, 6, 8.99]) {
    const { radius, label } = originRing(zoom)
    assert.ok(radius > Math.hypot(1.5 * zoom, 1.5 * zoom) + 1.5)
    assert.ok(label >= radius + 12)
  }
})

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

function worldFrame(centers: number[], revealed: number, plots: { x: number; z: number }[]) {
  return { centers, revealed, plots } as unknown as GenesisSnapshot
}

test('an overview fits nine signed rings across four regions without using the SDK window as an edge', () => {
  const axis = [-85, 0, 85]
  const centers = axis.flatMap((x) => axis.map((z) => cell(x, z)!))
  const extent = exploredExtent(worldFrame(centers, 81, [{ x: -85, z: -85 }]))
  assert.deepEqual(extent, { minX: -86, maxX: 86, minZ: -86, maxZ: 86, count: 81, complete: true })
  for (const [w, h] of [[1280, 800], [390, 844], [680, 390], [320, 568]] as const) {
    const fit = atlasFit(extent, w, h)
    const frame = atlasWindow(extent, fit.x, fit.z, Math.max(w, h) / fit.zoom)
    assert.deepEqual(frame, { x: 0, z: 0, radius: 90 })
    const zoom = elasticZoom(fit.zoom / 4, fit.zoom, false)
    assert.ok(zoom >= fit.zoom * 0.9 && zoom < fit.zoom)
    assert.equal(elasticZoom(0, fit.zoom, true), fit.zoom)
    assert.deepEqual(settleCamera(extent, w, h, { x: 220, z: -330, zoom }), fit)
  }
})

test('a resident can zoom out from a partial first frame before the overview arrives', () => {
  const axis = [-85, 0, 85]
  const centers = axis.flatMap((z) => axis.map((x) => cell(x, z)!))
  const partial = exploredExtent(worldFrame(centers, 141, [{ x: -1, z: 82 }]))
  assert.equal(partial.complete, false)
  for (const [w, h] of [[1421, 791], [390, 844], [568, 320], [320, 568]] as const) {
    const fit = atlasFit(partial, w, h)
    const oldFloor = Math.min(w, h) / 1048576
    const lost = { x: 52000, z: -51000, zoom: oldFloor }
    assert.deepEqual(settleCamera(partial, w, h, lost), fit)
    for (const reduced of [false, true]) {
      let zoom = 72
      for (let i = 0; i < 12; i++) {
        zoom = elasticZoom(zoom * Math.exp(-1500 * 0.008), fit.zoom, reduced)
        assert.ok(zoom >= (reduced ? 1 : 0.9) * fit.zoom)
      }
      const target = settleCamera(partial, w, h, { x: -0.5, z: 82.5, zoom })
      assert.deepEqual(target, fit)
      const span = Math.max(w, h) / target.zoom
      assert.deepEqual(atlasWindow(partial, target.x, target.z, span, true), { x: 0, z: 0, radius: 128 })
    }
  }
  const wider = exploredExtent(worldFrame(centers, 142, [{ x: -1, z: 97 }]), partial)
  assert.ok(atlasFit(wider, 1421, 791).zoom < atlasFit(partial, 1421, 791).zoom)
})

test('an expanding world fits its new edge without shrinking to a later partial view', () => {
  const centers = [cell(0, 0)!]
  const first = exploredExtent(worldFrame(centers, 9, []))
  assert.equal(first.minX, -1)
  assert.equal(first.maxX, 1)
  const ring = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => ({ x, z })))
  const corridor = Array.from({ length: 100 }, (_, i) => ({ x: -i - 2, z: 0 }))
  const full = exploredExtent(worldFrame(centers, 109, [...ring, ...corridor]), first)
  assert.ok(atlasFit(full, 1280, 800).zoom < atlasFit(first, 1280, 800).zoom)
  assert.deepEqual(exploredExtent(worldFrame(centers, 109, ring), full), full)
  const partial = exploredExtent(worldFrame(centers, 110, ring), full)
  assert.equal(partial.complete, false)
  assert.equal(partial.minX, -101)
  const far = { x: -1025, z: 0, zoom: 12 }
  assert.deepEqual(settleCamera(partial, 1280, 800, far), far)
  assert.deepEqual(settleCamera(partial, 1280, 800, { ...far, zoom: 3 }), atlasFit(partial, 1280, 800))
  assert.equal(atlasWindow(partial, far.x, far.z, 512).x, far.x)
  assert.deepEqual(exploredExtent(worldFrame(centers, 9, []), full), first)
})

test('distant windows load in order and stale requests cannot overwrite the active snapshot', async () => {
  const prev = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }
  const steps: (number | undefined)[] = []
  const frames: number[] = []
  let current = true
  const request = (x: number, staleAt?: number) =>
    loadAtlasWindow(
      { x, z: 0, radius: 64 },
      prev,
      async (step) => {
        steps.push(step?.radius)
        if (staleAt === step?.radius) current = false
        return worldFrame([], step!.radius, [])
      },
      () => current,
      (s) => frames.push(s.revealed),
    )
  await request(-1025)
  await request(-1)
  assert.deepEqual(steps, [8, 64, 64])
  assert.deepEqual(frames, steps)
  await request(1025, 8)
  current = true
  await request(1025, 64)
  assert.deepEqual(steps.slice(3), [8, 8, 64])
  assert.deepEqual(frames.slice(3), [8])
})
