import { useEffect, useState } from 'react'
import type { LandSnapshot, LandClient, PlayerSession } from '@myaiworld/protocol'
import { wallets } from '../../networks'

export function useLand(player: PlayerSession | undefined, country: string, active: boolean) {
  const [revision, retry] = useState(0)
  const [error, fail] = useState(false)
  const [current, set] = useState<{
    player: PlayerSession
    client: LandClient
    state: LandSnapshot
  }>()
  useEffect(() => {
    set(undefined)
    fail(false)
    if (!active || !player) return
    const session = player
    let disposed = false,
      timer: number,
      client: LandClient | undefined
    async function poll() {
      try {
        const adapter = wallets[session.network]
        if (!adapter?.land) throw Error()
        client ??= await adapter.land(session, country)
        if (disposed) return client.close()
        const state = await client.snapshot()
        if (disposed) return
        fail(false)
        set({ player: session, client, state })
        timer = window.setTimeout(poll, state.deadline ? 3000 : 6500)
      } catch {
        if (!disposed) fail(true)
      }
    }
    void poll()
    return () => {
      disposed = true
      window.clearTimeout(timer)
      client?.close()
    }
  }, [player, country, active, revision])
  const live =
    active && current?.player === player && current?.state.country === country ? current : undefined
  return { active, live, error, refresh: () => retry((n) => n + 1) }
}
