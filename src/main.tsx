import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  Wallet,
  UsersRound,
  Layers,
  RotateCcw,
  Plus,
  Minus,
  Info,
  X,
  ChevronRight,
  Check,
  Globe2,
  MapPin,
  LoaderCircle,
  RefreshCw,
  Languages,
  ChevronDown,
} from 'lucide-react'
import {
  key,
  previewFees,
  type NetworkStatus,
  type Presence,
  type World,
} from '@myaiworld/protocol'
import { accounts, walletNames, type Account } from './wallet'
import type { island } from './island'
import { names } from './i18n'
import { useLanguage } from './i18n/useLanguage'
import './style.css'

async function read<T>(path: string): Promise<T> {
  const res = await fetch('/api/' + path, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw Error(String(res.status))
  return res.json()
}

function usePresence() {
  const [sessions, set] = useState(0)
  useEffect(() => {
    let stop = false,
      ws: WebSocket,
      timer: number
    function open() {
      ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws',
      )
      ws.onmessage = (e) => {
        const event: Presence = JSON.parse(e.data)
        if (event.type === 'presence') set(event.sessions)
      }
      ws.onclose = () => {
        if (!stop) {
          set(0)
          timer = window.setTimeout(open, 3000)
        }
      }
    }
    open()
    return () => {
      stop = true
      clearTimeout(timer)
      ws.close()
    }
  }, [])
  return sessions
}

function App() {
  const { t, locale, choice, change } = useLanguage()
  const sessions = usePresence()
  const [world, setWorld] = useState<World>()
  const [error, setError] = useState(false)
  const [chain, setChain] = useState<NetworkStatus | null>()
  const [selection, select] = useState<string[]>([])
  const [grid, setGrid] = useState(true)
  const [panel, show] = useState<'wallet' | 'review' | 'network' | 'guide' | null>(null)
  const [account, connect] = useState<Account>()
  const [list, setList] = useState<Account[]>([])
  const [walletError, warn] = useState<'denied' | 'noAccounts' | null>(null)
  const [busy, setBusy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ref = useRef<ReturnType<typeof island> | null>(null)
  const [ready, setReady] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  function toggle(id: string) {
    select((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }
  function refresh() {
    read<NetworkStatus>('networks/vara')
      .then(setChain)
      .catch(() => setChain(null))
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 20000)
    let stop = false
    Promise.all([read<World>('world'), import('./island')])
      .then(([data, module]) => {
        if (stop || !canvas.current) return
        setWorld(data)
        ref.current = module.island(canvas.current, data, toggle)
        setReady(true)
      })
      .catch((e) => {
        console.error(e)
        setError(true)
      })
    return () => {
      stop = true
      clearInterval(timer)
      ref.current?.dispose()
    }
  }, [])
  useEffect(() => {
    ref.current?.update(selection, grid)
  }, [selection, grid, ready])
  useEffect(() => {
    if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel])
  async function chooseWallet(name: string) {
    if (!chain) return
    warn(null)
    setBusy(true)
    try {
      const result = await accounts(name, chain.genesisHash)
      setList(result)
      if (!result.length) warn('noAccounts')
    } catch {
      warn('denied')
    } finally {
      setBusy(false)
    }
  }
  const count = selection.length
  const fees = world && previewFees(world.fees, selection)
  const limit = world && fees && fees.maximum.toLocaleString(locale) + ' ' + world.fees.symbol
  return (
    <main>
      <canvas aria-label={t.map} ref={canvas} />
      <header>
        <div className="brand">
          <img src="/logo.svg" width="36" alt="" />
          MyAIWorld
        </div>
        <label className="language" title={t.language}>
          <Languages aria-hidden="true" />
          <span>{names[locale]}</span>
          <ChevronDown aria-hidden="true" />
          <select aria-label={t.language} value={choice} onChange={(e) => change(e.target.value)}>
            <option value="auto">{t.auto}</option>
            {Object.entries(names).map(([id, label]) => (
              <option lang={id} key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="network"
          aria-label={t.network + (world ? ' · ' + world.environment.toUpperCase() : '')}
          onClick={() => show('network')}
        >
          <i className={chain ? 'live' : ''} />
          Vara {world?.environment.toUpperCase()}{' '}
          <span>
            {chain
              ? '#' + chain.finalizedHeight.toLocaleString(locale)
              : chain === null
                ? t.offline
                : t.connecting}
          </span>
        </button>
        <button
          className="dark wallet"
          aria-label={account ? t.current : t.connect}
          onClick={() => {
            warn(null)
            setList([])
            show('wallet')
          }}
        >
          <Wallet />
          <span>
            {account ? account.address.slice(0, 5) + '…' + account.address.slice(-4) : t.connect}
          </span>
        </button>
      </header>
      <aside>
        <div className="eyebrow">
          <Globe2 /> {t.continent} <span>/</span> {world?.country.name.toUpperCase() || '…'}
        </div>
        <h1>
          {t.island}
          <button className="ghost" aria-label={t.guide} onClick={() => show('guide')}>
            <Info />
          </button>
        </h1>
        <div className="meta">
          <b>{t.preview}</b>
          <UsersRound />
          {sessions ? t.sessions(sessions) : t.reconnecting}
        </div>
      </aside>
      {!ready && (
        <div className="loading">
          {error ? (
            <>
              <p>{t.loadFailed}</p>
              <button onClick={() => location.reload()}>
                <RefreshCw />
                {t.reload}
              </button>
            </>
          ) : (
            <>
              <LoaderCircle className="spin" />
              {t.loading}
            </>
          )}
        </div>
      )}
      <nav aria-label={t.controls}>
        <button
          aria-label={t.grid}
          aria-pressed={grid}
          title={t.grid}
          onClick={() => setGrid(!grid)}
        >
          <Layers />
        </button>
        <button aria-label={t.reset} title={t.reset} onClick={() => ref.current?.reset()}>
          <RotateCcw />
        </button>
        <div className="zoom">
          <button aria-label={t.zoomIn} onClick={() => ref.current?.scale(1.15)}>
            <Plus />
          </button>
          <button aria-label={t.zoomOut} onClick={() => ref.current?.scale(1 / 1.15)}>
            <Minus />
          </button>
        </div>
      </nav>
      <section className="tray">
        <div className="marker">
          <MapPin />
        </div>
        <div className="summary">
          <strong>{count ? t.selected(count) : t.explore}</strong>
          <small>{count ? t.limit + ' ' + limit : grid ? t.hint : t.gridOff}</small>
        </div>
        {count > 0 && (
          <button className="ghost" onClick={() => select([])}>
            {t.clear}
          </button>
        )}
        <button className="dark" disabled={!ready} onClick={() => show('review')}>
          {count ? t.estimate : t.select}
          <ChevronRight />
        </button>
      </section>
      <dialog
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={() => show(null)}
        onClick={(e) => {
          if (e.target === dialog.current) show(null)
        }}
      >
        <article>
          <button aria-label={t.close} className="close ghost" onClick={() => show(null)}>
            <X />
          </button>
          {panel === 'network' && (
            <>
              <h2 id="dialog-title">{t.network}</h2>
              {chain ? (
                <>
                  <p>
                    {t.readOnly} · {world?.environment.toUpperCase()} · {chain.name}
                  </p>
                  <dl>
                    <dt>{t.height}</dt>
                    <dd>{chain.finalizedHeight.toLocaleString(locale)}</dd>
                    <dt>{t.currency}</dt>
                    <dd>{chain.symbol}</dd>
                    <dt>{t.checked}</dt>
                    <dd>{new Date(chain.checkedAt).toLocaleTimeString(locale)}</dd>
                  </dl>
                  <small>{t.hash}</small>
                  <code>{chain.finalizedHash}</code>
                </>
              ) : (
                <p>{chain === null ? t.unavailable : t.connecting}</p>
              )}
              <button
                onClick={() => {
                  setChain(undefined)
                  refresh()
                }}
              >
                <RefreshCw />
                {t.refresh}
              </button>
            </>
          )}
          {panel === 'guide' && (
            <>
              <h2 id="dialog-title">{t.guideTitle}</h2>
              <p>{t.instructions}</p>
              <p>{world && t.rules(world.country.name, world.country.token, world.fees.symbol)}</p>
              <button className="dark" onClick={() => show('review')}>
                {t.select}
              </button>
            </>
          )}
          {panel === 'wallet' && (
            <>
              <h2 id="dialog-title">{account ? t.current : t.connect}</h2>
              <p>{t.privacy}</p>
              {account ? (
                <>
                  <code>{account.address}</code>
                  <button
                    onClick={() => {
                      connect(undefined)
                      show(null)
                    }}
                  >
                    {t.disconnect}
                  </button>
                </>
              ) : list.length ? (
                list.map((a) => (
                  <button
                    className="option"
                    key={a.address}
                    onClick={() => {
                      connect(a)
                      show(null)
                    }}
                  >
                    {a.name} {a.address.slice(0, 8)}…{a.address.slice(-6)}
                  </button>
                ))
              ) : !chain ? (
                <p>{t.retryWallet}</p>
              ) : walletNames().length ? (
                walletNames().map((name) => (
                  <button
                    className="option"
                    key={name}
                    disabled={busy}
                    onClick={() => chooseWallet(name)}
                  >
                    {name}
                    <ChevronRight />
                  </button>
                ))
              ) : (
                <p>{t.noWallet}</p>
              )}
              {walletError && <p>{t[walletError]}</p>}
            </>
          )}
          {panel === 'review' && (
            <>
              <h2 id="dialog-title">{t.review}</h2>
              <p>
                {t.selected(count)} · {t.simulation}
              </p>
              <div className="cells">
                {world?.frontier.map((c) => (
                  <button
                    key={key(c)}
                    aria-pressed={selection.includes(key(c))}
                    onClick={() => toggle(key(c))}
                  >
                    {key(c)}
                  </button>
                ))}
              </div>
              <dl>
                <dt>{t.rates}</dt>
                <dd>
                  {world?.fees.privateCell.toLocaleString(locale)} /{' '}
                  {world?.fees.publicCell.toLocaleString(locale)} {world?.fees.symbol}
                </dd>
                <dt>{t.limit}</dt>
                <dd>{limit}</dd>
              </dl>
              <small>
                {fees &&
                  world &&
                  t.refund(fees.publicRefund.toLocaleString(locale) + ' ' + world.fees.symbol)}
              </small>
              <button
                className="dark done"
                onClick={() => {
                  setGrid(true)
                  show(null)
                }}
              >
                <Check />
                {t.back}
              </button>
            </>
          )}
        </article>
      </dialog>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
