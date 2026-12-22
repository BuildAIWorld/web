import { MapToolbar, MapTray, ActionBar } from './layout'
import { CloseButton, IconButton } from './controls'
import {
  UsersRound,
  Layers,
  RotateCcw,
  Plus,
  Minus,
  Info,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  BookUser,
} from 'lucide-react'
import { previewFees } from '@myaiworld/game-core'
import { PlotTray } from '../features/land/PlotTray'
import { landCopy } from '../features/land/copy'
import { atlasCopy } from '../features/world/copy'
import { messages, type Locale } from '../i18n'
import type { Game } from '../app/useGame'
export type Action = 'mine' | 'gather' | 'site' | 'review' | 'guide'
export function Country({
  game,
  locale,
  show,
  apply,
}: {
  game: Game
  locale: Locale
  show: (name: Action) => void
  apply: () => void
}) {
  const {
    world,
    snapshot,
    selection,
    grid,
    canvas,
    ready,
    error,
    clear,
    setGrid,
    reset,
    scale,
    land,
  } = game
  const t = messages[locale],
    a = atlasCopy[locale],
    labels = landCopy[locale]
  const live = land.live?.state
  const name = game.atlas.country?.name ?? '…'
  const count = selection.length
  const fees = world && previewFees(world.fees, selection)
  const limit = world && fees && fees.maximum.toLocaleString(locale) + ' ' + world.fees.symbol
  const pending = live?.pending.length
  const blocked = game.config && game.config.environment !== 'dev'
  return (
    <>
      <canvas aria-label={name + ' · ' + a.rotate} ref={canvas} />
      <aside className={game.plot ? 'inspecting' : undefined}>
        <h1>
          {name}
          <button className="ghost" aria-label={t.guide} onClick={() => show('guide')}>
            <Info />
          </button>
        </h1>
        <div className="meta">
          <b>{land.active ? labels.live : a.visitor}</b>
          <UsersRound />
          {game.sessions ? t.sessions(game.sessions) : t.reconnecting}
        </div>
      </aside>
      {(!ready || error) && (
        <div className="loading" role="status">
          {blocked ? (
            a.unsupported
          ) : error ? (
            <>
              <p>{land.error || game.atlas.failed ? a.offline : t.loadFailed}</p>
              <button onClick={game.retry}>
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
      {ready && !error && snapshot && (
        <>
          <MapToolbar aria-label={t.controls}>
            <IconButton
              aria-label={t.grid}
              aria-pressed={grid}
              title={t.grid}
              onClick={() => setGrid(!grid)}
            >
              <Layers />
            </IconButton>
            <IconButton aria-label={t.reset} title={t.reset} onClick={reset}>
              <RotateCcw />
            </IconButton>
            <div className="zoom">
              <IconButton aria-label={t.zoomIn} onClick={() => scale(1.15)}>
                <Plus />
              </IconButton>
              <IconButton aria-label={t.zoomOut} onClick={() => scale(1 / 1.15)}>
                <Minus />
              </IconButton>
            </div>
          </MapToolbar>
          {game.plot ? (
            <PlotTray
              locale={locale}
              plot={game.plot}
              site={game.site}
              owner={snapshot.owner}
              reset={reset}
              gather={live ? () => show('site') : undefined}
            />
          ) : game.route.plot ? (
            <MapTray className="tray">
              {a.missing}
              <CloseButton className="ghost" onClick={reset} aria-label={t.back} />
            </MapTray>
          ) : !live ? (
            <MapTray className="tray">
              <div className="marker">
                <BookUser />
              </div>
              <div className="summary">
                <strong>
                  {name} · {a.visitor}
                </strong>
                <small>{a.tip}</small>
              </div>
              <button className="dark" onClick={apply}>
                {a.apply}
                <ChevronRight />
              </button>
            </MapTray>
          ) : (
            <ActionBar className="tray actions-bar">
              {pending || count ? (
                <>
                  <div className="summary">
                    <strong>{pending ? labels.pending : t.selected(count)}</strong>
                    <small>
                      {pending
                        ? labels.round +
                          ' ' +
                          live.round +
                          ' · ' +
                          Math.max(0, live.deadline - live.block) +
                          ' ' +
                          labels.blocks
                        : t.limit + ' ' + limit}
                    </small>
                  </div>
                  {count > 0 && (
                    <button className="ghost" onClick={clear}>
                      {t.clear}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button onClick={() => show('mine')}>{labels.mine}</button>
                  <button onClick={() => show('gather')}>{labels.gather}</button>
                </>
              )}
              <button className="dark" onClick={() => show('review')}>
                {pending ? labels.pending : labels.live}
                <ChevronRight />
              </button>
            </ActionBar>
          )}
        </>
      )}
    </>
  )
}
