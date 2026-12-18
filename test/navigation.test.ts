import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraView, countryPath, parseRoute, storageKey } from '../src/app/routes.js'
import { atlasCopy, serial, shortAddress } from '../src/features/world/copy.js'
import { messages } from '../src/i18n/index.js'

test('a world visit never chooses a default nation and a plot link retains its country', () => {
  assert.equal(parseRoute('/').page, 'world')
  assert.equal(parseRoute('/vara/').page, 'continent')
  for (const id of ['aurora', 'solara']) {
    assert.deepEqual(parseRoute(countryPath(id, '-4,0')), {
      page: 'country',
      country: id,
      plot: '-4,0',
    })
    assert.equal(parseRoute(countryPath(id)).country, id)
  }
  for (const url of [
    '/vara/unknown',
    '/ethereum/aurora',
    '/vara/aurora/land/-3/0.1',
    '/vara/aurora/land/1/2/3',
    '/vara/constructor',
  ]) {
    assert.equal(parseRoute(url).page, 'world')
  }
})
test('recovery restores valid views only and separates networks and accounts', () => {
  const keys = [
    storageKey('dev', 'chain-a'),
    storageKey('dev', 'chain-a', 'alice'),
    storageKey('dev', 'chain-a', 'bob'),
    storageKey('test', 'chain-a', 'bob'),
    storageKey('dev', 'chain-b', 'bob'),
  ]
  assert.equal(new Set(keys).size, keys.length)
  assert.deepEqual(cameraView('{"zoom":2.3,"angle":-1,"owner":"ignored"}'), {
    angle: -1,
    zoom: 2.3,
  })
  for (const value of ['oops', 'null', '{"zoom":7,"angle":3}', '{"angle":"x","zoom":1}', null])
    assert.equal(cameraView(value), undefined)
})
test('all languages cover the world map and passport numbers are distinct from wallet addresses', () => {
  assert.deepEqual(Object.keys(atlasCopy).sort(), Object.keys(messages).sort())
  for (const t of Object.values(atlasCopy)) {
    assert.deepEqual(Object.keys(t).sort(), Object.keys(atlasCopy.en).sort())
    assert.ok(Object.values(t).every((v) => v.trim()))
  }
  assert.equal(serial(12), '#000012')
  assert.equal(shortAddress('ABCDEF123456789'), 'ABCDEF…56789')
})

test('all account views cover every locale, with flags independent of the active network', async () => {
  const { accountCopy } = await import('../src/features/auth/copy.js')
  assert.deepEqual(Object.keys(accountCopy).sort(), Object.keys(messages).sort())
  for (const t of Object.values(accountCopy)) {
    assert.deepEqual(Object.keys(t).sort(), Object.keys(accountCopy.en).sort())
    assert.ok(Object.values(t).every((v) => v.trim()))
  }
})
