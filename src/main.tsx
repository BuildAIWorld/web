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
import { WalletPanel, usePlayer } from './WalletPanel'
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
  const wallet = usePlayer(chain)
  const account = wallet.player ?? wallet.account
  const canvas = useRef<HTMLCanvasElement>(null)
  const ref = useRef<ReturnType<typeof island> | null>(null)
  const [ready, setReady] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  function toggle(id: string) {
    select((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }
  const continent = world?.continent
  function refresh() {
    if (!continent) return
    read<NetworkStatus>('networks/' + continent)
      .then(setChain)
      .catch(() => setChain(null))
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 20000)
    return () => clearInterval(timer)
  }, [continent])
  useEffect(() => {
    let stop = false
    read<World>('world')
      .then(async (data) => {
        if (stop) return
        setWorld(data)
        const module = await import('./island')
        if (stop || !canvas.current) return
        ref.current = module.island(canvas.current, data, toggle)
        setReady(true)
      })
      .catch((e) => {
        console.error(e)
        setError(true)
      })
    return () => {
      stop = true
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
          onClick={() => show('wallet')}
        >
          <Wallet />
          <span>
            {wallet.player
              ? 'ID ' + wallet.player.worldId
              : account
                ? account.address.slice(0, 5) + '…' + account.address.slice(-4)
                : t.connect}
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
          {panel === 'wallet' && <WalletPanel state={wallet} t={t} online={!!chain} />}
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
