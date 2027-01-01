import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  createGameClient,
  gameConfig,
  gameNetwork,
  type GenesisClient,
  type GenesisSnapshot,
} from '@myaiworld/vara/game'
import { direct } from '../../app/direct'
import type { Game } from '../../app/useGame'
import { arrivedOnly, orderHistory, purchaseSummary, travelCopy } from './travel'
import { genesisCopy } from './copy'
import type { Locale } from '../../i18n'
import { atlasPoll, loadAtlasWindow, windowAt } from './atlasData'
type MapWindow = ReturnType<typeof windowAt>
export type Live = {
  pan?: (view: MapWindow) => void
  refresh?: () => Promise<boolean>
  client: GenesisClient
  s: GenesisSnapshot
  history?: ReturnType<ReturnType<typeof orderHistory>>
}
export function useGenesis({ chain, config, wallet: { player }, route }: Game) {
  const network = [config?.environment, config?.continent].join('/')
  const genesis = direct && route.page === 'continent' ? gameNetwork.genesis : undefined
  // Match snapshots to the active session even during the render before effect cleanup.
  const scope = useMemo(() => ({ genesis, player, network }), [genesis, player, network])
  const history = useMemo(() => orderHistory(), [scope])
  const [state, set] = useState<{
    scope: typeof scope
    live?: Live
    failed: boolean
    delivery?: boolean
  }>()
  const [retry, attempt] = useState(0)
  const view = useMemo(() => ({ current: undefined as MapWindow | undefined }), [scope])
  const request = useMemo(
    () => ({ current: undefined as ReturnType<typeof atlasPoll> | undefined }),
    [scope],
  )
  const refresh = () => request.current?.refresh() ?? Promise.resolve(false)
  function pan(next: MapWindow) {
    const old = view.current
    if (old && next.x === old.x && next.z === old.z && next.radius === old.radius) return
    view.current = next
    void request.current?.poll()
  }
  useEffect(() => {
    if (!route.plot) return
    const [x, z] = route.plot.split(',').map(Number)
    if (Number.isInteger(x) && Number.isInteger(z)) pan(windowAt(x!, z!, 32))
  }, [route.plot, view])
  const online = direct && !!chain
  useEffect(() => {
    if (!online) {
      set((old) => (old?.scope === scope ? { ...old, delivery: false, failed: true } : old))
      return
    }
    if (!genesis || (player && player.genesis !== genesis)) return
    let disposed = false,
      client: GenesisClient | undefined,
      timer: number
    let previous: GenesisSnapshot['viewport']
    const queue = atlasPoll(async () => {
      clearTimeout(timer)
      const target = view.current
      try {
        client ??= await createGameClient({ environment: gameConfig.environment }, player)
        if (disposed) {
          client.close()
          return 'stale'
        }
        const active = client
        await loadAtlasWindow(
          target,
          previous,
          (step) => active.snapshot(step),
          () => !disposed && view.current === target,
          (s) => {
            previous = s.viewport
            set({
              scope,
              live: { client: active, s, pan, refresh, history: history(s) },
              failed: false,
            })
          },
        )
        return view.current === target ? 'updated' : 'stale'
      } catch (error) {
        if (!disposed && view.current === target) {
          // World has revealed new cells, but Land may still be receiving stock.
          const delivery = error instanceof Error && error.message === 'WORLD_STOCK_PENDING'
          if (!delivery) {
            client?.close()
            client = undefined
          }
          set((old) => ({
            scope,
            live: old?.scope === scope ? old.live : undefined,
            failed: true,
            delivery,
          }))
          if (!client) timer = window.setTimeout(queue.poll, 2400)
          return 'failed'
        }
        return 'stale'
      }
    })
    request.current = queue
    return () => {
      disposed = true
      request.current = undefined
      queue.stop()
      client?.close()
      clearTimeout(timer)
    }
  }, [scope, retry, online, history])
  useEffect(() => {
    if (online && genesis) void request.current?.poll()
  }, [scope, retry, online, chain?.finalizedHash])
  return {
    scope: [network, genesis, player?.address].join('/'),
    live: state?.scope === scope ? state.live : undefined,
    delivery: online && state?.scope === scope && state.delivery,
    failed: !online || (state?.scope === scope && state.failed),
    retry: () => {
      set(undefined)
      attempt((n) => n + 1)
    },
  }
}

// A completed RPC must not restore a quote discarded during a rule or account change.
export function useQuoteScope(client: GenesisClient, s: GenesisSnapshot, offline: boolean) {
  const epoch = useRef(0)
  useLayoutEffect(() => {
    return () => {
      epoch.current++
    }
  }, [
    client,
    s.owner,
    s.person?.serial,
    s.person?.controllerVersion,
    s.position?.revision,
    offline,
    s.protocol?.world,
    s.capabilities?.birth,
    s.capabilities?.buy,
    s.capabilities?.explore,
    s.capabilities?.travel,
    s.capabilities?.say,
    s.protocol?.rules.speechCooldown,
    s.protocol?.rules.speechProofTtl,
    s.protocol?.rules.digest,
    s.protocol?.rules.version,
    s.nextRuleBlock,
    s.limits.current.version,
    s.limits.next?.version,
    s.limits.round.version,
    s.limits.playersUsed,
    s.limits.entriesUsed,
    s.surveyAvailable,
    s.round,
    s.transfers.outgoing?.ticket,
  ])
  return () => {
    const started = epoch.current
    return () => {
      if (started !== epoch.current) throw Error('QUOTE_CHANGED')
    }
  }
}

export function useOrderNotice(s: GenesisSnapshot, locale: Locale) {
  const [notice, say] = useState('')
  const [result, setResult] = useState<GenesisSnapshot['latest']>()
  const [moveEnd, setMoveEnd] = useState<number>()
  const [waitingFor, track] = useState<string>()
  const l = genesisCopy[locale]
  useEffect(() => {
    const receipt = s.latest
    if (!receipt || receipt.nonce !== waitingFor || receipt.state === 1) return
    track(undefined)
    setResult(receipt)
    say(
      arrivedOnly(receipt)
        ? travelCopy(locale).partial
        : (purchaseSummary(locale, receipt) ?? (receipt.state === 2 ? l.confirmed : l.rejected)),
    )
  }, [s.latest, waitingFor, locale])
  return {
    result,
    moveEnd,
    notice: waitingFor ? l.pendingReceipt : notice,
    say(message: string, receipt?: GenesisSnapshot['latest'], destination?: number) {
      setMoveEnd(destination)
      setResult(receipt)
      track(undefined)
      say(message)
    },
    pending(nonce?: string, destination?: number) {
      setMoveEnd(destination)
      setResult(undefined)
      track(nonce)
      say(l.pendingReceipt)
    },
  }
}
