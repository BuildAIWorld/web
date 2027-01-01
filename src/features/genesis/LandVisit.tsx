import { progressLabel, type Operation } from './transaction'
import { PurchaseQuote, PurchaseReceipt } from './PurchaseQuote'
import { createPortal } from 'react-dom'
import { WorldStatus } from '../../ui/WorldStatus'
import { guide } from './mapGuide'
import { PendingAction } from '../../ui/feedback'
import { MapToolbar, MapTray, ActionBar } from '../../ui/layout'
import { Button, CloseButton, IconButton, Panel, Text } from '../../ui/controls'
import { landform, surfaceLabel, weatherLabel, type Conditions } from './climate'
import { useVisitSurface } from './visitSurface'
import { travelCopy, preparePurchase, purchaseSummary, usesSurveySurface } from './travel'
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
  ChevronDown,
  Tag,
  Navigation,
  LocateFixed,
  CircleHelp,
} from 'lucide-react'
import type { GenesisClient, GenesisSnapshot } from '@myaiworld/vara/game'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { shortAddress } from '../world/copy'
import { surroundings, type Site, type Node, type Resource } from '../../app/sceneParcel'
import type { MountParcel } from '../../app/sceneParcel'
import { genesisCopy, quoteNotice } from './copy'
import { feeAmount, feeSplit } from './fees'
import { useOrderNotice, useQuoteScope } from './useGenesis'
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
  const [expanded, expand] = useState(
    () => !window.matchMedia('(max-width: 650px), (max-height: 560px)').matches,
  )
  const [tips, showTips] = useState(false)
  const [target, pick] = useState<Node>()
  const [quote, review] = useState<Offer>()
  const [operation, wait] = useState<Operation>()
  const busy = !!operation
  const quoteScope = useQuoteScope(client, s, offline)
  const { notice, say, pending, result: orderResult } = useOrderNotice(s, locale)
  const [scene, setScene] = useState<'loading' | 'ready' | 'failed'>('loading')
  const currentPlot = useRef(plot.id)
  const [attempt, retry] = useState(0)
  const [readAttempt, retryRead] = useState(0)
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
  useEffect(
    () => review(undefined),
    [
      client,
      offline,
      s.capabilities?.buy,
      s.protocol?.rules.version,
      s.nextRuleBlock,
      s.limits.current.version,
      s.limits.next?.version,
      s.person?.serial,
      s.person?.controllerVersion,
      s.position?.revision,
    ],
  )
  const { figures, button, panel, open, bubble } = useNeighborhood(
    { client, s },
    people,
    plot.id,
    locale,
    wallet,
    offline,
  )
  const { parcels: nearby, area } = useMemo(
    () => surroundings(byCoordinate ?? s.plots, plot, usesSurveySurface(s.protocol?.terrain) ? 3 : 2),
    [byCoordinate, s.plots, plot, s.protocol?.terrain],
  )
  const { parcels, loading, failed } = useVisitSurface(client, s, plot.id, nearby, readAttempt)
  const locked = busy || !!quote || open || loading
  const available = !!parcels
  const live = useRef({ locked, visit, parcels, walk, climate, figures, onReady })
  live.current = { locked, visit, parcels, walk, climate, figures, onReady }
  useEffect(() => {
    if (!available) return
    let cancelled = false
    loadParcel()
      .then((mountParcel) => {
        if (cancelled || !canvas.current || !live.current.parcels) return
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
  }, [loadParcel, attempt, available, client, s.protocol?.world])
  useEffect(() => {
    if (climate) controls.current?.weather(climate)
  }, [climate])
  useEffect(() => controls.current?.view(walk), [walk])
  useLayoutEffect(() => {
    if (!parcels || loading) return
    try {
      controls.current?.refresh(parcels)
    } catch {
      setScene('failed')
    }
  }, [parcels, loading])
  useEffect(() => {
    if (!loading) controls.current?.residents(figures)
  }, [figures, parcels, loading])
  const state = titleState(plot, s.block, s.owner)
  const travel = travelCopy(locale)
  const here = s.plots.find((p) => p.id === s.position?.id)
  const hasClimate = s.capabilities?.climate
  const ready = !offline && !!wallet.connection && !!s.person && !s.transfers.outgoing
  useEffect(() => {
    if (s.transfers.outgoing) review(undefined)
  }, [s.transfers.outgoing?.ticket])
  const gather = state === 'mine' || state === 'available'
  const buy = state === 'available' || state === 'priority'
  const buyingPending =
    s.capabilities?.purchaseReceipt && s.latest?.action === 2 && s.latest.state === 1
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
    if (action === 'buy' && buyingPending) {
      review(undefined)
      pending(s.latest?.nonce)
      return
    }
    if (action === 'buy' && (!s.capabilities?.buy || s.buyTotals?.[1] === undefined)) return
    wait({ kind: action, phase: quote ? 'sign' : 'quote' })
    say('')
    try {
      if (!quote) {
        const check = quoteScope()
        const trip =
          action === 'buy' && s.capabilities?.purchaseReceipt
            ? await preparePurchase(client, s, [plot.id])
            : undefined
        const offer = trip ?? (await client.quote(action, [plot.id], s.round, undefined, s))
        check()
        if (currentPlot.current === plot.id) review({ ...offer, action, trip })
        return
      }
      const receipt = await quote.submit(wallet.connection, (phase) =>
        wait({ kind: action, phase }),
      )
      if (currentPlot.current !== plot.id) return
      if (action === 'buy' && s.capabilities?.purchaseReceipt) {
        if (receipt.ids.includes(plot.id)) controls.current?.act(action)
        review(undefined)
        say(purchaseSummary(locale, receipt) ?? l.pendingReceipt, receipt)
        return
      }
      controls.current?.act(action)
      review(undefined)
      say(action === 'buy' ? l.bought : action === 'prepare' ? l.prepared : l[action] + ' +1')
    } catch (error) {
      if (currentPlot.current !== plot.id) return
      if (error instanceof Error && error.message === 'RECEIPT_PENDING') {
        review(undefined)
        pending(quote?.nonce)
        return
      }
      say(
        error instanceof Error && ['UNREACHABLE', 'UNKNOWN_STEP', 'TOO_FAR'].includes(error.message)
          ? travel.unreachable
          : (quoteNotice(l, error) ?? l.failed),
      )
      review(undefined)
    } finally {
      wait(undefined)
    }
  }
  const confirm = quote && (
    <PendingAction
      pending={busy}
      className="wild-go"
      disabled={!quote.canPay}
      onClick={() => void order(quote.action)}
    >
      {operation ? progressLabel(locale, operation) : l.confirm + ' · ' + quote.value + ' TVARA'}
    </PendingAction>
  )
  const terrain = landform(plot.elevation, locale)
  return (
    <section
      className="visit"
      data-scene={failed && scene === 'loading' ? 'failed' : scene}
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
      {!failed &&
        (scene === 'loading' || loading) &&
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
      <div className="visit-tag" lang={locale}>
        <Panel className="plot-info" tone={state === 'mine' ? 'owned' : 'primary'}>
          <Button
            className="plot-toggle"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            <Text className="plot-badge">
              {state === 'mine' ? (
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none">
                  <path
                    fillRule="evenodd"
                    d="M12 1 22 5v7q-1 7-10 11Q3 19 2 12V5ZM5 10l7-5 7 5-1.4 1.4V16H14v-4h-4v4H6.4v-4.6Z"
                  />
                </svg>
              ) : (
                <Tag />
              )}
              {l[state]}
            </Text>
            <ChevronDown />
          </Button>
          <div className="plot-heading">
            <h1>
              {l.plot} <bdi>#{plot.id}</bdi>
            </h1>
            {expanded && <small>16 × 16 m</small>}
          </div>
          {expanded && (
            <>
              <span className="plot-terrain">
                {terrain}
                {plot.owner && state !== 'mine' && ' · ' + shortAddress(plot.owner)}
                {plot.prepared && ' · ' + l.prepared}
                {area > 256 && (
                  <span>
                    {v.estate} · {area} m²
                  </span>
                )}
              </span>
              {hasClimate && (
                <span className="world-clock">{climate ? weatherLabel(climate, locale) : '—'}</span>
              )}
              <div className="plot-measurements">
                {hasClimate && <span>{climate?.surface ? surfaceLabel(climate) : '—'}</span>}
                <span>
                  {guide[locale].coords}
                  {locale.startsWith('zh') || locale === 'ja' ? '：' : ': '}
                  <bdi>
                    {plot.x}, {plot.z}
                  </bdi>
                </span>
              </div>
              <div className="visit-stock">
                <TreePine aria-label={l.wood} /> {plot.wood} <Pickaxe aria-label={l.ore} />{' '}
                {plot.ore}
                {s.capabilities?.neighbors && button}
              </div>
            </>
          )}
          {here &&
            (here.id === plot.id ? (
              <Text className={expanded && ready ? 'plot-here plot-here-expanded' : 'plot-here'}>
                <Navigation /> {travel.here} {key(here)}
              </Text>
            ) : (
              <>
                {(expanded || !ready) && (
                  <Button
                    className="plot-return"
                    disabled={locked}
                    onClick={() => visit(here, walk)}
                    aria-label={travel.back + ' · ' + key(here)}
                    title={travel.back}
                  >
                    <LocateFixed /> {travel.here} {key(here)}
                  </Button>
                )}
                {ready && (
                  <Button variant="primary" disabled={locked} onClick={commute}>
                    <Navigation /> {travel.move}
                  </Button>
                )}
              </>
            ))}
        </Panel>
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
      {(scene === 'failed' || failed) && (
        <div className="wild-error" role="alert">
          {l.sceneError}
          <Button
            onClick={() => {
              if (failed) {
                retryRead((n) => n + 1)
              } else {
                setScene('loading')
                retry((n) => n + 1)
              }
            }}
          >
            {l.retry}
          </Button>
        </div>
      )}
      <MapTray className="visit-bottom">
        {streamFailed && parcels && !loading && (
          <Button onClick={() => controls.current?.refresh(parcels)}>
            {l.sceneError} · {l.retry}
          </Button>
        )}
        {notice &&
          (orderResult?.purchase ? (
            <div className="wild-card">
              <CloseButton aria-label={t.close} onClick={() => say('')} />
              <PurchaseReceipt locale={locale} receipt={orderResult} fallback={notice} />
            </div>
          ) : (
            <strong role="status">{notice}</strong>
          ))}
        {operation && !quote ? (
          <PendingAction pending className="wild-go">
            <span role="status">{progressLabel(locale, operation)}</span>
          </PendingAction>
        ) : quote?.trip && ready ? (
          <div className="wild-card">
            <CloseButton aria-label={t.close} disabled={busy} onClick={cancel} />
            <div className="plot-head">
              <div className="plot-title">
                {l.buy}
                <span>{key(plot)}</span>
              </div>
            </div>
            <PurchaseQuote trip={quote.trip} locale={locale} rules={s.protocol?.rules} />
            <div className="wild-actions">{confirm}</div>
          </div>
        ) : quote && ready ? (
          <div className="visit-offer">
            <b>
              {names[quote.action]} · {key(plot)}
            </b>
            <span>
              {quote.action === 'prepare'
                ? recipe
                : quote.action === 'buy'
                  ? l.saleFee + ' · ' + feeSplit(locale, s.protocol?.rules, 'buy', quote.value)
                  : l[quote.action] + ' × 1'}
            </span>
            <span>
              {l.gas} {quote.reserve} TVARA {!quote.canPay && l.low}
            </span>
            <span>
              {travel.total} {feeAmount(locale, quote.maximum)}
            </span>
            <div>
              <Button disabled={busy} onClick={cancel}>
                {t.close}
              </Button>
              {confirm}
            </div>
          </div>
        ) : (
          <>
            {target ? (
              <Button className="visit-target" disabled={busy} onClick={cancel}>
                {l[target.kind]} · {plot[target.kind]} /{' '}
                {plot.initial[target.kind === 'wood' ? 0 : 1]}　×
              </Button>
            ) : (
              tips && <small>{walk ? v.move : v.help}</small>
            )}
            <ActionBar className="visit-bar">
              <IconButton
                aria-label={t.controls}
                aria-expanded={tips}
                onClick={() => showTips(!tips)}
              >
                <CircleHelp />
              </IconButton>
              <Button
                onClick={() => {
                  visit(plot, !walk)
                }}
              >
                {walk ? <Map /> : <Footprints />}
                {walk ? v.survey : v.walk}
              </Button>
              {launch}
              {s.person && !wallet.connection && (buy || gather || prepare) && (
                <Button variant="primary" className="wild-go" onClick={login}>
                  {t.resumeWallet}
                </Button>
              )}
              {ready && buy && (
                <Button
                  variant="primary"
                  className="wild-go"
                  disabled={
                    busy ||
                    (!buyingPending && (!s.capabilities?.buy || s.buyTotals?.[1] === undefined))
                  }
                  onClick={() => void order('buy')}
                >
                  {buyingPending ? l.pending : l.buy + ' · ' + feeAmount(locale, s.buyTotals?.[1])}
                </Button>
              )}
              {ready &&
                gather &&
                (['wood', 'ore'] as const).map(
                  (k) =>
                    plot[k] > 0 &&
                    (!target || target.kind === k) && (
                      <Button
                        key={k}
                        variant={target ? 'primary' : 'secondary'}
                        className={target ? 'wild-go' : ''}
                        disabled={busy}
                        onClick={() => void order(k)}
                      >
                        {k === 'wood' ? <TreePine /> : <Pickaxe />}
                        {names[k]}
                      </Button>
                    ),
                )}
              {ready && prepare && (
                <Button
                  disabled={busy || s.wood < 2 || s.ore < 1}
                  title={v.needed + ' · ' + recipe}
                  onClick={() => void order('prepare')}
                >
                  {l.prepare} · {recipe}
                </Button>
              )}
            </ActionBar>
          </>
        )}
      </MapTray>
    </section>
  )
}
