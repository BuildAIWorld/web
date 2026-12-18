import './wilderness.css'
import { LandVisit, visitCopy } from './LandVisit'
import { genesisCopy } from './copy'
import { useState, useRef, useEffect, useMemo } from 'react'
import {
  Boxes,
  Footprints,
  Map as MapIcon,
  List,
  RotateCw,
  Scan,
  Info,
  Minus,
  Plus,
  LocateFixed,
  Layers,
  X,
} from 'lucide-react'
import {
  openWilderness,
  worldPoint,
  worldId,
  openFrontier,
  type GenesisClient,
  type GenesisSnapshot,
  type GenesisAction,
} from '@myaiworld/vara/wallet'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import type { SceneControls } from '../../app/scene'
import { messages, type Locale } from '../../i18n'
import { shortAddress } from '../world/copy'

type Props = { game: Game; locale: Locale; login: () => void }
type Quote = Awaited<ReturnType<GenesisClient['quote']>>
type Plot = GenesisSnapshot['plots'][number]
type Live = { client: GenesisClient; s: GenesisSnapshot }
function useGenesis({ game: { chain, wallet } }: Props) {
  const [live, set] = useState<Live>()
  const [failed, fail] = useState(false)
  const [retry, attempt] = useState(0)
  const genesis = chain?.genesisHash
  useEffect(() => {
    if (!genesis) return
    let disposed = false,
      client: GenesisClient | undefined,
      timer: number
    async function poll() {
      try {
        client ??= await openWilderness(genesis!, wallet.player)
        if (disposed) return client.close()
        const s = await client.snapshot()
        if (!disposed) {
          set({ client, s })
          fail(false)
        }
      } catch {
        if (!disposed) fail(true)
      }
      if (!disposed) timer = window.setTimeout(poll, 2400)
    }
    void poll()
    return () => {
      disposed = true
      client?.close()
      clearTimeout(timer)
    }
  }, [genesis, wallet.player, retry])
  return {
    live,
    failed,
    retry: () => {
      set(undefined)
      fail(false)
      attempt((n) => n + 1)
    },
  }
}

export function Wilderness(props: Props) {
  const { live, failed, retry } = useGenesis(props)
  const { game, locale } = props
  const l = genesisCopy[locale]
  const t = messages[locale]
  return (
    <div className="wild">
      {failed || game.chain === null ? (
        <div className="wild-error">
          {l.offline}
          <button
            onClick={() => {
              retry()
              game.reconnect()
            }}
          >
            {t.refresh}
          </button>
        </div>
      ) : live ? (
        <Board {...props} {...live} />
      ) : (
        <div className="wild-error">{t.connecting}</div>
      )}
    </div>
  )
}

function Board({
  game: { wallet, loadScene, loadParcel, route, navigate },
  locale,
  login,
  client,
  s,
}: Props & Live) {
  const l = genesisCopy[locale],
    t = messages[locale]
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<SceneControls | undefined>(undefined)
  const visiting = route.plot
  const plot = visiting ? s.plots.find((p) => key(p) === visiting) : undefined
  const [center, move] = useState<number | undefined>(plot?.id)
  const [full, setFull] = useState(false)
  const [menu, openMenu] = useState(false)
  const [stats, openStats] = useState(false)
  const cursor = useRef<HTMLOutputElement>(null)
  const pins = useRef<HTMLDivElement>(null)
  const positionPins = (points: { x: number; y: number }[], close: boolean) => {
    const root = pins.current
    if (!root) return
    root.hidden = close
    points.forEach(({ x, y }, i) => {
      const pin = root.children[i] as HTMLElement | undefined
      if (pin) pin.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
    })
  }
  const [ids, select] = useState<number[]>([])
  const [buying, mode] = useState(false)
  const [quote, review] = useState<Quote & { action: GenesisAction; round: number }>()
  const [busy, wait] = useState(false)
  const [notice, say] = useState('')
  const [result, reveal] = useState<number[]>([])
  const [sceneError, fail] = useState(false)
  const [list, show] = useState(false)
  const last = useRef(s.last?.[0] ?? 0)
  const enabled = !!wallet.connection && !!wallet.player
  const map = useMemo(() => new Map(s.plots.map((p) => [p.id, p])), [s.plots])

  const state = (p: Plot) => titleState(p, s.block, s.owner)
  const rights = s.plots.filter((p) => state(p) === 'priority')
  const mine = s.plots.filter((p) => state(p) === 'mine')
  const selected = ids.map((id) => map.get(id)).filter((p): p is Plot => !!p)
  const labels = l
  const point = worldPoint
  const world = useMemo(() => {
    const plots = s.plots.map((p) => ({
      x: p.x,
      z: p.z,
      private: !!p.owner,
      prepared: p.prepared,
      elevation: p.elevation,
      wood: p.wood,
      ore: p.ore,
    }))
    return {
      plots,
      frontier: openFrontier(s.plots),
      explored: plots,
      centers: s.centers.map((id) => key(point(id))),
      chart: {
        side: s.side,
        full,
        markers: positionPins,
        cursor: (x: number, y: number, cell?: string) => {
          if (!cursor.current) return
          cursor.current.hidden = !cell
          if (cell) {
            cursor.current.textContent = cell
            cursor.current.style.transform = 'translate(' + x + 'px,' + y + 'px)'
          }
        },
      },
      region: 'wilderness',
    }
  }, [s.plots, full])
  function locate(id: number) {
    move(id)
    controls.current?.flyTo?.(key(point(id)))
  }
  function overview() {
    move(undefined)
    controls.current?.reset()
    openMenu(false)
  }
  function switchMap() {
    if (busy || quote) return
    openMenu(false)
    openStats(false)
    show(false)
    move(ids.at(-1))
    setFull(!full)
  }
  function reset() {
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
  }
  function choose(id: number, buy: boolean) {
    if (busy || quote || (buy && !map.has(id))) return
    say('')
    openMenu(false)
    openStats(false)
    show(false)
    reveal([])
    mode(buy)
    move(id)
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
  const onPick = useRef(choose)
  onPick.current = choose
  useEffect(() => {
    if (visiting) return
    let disposed = false
    fail(false)
    if (cursor.current) cursor.current.hidden = true
    const id = (k: string) => {
      const [x, z] = k.split(',').map(Number)
      return worldId(x!, z!)
    }
    loadScene()
      .then((island) => {
        if (disposed || !canvas.current) return
        const view = island(
          canvas.current,
          world,
          (k) => onPick.current(id(k), false),
          (k) => onPick.current(id(k), true),
          () => {},
        )
        controls.current = view
        view.resources(world.plots)
        if (center !== undefined) view.flyTo?.(key(point(center)))
        update(view)
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      controls.current?.dispose()
      controls.current = undefined
    }
  }, [world, loadScene, visiting])
  function update(view: SceneControls) {
    const keys = ids.map((id) => key(point(id)))
    view.update(buying ? [] : keys, true)
    view.focus(buying ? keys[0] : undefined, buying ? keys : [])
  }
  useEffect(() => {
    if (controls.current) update(controls.current)
  }, [ids, buying, world])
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
    mode(true)
    select(won.filter((p) => state(p) === 'priority').map((p) => p.id))
    reveal(won.map((p) => p.id))
  }, [s.last?.[0], visiting])
  const expired = !!s.deadline && s.block >= s.deadline + s.window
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
    wait(true)
    say('')
    try {
      if (!quote) {
        review({ ...(await client.quote(request, ids, s.round)), action: request, round: s.round })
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
    } catch {
      say(l.failed)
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
  const destination = focus ?? map.get(center ?? s.centers[0]!) ?? map.get(s.centers[0]!)
  if (visiting) {
    const exit = () => navigate('/vara', true)
    return plot ? (
      <LandVisit
        key={plot.id}
        {...{ locale, client, plot, s, wallet, login, exit, loadParcel }}
        walk={!!route.walk && plot.elevation > 0}
        visit={(p, walk) =>
          navigate('/vara/land/' + p.x + '/' + p.z + (walk && p.elevation > 0 ? '/walk' : ''), true)
        }
      />
    ) : (
      <div className="wild-error">
        {visitCopy[locale].unknown}
        <button onClick={exit}>{l.map}</button>
      </div>
    )
  }
  const harvest = quote?.action === 'wood' || quote?.action === 'ore'
  return (
    <>
      <canvas ref={canvas} aria-label={l.map} title={full ? l.pan : l.orbit} />
      <output className="chart-cursor" ref={cursor} hidden />
      <div ref={pins} className={'wild-pins' + (full ? ' global' : '')}>
        {s.centers.map((id, i) => (
          <button
            key={id}
            disabled={busy || !!quote}
            onClick={() => jump(id)}
            aria-label={l.origin + (i + 1)}
          >
            <i />
            {String(i + 1).padStart(2, '0')}
          </button>
        ))}
      </div>
      <div className="wild-title">
        <small>VARA　 /　 {full ? s.side + ' × ' + s.side : 'GENESIS'}</small>
        <h1>{l.title}</h1>
        <button
          onClick={() => {
            openMenu(!menu)
            openStats(false)
          }}
          aria-expanded={menu}
        >
          <List />
          {l.centers}
          <b>{s.centers.length}</b>
        </button>
        {menu && (
          <div className="wild-list cells">
            {s.centers.map((id, i) => (
              <button
                key={id}
                aria-pressed={id === center}
                disabled={busy || !!quote}
                onClick={() => jump(id)}
              >
                <i />
                {l.origin}
                {String(i + 1).padStart(2, '0')}
                <small>{key(point(id))}</small>
              </button>
            ))}
          </div>
        )}
        {stats && (
          <div className="wild-stats">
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
            <span>{full ? l.pan : l.orbit}</span>
          </div>
        )}
      </div>
      <div className="wild-tools">
        <button
          aria-label={l.land}
          title={l.land}
          disabled={busy || !!quote}
          onClick={() => {
            show(!list)
            openMenu(false)
            openStats(false)
          }}
        >
          <Layers />
          {mine.length + rights.length > 0 && <b>{mine.length + rights.length}</b>}
        </button>
        <button
          aria-label={l.explored}
          title={l.explored}
          onClick={() => {
            openStats(!stats)
            openMenu(false)
          }}
        >
          <Info />
        </button>
        <button aria-label="Zoom in" onClick={() => controls.current?.scale(1.35)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => controls.current?.scale(0.74)}>
          <Minus />
        </button>
        <button
          aria-label={l.rotate}
          title={l.rotate}
          onClick={() => controls.current?.rotate?.(Math.PI / 4)}
        >
          <RotateCw />
        </button>
        <button aria-label={l.fit} title={l.fit} onClick={overview}>
          <Scan />
        </button>
      </div>
      {sceneError && <div className="wild-error">{l.sceneError}</div>}
      <div className="wild-dock">
        {active && (
          <div className="wild-card">
            {list ? (
              <>
                <button onClick={() => show(false)}>
                  <X />
                </button>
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
                  {enabled && canPrepare && !quote && (
                    <button
                      disabled={busy || s.wood < 2 || s.ore < 1}
                      onClick={() => void transact('prepare')}
                    >
                      {recipe}
                    </button>
                  )}
                  {enabled &&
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
                  {(!enabled || valid || expired || quote) && (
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
                          ? t.connect
                          : quote
                            ? l.confirm + ' · ' + quote.value + ' TVARA'
                            : expired
                              ? l.expire
                              : buying
                                ? l.buy + ' · ' + ids.length + ' TVARA'
                                : l.explore + ' · ' + (ids.length / 100).toFixed(2) + ' TVARA'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
        <div className="wild-switch">
          <button
            aria-pressed={!full}
            disabled={busy || !!quote}
            onClick={() => (full ? switchMap() : overview())}
          >
            <Boxes />
            {l.floating}
          </button>
          <button
            aria-pressed={full}
            disabled={busy || !!quote}
            onClick={() => (!full ? switchMap() : overview())}
          >
            <MapIcon />
            {l.matrix}
          </button>
          <button
            className="wild-walk"
            disabled={busy || !!quote || !destination || destination.elevation <= 0}
            title={destination ? key(destination) : undefined}
            onClick={() =>
              destination && navigate('/vara/land/' + destination.x + '/' + destination.z + '/walk')
            }
          >
            <Footprints />
            3D {visitCopy[locale].walk}
          </button>
        </div>
      </div>
    </>
  )
}
