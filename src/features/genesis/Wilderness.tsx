import { MapToolbar, ActionBar } from '../../ui/layout'
import { WorldStatus } from '../../ui/WorldStatus'
import { CloseButton, IconButton } from '../../ui/controls'
import type { Live, useGenesis } from './useGenesis'
import { transferCopy } from './transferCopy'
import { ceremony } from './ceremonyCopy'
import { OriginDialog } from './OriginDialog'
import './wilderness.css'
import { birthCandidate, guide, mapStage } from './mapGuide'
import { walletLabel } from '../auth/WalletStatus'
import { Compass, MapPin, Wallet, ArrowRight, TreePine, Pickaxe, Navigation } from 'lucide-react'
import './journey.css'
import { Birth, serial, type Draft } from './Birth'
import { birthCopy } from './birthCopy'
import { UserRoundPlus } from 'lucide-react'
import { LandVisit, visitCopy } from './LandVisit'
import { genesisCopy, quoteNotice } from './copy'
import { useState, useRef, useEffect, useMemo, useImperativeHandle } from 'react'
import {
  Footprints,
  CircleHelp,
  ChevronDown,
  Scan,
  Info,
  Minus,
  Plus,
  LocateFixed,
  Layers,
} from 'lucide-react'
import {
  isBirthplace,
  worldPoint,
  type GenesisClient,
  type GenesisSnapshot,
  type GenesisAction,
} from '@myaiworld/vara/wallet'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import { mountAtlas, type Atlas } from './atlasMap'
import { AtlasPreview } from './AtlasPreview'
import type { Point } from './atlasData'
import { messages, type Locale } from '../../i18n'
import { shortAddress } from '../world/copy'

type Props = {
  mapReturn: HTMLDivElement | null
  create: React.RefObject<(() => void) | null>
  birthDraft: React.RefObject<Draft | undefined>
  game: Game
  locale: Locale
  login: () => void
}
type Quote = Awaited<ReturnType<GenesisClient['quote']>>
type Plot = GenesisSnapshot['plots'][number]
export function Wilderness(props: Props & { world: ReturnType<typeof useGenesis> }) {
  const { live, failed, retry } = props.world
  const { game, locale } = props
  const checking = game.wallet.phase === 'checking' && !game.route.plot
  if (live && !checking)
    return (
      <div className="wild">
        {failed && (
          <span className="birth-offline" role="alert">
            {ceremony[locale].offline}
          </span>
        )}
        <Board {...props} {...live} offline={failed} />
      </div>
    )

  // The direct reader also reports failed while waiting for its first network status.
  const l = genesisCopy[locale]
  const t = messages[locale]
  const retryLoad = {
    label: l.retry,
    run: () => {
      retry()
      game.reconnect()
    },
  }
  if (!live && game.chain === null)
    return (
      <WorldStatus problem="network" title={l.networkDown} hint={l.resumeWorld} retry={retryLoad} />
    )
  if (!live && game.chain && failed)
    return (
      <WorldStatus
        problem="data"
        title={l.worldUnavailable}
        hint={l.readingWorld}
        retry={retryLoad}
      />
    )
  return (
    <WorldStatus
      title={checking ? t.checkingSession : game.chain ? t.loadingMap : t.connectingNetwork}
    />
  )
}

function Board({
  mapReturn,
  create,
  birthDraft,
  offline,
  game: { wallet, loadParcel, route, navigate },
  locale,
  login,
  client,
  s,
}: Props & Live & { offline: boolean }) {
  const l = genesisCopy[locale],
    t = messages[locale]
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<Atlas | undefined>(undefined)
  const scale = useRef<HTMLOutputElement>(null)
  const [preview, inspect] = useState<{ id: number; origin?: Point }>()
  const visiting = route.plot
  const plot = visiting ? s.plots.find((p) => key(p) === visiting) : undefined
  const [center, move] = useState<number | undefined>(plot?.id ?? s.person?.tile)
  const b = birthCopy[locale]
  const [draft, edit] = useState<Draft | undefined>(() =>
    s.owner && !s.person && !s.transfers.minted ? birthDraft.current : undefined,
  )
  useEffect(() => {
    if (s.owner) birthDraft.current = undefined
  }, [s.owner])
  const [arrival, arrive] = useState<number>()
  useEffect(() => {
    if (arrival !== undefined) {
      const timer = setTimeout(() => arrive(undefined), 4200)
      return () => clearTimeout(timer)
    }
  }, [arrival])
  const [menu, openMenu] = useState<false | 'origins' | 'help'>(false)
  const [stats, openStats] = useState(false)
  const [ids, select] = useState<number[]>([])
  const [buying, mode] = useState(false)
  const [quote, review] = useState<Quote & { action: GenesisAction; round: number }>()
  const [busy, wait] = useState(false)
  const [notice, say] = useState('')
  const [result, reveal] = useState<number[]>([])
  const [list, show] = useState(false)
  const last = useRef(s.last?.[0] ?? 0)
  const formingAt = useRef<number | undefined>(undefined)
  const enabled = !!wallet.connection && !!wallet.player
  const stage = mapStage(!!s.owner, !!s.person, enabled)
  const g = guide[locale]
  const tc = transferCopy[locale]
  const vacant = !s.person && s.transfers.minted
  const locked = !!s.transfers.outgoing
  const incoming = !s.person && !!s.transfers.incoming.length
  const playing = stage === 'resident' && !locked
  const transferButton = (
    <button className="wild-go" onClick={login}>
      <Wallet />
      {locked ? tc.outgoing : incoming ? tc.incoming : tc.receive}
    </button>
  )
  const map = useMemo(() => new Map(s.plots.map((p) => [p.id, p])), [s.plots])

  const state = (p: Plot) => titleState(p, s.block, s.owner)
  const rights = s.plots.filter((p) => state(p) === 'priority')
  const mine = s.plots.filter((p) => state(p) === 'mine')
  const selected = ids.map((id) => map.get(id)).filter((p): p is Plot => !!p)
  const labels = l
  const point = worldPoint
  function locate(id: number) {
    move(id)
    controls.current?.flyTo(id)
  }
  function overview() {
    if (busy || quote) return
    reset()
    openStats(false)
    move(undefined)
    controls.current?.reset()
    openMenu(false)
  }
  function reset() {
    inspect(undefined)
    if (!s.owner) birthDraft.current = undefined
    select([])
    review(undefined)
    say('')
    reveal([])
    show(false)
  }
  function jump(id: number) {
    if (busy) return
    reset()
    openMenu(false)
    openStats(false)
    locate(id)
    inspect({ id })
    mode(true)
    select([id])
  }
  function choose(id: number, buy: boolean, origin?: Point) {
    if (busy || quote || (buy && !map.has(id))) return
    if (!s.owner) birthDraft.current = undefined
    say('')
    openMenu(false)
    openStats(false)
    show(false)
    reveal([])
    inspect(buy ? { id, origin } : undefined)
    mode(buy)
    move(id)
    if (!playing) {
      select(buy ? [id] : [])
      return
    }
    const available = (p: Plot) => ['priority', 'available'].includes(state(p))
    if (
      buy &&
      !ids.includes(id) &&
      (!available(map.get(id)!) || selected.some((p) => !available(p)))
    ) {
      select([id])
      return
    }
    select((old) =>
      buying !== buy
        ? [id]
        : old.includes(id)
          ? old.filter((x) => x !== id)
          : old.length < s.batch
            ? [...old, id]
            : [id],
    )
  }
  useEffect(() => {
    if (plot) {
      move(plot.id)
      reset()
      mode(true)
      select([plot.id])
    }
  }, [plot?.id])
  const onPick = useRef<Parameters<typeof mountAtlas>[4]>(() => {})
  onPick.current = (id, known, origin, anchor) => {
    if (busy || quote) return
    if (id === undefined) {
      reset()
      openMenu(false)
      openStats(false)
      return
    }
    choose(id, known, origin)
    if (anchor && !preview) locate(id)
  }
  useEffect(() => {
    if (visiting || !canvas.current || !scale.current) return
    const view = mountAtlas(canvas.current, scale.current, s, playing, (...args) =>
      onPick.current(...args),
    )
    controls.current = view
    if (center !== undefined) view.flyTo(center)
    return () => {
      view.dispose()
      controls.current = undefined
    }
  }, [visiting])
  useEffect(() => {
    controls.current?.refresh(s, playing)
  }, [s.plots, playing, s.person?.serial])
  useEffect(() => {
    review(undefined)
    if (locked || vacant) reset()
    last.current = s.last?.[0] ?? 0
  }, [s.person?.serial, locked, vacant, s.protocol?.rules.version])
  useEffect(() => {
    controls.current?.focus(
      ids.length ? ids : center !== undefined && center === s.person?.tile ? [center] : [],
    )
  }, [ids, center, s.person?.tile, visiting])
  useEffect(() => {
    if (visiting || !s.last || last.current === s.last[0]) return
    last.current = s.last[0]
    const won = s.plots.filter((p) => p.round === last.current && p.discoverer === s.owner)
    reset()
    if (!won.length) {
      say(l.refunded)
      return
    }
    locate(won[0]!.id)
    inspect({ id: won[0]!.id })
    mode(true)
    select(won.filter((p) => state(p) === 'priority').map((p) => p.id))
    reveal(won.map((p) => p.id))
  }, [s.last?.[0], visiting])
  const expired = !!s.person && !!s.deadline && s.block >= s.deadline + s.window
  const valid =
    ids.length > 0 &&
    (buying
      ? selected.length === ids.length &&
        selected.every((p) => ['priority', 'available'].includes(state(p)))
      : !s.pending.length && !selected.length && (!s.deadline || s.block < s.deadline))
  const action: GenesisAction = expired ? 'expire' : buying ? 'buy' : 'explore'
  async function transact(request: GenesisAction = quote?.action ?? action) {
    const resource = request === 'wood' || request === 'ore' ? request : undefined
    if (!enabled) return login()
    if (!s.person && request !== 'expire') return
    wait(true)
    say('')
    try {
      if (!quote) {
        review({
          ...(await client.quote(request, ids, s.round, undefined, s)),
          action: request,
          round: s.round,
        })
        return
      }
      if (
        request !== 'prepare' &&
        !resource &&
        (quote.action !== action || (action !== 'buy' && quote.round !== s.round))
      )
        throw Error('STALE')
      await quote.submit(wallet.connection!)
      reset()
      if (request === 'prepare') say(l.prepared)
      else if (resource) say((resource === 'wood' ? l.wood : l.ore) + ' +1')
      else if (action === 'buy') say(l.bought)
    } catch (error) {
      say(quoteNotice(l, error) ?? l.failed)
      review(undefined)
    } finally {
      wait(false)
    }
  }
  const focus = selected.at(-1)
  const info = result.length ? result : ids
  const canGather = focus && ids.length === 1 && ['public', 'mine'].includes(state(focus))
  const canPrepare =
    focus &&
    ids.length === 1 &&
    state(focus) === 'mine' &&
    !focus.prepared &&
    focus.elevation > 0 &&
    focus.elevation <= 3
  const recipe = l.prepare + ' · 2 ' + l.wood + ' + 1 ' + l.ore
  const active = !!(info.length || list || notice || quote || s.pending.length || expired || busy)
  const home = s.person && map.get(s.person.tile)
  const destination =
    focus ?? (center !== undefined ? map.get(center) : undefined) ?? home ?? map.get(s.centers[0]!)
  const suggested = useMemo(
    () => (!s.person ? birthCandidate(s.plots, destination) : undefined),
    [s.plots, destination, !!s.person],
  )
  const selectedBirth = focus && isBirthplace(focus) ? focus : undefined
  const reconnecting = wallet.reconnecting || wallet.busy
  const prompt =
    stage === 'readonly'
      ? g.resume
      : stage === 'guest'
        ? g.tour
        : stage === 'newcomer'
          ? g.start
          : g.play
  function walk() {
    if (destination && destination.elevation > 0)
      navigate('/vara/land/' + destination.x + '/' + destination.z + '/walk')
  }
  const launchTile = plot && isBirthplace(plot) ? plot.id : undefined
  useImperativeHandle(create, () => () => {
    if (s.person || vacant || !enabled || offline || busy || quote) return
    const tile = visiting ? launchTile : selectedBirth?.id
    if (tile !== undefined) edit({ tile, name: '', model: 1, gender: 0 })
    else if (visiting) navigate('/vara')
    else openMenu('origins')
  })
  const launch =
    locked || vacant
      ? transferButton
      : !s.person && (
          <>
            {incoming && transferButton}
            <button
              className="birth-launch"
              disabled={busy || !!quote || launchTile === undefined}
              onClick={() => {
                if (launchTile !== undefined)
                  edit({ tile: launchTile, name: '', model: 1, gender: 0 })
              }}
            >
              <UserRoundPlus size={17} />
              <span>{launchTile !== undefined ? b.here : g.unavailable}</span>
            </button>
          </>
        )
  const panel = draft ? (
    <Birth
      {...{ s, client, wallet, locale, offline }}
      initial={draft}
      forming={(tile) => {
        if (formingAt.current === tile) return
        formingAt.current = tile
        controls.current?.flyTo(tile)
        void loadParcel().catch(() => {})
      }}
      close={() => edit(undefined)}
      connect={(value) => {
        birthDraft.current = value
        edit(undefined)
        login()
      }}
      enter={(id) => {
        edit(undefined)
        const p = point(id)
        arrive(id)
        navigate('/vara/land/' + p.x + '/' + p.z + '/walk', !!visiting)
      }}
    />
  ) : null
  if (visiting) {
    const exit = () => navigate('/vara', true)
    return plot ? (
      <>
        {panel}
        {arrival === plot.id && s.person && (
          <div className="birth-arrival" role="status">
            <span>{b.welcome}</span>
            <b>{s.person.name}</b>
            <code>
              {serial(s.person.serial)} · X {plot.x}　Z {plot.z}
            </code>
            <time>{new Date(Number(s.person.time)).toLocaleString(locale)}</time>
            <em>{ceremony[locale].story}</em>
          </div>
        )}
        <LandVisit
          mapReturn={mapReturn}
          launch={launch}
          arrival={arrival === plot.id}
          key={plot.id + '-' + (s.person?.serial ?? 0)}
          {...{ locale, client, plot, s, wallet, login, exit, loadParcel }}
          walk={!!route.walk && plot.elevation > 0}
          visit={(p, walk) =>
            navigate(
              '/vara/land/' + p.x + '/' + p.z + (walk && p.elevation > 0 ? '/walk' : ''),
              true,
            )
          }
        />
      </>
    ) : (
      <div className="wild-error">
        {visitCopy[locale].unknown}
        <button onClick={exit}>{l.map}</button>
      </div>
    )
  }
  const detail = preview && map.get(preview.id)
  const harvest = quote?.action === 'wood' || quote?.action === 'ore'
  return (
    <>
      {panel}
      <canvas ref={canvas} aria-label={l.map} />
      <output className="atlas-scale" ref={scale} />
      {detail && (
        <AtlasPreview
          plots={map}
          tile={detail}
          origin={preview?.origin}
          locale={locale}
          close={() => inspect(undefined)}
        />
      )}
      {menu && (
        <OriginDialog
          locale={locale}
          centers={s.centers}
          population={s.originPopulation}
          plots={map}
          current={center}
          help={menu === 'help'}
          close={() => openMenu(false)}
          browse={() => openMenu('origins')}
          jump={jump}
        />
      )}
      <div className="wild-title journey-title">
        <small>
          VARA　/　{s.active === 65536 ? 'GENESIS' : l.matrix}{' '}
          <span data-stage={stage}>{stage === 'newcomer' ? t.signedIn : g[stage]}</span>
        </small>
        {stage === 'newcomer' && !vacant ? (
          <div className="origin-heading">
            <h1>{g.newcomer}</h1>
            <button
              aria-label={g.help}
              title={g.help}
              aria-haspopup="dialog"
              onClick={() => {
                openStats(false)
                openMenu('help')
              }}
            >
              <CircleHelp size={18} />
            </button>
          </div>
        ) : (
          <h1>{l.title}</h1>
        )}
        {s.person && (
          <div className="journey-player">
            <button
              title={g.home}
              aria-label={g.home}
              disabled={busy || !!quote}
              onClick={() => jump(s.person!.tile)}
            >
              <MapPin />
              {g.here} <b>{key(point(s.person.tile))}</b>
            </button>
            <div className="journey-stock">
              <button
                disabled={busy || !!quote}
                aria-expanded={list}
                onClick={() => {
                  show(!list)
                  openMenu(false)
                  openStats(false)
                }}
              >
                <Layers />
                {l.land} <b>{mine.length}</b>
                {rights.length > 0 && <em>+{rights.length}</em>}
              </button>
              <span title={l.wood}>
                <TreePine />
                {s.wood}
              </span>
              <span title={l.ore}>
                <Pickaxe />
                {s.ore}
              </span>
            </div>
          </div>
        )}
        <button
          className="origin-trigger"
          aria-haspopup="dialog"
          disabled={busy || !!quote}
          onClick={() => {
            openMenu('origins')
            openStats(false)
          }}
        >
          <Compass size={16} />
          {g.origins}
          <b>{s.centers.length}</b>
          <ChevronDown size={14} />
        </button>
        {stats && (
          <div className="wild-stats">
            <span>
              {b.residents}　{s.population} · {b.place}　{s.habitable}
            </span>
            <span>
              {l.explored}　<b>{s.plots.length}</b> / {s.active.toLocaleString(locale)}
            </span>
            <span>
              {l.cap}　{s.cap.toLocaleString(locale)}
            </span>
            <span>
              {l.burn}　{s.burn} TVARA
            </span>
            {s.owner && (
              <span>
                {l.inventory}　{l.wood} {s.wood} · {l.ore} {s.ore}
              </span>
            )}
            {s.latest && (
              <span>
                {l.recent} · {[l.rejected, l.pending, l.confirmed, l.refund][s.latest.state]}
                {s.latest.paid !== '0' && ' −' + s.latest.paid + ' TVARA'}
                {s.latest.refund !== '0' && ' · ' + l.refund + ' ' + s.latest.refund + ' TVARA'}
              </span>
            )}
            <span>{l.pan}</span>
          </div>
        )}
      </div>
      <MapToolbar floating aria-label={t.controls} className="wild-tools atlas-tools">
        <IconButton
          aria-label={l.explored}
          title={l.explored}
          onClick={() => {
            openStats(!stats)
            openMenu(false)
          }}
        >
          <Info />
        </IconButton>
        <IconButton aria-label={t.zoomIn} onClick={() => controls.current?.scale(1.35)}>
          <Plus />
        </IconButton>
        <IconButton aria-label={t.zoomOut} onClick={() => controls.current?.scale(0.74)}>
          <Minus />
        </IconButton>
        <IconButton aria-label={l.fit} title={l.fit} onClick={overview}>
          <Scan />
        </IconButton>
      </MapToolbar>
      <ActionBar className="wild-dock journey-dock">
        {locked || vacant ? (
          <div className="journey-tip">{transferButton}</div>
        ) : !s.person ? (
          <div className="journey-guide">
            {focus ? (
              <div className="journey-selection">
                <button title={g.view} aria-label={g.view} onClick={() => locate(focus.id)}>
                  <LocateFixed />
                </button>
                <div>
                  <strong>
                    {focus.elevation <= 0 ? l.water : focus.elevation >= 3 ? l.ridge : l.ground}　
                    <span className="chosen-coords">
                      X {focus.x}　Z {focus.z}
                    </span>
                  </strong>
                  <small>
                    {selectedBirth ? (
                      <>
                        <TreePine />
                        {focus.wood}　<Pickaxe />
                        {focus.ore}
                      </>
                    ) : (
                      g.unavailable
                    )}
                  </small>
                </div>
                <CloseButton aria-label={t.close} onClick={reset} />
              </div>
            ) : (
              <p>
                <Compass />
                {prompt}
              </p>
            )}
            <div className="journey-choices">
              {focus && (
                <button onClick={() => navigate('/vara/land/' + focus.x + '/' + focus.z)}>
                  {visitCopy[locale].enter}
                </button>
              )}
              {stage === 'guest' && (
                <>
                  {selectedBirth && (
                    <button
                      onClick={() =>
                        edit({ tile: selectedBirth.id, name: '', model: 1, gender: 0 })
                      }
                    >
                      <UserRoundPlus />
                      {g.preview}
                    </button>
                  )}
                  <button
                    className="wild-go"
                    disabled={reconnecting}
                    onClick={() => {
                      if (selectedBirth)
                        birthDraft.current = {
                          tile: selectedBirth.id,
                          name: '',
                          model: 1,
                          gender: 0,
                        }
                      else birthDraft.current = undefined
                      login()
                    }}
                  >
                    <Wallet />
                    {walletLabel({ wallet, locale })}
                    <ArrowRight />
                  </button>
                </>
              )}
              {stage === 'readonly' && (
                <button className="wild-go" disabled={reconnecting} onClick={login}>
                  <Wallet />
                  {reconnecting ? t.reconnecting : t.resumeWallet}
                </button>
              )}
              {incoming && transferButton}
              {stage === 'newcomer' &&
                (selectedBirth ? (
                  <button
                    className="wild-go"
                    onClick={() => edit({ tile: selectedBirth.id, name: '', model: 1, gender: 0 })}
                  >
                    <UserRoundPlus />
                    {b.here}
                    <ArrowRight />
                  </button>
                ) : (
                  <button
                    className="wild-go"
                    disabled={!suggested}
                    onClick={() => suggested && jump(suggested.id)}
                  >
                    <Navigation />
                    {g.suggest}
                  </button>
                ))}
            </div>
          </div>
        ) : !active ? (
          <div className="journey-tip">
            {stage === 'readonly' ? (
              <button className="wild-go" disabled={reconnecting} onClick={login}>
                <Wallet />
                {reconnecting ? t.reconnecting : t.resumeWallet}
              </button>
            ) : (
              <>
                <Compass />
                {prompt}
              </>
            )}
          </div>
        ) : null}
        {s.person && !locked && active && (
          <div className="wild-card">
            {list ? (
              <>
                <CloseButton aria-label={t.close} onClick={() => show(false)} />
                {s.owner && (
                  <span>
                    {l.wood} {s.wood} · {l.ore} {s.ore}
                  </span>
                )}
                <div className="cells">
                  {[...rights, ...mine].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        jump(p.id)
                        mode(true)
                        select([p.id])
                      }}
                    >
                      {labels[state(p)]}　{key(p)}{' '}
                      {p.until > s.block && !p.owner ? ' · ' + (p.until - s.block) + ' blocks' : ''}
                    </button>
                  ))}
                  {!rights.length && !mine.length && l.empty}
                </div>
              </>
            ) : (
              <>
                {s.pending.length > 0 && (
                  <strong>
                    {l.queued}　#{s.deadline} / #{s.block}
                  </strong>
                )}
                {notice && <strong role="status">{notice}</strong>}
                {result.length > 0 && (
                  <strong>
                    {l.discovered} × {result.length}
                  </strong>
                )}
                {info.length > 0 && (
                  <div className="wild-chips">
                    {info.map((id) => {
                      const p = map.get(id)
                      return (
                        <button
                          key={id}
                          aria-pressed={ids.includes(id)}
                          disabled={busy || !!quote || (!!result.length && !!p && !p.sale)}
                          onClick={() => {
                            if (result.length)
                              select((old) =>
                                old.includes(id) ? old.filter((v) => v !== id) : [...old, id],
                              )
                            else choose(id, buying)
                          }}
                        >
                          {p ? labels[state(p)] : l.explore}　{key(point(id))}{' '}
                          {p && !p.owner && p.until > s.block
                            ? ' · ' + (p.until - s.block) + ' blocks'
                            : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
                {focus && (
                  <div>
                    {focus.elevation <= 0 ? l.water : focus.elevation >= 3 ? l.ridge : l.ground} ·{' '}
                    {l.wood} {focus.wood}　{l.ore} {focus.ore}　
                    {focus.owner && shortAddress(focus.owner)} {focus.prepared && l.prepared}
                    <button
                      className="wild-locate"
                      onClick={() => {
                        locate(focus.id)
                      }}
                    >
                      <LocateFixed />
                    </button>
                  </div>
                )}
                {!info.length && !notice && !s.pending.length && <div>{l.hint}</div>}
                {quote && (
                  <div>
                    {quote.action === 'prepare'
                      ? recipe
                      : harvest
                        ? (quote.action === 'wood' ? l.gatherWood : l.gatherOre) + ' × 1'
                        : quote.action === 'expire'
                          ? ''
                          : quote.action === 'buy'
                            ? l.split
                            : l.reserve}
                    <br />
                    {l.gas} {quote.reserve} TVARA　{!quote.canPay && l.low}
                  </div>
                )}
                <div className="wild-actions">
                  {(info.length > 0 || notice || quote) && (
                    <button disabled={busy} onClick={reset}>
                      {t.close}
                    </button>
                  )}
                  {focus && ids.length === 1 && !quote && (
                    <button
                      className="visit-enter"
                      disabled={busy}
                      onClick={() => navigate('/vara/land/' + focus.x + '/' + focus.z)}
                    >
                      {visitCopy[locale].enter}
                    </button>
                  )}
                  {s.person && enabled && canPrepare && !quote && (
                    <button
                      disabled={busy || s.wood < 2 || s.ore < 1}
                      onClick={() => void transact('prepare')}
                    >
                      {recipe}
                    </button>
                  )}
                  {s.person &&
                    enabled &&
                    canGather &&
                    !quote &&
                    (['wood', 'ore'] as const).map(
                      (kind) =>
                        focus[kind] > 0 && (
                          <button key={kind} disabled={busy} onClick={() => void transact(kind)}>
                            {kind === 'wood' ? l.gatherWood : l.gatherOre} +1
                          </button>
                        ),
                    )}

                  {s.person && !enabled && (canGather || canPrepare) && !valid && !expired && (
                    <button className="wild-go" onClick={login}>
                      {t.resumeWallet}
                    </button>
                  )}
                  {(expired || (s.person && (valid || quote))) && (
                    <button
                      className="wild-go"
                      disabled={
                        busy ||
                        (!!quote &&
                          (!quote.canPay ||
                            (quote.action === 'prepare'
                              ? !canPrepare
                              : harvest
                                ? !canGather
                                : !expired && !valid)))
                      }
                      onClick={() => void transact()}
                    >
                      {busy
                        ? '…'
                        : !enabled
                          ? wallet.player
                            ? t.resumeWallet
                            : wallet.account
                              ? t.signIn
                              : t.connect
                          : quote
                            ? l.confirm + ' · ' + quote.value + ' TVARA'
                            : expired
                              ? l.expire
                              : buying
                                ? l.buy + ' · ' + s.buyTotals[ids.length] + ' TVARA'
                                : l.explore + ' · ' + s.exploreTotals[ids.length] + ' TVARA'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
        <div className="wild-switch">
          <button
            className="wild-walk"
            disabled={busy || !!quote || !destination || destination.elevation <= 0}
            title={destination ? key(destination) : undefined}
            onClick={walk}
          >
            <Footprints />
            {stage === 'guest' ? g.try : '3D ' + visitCopy[locale].walk}
          </button>
        </div>
      </ActionBar>
    </>
  )
}
