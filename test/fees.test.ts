import assert from 'node:assert/strict'
import test from 'node:test'
import { feeAmount, feeSplit } from '../src/features/genesis/fees.js'
import { genesisCopy } from '../src/features/genesis/copy.js'
import { ceremony } from '../src/features/genesis/ceremonyCopy.js'
import type { Locale } from '../src/i18n/index.js'

test('burn and treasury shares preserve atomic units and quoted escrow', () => {
  assert.equal(
    feeSplit('en', { birthBurnBps: 3333 }, 'birth', '999999.000000000001'),
    'Burn lock 33.33%: 333299.6667 · Treasury 66.67%: 666699.333300000001 TVARA',
  )
  assert.equal(
    feeSplit('en', undefined, 'transfer', '1.234567890123', '0.2'),
    'Burn lock: 0.2 · Treasury: 1.034567890123 TVARA',
  )
})

test('fare, sale and successful survey use independent rules in every locale', () => {
  const rules = { travelBurnBps: 0, buyBurnBps: 10000, exploreBurnBps: 1250 }
  for (const locale of Object.keys(genesisCopy) as Locale[]) {
    const { sink, project } = ceremony[locale]
    assert.equal(
      feeSplit(locale, rules, 'travel', '0.000007'),
      `${sink} 0%: 0 · ${project} 100%: 0.000007 TVARA`,
    )
    assert.equal(feeSplit(locale, rules, 'buy', '3'), `${sink} 100%: 3 · ${project} 0%: 0 TVARA`)
    assert.equal(
      feeSplit(locale, rules, 'explore', '0.08'),
      `${sink} 12.5%: 0.01 · ${project} 87.5%: 0.07 TVARA`,
    )
  }
})

test('unavailable totals and splits are not zero, fixed shares or estimated history', () => {
  for (const locale of Object.keys(genesisCopy) as Locale[]) {
    const { unavailable } = genesisCopy[locale]
    assert.equal(feeAmount(locale, undefined), unavailable)
    assert.equal(feeAmount(locale, '0'), '0 TVARA')
    for (const rate of [undefined, -1, 10001, 0.5]) {
      const split = feeSplit(locale, { birthBurnBps: rate }, 'birth', '1')
      assert.ok(split.includes(unavailable))
      assert.doesNotMatch(split, /%|TVARA|undefined/)
    }
  }
})
