import { useEffect, useMemo, useState } from 'react'
import { openWilderness, type GenesisClient, type GenesisSnapshot } from '@myaiworld/vara/wallet'
import type { Game } from '../../app/useGame'
export type Live = { client: GenesisClient; s: GenesisSnapshot }
export function useGenesis({ chain, wallet: { player }, route }: Game) {
  const genesis = route.page === 'continent' ? (chain?.genesisHash ?? player?.genesis) : undefined
  // Match snapshots to the active session even during the render before effect cleanup.
  const scope = useMemo(() => ({ genesis, player }), [genesis, player])
  const [state, set] = useState<{ scope: typeof scope; live?: Live; failed: boolean }>()
  const [retry, attempt] = useState(0)
  useEffect(() => {
    if (!genesis || (player && player.genesis !== genesis)) return
    let disposed = false,
      client: GenesisClient | undefined,
      timer: number
    async function poll() {
      try {
        client ??= await openWilderness(genesis!, player)
        if (disposed) return client.close()
        const s = await client.snapshot()
        if (!disposed) {
          set({ scope, live: { client, s }, failed: false })
        }
      } catch {
        if (!disposed) {
          // The SDK reader uses a non-reconnecting socket. Reopen it without dropping the draft.
          client?.close()
          client = undefined
          set((old) => ({ scope, live: old?.scope === scope ? old.live : undefined, failed: true }))
        }
      }
      if (!disposed) timer = window.setTimeout(poll, 2400)
    }
    void poll()
    return () => {
      disposed = true
      client?.close()
      clearTimeout(timer)
    }
  }, [scope, retry])
  return {
    live: state?.scope === scope ? state.live : undefined,
    failed: state?.scope === scope && state.failed,
    retry: () => {
      set(undefined)
      attempt((n) => n + 1)
    },
  }
}
