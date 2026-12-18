import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Country } from '@myaiworld/protocol'
import { portraits, portraitFor, designFor, birthplace } from '../src/features/passport/catalog.js'
import { portraitNames, copy } from '../src/features/passport/copy.js'

test('issued portrait codes survive presentation changes and unknown codes never become cats', () => {
  assert.equal(new Set(portraits.map((p) => p.code)).size, portraits.length)
  assert.equal(portraitFor(0)?.species, 'cat')
  assert.equal(portraitFor(1)?.species, 'duck')
  assert.equal(portraitFor(2), undefined)
  assert.equal(portraitFor(3)?.species, 'rabbit')
  assert.equal(portraitFor(16)?.species, 'tabby')
  assert.equal(portraitFor(255), undefined)
  assert.ok(portraits.length >= 16)
  assert.deepEqual(Object.keys(portraitNames).sort(), Object.keys(copy).sort())
  for (const names of Object.values(portraitNames)) {
    assert.equal(new Set(Object.values(names)).size, portraits.length)
    for (const p of portraits) assert.ok(names[p.species].trim())
  }
})
test('template selection checks the network, issuer code and country together', () => {
  const aurora = { issuerCode: 0, id: 'aurora' }
  assert.equal(designFor('vara', aurora), 'aurora')
  assert.equal(designFor('vara', { issuerCode: 1, id: 'solara' }), 'solara')
  assert.equal(designFor('vara', { ...aurora, issuerCode: 1 }), undefined)
  assert.equal(designFor('ethereum', aurora), undefined)
})
test('first issue is chosen by chain time, never list order or country serial', () => {
  const nation = (issuedAt: number): Country => ({
    name: 'Aurora',
    id: 'aurora',
    issuerCode: 0,
    messageLimit: 160,
    nativeSymbol: 'TVARA',
    token: 'AUR',
    price: '10',
    treasuryShare: '8',
    operatorShare: '2',
    passport: { owner: 'test', serial: 4, name: 'P', avatar: 0, hash: 'test', bio: '', issuedAt },
  })
  const first = nation(101)
  assert.equal(birthplace([nation(201), first]), first)
  assert.equal(birthplace([first, nation(101)]), undefined)
  assert.equal(birthplace([]), undefined)
})
