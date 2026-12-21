import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Geometry } from '../src/engine/geometry.js'
import { villages } from '../../assets/system/buildings/settlement.js'
import { ridge, crater } from '../../assets/system/terrain/peaks.js'
import { landscape } from '../../assets/system/terrain/parcel.js'
import { coast } from '../../assets/system/terrain/atlas.js'
import { deposit } from '../../assets/system/resources/parcel.js'

import { drawStructure } from '../src/engine/structure.js'
import { terrain } from '../../assets/system/scenes/continents.js'
import { landmark, ocean } from '../../assets/system/scenes/archipelago.js'
import { landscape as island } from '../../assets/system/scenes/island.js'
import { sail } from '../../assets/system/vehicles/sail.js'
import { model } from '../../assets/system/terrain/relief.js'
import { parcel } from '../../assets/system/terrain/expedition.js'
import { terrain as color, plainDetails } from '../../assets/system/terrain/appearance.js'

function assertMesh(g: Geometry) {
  const count = g.positions.length / 3
  assert.ok(count > 0 && Number.isInteger(count))
  assert.equal(g.colors.length, 4 * count)
  assert.ok(g.positions.every(Number.isFinite) && g.colors.every(Number.isFinite))
  assert.ok(g.indices.length > 0 && g.indices.length % 3 === 0)
  assert.ok(g.indices.every((i) => Number.isInteger(i) && i >= 0 && i < count))
}

test('public model shapes render through the geometry adapter without a scene', () => {
  const g = new Geometry()
  const p = { x: 0, z: 0, dx: 0, dz: 0, prepared: false, joined: false, elevation: 3 }
  for (const shape of [
    () => villages(g),
    () => ridge(g, crater.x, crater.z, crater.y, false, false),
    () => landscape(g, p, [p]),
    ...(['wood', 'ore'] as const).map((kind) => () => deposit(g, { x: 1, z: 1, slot: 1, kind }, p)),
  ]) {
    const before = g.positions.length
    shape()
    assert.ok(g.positions.length > before)
  }
  assertMesh(g)
  for (const shore of Object.values(coast))
    assert.ok(shore.length > 3 && shore.flat().every(Number.isFinite))
})

test('navigation models draw into a fresh geometry adapter without Babylon scenes', () => {
  for (const id of ['Vara', 'BSC', 'Ethereum'] as const)
    assertMesh(terrain(new Geometry(), id, drawStructure))
  for (const id of ['aurora', 'solara', 'bsc', 'ethereum'])
    assertMesh(landmark(new Geometry(), id, drawStructure))
  assertMesh(ocean(new Geometry()))
  assertMesh(sail(new Geometry()))
})

test('island heights for picking follow the revealed plots and ignore missing cells', () => {
  const plots = [
    { x: 0, z: 0, elevation: 0, private: false },
    { x: 1, z: 0, elevation: 3, private: true },
  ]
  const g = new Geometry()
  const heights = island(g, { region: 'wilderness', explored: plots, plots }, drawStructure)
  assertMesh(g)
  assert.deepEqual(
    [...heights],
    [
      ['0,0', 0.015],
      ['1,0', 0.5],
    ],
  )
})

test('close up resource slots are stable across visits and render different trees and ore', () => {
  const p = { x: 4, z: 9, dx: 0, dz: 0, elevation: 1, prepared: false, joined: true }
  function draw(kind: 'wood' | 'ore', slot: number) {
    const g = new Geometry()
    deposit(g, { x: 1, z: 1, slot, kind }, p)
    assertMesh(g)
    return g.positions
  }
  assert.deepEqual(draw('wood', 2), draw('wood', 2))
  assert.notDeepEqual(draw('wood', 2), draw('ore', 2))
  assert.notDeepEqual(draw('wood', 2), draw('wood', 3))
})

test('relief and explorer previews support mixed resources, sea, prepared land and peaks', () => {
  const plot = { x: 0, z: 0, id: 9, wood: 15, ore: 2, elevation: 1, prepared: false }
  const plots = [
    plot,
    { ...plot, elevation: -1 },
    { ...plot, elevation: 4 },
    { ...plot, prepared: true },
  ]
  const details = plainDetails(plot)
  assert.equal(details.trees.length, 3)
  assert.equal(details.rocks.length, 2)
  assert.equal(new Set(plots.map(color)).size, 4)
  const tiles = plots.map((p, x) => ({ x, z: 0, plot: { ...p, x } }))
  assertMesh(model(new Geometry(), tiles))
  for (const { x, plot: p } of tiles) {
    const g = new Geometry()
    parcel(
      g,
      x,
      0,
      Math.max(0, p.elevation) * 0.17,
      x,
      p.id,
      false,
      p.wood,
      p.ore,
      true,
      true,
      p.prepared,
    )
    assertMesh(g)
  }
})
