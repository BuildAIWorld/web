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
    sync: () => void
  }>()
  useEffect(() => {
    set(undefined)
    fail(false)
    if (!active || !player) return
    const session = player
    let disposed = false,
      reading = false,
      queued = false,
      timer: number,
      client: LandClient | undefined
    // A confirmed action can arrive during a scheduled read. Serialize the two
    // reads so that a slower, older snapshot cannot overwrite the new balance.
    function sync() {
      if (disposed) return
      window.clearTimeout(timer)
      if (reading) queued = true
      else void poll()
    }
    async function poll() {
      reading = true
      try {
        const adapter = wallets[session.network]
        if (!adapter?.land) throw Error()
        client ??= await adapter.land(session, country)
        if (disposed) return client.close()
        const state = await client.snapshot()
        if (disposed) return
        fail(false)
        set({ player: session, client, state, sync })
        timer = window.setTimeout(poll, state.deadline ? 3000 : 6500)
      } catch {
        if (!disposed) fail(true)
      } finally {
        reading = false
        if (queued) {
          queued = false
          sync()
        }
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
