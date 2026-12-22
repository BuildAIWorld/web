import { MapTray, ActionBar, MapToolbar } from '../src/ui/layout'
import { Field, AmountField, SegmentedControl } from '../src/ui/fields'
import { Button, OptionButton } from '../src/ui/controls'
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
import { createRef, useState, type ComponentProps } from 'react'
import { WalletButton } from '../src/features/auth/WalletButton'
import { WalletSheet } from '../src/features/auth/WalletSheet'
import { OriginDialog } from '../src/features/genesis/OriginDialog'
import { WorldStatus } from '../src/ui/WorldStatus'
import { BirthArrival } from '../src/features/genesis/Birth'
import { LandVisit } from '../src/features/genesis/LandVisit'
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
      document.activeElement === input && getComputedStyle(input).outlineStyle !== 'none',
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
    flushSync(() => get('summary').click())
    flushSync(() => get('summary').click())
    verify(
      submissions === 1 && !get('.sign') && !!get(feedback)?.textContent,
      'keep receipt ' + outcome,
    )
  }
}

// Exercise the real resident layout without mounting a network balance reader.
async function verifyWalletSheet(manual = false) {
  const trigger = createRef<HTMLButtonElement>()
  const props = {
    player: { address: accounts[0]!.address, expiresAt: Date.now() + 60000 },
    game: { wallet: { connection: {}, provider: 'talisman' } },
    world: { live: { s: { owner: accounts[0]!.address, transfers: { incoming: [] } } } },
    locale: 'zh-Hans',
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
  const centers = Array.from({ length: 12 }, (_, i) => 1024 + i)
  for (const locale of Object.keys(messages) as Locale[]) {
    flushSync(() =>
      root.render(
        <div className="wild">
          <OriginDialog
            locale={locale}
            centers={centers}
            current={centers[7]}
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
    const card = get('.origin-grid [aria-pressed=true]')
    verify(
      getComputedStyle(card).borderWidth === '0px' &&
        getComputedStyle(card).backgroundColor !==
          getComputedStyle(get('.origin-grid button')).backgroundColor &&
        card.querySelectorAll('.origin-name svg').length === 2,
      'distinct selected origin',
    )
    verify(
      Array.from(document.querySelectorAll<HTMLElement>('.origin-grid button')).every(
        (b) => b.scrollWidth <= b.clientWidth + 1,
      ),
      'origin contents fit ' + locale,
    )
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
  tile: 54625,
  height: 46718,
  time: 1797958710000,
  name: 'devil',
  model: 1,
}
// A straight, deterministic corridor for crossing revealed boundaries without RPC.
const corridor = Array.from({ length: 9 }, (_, i) => ({
  id: 32892 + i,
  x: i - 4,
  z: 0,
  elevation: i === 5 ? 0 : i === 6 ? 4 : 1,
  initial: [0, 0],
  wood: 0,
  ore: 0,
  prepared: false,
}))
const loadWalk = async () => (await import('../src/engine/parcelScene')).mountParcel
function WalkFixture() {
  const [index, move] = useState(4)
  const [walk, follow] = useState(true)
  const props = {
    arrival: false,
    walk,
    locale: 'zh-Hans',
    plot: corridor[index],
    people: [],
    wallet: {},
    client: {},
    visit: (p: { x: number }, next: boolean) => {
      move(p.x + 4)
      follow(next)
    },
    s: { block: 47073, plots: corridor, transfers: {}, deployment: 28, buyTotals: [] },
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
    id: 54625,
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
      wood: 0,
      ore: 0,
      deployment: 28,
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
            <div className="visit-bag">Inventory</div>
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
  for (const selector of ['.visit-bag', '.visit-bottom small', 'button span', 'label'])
    verify(getComputedStyle(get(selector)).userSelect === 'none', selector + ' gesture')
  for (const selector of ['input', 'p', 'code'])
    verify(getComputedStyle(get(selector)).userSelect !== 'none', selector + ' selection')
}

async function run() {
  try {
    if (location.hash === '#resident') return await verifyWalletSheet(true)
    if (location.hash === '#offline') {
      drawConnection('zh-Hans', 'offline')
      return
    }
    if (location.hash === '#walk') return root.render(<WalkFixture />)
    if (location.hash === '#arrival') return previewArrival()
    verifyArrival()
    verifyConnection()
    await verifyControls()
    await verifyTransfer()
    await verifyWalletSheet()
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
