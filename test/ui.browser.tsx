import { MapTray, ActionBar, MapToolbar } from '../src/ui/layout'
import { Field, AmountField, SegmentedControl } from '../src/ui/fields'
import { Button, OptionButton, Panel, Text } from '../src/ui/controls'
import { Disclosure, StatusBadge, KeyValueList } from '../src/ui/display'
import { PendingAction, CopyButton } from '../src/ui/feedback'
import { BalanceDisplay } from '../src/features/auth/BalanceDisplay'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Dialog, Sheet, DialogBody } from '../src/ui/dialog'
import { ResidentTransfer } from '../src/features/genesis/ResidentTransfer'
import '../src/features/genesis/resident.css'
import { WalletPanel } from '../src/features/auth/WalletPanel'
import { messages, type Locale } from '../src/i18n'
import '../src/ui/style.css'
import '../src/features/auth/account.css'
import { createRef, useEffect, useState, type ComponentProps } from 'react'
import { WalletButton } from '../src/features/auth/WalletButton'
import { WalletSheet } from '../src/features/auth/WalletSheet'
import { OriginDialog } from '../src/features/genesis/OriginDialog'
import { WorldStatus } from '../src/ui/WorldStatus'
import { BirthArrival } from '../src/features/genesis/Birth'
import { LandVisit } from '../src/features/genesis/LandVisit'
import { parseRoute } from '../src/app/routes'
import { formatVara, plotGrid, worldId } from '@myaiworld/vara/game'
import { PurchaseQuote, PurchaseReceipt } from '../src/features/genesis/PurchaseQuote'
import { Capacity } from '../src/features/genesis/Capacity'
import { Wilderness } from '../src/features/genesis/Wilderness'
import { genesisCopy } from '../src/features/genesis/copy'
import '../src/features/genesis/ceremony.css'
import { ResidentPanel } from '../src/features/genesis/ResidentPanel'

const root = createRoot(document.getElementById('root')!)
const accounts = ['A', 'B'].map((x) => ({ name: 'Island', address: x.repeat(64) }))
const output = document.createElement('output')
document.body.prepend(output)
let selected = '',
  requests = 0,
  closed = 0
function show(locale: Locale, phase: string, open = true) {
  const state = {
    names: phase === 'empty' ? [] : ['polkadot-js', 'talisman'],
    connection: ['select', 'unsigned', 'pending', 'rejected'].includes(phase)
      ? { accounts }
      : undefined,
    provider: 'talisman',
    account: ['unsigned', 'pending', 'rejected'].includes(phase) ? accounts[1] : undefined,
    error:
      phase === 'rejected'
        ? 'signError'
        : phase === 'denied'
          ? 'denied'
          : phase === 'none'
            ? 'noAccounts'
            : undefined,
    phase,
    busy: phase === 'pending',
    select: (a: (typeof accounts)[number]) => {
      selected = a.address
    },
    choose: () => requests++,
    login: () => requests++,
    clear: () => {},
  } as unknown as ComponentProps<typeof WalletPanel>['state']
  const close = () => {
    closed++
    show(locale, phase, false)
  }
  flushSync(() =>
    root.render(
      <>
        <button id="trigger" onClick={() => show(locale, phase)}>
          Open
        </button>
        <Sheet
          open={open}
          dismissOutside
          onRequestClose={close}
          className="ui-ocean wallet-dialog"
          aria-labelledby="dialog-title"
          closeLabel={messages[locale].close}
        >
          <DialogBody>
            <WalletPanel state={state} locale={locale} online close={close} />
          </DialogBody>
        </Sheet>
      </>,
    ),
  )
}
const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
let checks = 0
function verify(ok: boolean, name: string) {
  if (!ok) throw Error(name)
  checks++
}
// Emulate reduced motion for the fixture only, restoring both JS and CSS before layout checks.
function reducedMotion() {
  const match = window.matchMedia
  const media: Array<[MediaList, string]> = []
  try {
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (
          !(rule instanceof CSSMediaRule) ||
          !rule.conditionText.includes('prefers-reduced-motion')
        )
          continue
        const query = rule.media.mediaText
        media.push([rule.media, query])
        rule.media.mediaText = query.includes('no-preference') ? 'not all' : 'all'
      }
    }
    window.matchMedia = (query) =>
      match.call(window, query.includes('prefers-reduced-motion: reduce') ? 'all' : query)
    flushSync(() =>
      root.render(
        <Sheet open onRequestClose={() => {}} aria-label="Motion">
          <Button type="button" variant="primary">
            Go
          </Button>
        </Sheet>,
      ),
    )
    get('button').click()
    verify(
      media.length > 0 && getComputedStyle(get('dialog')).animationName === 'none',
      'dialog motion',
    )
    verify(getComputedStyle(get('button')).transitionDuration === '0s', 'button motion')
    verify(!get('.ui-wave span').getAnimations().length, 'ripple motion')
    drawConnection('en', 'waiting')
    verify(getComputedStyle(get('.world-signal svg')).animationName === 'none', 'connection motion')
  } finally {
    for (const [mediaList, query] of media) mediaList.mediaText = query
    window.matchMedia = match
  }
}

function contrastFocus(input: HTMLInputElement) {
  const rule = Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .find(
      (r): r is CSSMediaRule =>
        r instanceof CSSMediaRule && r.conditionText.includes('forced-colors'),
    )
  if (!rule) throw Error('missing high contrast styles')
  const query = rule.media.mediaText
  const sample = document.createElement('span')
  sample.style.color = 'Highlight'
  document.body.append(sample)
  try {
    rule.media.mediaText = 'all'
    verify(
      getComputedStyle(input).outlineColor === getComputedStyle(sample).color,
      'high contrast focus',
    )
  } finally {
    rule.media.mediaText = query
    sample.remove()
  }
}

function backdrop(endInside = false) {
  const dialog = get('dialog')
  const start = { bubbles: true, clientX: -1, clientY: -1 }
  dialog.dispatchEvent(new PointerEvent('pointerdown', start))
  const rect = dialog.getBoundingClientRect()
  dialog.dispatchEvent(
    new MouseEvent(
      'click',
      endInside ? { bubbles: true, clientX: rect.left + 2, clientY: rect.top + 2 } : start,
    ),
  )
}

async function verifyControls() {
  reducedMotion()
  for (const tone of ['primary', 'owned', 'warn', 'danger'] as const) {
    flushSync(() =>
      root.render(
        <Panel tone={tone}>
          <Text>Title</Text>
          <Button variant="primary">Action</Button>
          <PendingAction pending tone="danger">
            Wait
          </PendingAction>
        </Panel>,
      ),
    )
    const palette = getComputedStyle(get('.ui-panel'))
    get('.ui-primary').focus()
    const action = getComputedStyle(get('.ui-primary'))
    verify(action.textDecorationLine === 'none', tone + ' focused button without underline')
    verify(
      getComputedStyle(get('[aria-busy=true]')).textDecorationLine === 'none',
      tone + ' busy button',
    )
    verify(palette.backgroundImage !== 'none', tone + ' surface')
    verify(
      action.getPropertyValue('--tone-fill') === palette.getPropertyValue('--tone-fill'),
      tone + ' inherits',
    )
    verify(getComputedStyle(get('.ui-text')).color !== palette.color, tone + ' emphasis')
    verify(get('[aria-busy=true]').dataset.tone === 'danger', tone + ' override')
  }
  let sent = 0,
    clicks = 0
  const value = '90071992547409931234'
  flushSync(() =>
    root.render(
      <>
        <MapToolbar aria-label="Map">
          <button onClick={() => clicks++}>+</button>
        </MapToolbar>
        <MapTray className="tray" aria-label="Plot" detail={<StatusBadge ready>Ready</StatusBadge>}>
          <ActionBar>
            <button>Review</button>
          </ActionBar>
        </MapTray>
      </>,
    ),
  )
  flushSync(() => get('.tray-toggle').click())
  verify(!get('.tray-detail').hidden, 'expand tray')
  get('nav button').click()
  verify(clicks === 1 && !document.querySelector(':modal'), 'map stays active')
  for (const locale of Object.keys(messages) as Locale[]) {
    const t = messages[locale]
    const before = sent
    flushSync(() =>
      root.render(
        <Sheet open aria-label="Form" onRequestClose={() => {}}>
          <DialogBody>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                sent++
              }}
            >
              <Field label={t.network} error={t.offline}>
                <AmountField value={value} readOnly />
              </Field>
              <SegmentedControl label={t.controls} className="actions">
                <OptionButton type="button" inline aria-pressed>
                  {t.back}
                </OptionButton>
                <OptionButton type="button" inline aria-pressed={false}>
                  {t.close}
                </OptionButton>
              </SegmentedControl>
              <Disclosure>
                <summary>{t.network}</summary>
                <KeyValueList>
                  <dt>{t.height}</dt>
                  <dd>{value}</dd>
                </KeyValueList>
              </Disclosure>
              <PendingAction pending>{t.connecting}</PendingAction>
              <PendingAction pending={false} type="submit">
                {t.back}
              </PendingAction>
            </form>
          </DialogBody>
        </Sheet>,
      ),
    )
    const input = get('input') as HTMLInputElement
    verify(
      getComputedStyle(input).caretColor !== getComputedStyle(get('summary')).caretColor,
      'editable caret',
    )
    verify(input.value === value && input.labels?.length === 1, 'full integer')
    verify(
      document.getElementById(input.getAttribute('aria-describedby')!)?.textContent === t.offline,
      'error binding',
    )
    get('summary').click()
    verify(get('details').hasAttribute('open'), 'disclosure')
    get('summary').click()
    get('[aria-busy=true]').click()
    verify(sent === before, 'busy action')
    get('[aria-busy=false]').click()
    verify(sent === before + 1, 'single form submission')
    input.focus()
    verify(
      document.activeElement === input &&
        getComputedStyle(input).outlineStyle === 'none' &&
        getComputedStyle(input).boxShadow.includes('inset'),
      'visible keyboard focus',
    )
    verify(get('dialog').scrollWidth <= get('dialog').clientWidth + 1, 'field overflow ' + locale)
    contrastFocus(input)
  }
  let retry = 0
  flushSync(() =>
    root.render(<BalanceDisplay amount={null} locale="en" symbol="VARA" onRetry={() => retry++} />),
  )
  if (get('.amount').textContent?.includes('••••••')) verify(!get('.amount button'), 'privacy')
  else {
    get('.amount button').click()
    verify(retry === 1, 'retry')
  }
  let original = ''
  flushSync(() =>
    root.render(
      <CopyButton
        value={value}
        label="copy"
        copied="copied"
        write={async (v) => {
          original = v
          throw Error('denied')
        }}
      />,
    ),
  )
  await waitFor('.ui-manual code', () => get('button').click())
  verify(original === value && get('.ui-manual code').textContent === value, 'manual copy')
  let reason = ''
  flushSync(() =>
    root.render(
      <Dialog open aria-label="locked" onRequestClose={(r) => (reason = r)}>
        <button>Close</button>
      </Dialog>,
    ),
  )
  backdrop()
  verify(!reason, 'backdrop requires opt-in')
  get('dialog').dispatchEvent(new Event('cancel', { cancelable: true }))
  verify(reason === 'escape' && get('dialog').matches(':modal'), 'owner can refuse dismissal')
}
function waitFor(selector: string, action: () => void) {
  return new Promise<void>((resolve, reject) => {
    const observer = new MutationObserver(() => {
      if (get(selector)) {
        window.clearTimeout(timer)
        observer.disconnect()
        resolve()
      }
    })
    const timer = window.setTimeout(() => {
      observer.disconnect()
      reject(Error('missing ' + selector))
    }, 2000)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true })
    action()
  })
}

// The injected client resolves locally. No provider or chain connection is used.
async function verifyTransfer() {
  for (const outcome of ['TIMEOUT', 'DENIED', 'success']) {
    let submissions = 0
    let finish: () => void
    const outgoing = { ticket: 1, target: accounts[0]!.address, expires: 999 }
    const quote = {
      ...outgoing,
      action: 'cancel',
      serial: 1,
      from: accounts[1]!.address,
      canPay: true,
      reserve: '0.01',
      bundle: { name: 'Island' },
      submit: () => {
        submissions++
        return new Promise((resolve, reject) => {
          finish = () => (outcome === 'success' ? resolve({ state: 2 }) : reject(Error(outcome)))
        })
      },
    }
    const props = {
      live: {
        s: { transfers: { outgoing, incoming: [] }, person: { serial: 1 } },
        client: { quoteHandover: async () => quote },
      },
      wallet: { connection: {} },
      locale: 'en',
      offline: false,
    } as unknown as ComponentProps<typeof ResidentTransfer>
    flushSync(() =>
      root.render(
        <Sheet
          open
          className="ui-ocean wallet-dialog resident-dialog"
          aria-label="Transfer"
          onRequestClose={() => {}}
        >
          <DialogBody>
            <ResidentTransfer key={outcome} {...props} />
          </DialogBody>
        </Sheet>,
      ),
    )
    await waitFor('.sign', () => get('.resident-transfer button').click())
    const sign = get('.sign')
    verify(sign.offsetHeight >= 44, 'sign target')
    flushSync(() => sign.click())
    sign.click()
    verify(sign.matches(':disabled') && submissions === 1, 'one pending signature')
    const feedback = outcome === 'success' ? '[data-notice=success]' : '[data-notice=error]'
    await waitFor(feedback, () => finish())
    document.dispatchEvent(new Event('visibilitychange'))
    verify(
      submissions === 1 && !get('.sign') && !!get(feedback)?.textContent,
      'keep receipt ' + outcome,
    )
  }
}

// Exercise the real resident layout without mounting a network balance reader.
async function verifyWalletSheet(
  manual = false,
  locale: Locale = 'zh-Hans',
  owned = ownedView && manual,
) {
  let submissions = 0
  let destination = ''
  const incoming =
    manual && parameters.has('incoming')
      ? [{ serial: 2, ticket: 15, from: accounts[1]!.address, expires: 47100 }]
      : []
  const trigger = createRef<HTMLButtonElement>()
  const props = {
    player: { address: accounts[0]!.address, expiresAt: Date.now() + 60000 },
    game: {
      wallet: { connection: {}, provider: 'talisman' },
      route: {},
      navigate: (path: string) => {
        destination = path
      },
    },
    close: () => render(false),
    world: {
      live: {
        s: {
          owner: accounts[0]!.address,
          capabilities: { handover: true },
          transfers: { incoming, ttl: 600, minted: incoming.length > 0 },
          handoverFee: '1',
          handoverShare: '0.5',
          ...(owned && {
            person: {
              ...resident,
              birthAddress: accounts[1]!.address,
              residentId: [resident.program, resident.collection, resident.serial, 1].join('/'),
              controllerVersion: 1n,
            },
            position: { id: 11356, updated: 50583, revision: 4 },
            plots: [
              { id: resident.tile, x: -31, z: 85, wood: 7, ore: 2, elevation: 1, prepared: false },
            ],
            pending: [],
            wood: 24,
            ore: 8,
          }),
        },
        client: {
          quoteHandover: async ({
            action,
            target,
            serial,
            ticket,
          }: {
            action: string
            target: string
            serial: number
            ticket?: number
          }) => ({
            action,
            target: target ?? accounts[0]!.address,
            serial,
            ticket,
            from: accounts[owned ? 0 : 1]!.address,
            bundle: { name: 'Island', wood: 24, ore: 8, priority: 1, land: 2 },
            reserve: '0.01',
            escrow: '2.5',
            share: '0.625',
            maximum: action === 'offer' ? '2.51' : '0.01',
            canPay: true,
            submit: async () => {
              submissions++
              return { state: action === 'offer' ? 1 : 2 }
            },
          }),
        },
      },
    },
    locale,
  } as unknown as ComponentProps<typeof ResidentPanel>
  let exits = 0
  function render(open: boolean) {
    flushSync(() =>
      root.render(
        <>
          <header style={{ justifyContent: 'end' }}>
            <button ref={trigger} className="wallet" onClick={() => render(true)}>
              Wallet
            </button>
          </header>
          {open && (
            <WalletSheet
              trigger={trigger}
              resident
              closeLabel="Close"
              close={() => {
                exits++
                render(false)
              }}
            >
              {() => <ResidentPanel {...props} />}
            </WalletSheet>
          )}
        </>,
      ),
    )
  }
  render(false)
  trigger.current!.focus()
  render(true)
  const dialog = get('dialog')
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  const entry = dialog.getAnimations()
  if (motion && CSS.supports('selector(:modal)') && 'CSSStartingStyleRule' in window)
    verify(entry.length > 0, 'wallet entry motion')
  await Promise.all(entry.map((a) => a.finished))
  const button = trigger.current!.getBoundingClientRect()
  const rect = dialog.getBoundingClientRect()
  const phone = innerWidth <= 740 || (innerWidth <= 960 && innerHeight <= 480)
  verify(
    phone
      ? Math.abs(rect.bottom - innerHeight) < 1
      : Math.abs(rect.right - button.right) < 1 && Math.abs(rect.top - button.bottom - 12) < 1,
    'wallet placement',
  )
  verify(dialog.scrollWidth <= dialog.clientWidth && rect.top >= 0, 'resident overflow')
  if (owned) {
    verify(
      get('.resident-inventory').textContent?.includes('24') &&
        !get('.resident-transfer') &&
        !get('.disconnect'),
      'wallet home',
    )
    if (manual) return
    flushSync(() => get('.wallet-identity').click())
    verify(
      !!get('h3.certhead') && !get('.birth-card [aria-expanded]') && !!get('.bio'),
      'persistent certificate',
    )
    verify(
      get('.profile-wallet button').title === accounts[0]!.address &&
        get('.bio .serial button').title === 'VARA-000000000001',
      'owner address and serial',
    )
    verify(
      !!get('.birth-plot > svg') &&
        getComputedStyle(get('.birth-plot')).backgroundColor === 'rgba(0, 0, 0, 0)',
      'unframed birthplace',
    )
    const values = Array.from(
      document.querySelectorAll('.resident-position dd'),
      (el) => el.textContent,
    )
    verify(
      values.join('|') === ['#11356', '#' + (50583).toLocaleString(locale), 'v4', 'v1'].join('|'),
      'resident location and versions',
    )
    flushSync(() => get('.proof summary').click())
    verify(!!get('.proof[open]') && dialog.scrollWidth <= dialog.clientWidth, 'resident proof')
    verify(get('.proof .copy-value button').title === accounts[1]!.address, 'original birth signer')
    flushSync(() => get('.proof summary').click())
    verify(!get('.proof[open]') && !!get('.hero'), 'proof collapses independently')
    flushSync(() => get('.wallet-back').click())
    flushSync(() => get('.wallet-settings').click())
    verify(!!get('.disconnect') && !!get('.nationality'), 'wallet settings')
    flushSync(() => get('.wallet-transfer').click())
    const step = () => get('.transfer-steps [aria-current] b').textContent
    const target = get('.resident-transfer input')
    verify(step() === '1' && get('.transfer-limit b').textContent === '600', 'receiver and TTL')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      target,
      accounts[1]!.address,
    )
    flushSync(() => target.dispatchEvent(new Event('input', { bubbles: true })))
    await waitFor('.handover-info', () => get('.sign').click())
    const transfer = get('.transfer-fee').textContent!
    verify(
      transfer.includes('0.625') &&
        transfer.includes('1.875') &&
        get('.resident-transfer').textContent!.includes('2.51 TVARA'),
      locale + ' quoted escrow shares and payer maximum',
    )
    verify(
      step() === '2' &&
        dialog.scrollWidth <= dialog.clientWidth &&
        submissions === 0 &&
        get('.handover-info').textContent?.includes(accounts[1]!.address),
      'review before signing',
    )
    flushSync(() => get('.sign').click())
    verify(
      step() === '3' && get('.sign').matches(':disabled') && !submissions,
      'risk check required',
    )
    flushSync(() => get('.actions button').click())
    verify(step() === '2', 'review again')
    flushSync(() => get('.sign').click())
    flushSync(() => get('.ui-check').click())
    await waitFor('[data-notice=info]', () => get('.sign').click())
    verify(step() === '4' && submissions === 1 && !get('.sign'), 'pending transfer')
    verify(dialog.scrollWidth <= dialog.clientWidth, 'transfer overflow')
    flushSync(() => get('.wallet-back').click())
    flushSync(() => get('.wallet-back').click())
    verify(!!get('.wallet-identity'), 'return to wallet')
    flushSync(() => get('.wallet-identity').click())
    get('.birth-plot .go').click()
    verify(destination === '/vara/land/-31/85/walk' && !dialog.isConnected, 'visit birthplace')
    return
  }
  if (manual && incoming.length) return
  const body = dialog.textContent
  const background = getComputedStyle(dialog).backgroundImage
  verifyOcean()
  verify(
    getComputedStyle(get('.new-resident')).borderWidth === '0px' &&
      !!get('.new-resident .panorama') &&
      !!get('.new-resident .ui-primary'),
    'resident card',
  )
  const dismiss = get('.close').getBoundingClientRect()
  const glyph = get('.close svg').getBoundingClientRect()
  verify(
    Math.abs(dismiss.left + dismiss.width / 2 - glyph.left - glyph.width / 2) < 1,
    'wallet close icon centered',
  )
  const create = get('.new-resident .ui-primary')
  const hasDarkInk = () =>
    getComputedStyle(create).color === 'rgb(6, 53, 53)' &&
    getComputedStyle(get('.new-resident .ui-primary svg')).color === getComputedStyle(create).color
  verify(hasDarkInk(), 'resident action text and icon')
  if (manual) return
  create.click()
  for (const wave of get('.new-resident .ui-wave > span').getAnimations()) {
    wave.currentTime = Number(wave.effect!.getTiming().duration) / 2
  }
  verify(hasDarkInk(), 'resident action during ripple')
  get('.close').click()
  if (motion) {
    const exit = dialog.getAnimations()
    verify(dialog.inert && exit.length > 0, 'wallet exit motion')
    for (const a of exit) a.currentTime = Number(a.effect!.getTiming().duration) / 2
    const mid = dialog.getBoundingClientRect()
    verify(Math.abs(mid.height - rect.height) < 0.5, 'wallet height during exit')
    verify(dialog.textContent === body, 'wallet content during exit')
    verify(getComputedStyle(dialog).backgroundImage === background, 'wallet surface during exit')
    verify(phone ? mid.top > rect.top : mid.top < rect.top, 'wallet exit direction')
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    await Promise.all(exit.map((a) => a.finished))
    await Promise.resolve()
  }
  verify(
    !dialog.isConnected && exits === 1 && document.activeElement === trigger.current,
    'wallet focus return',
  )
  render(true)
  const prior = get('dialog')
  prior.getAnimations().forEach((a) => a.finish())
  get('.close').click()
  const pending = Promise.allSettled(prior.getAnimations().map((a) => a.finished))
  render(false)
  render(true)
  await pending
  await Promise.resolve()
  verify(get('dialog') !== prior && get('dialog').matches(':modal'), 'ignore stale exit')
  const long = get('dialog')
  long.style.transition = 'none'
  get('.resident-body').style.minHeight = '150vh'
  long.scrollTop = long.scrollHeight
  verify(
    long.scrollTop > 0 && long.offsetHeight < innerHeight,
    'long wallet scrolls inside viewport',
  )
  const count = exits
  backdrop()
  verify(!long.isConnected && exits === count + 1, 'immediate backdrop dismissal without motion')
}

function verifyOcean() {
  const surface = getComputedStyle(get('dialog[open]'))
  verify(
    surface.borderWidth === '0px' && surface.backgroundImage.includes('radial-gradient'),
    'borderless ocean surface',
  )
}

function drawConnection(
  locale: Locale,
  state: 'offline' | 'waiting' | 'unavailable' | 'checking' | 'map',
) {
  let retries = 0,
    reconnects = 0
  const props = {
    locale,
    game: {
      chain: state === 'waiting' ? undefined : state === 'offline' ? null : {},
      route: {},
      wallet: { phase: state === 'checking' ? 'checking' : 'guest' },
      reconnect: () => reconnects++,
    },
    world: { failed: state !== 'checking' && state !== 'map', retry: () => retries++ },
  } as unknown as ComponentProps<typeof Wilderness>
  flushSync(() => root.render(<Wilderness {...props} />))
  return () => retries === 1 && reconnects === 1
}

function verifyConnection() {
  for (const locale of Object.keys(messages) as Locale[]) {
    const l = genesisCopy[locale]
    for (const state of ['waiting', 'checking', 'map', 'offline', 'unavailable'] as const) {
      const retried = drawConnection(locale, state)
      const label = {
        offline: l.networkDown,
        unavailable: l.worldUnavailable,
        waiting: messages[locale].connectingNetwork,
        map: messages[locale].loadingMap,
        checking: messages[locale].checkingSession,
      }[state]
      const panel = get('.world-status')
      verify(get('[role=status] h1').textContent === label, 'correct connection status')
      verify(
        panel.scrollWidth <= panel.clientWidth &&
          get('.world-signal').getBoundingClientRect().top >= 54,
        'connection layout ' + locale,
      )
      const button = panel.querySelector('button')
      if (state === 'offline' || state === 'unavailable') {
        verify(
          !!button &&
            button.offsetHeight >= 44 &&
            button.getBoundingClientRect().bottom <= innerHeight,
          'retry target',
        )
        button!.click()
        verify(retried(), 'single retry')
      } else {
        verify(!button, 'no error while connecting')
        verify(!!panel.querySelector('.world-signal .ui-busy'), 'Vara wait animation')
      }
    }
    const title = messages[locale].loadingTerrain
    flushSync(() => root.render(<WorldStatus title={title} />))
    verify(
      get('[role=status] h1').textContent === title &&
        !!get('.world-signal').querySelector('.ui-busy') &&
        !get('.world-status').querySelector('button'),
      'terrain uses the same waiting view ' + locale,
    )
  }
}

function verifyOrigins() {
  const desktop = matchMedia('(width > 765px)').matches
  const compact = matchMedia('(min-width: 600px) and (max-height: 560px)').matches
  const layouts = [
    [1, 1],
    [4, 2],
    [5, 3],
    [6, 3],
    [8, 4],
    [9, 3],
    [12, 4],
    [16, 4],
  ] as const
  for (const locale of Object.keys(messages) as Locale[]) {
    for (const [count, columns] of layouts) {
      const centers = Array.from({ length: count }, (_, i) => 1024 + i)
      const current = centers[count - 1]
      flushSync(() =>
        root.render(
          <div className="wild">
            <OriginDialog
              key={count}
              locale={locale}
              centers={centers}
              current={current}
              population={centers.map(() => 0)}
              plots={new Map()}
              help={false}
              close={() => {}}
              browse={() => {}}
              jump={() => {}}
            />
          </div>,
        ),
      )
      verifyOcean()
      const grid = get('.origin-grid')
      const cards = Array.from(grid.querySelectorAll('button'))
      const expected = desktop ? columns : compact ? 4 : 2
      const label = locale + ' origins ' + count
      verify(cards.length === count && grid.children.length === count, label + ' no fillers')
      verify(
        getComputedStyle(grid).gridTemplateColumns.split(' ').length === expected,
        label + ' columns',
      )
      verify(
        new Set(cards.map((b) => b.offsetTop)).size === Math.ceil(count / expected),
        label + ' rows',
      )
      verify(
        cards.every((b) => b.scrollWidth <= b.clientWidth + 1),
        label + ' fit',
      )
      const first = cards[0]!
      if (desktop) {
        verify(
          cards.every(
            (b) =>
              Math.abs(b.offsetHeight - first.offsetHeight) <= 1 &&
              Math.abs(b.offsetWidth - first.offsetWidth) <= 1,
          ),
          label + ' equal sizes',
        )
      }
      const card = get('.origin-grid [aria-pressed=true]')
      verify(
        getComputedStyle(card).borderWidth === '0px' &&
          (count === 1 ||
            getComputedStyle(card).backgroundColor !== getComputedStyle(first).backgroundColor) &&
          card.querySelectorAll('.origin-name svg').length === 2,
        label + ' distinct selected origin',
      )
    }
  }
}

function verifyHud() {
  const mobile = innerWidth <= 740 || (innerWidth <= 960 && innerHeight <= 480)
  const icons = new Set<string>()
  const colors = new Set<string>()
  for (const phase of ['guest', 'readonly', 'ready']) {
    const wallet = {
      phase,
      player: phase !== 'guest' ? accounts[0] : undefined,
      connection: phase === 'ready' ? { accounts } : undefined,
    } as unknown as ComponentProps<typeof WalletButton>['wallet']
    flushSync(() =>
      root.render(
        <header className="game-hud">
          <div className="network-wallet">
            <button className="network">
              <i className="live" />
              <b>Vara DEV</b>
              <span>#1,234,567</span>
            </button>
            <WalletButton wallet={wallet} locale="zh-Hans" expanded={false} onOpen={() => {}} />
          </div>
        </header>,
      ),
    )
    const button = get('.wallet')
    button.getAnimations().forEach((a) => a.finish())
    const net = get('.network').getBoundingClientRect()
    const edge = button.getBoundingClientRect()
    const hit = (x: number) =>
      document.elementFromPoint(x, net.top + net.height / 2)?.closest('button')
    verify(
      net.right === edge.left &&
        edge.width >= 44 &&
        net.height >= 44 &&
        hit(net.right - 1) === get('.network') &&
        hit(edge.left + 1) === button,
      'network wallet seam',
    )
    icons.add(get('.wallet svg').innerHTML)
    colors.add(getComputedStyle(button).backgroundColor)
    verify(
      !button.outerHTML.includes('AAAA') && !!button.getAttribute('aria-label'),
      'wallet privacy',
    )
    verify((get('.wallet span').offsetWidth === 0) === mobile, 'wallet label breakpoint')
    verify(
      button.offsetHeight >= 44 && get('.wallet svg').getBoundingClientRect().width > 0,
      'wallet target',
    )
  }
  verify(icons.size === 3 && colors.size >= 2, 'distinct wallet states')
  const draw = (open: boolean) =>
    flushSync(() =>
      root.render(
        <Sheet
          open={open}
          onRequestClose={() => draw(false)}
          closeLabel="Close"
          className={open ? 'ui-ocean' : undefined}
          aria-label="Network"
        >
          <DialogBody>{open && <h2>Vara DEV</h2>}</DialogBody>
        </Sheet>,
      ),
    )
  draw(true)
  verifyOcean()
  const x = get('.ui-dismiss')
  verify(
    x.offsetHeight >= 44 &&
      x.offsetWidth >= 44 &&
      getComputedStyle(x).borderWidth === '0px' &&
      getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)',
    'unframed close',
  )
  x.click()
  verify(
    getComputedStyle(get('dialog')).display === 'none' && get('dialog').offsetHeight === 0,
    'no empty exit frame',
  )
}

const resident = {
  serial: 1,
  tile: worldId(-31, 85),
  height: 46718,
  time: 1797958710000,
  name: 'devil',
  model: 1,
  gender: 0,
  birthAddress: accounts[0]!.address,
  birthSigner: '0x' + '1'.repeat(64),
  birthProgram: '0x' + '2'.repeat(64),
  program: '0x' + '3'.repeat(64),
  collection: '0x' + '4'.repeat(64),
  message: '0x' + '5'.repeat(64),
}
// A straight, deterministic corridor for crossing revealed boundaries without RPC.
const parameters = new URLSearchParams(location.search)
const ownedView = parameters.has('owned')
const corridor = Array.from({ length: 9 }, (_, i) => ({
  id: 32892 + i,
  owner: ownedView ? [accounts[0], accounts[1], accounts[1]][i - 4]?.address : undefined,
  x: i - 4,
  z: 0,
  elevation: i === 5 ? 0 : i === 6 ? 4 : 1,
  initial: [0, 0],
  wood: 0,
  ore: 0,
  prepared: false,
}))
const loadWalk = async () => (await import('../src/engine/parcelScene')).mountParcel
const sampleLimits = {
  current: { version: 3 },
  next: null,
  round: { version: 3, values: { players: 8, entries: 64 } },
  playersUsed: 0,
  entriesUsed: 0,
  remaining: 64,
}

function WalkFixture() {
  const [index, move] = useState(4)
  const [sampled, setSampled] = useState<number>()
  useEffect(() => {
    if (!ownedView) return
    const timer = setTimeout(() => setSampled(index), 300)
    return () => clearTimeout(timer)
  }, [index])
  const [walk, follow] = useState(true)
  const props = {
    arrival: false,
    walk,
    locale: 'zh-Hans',
    plot: corridor[index],
    climate:
      sampled === index
        ? {
            sky: { local: 43200000, season: 'spring' },
            air: { code: index % 2, temperatureDeciC: 150 + index, precipitation: 0, wind: 0 },
            surface: { heightDm: 260 + index, reliefDm: 3 },
          }
        : undefined,
    people: [],
    wallet: ownedView ? { connection: {} } : {},
    commute: () => {
      output.textContent = 'Commute preview'
    },
    client: {},
    visit: (p: { x: number }, next: boolean) => {
      move(p.x + 4)
      follow(next)
    },
    s: {
      block: 47073,
      plots: corridor,
      limits: sampleLimits,
      transfers: {},
      deployment: 31,
      capabilities: {
        travel: true,
        explore: true,
        buy: true,
        birth: true,
        handover: true,
        say: true,
        purchaseReceipt: true,
        roundStatus: true,
        climate: true,
        neighbors: true,
      },
      buyTotals: [],
      ...(ownedView && { owner: accounts[0]!.address, person: resident, position: corridor[3] }),
    },
    loadParcel: loadWalk,
  } as unknown as ComponentProps<typeof LandVisit>
  return (
    <div className="wild">
      <LandVisit {...props} />
    </div>
  )
}
function previewArrival() {
  const owner = '0x' + 'a'.repeat(64)
  const plot = {
    x: -31,
    z: 85,
    id: resident.tile,
    elevation: 1,
    initial: [7, 2],
    wood: 7,
    ore: 2,
    prepared: false,
    owner,
  }
  const props = {
    climate: {
      sky: { local: location.search === '?night' ? 0 : 43200000, season: 'spring' },
      air: { code: 0, temperatureDeciC: 156, precipitation: 0, wind: 0 },
    },
    arrival: true,
    walk: true,
    locale: 'zh-Hans',
    plot,
    people: [],
    wallet: { connection: {} },
    visit: () => {},
    client: {},
    s: {
      block: 47073,
      owner,
      person: resident,
      plots: [plot],
      transfers: {},
      limits: sampleLimits,
      wood: 0,
      ore: 0,
      deployment: 31,
      capabilities: {
        travel: true,
        explore: true,
        buy: true,
        birth: true,
        handover: true,
        say: true,
        purchaseReceipt: true,
        roundStatus: true,
        climate: true,
        neighbors: true,
      },
    },
    loadParcel: async () => (await import('../src/engine/parcelScene')).mountParcel,
  } as unknown as ComponentProps<typeof LandVisit>
  root.render(
    <div className="wild">
      <LandVisit {...props} />
    </div>,
  )
}

function verifyArrival() {
  for (const locale of Object.keys(messages) as Locale[]) {
    flushSync(() =>
      root.render(
        <section className="visit">
          <BirthArrival locale={locale} person={resident} x={-31} z={85} />
          <MapTray className="visit-bottom">
            <small>WASD</small>
            <ActionBar className="visit-bar">
              <button disabled>
                <span>Walk</span>
              </button>
            </ActionBar>
          </MapTray>
          <label>
            Message
            <input />
          </label>
          <p>
            Text <code>Address</code>
          </p>
        </section>,
      ),
    )
    const identity = get('.arrival-identity')
    const record = get('.arrival-record')
    verify(
      identity.querySelector('strong')?.textContent === 'VARA-000000000001' &&
        record.textContent?.includes('#' + resident.height.toLocaleString(locale)) === true &&
        record.textContent.includes('X -31　Y 85'),
      locale + ' birth record',
    )
    if (locale === 'zh-Hans')
      verify(get('.arrival-record em').textContent === '你的故事，从这里开始～', 'welcome')
    verify(
      record.getBoundingClientRect().bottom <= get('.visit-bottom').getBoundingClientRect().top &&
        identity.getBoundingClientRect().top >= 54,
      locale + ' birth clearance',
    )
    verify(getComputedStyle(record).pointerEvents === 'none', 'map remains interactive')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
      verify(!record.getAnimations().length, 'static birth')
  }
  for (const selector of ['.visit-bottom small', 'button span', 'label'])
    verify(getComputedStyle(get(selector)).userSelect === 'none', selector + ' gesture')
  for (const selector of ['input', 'p', 'code'])
    verify(getComputedStyle(get(selector)).userSelect !== 'none', selector + ' selection')
}

function verifyPurchaseQuote() {
  const origin = { id: worldId(-33, -85), revision: 1, updated: 1 }
  const trip = {
    origin,
    path: [origin.id, worldId(-34, -85), worldId(-34, -84)],
    validBefore: 52760,
    fare: '0.00025',
    deposit: '1',
    reserve: '3.451490337212',
    maximum: '4.451740337212',
    canPay: true,
  }
  for (const locale of Object.keys(messages) as Locale[]) {
    const rules = { buyBurnBps: 2375, exploreBurnBps: 10000, travelBurnBps: 0 }
    const render = (quote: typeof trip, action: 'move' | 'buy' | 'explore' = 'buy') =>
      flushSync(() =>
        root.render(
          <div className="wild">
            <div className="wild-card">
              <PurchaseQuote action={action} locale={locale} trip={quote} rules={rules} />
            </div>
          </div>,
        ),
      )
    render(trip)
    const quote = get('.purchase-quote')
    verify(quote.scrollWidth <= quote.clientWidth + 1, locale + ' purchase width')
    verify(get('.purchase-limit strong').textContent === trip.maximum + ' TVARA', 'quote precision')
    verify(
      get('.purchase-fees > div:last-child dd').textContent === trip.reserve,
      'network reserve',
    )
    verify(!get('.purchase-tip').matches('[open]'), 'initially hidden')
    flushSync(() => get('.purchase-route summary').click())
    verify(
      quote.querySelectorAll('details[open] .route-text code').length === trip.path.length,
      'full route',
    )
    const help = get('.purchase-heading button')
    help.focus()
    flushSync(() => help.click())
    verify(
      get('.purchase-tip').matches(':modal') &&
        get('.purchase-tip').textContent!.includes('23.75%: 0.2375') &&
        get('.purchase-tip').textContent!.includes('100%: 0.00025'),
      locale + ' fee help',
    )
    flushSync(() => backdrop())
    verify(
      !get('.purchase-tip').matches('[open]') && document.activeElement === help,
      'fee help focus',
    )
    flushSync(() => help.click())
    render({ ...trip, path: [origin.id], fare: '0', maximum: '4.451490337212', canPay: false })
    verify(
      !get('.purchase-tip').matches('[open]') && !quote.querySelector('.purchase-route'),
      'new quote clears help',
    )
    verify(
      !!quote.querySelector('[role=alert]') && !quote.querySelector(':scope > p'),
      'no travel risk at origin',
    )
    render(trip, 'move')
    verify(
      quote.querySelectorAll('dd').length === 2 && !quote.querySelector(':scope > p'),
      'fare and network only',
    )
    flushSync(() => help.click())
    verify(!get('.purchase-tip').textContent!.includes('23.75%'), 'no land split on commute')
    flushSync(() => backdrop())
    render(trip, 'explore')
    flushSync(() => help.click())
    verify(
      get('.purchase-tip').textContent!.includes('100%: 1') &&
        get('.purchase-tip').textContent!.includes('100%: 0.00025'),
      locale + ' separate survey and fare splits',
    )
    flushSync(() => backdrop())
    const receipt = {
      refund: '1',
      purchase: {
        arrived: true,
        end: origin.id,
        unit: '1',
        fare: trip.fare,
        cells: [
          { id: origin.id, reason: 0 },
          { id: trip.path[1], reason: 3 },
        ],
      },
    } as unknown as Parameters<typeof PurchaseReceipt>[0]['receipt']
    flushSync(() => root.render(<PurchaseReceipt locale={locale} receipt={receipt} fallback="" />))
    verify(
      get('.purchase-receipt').querySelectorAll('.purchase-heading').length === 3,
      'arrival and two outcomes',
    )
    verify(
      get('.purchase-receipt').textContent!.includes(genesisCopy[locale].dueRefund),
      'refund due',
    )
    const commute = (action: number, state: number, moveEnd?: number) =>
      flushSync(() =>
        root.render(
          <PurchaseReceipt
            locale={locale}
            moveEnd={moveEnd}
            receipt={
              { action, state, paid: '0.000257', refund: '0' } as NonNullable<typeof receipt>
            }
            fallback="fallback"
          />,
        ),
      )
    commute(23, 2, trip.path.at(-1))
    const arrival = get('.purchase-receipt')
    verify(
      arrival.querySelector('code')?.textContent === '-34,-84' &&
        arrival.querySelectorAll('dd').length === 1 &&
        arrival.querySelector('dd')?.textContent === '0.000257 TVARA',
      'commute endpoint and charged fare only',
    )
    for (const [action, state, end] of [
      [23, 0, origin.id],
      [24, 2, origin.id],
      [23, 2],
    ]) {
      commute(action!, state!, end)
      verify(get('[role=status]').textContent === 'fallback', 'no false commute arrival')
    }
  }
}

function verifySelectionLimits() {
  const snapshot = {
    limits: sampleLimits,
    plots: [],
    revealed: 0,
    cap: 100,
    surveyLimit: 20,
    surveyAvailable: 4,
    batch: 12,
  } as unknown as ComponentProps<typeof Capacity>['s']
  for (const locale of Object.keys(messages) as Locale[]) {
    for (const buying of [true, false]) {
      const max = buying ? snapshot.batch : snapshot.surveyAvailable
      const render = (count: number, blocked = false, selecting = true) =>
        flushSync(() =>
          root.render(
            <Capacity key={max} s={snapshot} {...{ locale, buying, count, blocked, selecting }} />,
          ),
        )
      render(max)
      verify(get('.capacity-selection strong').textContent!.includes(max + '/' + max), 'live limit')
      verify(!!get('.capacity-selection span'), locale + ' full')
      render(max, true)
      verify(!!get('.plot-capacity b'), locale + ' swap')
      render(max - 1)
      verify(!get('.capacity-selection span') && !get('.plot-capacity b'), 'deselect')
      render(max + 3)
      verify(get('.plot-capacity b').textContent!.includes('3'), 'excess selection')
      render(max, true, false)
      verify(!get('.capacity-selection span') && !get('.plot-capacity b'), 'quote')
    }
  }
}

function atlasFixture() {
  const recovery = parameters.get('recovery')
  let quotes = 0,
    refreshes = 0,
    submissions = 0
  function report() {
    document.body.dataset.survey = [quotes, refreshes, submissions].join('/')
  }
  const locale = parameters.get('locale') as Locale
  const visit = parameters.has('visit')
  const small = parameters.has('small')
  const empty = parameters.has('empty')
  const legacy = visit && parameters.has('legacy')
  const panel = visit || parameters.has('panel')
  const account = panel ? '0x' + 'ab'.repeat(32) : 'A'
  const partial = parameters.has('partial')
  const plots = Array.from({ length: partial ? 30 : 15 }, (_, i) => {
    const x = (i % 5) + (partial ? -3 : -38)
    const z = Math.floor(i / 5) + (partial ? 81 : -84)
    return {
      x,
      z,
      id: worldId(x, z),
      initial: [6, 4],
      prepared: false,
      wood: 6,
      ore: 4,
      elevation: 1,
      until: 0,
      owner: [0, 1, 5, 6, 10, 11].includes(i) ? account : [3, 4, 9].includes(i) ? 'B' : undefined,
      mask: 15,
    }
  })
  const id = plots[7]!.id
  const axis = [-85, 0, 85]
  const centers = partial ? axis.flatMap((z) => axis.map((x) => worldId(x, z))) : [id]
  const route = [7, 6, 1, 2, 3, 8, 9].map((i) => plots[i]!.id)
  const model = Number(parameters.get('model') || 7)
  const s = {
    deployment: 31,
    capabilities: {
      travel: true,
      explore: true,
      buy: true,
      birth: true,
      handover: true,
      say: true,
      purchaseReceipt: !legacy,
      roundStatus: true,
      climate: true,
      neighbors: true,
    },
    worldVersion: 4,
    protocol: {
      rules: parameters.has('changed')
        ? { version: 2, stepLimit: 256, travel: 200000000n }
        : {
            version: 1,
            stepLimit: 256,
            travel: 100000000n,
            buyBurnBps: 5000,
            travelBurnBps: 10000,
            exploreBurnBps: 10000,
          },
    },
    active: 400_000_000,
    block: 1,
    plots,
    viewport: partial
      ? { minX: -33, maxX: 31, minZ: 50, maxZ: 114 }
      : { minX: -68, maxX: -4, minZ: -115, maxZ: -51 },
    revealed: partial ? 141 : plots.length,
    centers,
    originPopulation: centers.map((_, i) => Number(i === (partial ? 7 : 0))),
    cap: 400_000_000,
    side: 256,
    owner: account,
    population: 1,
    person: { serial: 1, tile: id, model },
    position: { id, revision: 1 },
    transfers: { incoming: [] },
    pending: [],
    batch: small ? 2 : 8,
    limits: empty ? { ...sampleLimits, remaining: 0, entriesUsed: 64 } : sampleLimits,
    surveyAvailable: empty ? 0 : small ? 2 : 20,
    wood: 0,
    ore: 0,
    buyTotals: parameters.has('changed') ? [] : Array.from({ length: 9 }, (_, i) => String(i)),
    exploreTotals: parameters.has('changed')
      ? []
      : Array.from({ length: 21 }, (_, i) => String(i / 100)),
    surveyLimit: small ? 2 : 20,
  }
  const client = {
    plotGrid,
    conditions: async () =>
      panel && {
        sky: { height: 1, local: 43200000, season: 'spring' },
        air: { code: 0, temperatureDeciC: 156, precipitation: 0, wind: 0 },
      },
    sky: async () => ({
      local: parameters.has('night') ? 0 : 43200000,
      daylight: 43200000,
      latitude: 0,
      elapsed: 0,
      height: 1,
      season: 0,
    }),
    weather: async () => ({ cloud: 10000, slot: 0, height: 1 }),
    people: async (snapshot: typeof s) => [
      { serial: 1, ...snapshot.position, model },
      ...(parameters.has('crowd') ? [{ serial: 3, id, revision: 1, model: 3 }] : []),
    ],
    journey: async (_: string, _serial: number, revision: number) => ({
      path: revision % 2 ? [...route].reverse() : route,
    }),
    surface: async () => ({
      terrain: 1,
      water: 0,
      heightDm: panel ? 27 : 10,
      reliefDm: panel ? 6 : 0,
      mixed: false,
      forest: 0,
    }),
    // Preview the unchanged non-itinerary controls without enabling submission.
    quote: async (action: string) => {
      const value = action === 'buy' ? '1' : '0'
      return { value, reserve: '0', maximum: value, canPay: false }
    },
    quoteTravel: async (
      _: unknown,
      path: number[],
      fare: bigint,
      targets: number[],
      mode?: string,
    ) => {
      if (parameters.has('slow')) await new Promise((resolve) => setTimeout(resolve, 900))
      const buy = mode === 'buy'
      if (recovery && targets.length && !buy) {
        quotes++
        report()
        if (quotes === 1 && recovery !== 'sign') {
          if (recovery === 'route') throw Error('UNREACHABLE')
          if (recovery === 'session') throw Error('SESSION')
          throw Error('MISSING_SURFACE')
        }
      }
      const deposit = BigInt(targets.length) * (buy ? 1000000000000n : 10000000000n)
      const reserve = buy ? 3451490337200n : 0n
      return {
        origin: s.position,
        path,
        targets,
        fare: formatVara(fare),
        value: formatVara(fare + deposit),
        maximum: formatVara(fare + deposit + reserve),
        reserve: formatVara(reserve),
        canPay: (buy || parameters.has('demo')) && !parameters.has('low'),
        deposit: formatVara(deposit),
        validBefore: 52760,
        submit: async (_wallet: unknown, progress: (phase: string) => void) => {
          if (recovery) {
            submissions++
            report()
            throw Error('SIGNATURE_CANCELLED')
          }
          if (!parameters.has('demo')) throw Error('Signing disabled in the fixture')
          for (const phase of ['submitted', 'finalized']) {
            await new Promise((resolve) => setTimeout(resolve, 1500))
            progress(phase)
          }
          await new Promise((resolve) => setTimeout(resolve, 1200))
          const sold = buy && parameters.has('sold')
          if (visit && buy) root.render(<SurveyFixture arrived={path.at(-1)!} />)
          return {
            action: buy ? 2 : targets.length ? 24 : 23,
            ids: sold ? [] : targets,
            paid: formatVara(sold ? fare : fare + deposit),
            state: 2,
            refund: sold ? formatVara(deposit) : '0',
            purchase: buy
              ? {
                  arrived: true,
                  end: path.at(-1),
                  unit: '1',
                  fare: formatVara(fare),
                  cells: targets.map((id) => ({ id, reason: sold ? 3 : 0 })),
                }
              : undefined,
          }
        },
      }
    },
  }
  function SurveyFixture({ arrived }: { arrived?: number }) {
    const [path, navigate] = useState(
      visit
        ? parameters.has('here')
          ? '/vara/land/-36/-83/walk'
          : '/vara/land/-35/-82/walk'
        : '/vara',
    )
    const [revision, advance] = useState(1)
    const [changed, changeRules] = useState(false)
    const [reduced, reduce] = useState(false)
    const tile = arrived ?? (revision % 2 ? id : route.at(-1)!)
    const [phase, setPhase] = useState(parameters.has('survey') ? 'waiting' : 'none')
    const cells = [
      [-36, -85],
      [-35, -85],
      [-33, -83],
    ].map(([x, z]) => ({ x: x!, z: z!, id: worldId(x!, z!) }))
    const revealed = phase === 'revealed' ? cells : phase === 'partial' ? cells.slice(0, 1) : []
    const snapshot =
      phase === 'other'
        ? { ...s, owner: 'B', person: { serial: 2, tile: id } }
        : phase === 'none'
          ? {
              ...s,
              at: String(revision),
              block: revision,
              plots: plots.map((p) =>
                p.id === arrived
                  ? { ...p, owner: parameters.has('sold') ? 'B' : account }
                  : p,
              ),
              position: { id: tile, revision },
              person: { ...s.person, tile },
            }
          : {
              ...s,
              block:
                phase === 'expired'
                  ? 50997
                  : phase === 'sampling'
                    ? 50984
                    : phase === 'settling'
                      ? 50989
                      : phase === 'waiting'
                        ? 50983
                        : 50990,
              deadline: phase === 'revealed' ? 0 : 50984,
              window: 4,
              observation: 4,
              grace: 8,
              surveyTiming: phase === 'revealed' ? null : {
                firstSample: 50985, lastSample: 50988, revealBlock: 50989, expiryBlock: 50997,
              },
              pending: cells.slice(revealed.length).map((p) => p.id),
              revealed: s.revealed + revealed.length,
              plots: [
                ...plots,
                ...revealed.map((p) => ({
                  ...p,
                  elevation: 1,
                  wood: 8,
                  ore: 0,
                  until: 0,
                })),
              ],
            }
    const props = {
      locale: messages[locale] ? locale : 'zh-Hans',
      birthDraft: { current: undefined },
      game: {
        wallet: { connection: {}, player: {} },
        route: parseRoute(path),
        navigate,
        loadParcel: loadWalk,
      },
      world: {
        failed: phase === 'offline',
        live: {
          refresh: async () => {
            refreshes++
            report()
            await new Promise((resolve) => setTimeout(resolve, 650))
            if (recovery === 'quota') reduce(true)
            return recovery !== 'fail' || refreshes > 1
          },
          s: reduced
            ? {
                ...snapshot,
                batch: 1,
                surveyAvailable: 4,
                limits: {
                  ...s.limits,
                  current: { version: 4 },
                  playersUsed: 3,
                  entriesUsed: 60,
                  remaining: 4,
                },
              }
            : changed
              ? {
                  ...snapshot,
                  protocol: { rules: { version: 2, stepLimit: 256, travel: 200000000n } },
                  buyTotals: [],
                  exploreTotals: [],
                }
              : snapshot,
          client,
        },
      },
    } as unknown as ComponentProps<typeof Wilderness>
    return (
      <>
        <Wilderness {...props} />
        {parameters.has('quota') && (
          <button
            style={{ position: 'absolute', top: 0, right: 0, zIndex: 9999 }}
            onClick={() => reduce(true)}
          >
            60/64
          </button>
        )}
        {parameters.has('slow') && (
          <button
            style={{ position: 'absolute', top: 8, left: 8, zIndex: 5 }}
            onClick={() => changeRules(true)}
          >
            切换规则
          </button>
        )}
        {parameters.has('actor') && (
          <button
            style={{ position: 'absolute', top: 8, left: 8, zIndex: 5 }}
            onClick={() => advance((n) => n + 1)}
          >
            模拟通勤
          </button>
        )}
        {(parameters.has('survey') || recovery === 'switch') && (
          <select
            style={{
              position: 'absolute',
              top: 8,
              left: 8,
              zIndex: 5,
              color: '#123',
              background: 'white',
            }}
            aria-label="模拟探索阶段"
            value={phase}
            onChange={(e) => setPhase(e.target.value)}
          >
            <option value="waiting">等待揭晓</option>
            <option value="sampling">跨块取样</option>
            <option value="settling">等待自动结算</option>
            <option value="offline">断线</option>
            <option value="expired">超时</option>
            <option value="other">切换居民</option>
            <option value="partial">部分揭晓</option>
            <option value="revealed">全部揭晓</option>
          </select>
        )}
      </>
    )
  }
  root.render(<SurveyFixture />)
}

async function run() {
  try {
    if (location.hash === '#origins') {
      verifyOrigins()
      output.textContent = checks + ' passed'
      document.title = output.textContent
      return
    }
    if (location.hash === '#resident') {
      const locale = parameters.get('locale') as Locale
      return await verifyWalletSheet(true, messages[locale] ? locale : 'zh-Hans')
    }
    if (location.hash === '#offline') {
      drawConnection('zh-Hans', 'offline')
      return
    }
    if (location.hash === '#atlas') return atlasFixture()
    if (location.hash === '#walk') return root.render(<WalkFixture />)
    if (location.hash === '#arrival') return previewArrival()
    verifyPurchaseQuote()
    verifySelectionLimits()
    verifyArrival()
    verifyConnection()
    await verifyControls()
    await verifyTransfer()
    await verifyWalletSheet()
    for (const locale of Object.keys(messages) as Locale[])
      await verifyWalletSheet(false, locale, true)
    verifyOrigins()
    verifyHud()
    show('en', 'guest', false)
    get('#trigger').focus()
    for (const locale of Object.keys(messages) as Locale[]) {
      for (const phase of [
        'empty',
        'guest',
        'denied',
        'none',
        'select',
        'unsigned',
        'pending',
        'rejected',
        'expired',
      ]) {
        show(locale, phase)
        const dialog = get('dialog')
        verify(dialog.matches(':modal') && dialog.contains(document.activeElement), 'modal')
        verify(dialog.scrollWidth <= dialog.clientWidth + 1, locale + phase + ' overflow')
        if (phase === 'select') {
          get('.wallet-choice:last-child .ui-option').click()
          verify(selected === accounts[1]!.address, 'same names')
          selected = ''
        }
        if (phase === 'pending') {
          get('[aria-busy=true]').click()
          verify(!requests, 'duplicate sign')
        }
        if (['rejected', 'denied', 'none'].includes(phase)) verify(!!get('[role=alert]'), 'error')
      }
    }
    show('en', 'guest')
    get('dialog').dispatchEvent(new Event('cancel', { cancelable: true }))
    verify(closed === 1 && document.activeElement === get('#trigger'), 'focus return')
    show('en', 'guest')
    backdrop(true)
    verify(closed === 1, 'drag into dialog')
    backdrop()
    verify(closed === 2 && document.activeElement === get('#trigger'), 'backdrop close')
    show('en', 'select')
    verifyOcean()
    output.textContent = checks + ' passed'
    document.title = output.textContent
  } catch (error) {
    output.textContent = String(error)
    document.title = output.textContent
  }
}
void run()
