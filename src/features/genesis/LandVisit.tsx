import { createPortal } from 'react-dom'
import { WorldStatus } from '../../ui/WorldStatus'
import { guide } from './mapGuide'
import { PendingAction } from '../../ui/feedback'
import { MapToolbar, MapTray, ActionBar } from '../../ui/layout'
import { IconButton } from '../../ui/controls'
import { surfaceLabel, weatherLabel, type Conditions } from './climate'
import { travelCopy, purchaseCopy, preparePurchase, purchaseOf } from './travel'
import { useRef, useState, useEffect, useMemo, useLayoutEffect } from 'react'
import {
  ArrowLeft,
  Footprints,
  Map,
  Scan,
  TreePine,
  Pickaxe,
  Plus,
  Minus,
  Backpack,
} from 'lucide-react'
import { worldPoint, type GenesisClient, type GenesisSnapshot } from '@myaiworld/vara/wallet'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { shortAddress } from '../world/copy'
import { surroundings, type Site, type Node, type Resource } from '../../app/sceneParcel'
import type { MountParcel } from '../../app/sceneParcel'
import { genesisCopy, quoteNotice } from './copy'
import type { Walker } from './neighbors'
import { useNeighborhood } from './Neighborhood'
import { BirthArrival } from './Birth'
import './visit.css'

export const visitCopy = {
  en: {
    enter: 'Enter plot',
    unknown: 'Unexplored plot',
    walk: 'Walk',
    survey: 'Overview',
    help: 'WASD or tap to move · Tap neighbors to view · Drag to orbit',
    move: 'WASD or tap to walk · Drag to look around',
    estate: 'Estate',
    needed: 'Materials needed',
  },
  'zh-Hans': {
    enter: '进入地块',
    unknown: '地块尚未揭晓',
    walk: '漫游',
    survey: '俯瞰',
    help: 'WASD 或点地移动 · 点邻地查看 · 拖动旋转',
    move: 'WASD 或点击移动 · 拖动环视',
    estate: '连片土地',
    needed: '所需材料',
  },
  'zh-Hant': {
    enter: '進入地塊',
    unknown: '地塊尚未揭曉',
    walk: '漫遊',
    survey: '俯瞰',
    help: 'WASD 或點地移動 · 點鄰地查看 · 拖動旋轉',
    move: 'WASD 或點擊移動 · 拖動環視',
    estate: '連片土地',
    needed: '所需材料',
  },
  ja: {
    enter: '区画に入る',
    unknown: '未探索の区画',
    walk: '散策',
    survey: '俯瞰',
    help: 'WASD・タップで移動 · 隣をタップで表示 · ドラッグで回転',
    move: 'WASD またはタップで移動 · ドラッグで見回す',
    estate: '連続した土地',
    needed: '必要な素材',
  },
  ko: {
    enter: '토지 입장',
    unknown: '미탐사 토지',
    walk: '걷기',
    survey: '조감도',
    help: 'WASD 또는 탭으로 이동 · 인접 토지 탭으로 보기 · 드래그 회전',
    move: 'WASD 또는 탭하여 이동 · 드래그하여 둘러보기',
    estate: '연결된 토지',
    needed: '필요한 재료',
  },
}

type Plot = GenesisSnapshot['plots'][number]
type Order = 'buy' | 'prepare' | Resource
type Offer = Awaited<ReturnType<GenesisClient['quote']>> & {
  action: Order
  trip?: Awaited<ReturnType<typeof preparePurchase>>
}
type Props = {
  mapReturn: HTMLDivElement | null
  people: Walker[]
  climate?: Conditions
  offline: boolean
  commute: () => void
  launch: React.ReactNode
  arrival: boolean
  initialLoad?: boolean
  onReady?: () => void
  loadParcel: Game['loadParcel']
  locale: Locale
  plot: Plot
  byCoordinate?: ReadonlyMap<string, Plot>
  s: GenesisSnapshot
  client: GenesisClient
  wallet: Game['wallet']
  login: () => void
  exit: () => void
  walk: boolean
  visit: (p: Site, walk: boolean) => void
}
export function LandVisit({
  mapReturn,
  people,
  launch,
  climate,
  offline,
  commute,
  arrival,
  initialLoad,
  onReady,
  locale,
  plot,
  byCoordinate,
  s,
  client,
  wallet,
  login,
  exit,
  visit,
  walk,
  loadParcel,
}: Props) {
  const l = genesisCopy[locale],
    v = visitCopy[locale],
    t = messages[locale]
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<ReturnType<MountParcel> | undefined>(undefined)
  const [target, pick] = useState<Node>()
  const [quote, review] = useState<Offer>()
  const [busy, wait] = useState(false)
  const [notice, say] = useState('')
  const [scene, setScene] = useState<'loading' | 'ready' | 'failed'>('loading')
  const currentPlot = useRef(plot.id)
  const [attempt, retry] = useState(0)
  const [streamFailed, reportFailure] = useState(false)
  const [arriving, setArriving] = useState(arrival)
  useLayoutEffect(() => {
    currentPlot.current = plot.id
    pick(undefined)
    review(undefined)
    say('')
  }, [plot.id])
  useEffect(() => {
    if (!arriving || scene !== 'ready') return
    const timer = setTimeout(() => setArriving(false), 6200)
    return () => clearTimeout(timer)
  }, [arriving, scene])
  useEffect(() => review(undefined), [client, s.protocol?.rules.version])
  const { figures, button, panel, open, bubble } = useNeighborhood(
    { client, s },
    people,
    plot.id,
    locale,
    wallet,
    offline,
  )
  const locked = busy || !!quote || open
  const { parcels, area } = useMemo(
    () => surroundings(byCoordinate ?? s.plots, plot, 2),
    [byCoordinate, s.plots, plot],
  )
  const live = useRef({ locked, visit, parcels, walk, climate, figures, onReady })
  live.current = { locked, visit, parcels, walk, climate, figures, onReady }
  useEffect(() => {
    let cancelled = false
    loadParcel()
      .then((mountParcel) => {
        if (cancelled || !canvas.current) return
        controls.current = mountParcel(
          canvas.current,
          live.current.parcels,
          (n) => {
            if (!n || !live.current.locked) {
              pick(n)
              if (n) say('')
            }
          },
          (p) => {
            if (!live.current.locked) live.current.visit(p, live.current.walk)
          },
          () => live.current.locked,
          s.person?.model ?? 1,
          arriving,
          () => {
            if (cancelled) return
            live.current.onReady?.()
            setScene('ready')
          },
          reportFailure,
        )
        controls.current.residents(live.current.figures)
        controls.current.view(live.current.walk)
        controls.current.weather(live.current.climate)
      })
      .catch(() => {
        if (!cancelled) setScene('failed')
      })
    return () => {
      cancelled = true
      controls.current?.dispose()
      controls.current = undefined
    }
  }, [loadParcel, attempt])
  useEffect(() => {
    if (climate) controls.current?.weather(climate)
  }, [climate])
  useEffect(() => controls.current?.view(walk), [walk])
  useLayoutEffect(() => controls.current?.refresh(parcels), [parcels])
  useEffect(() => controls.current?.residents(figures), [figures])
  const state = titleState(plot, s.block, s.owner)
  const travel = travelCopy(locale),
    buyText = purchaseCopy(locale)
  const here = s.plots.find((p) => p.id === s.position?.id)
  const ready = !offline && !!wallet.connection && !!s.person && !s.transfers.outgoing
  useEffect(() => {
    if (s.transfers.outgoing) review(undefined)
  }, [s.transfers.outgoing?.ticket])
  const gather = state === 'mine' || state === 'public'
  const buy = state === 'available' || state === 'priority'
  const prepare = state === 'mine' && !plot.prepared && plot.elevation > 0 && plot.elevation <= 3
  const recipe = '2 ' + l.wood + ' · 1 ' + l.ore
  const names = { wood: l.gatherWood, ore: l.gatherOre, buy: l.buy, prepare: l.prepare }
  const cancel = () => {
    review(undefined)
    say('')
    pick(undefined)
    controls.current?.clear()
  }
  async function order(action: Order) {
    if (!wallet.connection || !wallet.player) return login()
    wait(true)
    say('')
    try {
      if (!quote) {
        const trip =
          action === 'buy' && s.deployment === 28
            ? await preparePurchase(client, s, [plot.id])
            : undefined
        const offer = trip ?? (await client.quote(action, [plot.id], s.round, undefined, s))
        if (currentPlot.current === plot.id) review({ ...offer, action, trip })
        return
      }
      const receipt = await quote.submit(wallet.connection)
      if (currentPlot.current !== plot.id) return
      const purchase = purchaseOf(receipt)
      if (purchase) {
        if (receipt.ids.includes(plot.id)) controls.current?.act(action)
        review(undefined)
        say(
          [
            buyText.reasons[purchase.cells[0]!.reason],
            travel.fare + ' ' + purchase.fare + ' TVARA',
            l.refund + ' ' + receipt.refund + ' TVARA',
          ].join(' · '),
        )
        return
      }
      controls.current?.act(action)
      review(undefined)
      say(action === 'buy' ? l.bought : action === 'prepare' ? l.prepared : l[action] + ' +1')
    } catch (error) {
      if (currentPlot.current !== plot.id) return
      say(
        error instanceof Error && ['UNREACHABLE', 'UNKNOWN_STEP'].includes(error.message)
          ? travel.unreachable
          : (quoteNotice(l, error) ?? l.failed),
      )
      review(undefined)
    } finally {
      wait(false)
    }
  }
  const terrain = plot.elevation <= 0 ? l.water : plot.elevation >= 3 ? l.ridge : l.ground
  return (
    <section
      className="visit"
      data-scene={scene}
      onClickCapture={arriving ? () => setArriving(false) : undefined}
      onWheel={arriving ? () => setArriving(false) : undefined}
    >
      <canvas ref={canvas} aria-label={l.plot + ' ' + key(plot)} />
      {mapReturn &&
        createPortal(
          <IconButton
            className="visit-back"
            aria-label={t.continentMap}
            title={t.continentMap}
            onClick={exit}
            disabled={busy}
          >
            <ArrowLeft aria-hidden="true" />
            <span>{t.continentMap}</span>
          </IconButton>,
          mapReturn,
        )}
      {scene === 'loading' &&
        (initialLoad && !attempt ? (
          <WorldStatus title={t.loadingTerrain} />
        ) : (
          <small className="visit-wait" role="status">
            {t.loadingTerrain}
          </small>
        ))}
      {arriving && scene === 'ready' && s.person && walk && (
        <BirthArrival person={s.person} x={plot.x} z={plot.z} locale={locale} />
      )}
      <div className="visit-tag">
        <div className="plot-info">
          <div className="plot-heading">
            <h1>
              {l.plot} <bdi>#{plot.id}</bdi>
            </h1>
            <small>16 × 16 m</small>
          </div>
          <span>
            {terrain} · {l[state]} {plot.owner && shortAddress(plot.owner)}{' '}
            {plot.prepared && ' · ' + l.prepared}
          </span>
          {area > 256 && (
            <span>
              {v.estate} · {area} m²
            </span>
          )}
          {climate && <span className="world-clock">{weatherLabel(climate, locale)}</span>}
          <div className="plot-measurements">
            {climate?.surface && <span>{surfaceLabel(climate)}</span>}
            <span>
              {guide[locale].coords}
              {locale.startsWith('zh') || locale === 'ja' ? '：' : ': '}
              <bdi>
                {plot.x}, {plot.z}
              </bdi>
            </span>
          </div>
          <div className="visit-stock">
            <TreePine aria-label={l.wood} /> {plot.wood} <Pickaxe aria-label={l.ore} /> {plot.ore}
          </div>
        </div>
        {[23, 28].includes(s.deployment) && button}
      </div>
      {panel}
      {bubble && <span className="resident-label speaking self">{bubble}</span>}
      <MapToolbar floating aria-label={t.controls} className="visit-zoom">
        <IconButton aria-label={t.zoomIn} onClick={() => controls.current?.zoom(0.8)}>
          <Plus />
        </IconButton>
        <IconButton aria-label={t.zoomOut} onClick={() => controls.current?.zoom(1.25)}>
          <Minus />
        </IconButton>
        <IconButton
          title={l.fit}
          aria-label={l.fit}
          onClick={() => {
            controls.current?.view(false)
            if (walk) visit(plot, false)
          }}
        >
          <Scan />
        </IconButton>
      </MapToolbar>
      {scene === 'failed' && (
        <div className="wild-error" role="alert">
          {l.sceneError}
          <button
            onClick={() => {
              setScene('loading')
              retry((n) => n + 1)
            }}
          >
            {l.retry}
          </button>
        </div>
      )}
      <MapTray className="visit-bottom">
        {streamFailed && (
          <button onClick={() => controls.current?.refresh(parcels)}>
            {l.sceneError} · {l.retry}
          </button>
        )}
        {s.owner && (
          <div className="visit-bag">
            <Backpack />
            {l.inventory}　{l.wood} {s.wood} · {l.ore} {s.ore}
          </div>
        )}
        {here && here.id !== plot.id && (
          <ActionBar className="visit-bar">
            <span>
              {travel.view} {key(plot)} · {travel.here} {key(here)}
            </span>
            <button disabled={locked} onClick={() => visit(here, walk)}>
              {travel.back}
            </button>
            {ready && (
              <button disabled={locked} onClick={commute}>
                {travel.move}
              </button>
            )}
          </ActionBar>
        )}
        {notice && <strong role="status">{notice}</strong>}
        {quote && ready ? (
          <div className="visit-offer">
            <b>
              {names[quote.action]} · {key(plot)}
            </b>
            <span>
              {quote.action === 'prepare'
                ? recipe
                : quote.action === 'buy'
                  ? l.split
                  : l[quote.action] + ' × 1'}
            </span>
            {quote.trip && (
              <>
                <span>
                  {travel.steps} {quote.trip.path.length - 1} · {travel.fare} {quote.trip.fare}{' '}
                  TVARA · {buyText.deposit} {quote.trip.deposit} TVARA
                </span>
                <details>
                  <summary>
                    {travel.route} · #{quote.trip.validBefore}
                  </summary>
                  {quote.trip.path.map((id) => key(worldPoint(id))).join(' → ')}
                </details>
                <span>{buyText.risk}</span>
                <span>
                  {travel.total} {quote.maximum} TVARA
                </span>
              </>
            )}
            <span>
              {l.gas} {quote.reserve} TVARA {!quote.canPay && l.low}
            </span>
            <div>
              <button disabled={busy} onClick={cancel}>
                {t.close}
              </button>
              <PendingAction
                pending={busy}
                className="wild-go"
                disabled={!quote.canPay}
                onClick={() => void order(quote.action)}
              >
                {busy ? '…' : l.confirm + ' · ' + quote.value + ' TVARA'}
              </PendingAction>
            </div>
          </div>
        ) : (
          <>
            {target ? (
              <button className="visit-target" disabled={busy} onClick={cancel}>
                {l[target.kind]} · {plot[target.kind]} /{' '}
                {plot.initial[target.kind === 'wood' ? 0 : 1]}　×
              </button>
            ) : (
              <small>{walk ? v.move : v.help}</small>
            )}
            <ActionBar className="visit-bar">
              <button
                onClick={() => {
                  visit(plot, !walk)
                }}
              >
                {walk ? <Map /> : <Footprints />}
                {walk ? v.survey : v.walk}
              </button>
              {launch}
              {s.person && !wallet.connection && (buy || gather || prepare) && (
                <button className="wild-go" onClick={login}>
                  {t.resumeWallet}
                </button>
              )}
              {ready && buy && (
                <button className="wild-go" disabled={busy} onClick={() => void order('buy')}>
                  {l.buy} · {s.buyTotals[1]} TVARA
                </button>
              )}
              {ready &&
                gather &&
                (['wood', 'ore'] as const).map(
                  (k) =>
                    plot[k] > 0 &&
                    (!target || target.kind === k) && (
                      <button
                        key={k}
                        className={target ? 'wild-go' : ''}
                        disabled={busy}
                        onClick={() => void order(k)}
                      >
                        {k === 'wood' ? <TreePine /> : <Pickaxe />}
                        {names[k]}
                      </button>
                    ),
                )}
              {ready && prepare && (
                <button
                  disabled={busy || s.wood < 2 || s.ore < 1}
                  title={v.needed + ' · ' + recipe}
                  onClick={() => void order('prepare')}
                >
                  {l.prepare} · {recipe}
                </button>
              )}
            </ActionBar>
          </>
        )}
      </MapTray>
    </section>
  )
}
