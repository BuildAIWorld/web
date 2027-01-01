import { progressLabel, type Operation } from './transaction'
import { PendingAction } from '../../ui/feedback'
import { MapToolbar, ActionBar } from '../../ui/layout'
import { WorldStatus } from '../../ui/WorldStatus'
import { Button, CloseButton, IconButton } from '../../ui/controls'
import { useNeighbors } from './neighbors'
import { direct } from '../../app/direct'
import { useClimate } from './useClimate'
import { landform, surfaceLabel, weatherLabel } from './climate'
import { PurchaseQuote, PurchaseReceipt } from './PurchaseQuote'
import { Capacity, noSurvey } from './Capacity'
import { TravelLog } from './TravelLog'
import {
  arrivedOnly,
  prepareTravel,
  surveyAllowance,
  surveyDraft,
  surveyExpired,
  travelCopy,
  preparePurchase,
  purchaseSummary,
  discoveries,
  resumePurchase,
} from './travel'
import type { Live, useGenesis } from './useGenesis'
import { transferCopy } from './transferCopy'
import { ceremony } from './ceremonyCopy'
import { OriginDialog } from './OriginDialog'
import './wilderness.css'
import { birthSuggestions, guide, mapStage } from './mapGuide'
import { walletLabel } from '../auth/WalletStatus'
import { Compass, MapPin, Wallet, ArrowRight, TreePine, Pickaxe, Navigation } from 'lucide-react'
import './journey.css'
import { Birth, type Draft } from './Birth'
import { birthCopy } from './birthCopy'
import { UserRoundPlus } from 'lucide-react'
import { LandVisit, visitCopy } from './LandVisit'
import { genesisCopy, quoteNotice, surveyRefresh } from './copy'
import { feeAmount, feeSplit } from './fees'
import { useOrderNotice, useQuoteScope } from './useGenesis'
import { useState, useRef, useEffect, useMemo, useImperativeHandle, useLayoutEffect } from 'react'
import {
  Footprints,
  CircleHelp,
  ChevronDown,
  Scan,
  Info,
  Minus,
  Plus,
  LocateFixed,
  LogIn,
  MapPinPlus,
  Mountain,
  Sprout,
  UserRound,
  Layers,
} from 'lucide-react'
import {
  worldPoint,
  type GenesisClient,
  type GenesisSnapshot,
  type GenesisAction,
} from '@myaiworld/vara/game'
import { key, titleState } from '@myaiworld/game-core'
import type { Game } from '../../app/useGame'
import { AtlasStyleSelect } from './AtlasStyleSelect'
import { preferredStyle } from './atlasStyle'
import { mountAtlas, type Atlas } from './atlasMap'
import { AtlasLegend, AtlasPreview } from './AtlasPreview'
import { SurveyStatus } from './SurveyStatus'
import { coverage, inside, plotLookup, revealed, pendingCells, removeVisit, type Point } from './atlasData'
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
type Trip = Awaited<ReturnType<typeof prepareTravel>>
type Request = Exclude<Operation['kind'], 'resume'>
type Plot = GenesisSnapshot['plots'][number]
export function Wilderness(props: Props & { world: ReturnType<typeof useGenesis> }) {
  const { live, failed, retry, delivery } = props.world
  const { game, locale } = props
  const initialized = useRef(false)
  const checking = !initialized.current && game.wallet.phase === 'checking' && !game.route.plot
  useLayoutEffect(() => {
    if (live && !checking) initialized.current = true
  }, [live, checking])
  if (live && !checking)
    return (
      <div className="wild">
        {failed && (
          <span className="birth-offline" role="alert">
            {delivery ? genesisCopy[locale].delivery : ceremony[locale].offline}
          </span>
        )}
        <Board
          key={props.world.scope}
          {...props}
          {...live}
          offline={failed}
          initial={!initialized.current}
        />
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
  if (!live && delivery) return <WorldStatus title={l.delivery} />
  if (!live && game.chain && failed)
    return (
      <WorldStatus
        problem="data"
        title={l.worldUnavailable}
        hint={l.readingWorld}
        retry={retryLoad}
      />
    )
  if (initialized.current)
    return (
      <div className="wild">
        <span className="birth-offline" role="status">
          {t.loadingMap}
        </span>
      </div>
    )
  return (
    <WorldStatus
      title={checking ? t.checkingSession : game.chain ? t.loadingMap : t.connectingNetwork}
    />
  )
}

function Board({
  initial,
  mapReturn,
  create,
  birthDraft,
  offline,
  game: { wallet, loadParcel, route, navigate, config },
  locale,
  login,
  client,
  s,
  history,
  pan,
  refresh,
}: Props & Live & { offline: boolean; initial: boolean }) {
  const l = genesisCopy[locale],
    t = messages[locale]
  const grid = plotLookup(client)
  const bounds = coverage(s)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [atlasStyle, setAtlasStyle] = useState(preferredStyle)
  const controls = useRef<Atlas | undefined>(undefined)
  const camera = useRef<ReturnType<Atlas['camera']> | undefined>(undefined)
  const scale = useRef<HTMLOutputElement>(null)
  const [preview, inspect] = useState<{ id: number; origin?: Point }>()
  const visiting = route.plot
  // Keep the 2D canvas until Babylon has painted a complete frame.
  const [atlas, keepAtlas] = useState(!visiting)
  const cold = useRef(initial && !!visiting)
  const showAtlas = !visiting || atlas
  useLayoutEffect(() => {
    if (!visiting) {
      keepAtlas(true)
      cold.current = false
    }
  }, [visiting])
  const byCoordinate = useMemo(
    () => (visiting ? new Map(s.plots.map((p) => [key(p), p])) : undefined),
    [s.plots, !!visiting],
  )
  const plot = visiting ? byCoordinate?.get(visiting) : undefined
  const people = useNeighbors({ client, s }, plot?.id)
  useEffect(() => {
    controls.current?.residents(people)
  }, [visiting, people])
  const here = s.position?.id ?? s.person?.tile
  const travel = travelCopy(locale)
  const [center, move] = useState<number | undefined>(plot?.id ?? here)
  const b = birthCopy[locale]
  const [draft, edit] = useState<Draft | undefined>(() =>
    s.owner && !s.person && !s.transfers.minted ? birthDraft.current : undefined,
  )
  useEffect(() => {
    if (s.owner) birthDraft.current = undefined
  }, [s.owner])
  // Birth may finish inside an already mounted visit to the same plot.
  const [arrival, arrive] = useState<number>()
  const arriving = arrival !== undefined && arrival === plot?.id && arrival === s.person?.tile
  useEffect(() => {
    if (!visiting) arrive(undefined)
  }, [visiting])
  const [menu, openMenu] = useState<false | 'origins' | 'help'>(false)
  const [stats, openStats] = useState(false)
  const [ids, select] = useState<number[]>([])
  const [blocked, setBlocked] = useState<'full' | 'empty'>()
  const [via, stops] = useState<number[]>([])
  const purchase = s.latest && purchaseSummary(locale, s.latest)
  const buyingPending =
    s.capabilities?.purchaseReceipt && s.latest?.action === 2 && s.latest.state === 1
  const [buying, mode] = useState(false)
  const [quote, review] = useState<Quote & { action: Request; round: number; trip?: Trip }>()
  const [operation, wait] = useState<Operation>()
  const [recovery, setRecovery] = useState<{
    ids: number[]
    session: boolean
    stage: 'reading' | 'failed' | 'updated'
  }>()
  const recovering = recovery?.ids === ids && !buying ? recovery : undefined
  const refreshing = recovering?.stage === 'reading'
  const busy = !!operation || refreshing
  const update = surveyRefresh[locale]
  const surveyScope = useRef(0)
  const quoteScope = useQuoteScope(client, s, offline)
  const selectionCard = useRef<HTMLDivElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (busy && operation?.kind !== 'resume') actions.current?.scrollIntoView({ block: 'nearest' })
  }, [busy, operation?.kind])
  const { notice, say, pending, moveEnd, result: orderResult } = useOrderNotice(s, locale)
  const [result, reveal] = useState<number[]>([])
  const [list, show] = useState(false)
  const last = useRef(s.last?.[0] ?? 0)
  useEffect(() => {
    last.current = s.last?.[0] ?? 0
  }, [s.person?.serial])
  const formingAt = useRef<number | undefined>(undefined)
  const enabled = !!wallet.connection && !!wallet.player
  const stage = mapStage(!!s.owner, !!s.person, enabled)
  const g = guide[locale]
  const suggestions = useMemo(
    () => birthSuggestions((current) => client.randomBirthplace(current)),
    [client],
  )
  const [suggestionFailed, reportFailure] = useState(false)
  useLayoutEffect(() => {
    reportFailure(false)
    return suggestions.cancel
  }, [suggestions, stage, s.owner, s.person?.serial, visiting, draft, offline, menu, wallet.busy])
  const tc = transferCopy[locale]
  const vacant = !s.person && s.transfers.minted
  const locked = !!s.transfers.outgoing
  const incoming = !s.person && !!s.transfers.incoming.length
  const playing = stage === 'resident' && !locked
  const transferButton = (
    <Button variant="primary" className="wild-go" onClick={login}>
      <Wallet />
      {locked ? tc.outgoing : incoming ? tc.incoming : tc.receive}
    </Button>
  )
  const map = useMemo(() => new Map(s.plots.map((p) => [p.id, p])), [s.plots])

  const expired = !!s.person && surveyExpired(s)
  const waiting = useMemo(() => pendingCells(s.pending, map), [s.pending, map])
  const [inspectedSurvey, inspectSurvey] = useState<number>()
  const state = (p: Plot) => titleState(p, s.block, s.owner)
  const rights = s.plots.filter((p) => state(p) === 'priority')
  const mine = s.plots.filter((p) => state(p) === 'mine')
  function removeWaypoint(index: number) {
    stops(removeVisit(here, via, index))
    say('')
  }
  const surveyLimit = surveyAllowance(s)
  const selected = ids.map((id) => map.get(id)).filter((p): p is Plot => !!p)
  const available = (p: Plot) => ['priority', 'available'].includes(state(p))
  const forSale = selected.length === ids.length && selected.every(available)
  useLayoutEffect(() => setBlocked(undefined), [ids, buying, surveyLimit, s.batch, quote])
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
  function cancelSuggestion() {
    suggestions.cancel()
    reportFailure(false)
  }
  function reset() {
    cancelSuggestion()
    clearSelection()
  }
  function clearSelection() {
    inspectSurvey(undefined)
    inspect(undefined)
    if (!s.owner) birthDraft.current = undefined
    select([])
    stops([])
    review(undefined)
    say('')
    reveal([])
    show(false)
  }
  function jump(id: number) {
    if (busy) return
    cancelSuggestion()
    showPlot(id)
  }
  function showPlot(id: number) {
    clearSelection()
    openMenu(false)
    openStats(false)
    locate(id)
    inspect({ id })
    mode(true)
    select([id])
  }
  function choose(id: number, buy: boolean, origin?: Point) {
    if (busy || quote || (buy && !map.has(id))) return
    setRecovery(undefined)
    if (playing && (buying !== buy || !ids.includes(id))) {
      const count = buying === buy ? ids.length : 0
      const full = buy
        ? !via.length && count >= s.batch && forSale && available(map.get(id)!)
        : count >= surveyLimit
      if (full) {
        show(false)
        selectionCard.current?.scrollTo({ top: 0 })
        setBlocked(count ? 'full' : 'empty')
        return
      }
    }
    if (!s.owner) birthDraft.current = undefined
    say('')
    openMenu(false)
    openStats(false)
    show(false)
    reveal([])
    const remaining = ids.filter((v) => v !== id).at(-1)
    if (!buy) inspect(undefined)
    else if (playing && buying && !via.length && ids.includes(id))
      inspect(remaining === undefined ? undefined : { id: remaining })
    else if (via.length || ids.length < s.batch || !buying || !playing) inspect({ id, origin })
    mode(buy)
    move(id)
    if (!playing) {
      select(buy ? [id] : [])
      return
    }
    if (
      buy &&
      !ids.includes(id) &&
      (!available(map.get(id)!) || selected.some((p) => !available(p)))
    ) {
      inspect({ id, origin })
      select([id])
      return
    }
    select((old) =>
      (via.length && buy) || buying !== buy
        ? [id]
        : old.includes(id)
          ? old.filter((x) => x !== id)
          : old.length < (buy ? s.batch : surveyLimit)
            ? [...old, id]
            : old,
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
    cancelSuggestion()
    if (id !== undefined && waiting.has(id)) {
      inspectSurvey(id)
      inspect(undefined)
      openMenu(false)
      openStats(false)
      show(false)
      select([])
      reveal([])
      return
    }
    inspectSurvey(undefined)
    if (id === undefined) {
      if (via.length) {
        select([])
        inspect(undefined)
        say('')
        return
      }
      reset()
      openMenu(false)
      openStats(false)
      return
    }
    choose(id, known, origin)
    if (anchor && !preview) locate(id)
  }
  useLayoutEffect(() => {
    if (!showAtlas || !canvas.current || !scale.current) return
    const view = mountAtlas(
      canvas.current, scale.current, s, playing, (...args) => onPick.current(...args), pan, camera.current,
    )
    controls.current = view
    view.residents(people)
    if (!camera.current && center !== undefined) view.flyTo(center)
    return () => {
      camera.current = view.camera()
      view.dispose()
      controls.current = undefined
    }
  }, [showAtlas])
  useEffect(() => {
    controls.current?.style(atlasStyle)
  }, [atlasStyle, showAtlas])
  useEffect(() => {
    controls.current?.weather(client, s)
  }, [s.at, client, visiting, showAtlas])
  useEffect(() => {
    controls.current?.refresh(s, playing)
  }, [s.plots, playing, s.person?.serial, s.owner, s.block, showAtlas])
  useEffect(() => {
    controls.current?.surveys(waiting, offline || expired)
    if (inspectedSurvey !== undefined && !waiting.has(inspectedSurvey)) inspectSurvey(undefined)
  }, [waiting, offline, expired, inspectedSurvey, showAtlas, s.owner, s.person?.serial])
  useEffect(() => {
    inspectSurvey(undefined)
    review(undefined)
    // A reconnect can replace the reader while a survey draft is being restored.
    if (!recovering && !(operation?.kind === 'explore' && operation.phase === 'quote')) stops([])
    if (locked || vacant) reset()
  }, [
    client,
    s.person?.serial,
    s.person?.controllerVersion,
    s.owner,
    s.position?.revision,
    locked,
    offline,
    vacant,
    s.capabilities?.buy,
    s.capabilities?.explore,
    s.capabilities?.travel,
    s.protocol?.rules.version,
    s.nextRuleBlock,
    s.limits.current.version,
    s.limits.next?.version,
  ])
  useLayoutEffect(() => {
    setRecovery(undefined)
    stops([])
    return () => {
      surveyScope.current++
    }
  }, [s.owner, s.person?.serial, s.person?.controllerVersion, s.protocol?.world])
  useEffect(() => {
    // The regular finality poll can reconnect before the player clicks Retry.
    if (!offline)
      setRecovery((old) => (old?.stage === 'failed' ? { ...old, stage: 'updated' } : old))
  }, [offline])
  useEffect(() => {
    review((old) => (old?.action === 'explore' ? undefined : old))
  }, [s.round, s.limits.round.version, s.limits.playersUsed, s.limits.entriesUsed, surveyLimit])
  useEffect(() => {
    if (!visiting && here !== undefined) locate(here)
  }, [s.person?.serial, here])
  useEffect(() => {
    controls.current?.focus(
      ids.length ? ids : center !== undefined && center === here ? [center] : [],
      quote?.trip?.path,
      via,
      here,
      ids.at(-1),
    )
  }, [ids, center, here, visiting, quote, s.plots, playing, via, showAtlas])
  useEffect(() => {
    if (visiting || !s.last || last.current === s.last[0]) return
    last.current = s.last[0]
    const won = s.capabilities?.roundStatus
      ? discoveries(s)
      : s.plots.filter((p) => p.round === last.current && p.discoverer === s.owner)
    reset()
    if (!won.length) {
      say(s.latest?.round === last.current && s.latest.state === 3 ? l.roundExpired : l.noDiscovery)
      return
    }
    locate(won[0]!.id)
    inspect({ id: won[0]!.id })
    mode(true)
    const priority = won.filter((p) => state(p) === 'priority').map((p) => p.id)
    select(priority.length <= s.batch ? priority : [])
    reveal(won.map((p) => p.id))
  }, [s.last?.[0], visiting])
  const valid =
    ids.length > 0 &&
    (buying
      ? !via.length && ids.length <= s.batch && forSale
      : ids.length <= surveyLimit &&
        !s.pending.length &&
        !selected.length &&
        (!s.deadline || s.block < s.deadline))
  const total = (buying ? s.buyTotals : s.exploreTotals)?.[ids.length]
  const ruleChange =
    !buying && !s.deadline && s.nextRuleBlock != null && s.block + s.window > s.nextRuleBlock
  const unavailable =
    !expired &&
    !(buying && buyingPending) &&
    (total === undefined || ruleChange || !(buying ? s.capabilities?.buy : s.capabilities?.explore))
  const moveUnavailable = !s.capabilities?.travel || !s.protocol?.rules.travel
  const action = expired ? 'expire' : buying ? 'buy' : 'explore'
  async function refreshSurvey(session: boolean) {
    setBlocked(undefined)
    setRecovery({ ids, session, stage: 'reading' })
    const updated = await refresh?.().catch(() => false)
    setRecovery((current) =>
      current?.ids === ids ? { ...current, stage: updated ? 'updated' : 'failed' } : current,
    )
  }
  function recoveryStatus() {
    if (!recovering || refreshing || notice || s.pending.length || expired) return
    if (offline || recovering.stage === 'failed') return 'failed'
    if (recovering.session) return 'session'
    if (unavailable) return 'closed'
    return surveyDraft(s, ids, via)
  }
  const refreshStatus = recoveryStatus()
  async function transact(request: Request = quote?.action ?? action) {
    if (offline || busy || (request === 'move' && moveUnavailable)) return
    if (request === 'buy' && buyingPending) {
      review(undefined)
      openStats(true)
      return
    }
    if ((request === 'buy' || request === 'explore') && (unavailable || !valid)) return
    const destination = request === 'move' ? quote?.trip?.path.at(-1) : undefined
    const resource = request === 'wood' || request === 'ore' ? request : undefined
    if (!enabled) return login()
    if (!s.person && request !== 'expire') return
    const scope = surveyScope.current
    setRecovery(undefined)
    wait({ kind: request, phase: quote ? 'sign' : 'quote' })
    say('')
    try {
      if (!quote) {
        const check = quoteScope()
        const trip =
          request === 'move'
            ? await prepareTravel(
                client,
                s,
                [],
                ids[0]!,
                via.at(-1) === ids[0] ? via.slice(0, -1) : via,
              )
            : request === 'buy' && s.capabilities?.purchaseReceipt
              ? await preparePurchase(client, s, ids)
              : request === 'explore' && s.position
                ? await prepareTravel(client, s, ids, undefined, via)
                : undefined
        if (request === 'move' && !trip) return
        const offer =
          trip ?? (await client.quote(request as GenesisAction, ids, s.round, undefined, s))
        check()
        review({
          ...offer,
          trip,
          action: request,
          round: s.round,
        })
        return
      }
      if (
        request !== 'move' &&
        request !== 'prepare' &&
        !resource &&
        (quote.action !== action || (action !== 'buy' && quote.round !== s.round))
      )
        throw Error('STALE')
      const receipt = await quote.submit(wallet.connection!, (phase) =>
        wait({ kind: request, phase }),
      )
      reset()
      if (arrivedOnly(receipt)) say(travel.partial)
      else if (request === 'move')
        say(receipt.state === 2 ? l.confirmed : l.rejected, receipt, destination)
      else if (request === 'prepare') say(l.prepared)
      else if (resource) say((resource === 'wood' ? l.wood : l.ore) + ' +1')
      else if (action === 'buy') {
        say(
          purchaseSummary(locale, receipt) ??
            (s.capabilities?.purchaseReceipt ? l.pendingReceipt : l.bought),
          receipt,
        )
      }
    } catch (error) {
      if (request === 'explore' && !quote && scope !== surveyScope.current) return
      const reason = error instanceof Error ? error.message : ''
      if (reason === 'RECEIPT_PENDING') {
        review(undefined)
        pending(quote?.nonce, destination)
        openStats(true)
        return
      }
      review(undefined)
      const invalidRoute = [
        'UNREACHABLE',
        'TOO_FAR',
        'SPLIT_BATCH',
        'INVALID_TARGETS',
        'INVALID_ITINERARY',
      ].includes(reason)
      if (request === 'explore' && !quote && !invalidRoute) {
        await refreshSurvey(reason === 'SESSION')
        return
      }
      say(invalidRoute ? travel.unreachable : (quoteNotice(l, error) ?? l.failed))
    } finally {
      wait(undefined)
    }
  }
  async function resume(nonce: string) {
    if (busy || offline || !wallet.connection) return
    wait({ kind: 'resume', phase: 'quote' })
    try {
      const tx = await resumePurchase(client, nonce)
      wait({ kind: 'resume', phase: 'sign' })
      await tx.submit(wallet.connection, () => wait({ kind: 'resume', phase: 'submitted' }))
      say('')
    } catch (error) {
      say(quoteNotice(l, error) ?? l.failed)
    } finally {
      wait(undefined)
    }
  }
  const focus = selected.at(-1)
  const info = result.length ? result : ids
  const single = ids.length === 1 && !result.length ? focus : undefined
  const dismissible = via.length > 0 || info.length > 0 || notice || quote || blocked
  const added = via.length > 0 && notice === travel.added + ' ' + via.length
  const canGather =
    !via.length && focus && ids.length === 1 && ['available', 'mine'].includes(state(focus))
  const canPrepare =
    !via.length &&
    focus &&
    ids.length === 1 &&
    state(focus) === 'mine' &&
    !focus.prepared &&
    focus.elevation > 0 &&
    focus.elevation <= 3
  const recipe = l.prepare + ' · 2 ' + l.wood + ' + 1 ' + l.ore
  const active = !!(dismissible || list || s.pending.length || expired || busy)
  const home = here !== undefined ? map.get(here) : undefined
  const destination =
    focus ?? (center !== undefined ? map.get(center) : undefined) ?? home ?? map.get(s.centers[0]!)
  const climate = useClimate({ s, client }, visiting ? plot?.id : destination?.id)
  function suggest() {
    reportFailure(false)
    void suggestions.next(ids.at(-1), (id) => {
      reportFailure(false)
      showPlot(id)
    }, () => reportFailure(true))
  }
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
    if (destination) navigate('/vara/land/' + destination.x + '/' + destination.z + '/walk')
  }
  const launchTile = plot?.id
  useImperativeHandle(create, () => () => {
    if (s.person || vacant || !enabled || offline || busy || quote) return
    const tile = visiting ? launchTile : focus?.id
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
            <Button
              className="birth-launch"
              disabled={busy || !!quote || launchTile === undefined}
              onClick={() => {
                if (launchTile !== undefined)
                  edit({ tile: launchTile, name: '', model: 1, gender: 0 })
              }}
            >
              <UserRoundPlus size={17} />
              <span>{launchTile !== undefined ? b.here : b.invalid}</span>
            </Button>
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
  const mapCanvas = showAtlas && (
    <>
      <canvas ref={canvas} aria-label={l.map} inert={!!visiting} />
      <output className="atlas-scale" ref={scale} />
    </>
  )
  if (visiting) {
    const exit = () => navigate('/vara', true)
    return plot ? (
      <>
        {panel}
        {mapCanvas}
        <LandVisit
          mapReturn={mapReturn}
          byCoordinate={byCoordinate}
          people={people}
          climate={climate}
          launch={launch}
          offline={offline}
          commute={() => {
            exit()
            jump(plot.id)
            void transact('move')
          }}
          arrival={arriving}
          key={[s.person?.serial, arrival].join('-')}
          initialLoad={cold.current}
          onReady={() => {
            cold.current = false
            keepAtlas(false)
          }}
          {...{ locale, client, plot, s, wallet, login, exit, loadParcel }}
          walk={!!route.walk}
          visit={(p, walk) =>
            navigate('/vara/land/' + p.x + '/' + p.z + (walk ? '/walk' : ''), true)
          }
        />
      </>
    ) : (
      <div className="wild-error">
        {inside(bounds, { x: Number(visiting.split(',')[0]), z: Number(visiting.split(',')[1]) })
          ? visitCopy[locale].unknown : t.loadingMap}
        <button onClick={exit}>{l.map}</button>
      </div>
    )
  }
  const detail = preview && map.get(preview.id)
  const title = single && (
    <>
      <b data-tenure={state(single)}>{labels[state(single)]}</b>
      <span>{key(single)}</span>
      {!single.owner && single.until > s.block && <small>#{single.until}</small>}
    </>
  )
  const harvest = quote?.action === 'wood' || quote?.action === 'ore'
  return (
    <>
      {panel}
      {mapCanvas}
      <div className="atlas-corner">
        {detail && (
          <AtlasPreview
            key={[s.protocol?.world, s.protocol?.terrain].join('/')}
            plots={map}
            tile={detail}
            client={client}
            s={s}
            origin={preview?.origin}
            locale={locale}
            close={() => inspect(undefined)}
          />
        )}
        <AtlasLegend locale={locale} />
        <AtlasStyleSelect locale={locale} value={atlasStyle} change={setAtlasStyle} />
      </div>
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
          VARA　/　{s.active < s.cap ? 'GENESIS' : l.matrix}{' '}
          <span data-stage={stage}>
            {stage === 'newcomer' ? (direct ? t.walletReady : t.signedIn) : g[stage]}
          </span>{' '}
          {s.population > 0 && <span title={l.plot}>♟ {s.population}</span>}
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
        {climate && <span className="world-clock">{weatherLabel(climate, locale)}</span>}
        {s.person && (
          <div className="journey-player">
            <button
              title={s.position ? travel.back : g.home}
              aria-label={s.position ? travel.back : g.home}
              disabled={busy || !!quote}
              onClick={() => jump(here!)}
            >
              <MapPin />
              {s.position ? travel.here : g.here} <b>{key(point(here!))}</b>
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
                {l.land} <b title={bounds ? g.loadedArea : undefined}>{bounds ? '⌖ ' : ''}{mine.length}</b>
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
            <Capacity s={s} locale={locale} />
            <form className="plot-address" onSubmit={event => {
              event.preventDefault()
              const field = event.currentTarget.elements.namedItem('code') as HTMLInputElement
              const id = grid.find(field.value)
              if (id === undefined || quote || busy) return
              reset()
              locate(id)
              openStats(false)
            }}>
              <input name="code" aria-label={g.plotCode} required autoCapitalize="none"
                autoComplete="off" spellCheck={false} onInput={event => {
                  const field = event.currentTarget
                  field.setCustomValidity(grid.find(field.value) === undefined ? g.plotCode : '')
                }}
                key={center} defaultValue={center !== undefined ? grid.code(point(center)) : ''}
                placeholder={g.plotCode} />
              <button disabled={busy || !!quote}>{g.view}</button>
            </form>
            {bounds && <span>{g.loadedArea} · X {bounds.minX}…{bounds.maxX} · Z {bounds.minZ}…{bounds.maxZ}</span>}
            <span>
              {b.residents}　{s.population}
            </span>
            <span>
              {l.explored}　<b>{revealed(s).toLocaleString(locale)}</b>
              {s.active < s.cap && ` / ${s.active.toLocaleString(locale)}`}
            </span>
            <span>
              {l.cap}　{s.cap.toLocaleString(locale)}
            </span>
            <span>
              {l.burn}　{feeAmount(locale, s.burn)}
            </span>
            {s.protocol && (
              <span>
                {l.rules} v{s.protocol.rules.version}
                {s.nextRuleBlock != null && ` · ${l.nextRules} #${s.nextRuleBlock}`}
              </span>
            )}
            {s.owner && (
              <span>
                {l.inventory}　{l.wood} {s.wood} · {l.ore} {s.ore}
              </span>
            )}
            {s.latest && (
              <span>
                {l.recent} ·{' '}
                {purchase
                  ? purchase
                  : arrivedOnly(s.latest)
                    ? travel.partial
                    : [l.rejected, l.pending, l.confirmed, l.refund][s.latest.state]}
                {!purchase && s.latest.paid !== '0' && ' −' + s.latest.paid + ' TVARA'}
                {!purchase &&
                  s.latest.refund !== '0' &&
                  ' · ' + l.dueRefund + ' ' + s.latest.refund + ' TVARA'}
              </span>
            )}
            <span>
              {config?.environment.toUpperCase()} v{s.deployment} · schema {s.schema} · #{s.block}
            </span>
            {(s.position || s.latest || history?.buy || history?.survey) && (
              <TravelLog
                progress={
                  operation?.kind === 'resume' ? progressLabel(locale, operation) : undefined
                }
                key={[
                  s.owner,
                  s.latest?.nonce,
                  s.position?.revision,
                  history?.survey,
                  history?.buy,
                ].join('/')}
                disabled={busy || offline || !enabled}
                {...{ s, client, locale, history, resume }}
              />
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
                    {landform(focus.elevation, locale)}　
                    <span className="chosen-coords">
                      X {focus.x}　Z {focus.z}{' · ' + grid.code(focus)}
                    </span>
                  </strong>
                  <small>
                    <TreePine />
                    {focus.wood}　<Pickaxe />
                    {focus.ore}
                  </small>
                  {climate?.surface && <small>{surfaceLabel(climate)}</small>}
                </div>
                <CloseButton aria-label={t.close} onClick={reset} />
              </div>
            ) : (
              <p>
                <Compass />
                {prompt}
              </p>
            )}
            {suggestionFailed && <p role="alert">{g.unavailable}</p>}
            <div className="journey-choices">
              {(stage === 'guest' || stage === 'newcomer') && (
                <button
                  className={stage === 'newcomer' && !focus ? 'wild-go' : undefined}
                  disabled={busy || offline || reconnecting}
                  onClick={suggest}
                >
                  <Navigation />
                  {g.suggest}
                </button>
              )}
              {focus && (
                <button onClick={() => navigate('/vara/land/' + focus.x + '/' + focus.z)}>
                  {visitCopy[locale].enter}
                </button>
              )}
              {stage === 'guest' && (
                <>
                  {focus && (
                    <button
                      onClick={() =>
                        edit({ tile: focus.id, name: '', model: 1, gender: 0 })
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
                      if (focus)
                        birthDraft.current = {
                          tile: focus.id,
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
              {stage === 'newcomer' && focus && (
                <button
                  className="wild-go"
                  onClick={() => edit({ tile: focus.id, name: '', model: 1, gender: 0 })}
                >
                  <UserRoundPlus />
                  {b.here}
                  <ArrowRight />
                </button>
              )}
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
          <div className="wild-card" ref={selectionCard}>
            {(list || dismissible) && (
              <CloseButton
                aria-label={t.close}
                disabled={!list && busy}
                onClick={list ? () => show(false) : reset}
              />
            )}
            {list ? (
              <>
                {s.owner && (
                  <span>
                    {l.wood} {s.wood} · {l.ore} {s.ore}
                  </span>
                )}
                {bounds && <span>{g.loadedArea} · X {bounds.minX}…{bounds.maxX} · Z {bounds.minZ}…{bounds.maxZ}</span>}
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
                      {labels[state(p)]}　{grid.code(p)}{' '}
                      {p.until > s.block && !p.owner ? ' · #' + p.until : ''}
                    </button>
                  ))}
                  {!rights.length && !mine.length && l.empty}
                </div>
              </>
            ) : (
              <>
                {single && (
                  <div className="plot-head">
                    {via.length ? (
                      <div className="plot-title">{title}</div>
                    ) : (
                      <button
                        className="plot-title"
                        aria-pressed
                        disabled={busy || !!quote}
                        onClick={() => choose(single.id, buying)}
                      >
                        {title}
                      </button>
                    )}
                    <IconButton
                      className="wild-locate"
                      aria-label={g.view}
                      title={g.view}
                      onClick={() => locate(single.id)}
                    >
                      <LocateFixed />
                    </IconButton>
                    {single.owner && (
                      <span className="plot-owner">
                        <UserRound aria-hidden="true" />
                        <span>{l.landowner}</span>
                        <code>{shortAddress(single.owner)}</code>
                      </span>
                    )}
                  </div>
                )}
                {blocked === 'empty' && <strong role="status">{noSurvey[locale]}</strong>}
                {(info.length > 0 || s.pending.length > 0) && (!buying || !via.length) && (
                  <Capacity
                    key={String(buying) + ids.join(',')}
                    s={s}
                    locale={locale}
                    buying={info.length ? buying : false}
                    count={ids.length}
                    selecting={!quote && !busy && (buying ? forSale : !s.pending.length)}
                    blocked={blocked === 'full'}
                    choose={result.length > s.batch}
                  />
                )}
                {s.pending.length > 0 && (
                  <SurveyStatus
                    {...{ s, locale, offline, expired }}
                    count={waiting.size}
                    selected={inspectedSurvey}
                    locate={() => {
                      inspect(undefined)
                      inspectSurvey(undefined)
                      controls.current?.locateSurveys()
                    }}
                  />
                )}
                {refreshStatus && <strong role="status">{update[refreshStatus]}</strong>}
                {notice && !added && (
                  <PurchaseReceipt
                    moveEnd={moveEnd}
                    locale={locale}
                    receipt={orderResult}
                    fallback={notice}
                  />
                )}
                {result.length > 0 && (
                  <strong>
                    {l.discovered} × {result.length}
                  </strong>
                )}
                {!!via.length && (
                  <div className="atlas-plan">
                    <div>
                      {added && <strong role="status">{notice}</strong>}
                      <b>
                        {quote?.trip ? travel.route : travel.order} · {via.length}
                      </b>
                      {quote ? (
                        <button disabled={busy} onClick={() => review(undefined)}>
                          {travel.edit}
                        </button>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={() => {
                            stops([])
                            say(travel.cleared)
                          }}
                        >
                          {travel.clear}
                        </button>
                      )}
                    </div>
                    <details
                      className={via.length <= 3 ? 'atlas-short' : undefined}
                      key={via.length > 3 ? 'long' : 'short'}
                      open={via.length <= 3}
                    >
                      <summary>
                        {travel.route} · {via.length}
                      </summary>
                      <div className="wild-chips">
                        {via.map((id, index) => (
                          <span key={index} className="atlas-stop">
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (!quote) choose(id, true)
                                locate(id)
                              }}
                            >
                              {index + 1} · {key(point(id))}
                            </button>
                            <button
                              aria-label={
                                travel.remove + ' ' + (index + 1) + ' · ' + key(point(id))
                              }
                              disabled={busy || !!quote}
                              onClick={() => removeWaypoint(index)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </details>
                  </div>
                )}
                {info.length > 0 && !single && (
                  <div className="wild-chips">
                    {info.map((id) => {
                      const p = map.get(id)
                      return (
                        <button
                          key={id}
                          aria-pressed={ids.includes(id)}
                          disabled={
                            busy ||
                            !!quote ||
                            (!!result.length &&
                              !!p &&
                              (!available(p) || (!ids.includes(id) && ids.length >= s.batch)))
                          }
                          onClick={() => {
                            if (result.length)
                              select((old) =>
                                old.includes(id)
                                  ? old.filter((v) => v !== id)
                                  : old.length < s.batch
                                    ? [...old, id]
                                    : old,
                              )
                            else choose(id, buying)
                          }}
                        >
                          {p ? labels[state(p)] : l.explore}　{key(point(id))}{' '}
                          {p && !p.owner && p.until > s.block ? ' · #' + p.until : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
                {focus && (
                  <div className="plot-facts">
                    {!single && (
                      <button
                        className="wild-locate"
                        title={g.view}
                        onClick={() => locate(focus.id)}
                      >
                        <LocateFixed />
                        {travel.view} {key(focus)}
                      </button>
                    )}
                    <span>
                      <Mountain aria-hidden="true" />
                      {landform(focus.elevation, locale)}
                      {climate?.surface && <small>{surfaceLabel(climate)}</small>}
                    </span>
                    <span>
                      <TreePine aria-hidden="true" />
                      {l.wood} <b>{focus.wood}</b>
                    </span>
                    <span>
                      <Pickaxe aria-hidden="true" />
                      {l.ore} <b>{focus.ore}</b>
                    </span>
                    {focus.prepared && (
                      <span>
                        <Sprout aria-hidden="true" />
                        {l.prepared}
                      </span>
                    )}
                    {!single && focus.owner && (
                      <span>
                        {l.landowner} <code>{shortAddress(focus.owner)}</code>
                      </span>
                    )}
                  </div>
                )}
                {!info.length && !notice && !blocked && !s.pending.length && <div>{l.hint}</div>}
                {quote?.trip &&
                (quote.action === 'buy' ||
                  quote.action === 'explore' ||
                  quote.action === 'move') ? (
                  <PurchaseQuote
                    trip={quote.trip}
                    locale={locale}
                    action={quote.action}
                    rules={s.protocol?.rules}
                  />
                ) : (
                  quote && (
                    <div>
                      {quote.action === 'prepare'
                        ? recipe
                        : harvest
                          ? (quote.action === 'wood' ? l.gatherWood : l.gatherOre) + ' × 1'
                          : quote.action === 'buy' || quote.action === 'explore'
                            ? (quote.action === 'buy' ? l.saleFee : l.surveyFee) +
                              ' · ' +
                              feeSplit(locale, s.protocol?.rules, quote.action, quote.value)
                            : ''}
                      <br />
                      {l.gas} {quote.reserve} TVARA　{!quote.canPay && l.low}
                      <br />
                      {travel.total} {feeAmount(locale, quote.maximum)}
                    </div>
                  )
                )}
                <div className="wild-actions" ref={actions}>
                  {refreshing ? (
                    <PendingAction pending className="wild-go">
                      <span role="status">{update.reading}</span>
                    </PendingAction>
                  ) : refreshStatus === 'failed' ? (
                    <Button onClick={() => void refreshSurvey(!!recovering?.session)}>
                      {update.retry}
                    </Button>
                  ) : operation && operation.kind !== 'resume' ? (
                    <PendingAction pending className="wild-go">
                      <span role="status">{progressLabel(locale, operation)}</span>
                    </PendingAction>
                  ) : (
                    <>
                      {focus && !via.length && ids.length === 1 && !quote && (
                        <button
                          className="visit-enter"
                          disabled={busy}
                          onClick={() => navigate('/vara/land/' + focus.x + '/' + focus.z)}
                        >
                          <LogIn aria-hidden="true" />
                          {visitCopy[locale].enter}
                        </button>
                      )}
                      {s.position &&
                        focus &&
                        ids.length === 1 &&
                        !quote &&
                        (via.at(-1) === focus.id ? (
                          <button disabled={busy} onClick={() => removeWaypoint(via.length - 1)}>
                            {travel.remove} {via.length}
                          </button>
                        ) : (
                          focus.id !== (via.at(-1) ?? here) &&
                          via.length < s.protocol.rules.stepLimit && (
                            <button
                              disabled={busy || offline}
                              onClick={() => {
                                stops([...via, focus.id])
                                say(travel.added + ' ' + (via.length + 1))
                              }}
                            >
                              <MapPinPlus aria-hidden="true" />
                              {travel.waypoint}
                            </button>
                          )
                        ))}
                      {s.position &&
                        focus &&
                        (focus.id !== here || via.length > 0) &&
                        ids.length === 1 &&
                        !quote && (
                          <button
                            disabled={busy || offline || moveUnavailable}
                            onClick={() => void transact('move')}
                          >
                            <Navigation aria-hidden="true" />
                            {travel.move}
                            {moveUnavailable && ` · ${l.unavailable}`}
                          </button>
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
                            offline ||
                            (enabled && !quote && unavailable) ||
                            (!!quote &&
                              (offline ||
                                !quote.canPay ||
                                (quote.action === 'move'
                                  ? false
                                  : quote.action === 'prepare'
                                    ? !canPrepare
                                    : harvest
                                      ? !canGather
                                      : !expired && !valid)))
                          }
                          onClick={() => void transact()}
                        >
                          {!enabled
                            ? wallet.player
                              ? t.resumeWallet
                              : wallet.account
                                ? direct
                                  ? t.connect
                                  : t.signIn
                                : t.connect
                            : quote
                              ? l.confirm + ' · ' + quote.value + ' TVARA'
                              : buying && buyingPending && !expired
                                ? l.pending
                                : expired
                                  ? l.expire
                                  : (buying ? l.buy : l.explore) +
                                    ' · ' +
                                    feeAmount(locale, unavailable ? undefined : total)}
                        </button>
                      )}
                    </>
                  )}
                </div>
                {!busy &&
                  s.person &&
                  enabled &&
                  !offline &&
                  !quote &&
                  (canGather || canPrepare) && (
                    <div className="plot-work">
                      {canGather &&
                        (['wood', 'ore'] as const).map(
                          (kind) =>
                            focus[kind] > 0 && (
                              <button
                                key={kind}
                                disabled={busy}
                                onClick={() => void transact(kind)}
                              >
                                {kind === 'wood' ? l.gatherWood : l.gatherOre}
                                <b>+1</b>
                              </button>
                            ),
                        )}
                      {canPrepare && (
                        <button
                          disabled={busy || s.wood < 2 || s.ore < 1}
                          onClick={() => void transact('prepare')}
                        >
                          <Sprout aria-hidden="true" />
                          {recipe}
                        </button>
                      )}
                    </div>
                  )}
              </>
            )}
          </div>
        )}
        <div className="wild-switch">
          <button
            className="wild-walk"
            disabled={busy || !!quote || !destination}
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
