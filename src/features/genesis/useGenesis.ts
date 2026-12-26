import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  gameNetwork,
  openWilderness,
  type GenesisClient,
  type GenesisSnapshot,
} from '@myaiworld/vara/game'
import { direct } from '../../app/direct'
import type { Game } from '../../app/useGame'
import { arrivedOnly, orderHistory, purchaseSummary, travelCopy } from './travel'
import { genesisCopy } from './copy'
import type { Locale } from '../../i18n'
export type Live = {
  client: GenesisClient
  s: GenesisSnapshot
  history?: ReturnType<ReturnType<typeof orderHistory>>
}
export function useGenesis({ chain, config, wallet: { player }, route }: Game) {
  const network = [config?.environment, config?.continent].join('/')
  const last = useRef<{ network: string; hash: string } | undefined>(undefined)
  useEffect(() => {
    if (chain && route.page === 'continent') last.current = { network, hash: chain.genesisHash }
    else if (route.page !== 'continent') last.current = undefined
  }, [chain, network, route.page])
  const genesis =
    route.page === 'continent'
      ? direct
        ? gameNetwork.genesis
        : (chain?.genesisHash ??
          player?.genesis ??
          (last.current?.network === network ? last.current.hash : undefined))
      : undefined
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
  const request = useRef<() => void>(() => {})
  const online = !!chain
  useEffect(() => {
    if (!online) {
      set((old) => (old?.scope === scope ? { ...old, delivery: false, failed: true } : old))
      return
    }
    if (!genesis || (player && player.genesis !== genesis)) return
    let disposed = false,
      client: GenesisClient | undefined,
      timer: number
    let running = false,
      again = false
    async function poll() {
      if (disposed) return
      if (running) {
        again = true
        return
      }
      running = true
      again = false
      clearTimeout(timer)
      try {
        client ??= await openWilderness(genesis!, player)
        if (disposed) return client.close()
        const s = await client.snapshot()
        if (!disposed) {
          set({ scope, live: { client, s, history: history(s) }, failed: false })
        }
      } catch (error) {
        if (!disposed) {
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
        }
      }
      running = false
      if (!disposed) {
        if (again) void poll()
        else if (!direct || !client) timer = window.setTimeout(poll, 2400)
      }
    }
    request.current = poll
    if (!direct) void poll()
    return () => {
      disposed = true
      client?.close()
      clearTimeout(timer)
    }
  }, [scope, retry, online, history])
  useEffect(() => {
    if (direct && online) request.current()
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
