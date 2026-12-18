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
import { key, previewFees } from '@myaiworld/game-core'
import { LandPanel } from '../features/land/LandPanel'
import { landCopy } from '../features/land/copy'
import { PassportPanel } from '../features/passport/PassportPanel'
import { copy } from '../features/passport/copy'
import { WalletPanel } from '../features/auth/WalletPanel'
import type { useGame } from '../app/useGame'
import { names } from '../i18n'
import { useLanguage } from '../i18n/useLanguage'
import './style.css'

export function App({ game }: { game: ReturnType<typeof useGame> }) {
  const { t, locale, choice, change } = useLanguage()
  const {
    sessions,
    world,
    chain,
    selection,
    grid,
    wallet,
    account,
    canvas,
    ready,
    error,
    toggle,
    clear,
    setGrid,
    reset,
    scale,
    reconnect,
  } = game
  const [panel, show] = useState<'wallet' | 'passport' | 'review' | 'network' | 'guide' | null>(
    null,
  )
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel])
  const islandName = world?.country.id === 'solara' ? copy[locale].island : t.island
  const land = game.land
  const live = land.live?.state
  const labels = landCopy[locale]
  const count = selection.length
  const fees = world && previewFees(world.fees, selection)
  const limit = world && fees && fees.maximum.toLocaleString(locale) + ' ' + world.fees.symbol
  return (
    <main>
      <canvas aria-label={t.map.replace(t.island, islandName)} ref={canvas} />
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
          {islandName}
          <button className="ghost" aria-label={t.guide} onClick={() => show('guide')}>
            <Info />
          </button>
        </h1>
        <div className="meta">
          <b>{land.active ? labels.live : t.preview}</b>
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
        <button aria-label={t.reset} title={t.reset} onClick={reset}>
          <RotateCcw />
        </button>
        <div className="zoom">
          <button aria-label={t.zoomIn} onClick={() => scale(1.15)}>
            <Plus />
          </button>
          <button aria-label={t.zoomOut} onClick={() => scale(1 / 1.15)}>
            <Minus />
          </button>
        </div>
      </nav>
      <section className="tray">
        <div className="marker">
          <MapPin />
        </div>
        <div className="summary">
          <strong>
            {live?.pending.length
              ? labels.pending
              : count
                ? t.selected(count)
                : land.active
                  ? labels.live
                  : t.explore}
          </strong>
          <small>
            {land.error
              ? t.offline
              : land.active && !live
                ? labels.loading
                : live?.pending.length
                  ? labels.round +
                    ' ' +
                    live.round +
                    ' · ' +
                    Math.max(0, live.deadline - live.block) +
                    ' ' +
                    labels.blocks
                  : count
                    ? t.limit + ' ' + limit
                    : grid
                      ? t.hint
                      : t.gridOff}
          </small>
        </div>
        {count > 0 && (
          <button className="ghost" onClick={clear}>
            {t.clear}
          </button>
        )}
        <button className="dark" disabled={!ready} onClick={() => show('review')}>
          {land.active
            ? live?.pending.length
              ? labels.pending
              : labels.live
            : count
              ? t.estimate
              : t.select}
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
                    {world?.environment !== 'dev' && t.readOnly + ' · '}
                    {world?.environment.toUpperCase()} · {chain.name}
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
              <button onClick={reconnect}>
                <RefreshCw />
                {t.refresh}
              </button>
            </>
          )}
          {panel === 'guide' && (
            <>
              <h2 id="dialog-title">{t.guideTitle.replace(t.island, islandName)}</h2>
              <p>{t.instructions}</p>
              <p>
                {land.active
                  ? labels.note
                  : world && t.rules(world.country.name, world.country.token, world.fees.symbol)}
              </p>
              <button className="dark" onClick={() => show('review')}>
                {t.select}
              </button>
            </>
          )}
          {(panel === 'wallet' || (panel === 'passport' && !wallet.player)) && (
            <WalletPanel
              state={wallet}
              t={t}
              online={!!chain}
              label={copy[locale].title}
              passports={() => show('passport')}
            />
          )}
          {panel === 'passport' && wallet.player && (
            <PassportPanel
              key={wallet.player.address}
              player={wallet.player}
              locale={locale}
              wallet={wallet}
              enabled={world?.environment === 'dev'}
              enter={(id) => {
                game.enter(id)
                show(null)
              }}
            />
          )}
          {panel === 'review' && land.active && (
            <LandPanel game={game} locale={locale} close={() => show(null)} />
          )}
          {panel === 'review' && !land.active && (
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
