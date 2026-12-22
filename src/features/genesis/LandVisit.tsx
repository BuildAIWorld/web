import { createPortal } from 'react-dom'
import { WorldStatus } from '../../ui/WorldStatus'
import { guide } from './mapGuide'
import { PendingAction } from '../../ui/feedback'
import { MapToolbar, MapTray, ActionBar } from '../../ui/layout'
import { IconButton } from '../../ui/controls'
import { useRef, useState, useEffect, useMemo } from 'react'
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
import type { GenesisClient, GenesisSnapshot } from '@myaiworld/vara/wallet'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { shortAddress } from '../world/copy'
import { surroundings, type Site, type Node, type Resource } from '../../app/sceneParcel'
import type { MountParcel } from '../../app/sceneParcel'
import { genesisCopy, quoteNotice } from './copy'
import { BirthArrival } from './Birth'
import './visit.css'

export const visitCopy = {
  en: {
    enter: 'Enter plot',
    unknown: 'Unexplored plot',
    walk: 'Walk',
    survey: 'Overview',
    help: 'Tap to walk · Drag to orbit · Select a tree or ore',
    move: 'WASD or tap to walk · Drag to look around',
    estate: 'Estate',
    needed: 'Materials needed',
  },
  'zh-Hans': {
    enter: '进入地块',
    unknown: '地块尚未揭晓',
    walk: '漫游',
    survey: '俯瞰',
    help: '点击移动 · 拖动旋转 · 点选树木或矿石',
    move: 'WASD 或点击移动 · 拖动环视',
    estate: '连片土地',
    needed: '所需材料',
  },
  'zh-Hant': {
    enter: '進入地塊',
    unknown: '地塊尚未揭曉',
    walk: '漫遊',
    survey: '俯瞰',
    help: '點擊移動 · 拖動旋轉 · 點選樹木或礦石',
    move: 'WASD 或點擊移動 · 拖動環視',
    estate: '連片土地',
    needed: '所需材料',
  },
  ja: {
    enter: '区画に入る',
    unknown: '未探索の区画',
    walk: '散策',
    survey: '俯瞰',
    help: 'タップで移動 · ドラッグで回転 · 木や鉱石を選択',
    move: 'WASD またはタップで移動 · ドラッグで見回す',
    estate: '連続した土地',
    needed: '必要な素材',
  },
  ko: {
    enter: '토지 입장',
    unknown: '미탐사 토지',
    walk: '걷기',
    survey: '조감도',
    help: '탭하여 이동 · 드래그하여 회전 · 나무나 광석 선택',
    move: 'WASD 또는 탭하여 이동 · 드래그하여 둘러보기',
    estate: '연결된 토지',
    needed: '필요한 재료',
  },
}

type Plot = GenesisSnapshot['plots'][number]
type Order = 'buy' | 'prepare' | Resource
type Offer = Awaited<ReturnType<GenesisClient['quote']>> & { action: Order }
type Props = {
  mapReturn: HTMLDivElement | null
  launch: React.ReactNode
  arrival: boolean
  loadParcel: Game['loadParcel']
  locale: Locale
  plot: Plot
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
  launch,
  arrival,
  locale,
  plot,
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
  const [arriving, setArriving] = useState(arrival)
  useEffect(() => {
    if (!arriving || scene !== 'ready') return
    const timer = setTimeout(() => setArriving(false), 6200)
    return () => clearTimeout(timer)
  }, [arriving, scene])
  useEffect(() => review(undefined), [client, s.protocol?.rules.version])
  const locked = busy || !!quote
  const { parcels, area } = useMemo(() => surroundings(s.plots, plot), [s.plots, plot])
  const live = useRef({ locked, visit, parcels, walk })
  live.current = { locked, visit, parcels, walk }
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
        )
        controls.current.view(live.current.walk)
        setScene('ready')
      })
      .catch(() => {
        if (!cancelled) setScene('failed')
      })
    return () => {
      cancelled = true
      controls.current?.dispose()
      controls.current = undefined
    }
  }, [loadParcel])
  useEffect(() => controls.current?.view(walk), [walk])
  useEffect(() => controls.current?.refresh(parcels), [parcels])
  const state = titleState(plot, s.block, s.owner)
  const ready = !!wallet.connection && !!s.person && !s.transfers.outgoing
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
        review({ ...(await client.quote(action, [plot.id], s.round, undefined, s)), action })
        return
      }
      await quote.submit(wallet.connection)
      controls.current?.act(action)
      review(undefined)
      say(action === 'buy' ? l.bought : action === 'prepare' ? l.prepared : l[action] + ' +1')
    } catch (error) {
      say(quoteNotice(l, error) ?? l.failed)
      review(undefined)
    } finally {
      wait(false)
    }
  }
  const terrain = plot.elevation <= 0 ? l.water : plot.elevation >= 3 ? l.ridge : l.ground
  return (
    <section
      className="visit"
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
      {scene === 'loading' && <WorldStatus title={t.loadingTerrain} />}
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
          <div className="plot-measurements">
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
      </div>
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
      {scene === 'failed' && <div className="wild-error">{l.sceneError}</div>}
      <MapTray className="visit-bottom">
        {s.owner && (
          <div className="visit-bag">
            <Backpack />
            {l.inventory}　{l.wood} {s.wood} · {l.ore} {s.ore}
          </div>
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
              <small>{plot.elevation <= 0 ? l.orbit : walk ? v.move : v.help}</small>
            )}
            <ActionBar className="visit-bar">
              {plot.elevation > 0 && (
                <button
                  onClick={() => {
                    visit(plot, !walk)
                  }}
                >
                  {walk ? <Map /> : <Footprints />}
                  {walk ? v.survey : v.walk}
                </button>
              )}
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
