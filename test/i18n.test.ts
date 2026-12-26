import assert from 'node:assert/strict'
import test from 'node:test'
import { messages, names, preference, resolveLocale } from '../src/i18n/index.js'

test('uses the first supported browser preference, otherwise English', () => {
  assert.equal(resolveLocale('auto', ['fr-FR', 'ja-JP', 'en-US']), 'ja')
  assert.equal(resolveLocale('auto', ['bad tag', 'ko_KR', 'zh']), 'ko')
  assert.equal(resolveLocale('auto', ['en-GB', 'zh-TW']), 'en')
  assert.equal(resolveLocale('auto', ['de', 'es-MX']), 'en')
  assert.equal(resolveLocale('auto', []), 'en')
})

test('Chinese script takes precedence over region', () => {
  for (const tag of ['zh-Hant', 'zh-Hant-CN', 'zh-HK', 'zh-TW', 'zh-MO']) {
    assert.equal(resolveLocale('auto', [tag]), 'zh-Hant', tag)
  }
  for (const tag of ['zh', 'zh-Hans-HK', 'zh-CN', 'zh-SG']) {
    assert.equal(resolveLocale('auto', [tag]), 'zh-Hans', tag)
  }
})

test('only a supported manual selection overrides browser preferences', () => {
  assert.equal(resolveLocale(preference('zh-Hant'), ['en']), 'zh-Hant')
  for (const stored of [null, 'auto', 'toString', 'fr']) {
    assert.equal(resolveLocale(preference(stored), ['ko-KR']), 'ko')
  }
})

test('all language options retain the sandbox identifiers and amounts', () => {
  assert.deepEqual(Object.keys(names).sort(), Object.keys(messages).sort())
  for (const t of Object.values(messages)) {
    const rules = t.rules('Aurora', 'AUR', 'VARA')
    for (const id of ['Aurora', 'AUR', 'VARA']) assert.ok(rules.includes(id))
    assert.match(t.refund('3 VARA'), /3 VARA/)
    assert.match(t.selected(12), /12/)
  }
  assert.equal(messages.en.selected(1), '1 plot selected')
  assert.equal(messages.en.selected(2), '2 plots selected')
})

test('every supported language covers passport disclosure, fees, errors and confirmation', async () => {
  const { copy } = await import('../src/features/passport/copy.js')
  assert.deepEqual(Object.keys(copy).sort(), Object.keys(messages).sort())
  for (const text of Object.values(copy)) {
    assert.deepEqual(Object.keys(text).sort(), Object.keys(copy.en).sort())
    for (const value of Object.values(text)) assert(value.trim().length > 0)
  }
})

test('all locales include live exploration and settlement text', async () => {
  const { landCopy } = await import('../src/features/land/copy.js')
  assert.deepEqual(Object.keys(landCopy).sort(), Object.keys(messages).sort())
  for (const text of Object.values(landCopy)) {
    assert.deepEqual(Object.keys(text).sort(), Object.keys(landCopy.en).sort())
    assert(Object.values(text).every((value) => value.trim()))
  }
})

test('resident stake confirmation preserves the quoted precision and duration in every language', async () => {
  const { serviceCopy } = await import('../src/features/genesis/serviceCopy.js')
  for (const text of Object.values(serviceCopy)) {
    const label = text.lock('2.345678901234', 47)
    assert.match(label, /2\.345678901234 TVARA/)
    assert.match(label, /47/)
  }
})
