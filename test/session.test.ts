import test from 'node:test'
import assert from 'node:assert/strict'
import {
  previousWallet,
  sameSession,
  walletPhase,
  walletName,
} from '../src/features/auth/session.js'

test('session and extension are independent including refresh, account selection and expiry', () => {
  assert.equal(walletPhase(true, false, false, false, false), 'checking')
  assert.equal(walletPhase(false, false, false, false, false), 'guest')
  assert.equal(walletPhase(false, false, true, false, false), 'select')
  assert.equal(walletPhase(false, false, true, true, false), 'unsigned')
  assert.equal(walletPhase(false, true, false, false, false), 'readonly')
  assert.equal(walletPhase(false, true, true, true, false), 'ready')
  assert.equal(walletPhase(false, false, false, false, true), 'expired')
  assert.equal(walletName('subwallet-js'), 'SubWallet')
})
test('automatic reconnect requires an exact live session and its provider', () => {
  const session = { address: 'alice', genesis: 'dev', expiresAt: 500 }
  const hint = JSON.stringify({ ...session, provider: 'subwallet-js' })
  const names = ['subwallet-js']
  assert.equal(previousWallet(hint, session, names, 499), names[0])
  assert.equal(previousWallet(hint, session, [], 499), undefined)
  assert.equal(previousWallet(hint, session, names, 500), undefined)
  assert.equal(previousWallet('{', session, names, 10), undefined)
  assert.equal(sameSession(session, null, 0), false)
  for (const patch of [{ address: 'bob' }, { genesis: 'other' }, { expiresAt: 999 }]) {
    assert.equal(previousWallet(hint, { ...session, ...patch }, names, 10), undefined)
  }
})
