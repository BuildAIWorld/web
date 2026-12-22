import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { BalanceDisplay } from '../src/features/auth/BalanceDisplay.js'
import { AccountPicker, SigningStatus, WalletList } from '../src/features/auth/WalletChoices.js'
import { messages } from '../src/i18n/index.js'
import { PendingAction } from '../src/ui/feedback.js'
import { Dialog } from '../src/ui/dialog.js'
import { MapTray } from '../src/ui/layout.js'

test('wallet states keep full addresses and native copy buttons distinct from account selection', () => {
  const accounts = ['a', 'b'].map((id) => ({ name: 'Island', address: id.repeat(64) }))
  const picker = render(
    h(AccountPicker, {
      accounts,
      locale: 'en',
      busy: false,
      select: () => {},
      current: accounts[1]!.address,
    }),
  )
  assert.equal(picker.match(/<button /g)?.length, 4)
  assert.match(picker, /aria-current="true"/)
  for (const a of accounts) assert.ok(picker.includes(a.address))
  assert.ok(
    render(
      h(AccountPicker, { accounts: [], locale: 'en', busy: false, select: () => {} }),
    ).includes(messages.en.noAccounts),
  )
  assert.ok(
    render(h(WalletList, { names: [], busy: false, locale: 'en', choose: () => {} })).includes(
      messages.en.noWallet,
    ),
  )
})
test('balance preserves precision and distinguishes pending, unavailable and zero', () => {
  const display = (amount?: string | null) =>
    render(h(BalanceDisplay, { amount, symbol: 'VARA', locale: 'en', onRetry: () => {} }))
  assert.match(display('9007199254740993.000001'), /9,007,199,254,740,993.*\.000001/)
  assert.match(display('0'), />0</)
  assert.match(display(), /…/)
  assert.match(display(null), /Refresh|refresh/)
})
test('waiting is disabled and failed signing is announced', () => {
  assert.match(render(h(PendingAction, { pending: true })), /disabled=""/)
  assert.match(render(h(SigningStatus, { tone: 'error', children: 'Denied' })), /role="alert"/)
  assert.match(render(h(SigningStatus, { tone: 'success', children: 'Done' })), /role="status"/)
})
test('sheet uses native modal lifecycle while tray leaves map accessible', () => {
  assert.match(render(h(Dialog, { open: false, onRequestClose: () => {} })), /^<dialog/)
  const tray = render(h(MapTray, { 'aria-label': 'Plot', detail: 'More' }))
  assert.match(tray, /aria-expanded="false"/)
  assert.doesNotMatch(tray, /dialog|inert/)
})
