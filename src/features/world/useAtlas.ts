import { direct } from '../../app/direct'
import { gameConfig, watchNetwork } from '@myaiworld/vara/wallet'
import { useEffect, useState } from 'react'
import type {
  WorldConfig,
  CountrySummary,
  AtlasReader,
  LandSnapshot,
  PlayerSession,
  NetworkStatus,
} from '@myaiworld/protocol'
import { read } from '../../app/network'
import { countryPath, storageKey } from '../../app/routes'
import { wallets } from '../../networks'

export function useNetwork() {
  const [config, setConfig] = useState<WorldConfig>()
  const [chain, setChain] = useState<NetworkStatus | null>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let stopped = false,
      timer: number
    if (direct) {
      setConfig(gameConfig)
      return watchNetwork(setChain)
    }
    async function poll() {
      try {
        const next = await read<WorldConfig>('atlas')
        if (stopped) return
        setConfig(next)
        const info = await read<NetworkStatus>('networks/' + next.continent)
        if (!stopped) setChain(info)
      } catch {
        if (!stopped) setChain(null)
      }
      if (!stopped) timer = window.setTimeout(poll, 20000)
    }
    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [attempt])
  return { config, chain, reconnect: () => retry((n) => n + 1) }
}

export function useAtlas(
  config: WorldConfig | undefined,
  chain: NetworkStatus | null | undefined,
  player: PlayerSession | undefined,
  country: string | undefined,
) {
  const [revision, reload] = useState(0)
  const genesis = chain?.genesisHash,
    network = config?.continent,
    environment = config?.environment
  const address =
    player?.genesis === genesis && player?.network === network ? player?.address : undefined
  const scope = environment && genesis ? storageKey(environment, genesis, address) : undefined
  const id = [scope, country, revision].join('/')
  const [data, set] = useState<{
    id: string
    countries: CountrySummary[]
    snapshot?: LandSnapshot
  }>()
  const [failure, fail] = useState<string>()
  const current = data?.id === id && failure !== id ? data : undefined
  // Recovery stores only a navigation path, never a balance or identity.
  useEffect(() => {
    if (!country || !current?.countries.some((c) => c.id === country)) return
    try {
      localStorage.setItem('myaiworld.lastVisit', countryPath(country))
    } catch {}
  }, [country, current?.countries])
  useEffect(() => {
    if (!network || !genesis || environment !== 'dev') return
    let disposed = false,
      reader: AtlasReader | undefined,
      timer: number
    fail(undefined)
    async function load() {
      try {
        const open = wallets[network!]?.atlas
        if (!open) throw Error()
        reader = await open(genesis!, address)
        if (disposed) return reader.close()
        const countries = await reader.countries()
        if (disposed) return
        set({ id, countries })
        const entry = countries.find((c) => c.id === country)
        // A member's authenticated client takes over polling after the passport check.
        if (!country || entry?.passport) {
          reader.close()
          reader = undefined
          return
        }
        if (!entry) throw Error()
        const refresh = async () => {
          try {
            const snapshot = await reader!.snapshot(country)
            if (disposed) return
            set({ id, countries, snapshot })
            timer = window.setTimeout(refresh, 6500)
          } catch {
            if (!disposed) fail(id)
          }
        }
        await refresh()
      } catch {
        if (!disposed) fail(id)
      }
    }
    void load()
    return () => {
      disposed = true
      window.clearTimeout(timer)
      reader?.close()
    }
  }, [id, network, genesis, address, country, environment])
  const countries = current?.countries ?? []
  return {
    countries,
    country: countries.find((c) => c.id === country),
    snapshot: current?.snapshot,
    scope,

    failed: chain === null || failure === id,
    refresh: () => reload((n) => n + 1),
  }
}
