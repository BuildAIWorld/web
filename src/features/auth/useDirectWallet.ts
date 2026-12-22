import { useEffect, useRef, useState } from 'react'
import { connectWallet, varaWallet } from '@myaiworld/vara/wallet'
import type {
  NetworkStatus,
  PlayerSession,
  WalletAccount,
  WalletConnection,
} from '@myaiworld/protocol'
import { walletPhase } from './session'

const key = 'myaiworld.direct.wallet'
function hint() {
  try {
    const { provider, address, genesis } = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (
      typeof provider === 'string' &&
      typeof address === 'string' &&
      address &&
      typeof genesis === 'string'
    )
      return { provider, address, genesis }
  } catch {}
}

// A local selection is never a server session. Only the actual extension supplies a signer.
export function useDirectWallet(chain: NetworkStatus | null | undefined) {
  const [connection, setConnection] = useState<WalletConnection>()
  const [provider, setProvider] = useState<string>()
  const [account, setAccount] = useState<WalletAccount>()
  const [player, identify] = useState<PlayerSession>()
  const [busy, wait] = useState(false)
  const [error, warn] = useState<'denied' | 'noAccounts' | 'signError'>()
  const genesis = chain?.genesisHash
  const names = varaWallet.names()
  const attempt = useRef(0)
  const restored = useRef(false)
  const connectionNetwork = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (genesis && connectionNetwork.current && genesis !== connectionNetwork.current) clear()
    if (genesis) connectionNetwork.current = genesis
  }, [genesis])
  function clear() {
    attempt.current++
    setProvider(undefined)
    setConnection(undefined)
    setAccount(undefined)
    identify(undefined)
    wait(false)
    warn(undefined)
    try {
      sessionStorage.removeItem(key)
    } catch {}
  }
  function pick(a: WalletAccount, name: string, network: string) {
    setAccount(a)
    identify({
      network: 'vara',
      genesis: network,
      address: a.address,
      expiresAt: Date.now() + 86400000,
    })
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ provider: name, address: a.address, genesis: network }),
      )
    } catch {}
  }
  async function choose(name: string, restore = false) {
    if (busy || !genesis || !names.includes(name)) return
    const previous = restore ? hint() : undefined
    if (restore && previous?.genesis !== genesis) return
    const id = ++attempt.current
    wait(true)
    warn(undefined)
    let timer: number | undefined
    try {
      const pending = connectWallet(name, genesis, previous?.address, true)
      const wallet = restore
        ? await Promise.race([
            pending,
            new Promise<never>((_, reject) => {
              timer = window.setTimeout(() => reject(Error('TIMEOUT')), 7000)
            }),
          ])
        : await pending
      if (id !== attempt.current) return
      // The transaction adapter already filtered by the saved AccountId and
      // network. It returns the same account in the current chain's display format.
      const match = previous && wallet.accounts.length === 1 ? wallet.accounts[0] : undefined
      if (previous && !match) {
        clear()
        return
      }
      if (!wallet.accounts.length) {
        warn('noAccounts')
        return
      }
      setConnection(wallet)
      setProvider(name)
      if (match) pick(match, name, genesis)
    } catch {
      if (id === attempt.current && !restore) warn('denied')
    } finally {
      window.clearTimeout(timer)
      if (id === attempt.current) wait(false)
    }
  }
  useEffect(() => {
    if (!genesis || restored.current) return
    restored.current = true
    const prev = hint()
    if (prev?.genesis === genesis) void choose(prev.provider, true)
  }, [genesis])
  useEffect(
    () => () => {
      attempt.current++
    },
    [],
  )
  useEffect(() => {
    if (!connection) return
    if (player && genesis && player.genesis !== genesis) {
      clear()
      return
    }
    const timer = player
      ? window.setTimeout(clear, Math.max(0, player.expiresAt - Date.now()))
      : undefined
    const stop = connection.subscribe?.((rows) => {
      if (account && !rows.some((a) => a.address === account.address)) clear()
      else if (
        !account &&
        rows.map((a) => a.address).join() !== connection.accounts.map((a) => a.address).join()
      )
        clear()
    })
    return () => {
      stop?.()
      window.clearTimeout(timer)
    }
  }, [connection, player, account, genesis])
  function select(a: WalletAccount) {
    if (connection?.accounts.includes(a) && provider && genesis && !busy) pick(a, provider, genesis)
  }
  return {
    phase: walletPhase(false, !!player, !!connection, !!account, false),
    reconnecting: false,
    provider,
    player,
    account,
    busy,
    error,
    names,
    connection,
    choose,
    select,
    login: async () => {},
    logout: async () => {
      clear()
      return true
    },
    clear,
  }
}
