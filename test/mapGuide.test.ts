import assert from 'node:assert/strict'
import test from 'node:test'
import { birthCandidate, mapStage, guide } from '../src/features/genesis/mapGuide.js'
test('Vara offers a different next step for each player state', () => {
  assert.equal(mapStage(false, false, false), 'guest')
  assert.equal(mapStage(false, false, true), 'guest')
  assert.equal(mapStage(true, false, true), 'newcomer')
  assert.equal(mapStage(true, true, true), 'resident')
  for (const resident of [true, false]) assert.equal(mapStage(true, resident, false), 'readonly')
  for (const copy of Object.values(guide))
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(guide.en).sort())
})
test('birthplace suggestion picks nearby explored land, including private plains but skipping water and mountains', () => {
  const water = { x: 0, z: 0, elevation: 0 }
  const owned = { ...water, elevation: 2, owner: 'other' }
  const near = { x: 1, z: 1, elevation: 2 }
  const far = { x: -4, z: 4, elevation: 1 }
  const mountain = { x: 1, z: 0, elevation: 3 }
  assert.equal(birthCandidate([water, mountain], water), undefined)
  assert.equal(birthCandidate([water, mountain, owned], water), owned)
  assert.equal(birthCandidate([far, water, near, owned], owned), owned)
  assert.equal(birthCandidate([near, far], far), far)
})
