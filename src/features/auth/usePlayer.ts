import { useEffect, useRef, useState } from 'react'
import { loginMessage } from '@myaiworld/protocol'
import type {
  LoginChallenge,
  NetworkStatus,
  PlayerSession,
  WalletAccount,
  WalletConnection,
} from '@myaiworld/protocol'
import { wallets } from '../../networks'

async function auth<T>(action: string, data?: object): Promise<T> {
  const response = await fetch('/api/auth/' + action, {
    method: data ? 'POST' : 'GET',
    headers: data ? { 'content-type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(12000),
    cache: 'no-store',
  })
  if (!response.ok) throw Error('AUTH_FAILED')
  return response.status === 204 ? (undefined as T) : response.json()
}

export function usePlayer(chain: NetworkStatus | null | undefined) {
  const [player, setPlayer] = useState<PlayerSession>()
  const [busy, setBusy] = useState(true)
  const [error, warn] = useState<'denied' | 'noAccounts' | 'signError' | 'logoutError'>()
  const [connection, setConnection] = useState<WalletConnection>()
  const [account, select] = useState<WalletAccount>()
  const generation = useRef(0)
  const genesis = chain?.genesisHash
  const connectedGenesis = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (genesis && connectedGenesis.current && connectedGenesis.current !== genesis) clear()
    if (genesis) connectedGenesis.current = genesis
  }, [genesis])
  const adapter = chain && wallets[chain.network]
  const names = adapter?.names() ?? []

  function clear() {
    generation.current++
    setPlayer(undefined)
    setConnection(undefined)
    select(undefined)
    setBusy(false)
    warn(undefined)
  }
  useEffect(() => {
    const id = ++generation.current
    auth<{ player: PlayerSession | null }>('session')
      .then((result) => {
        if (generation.current === id) setPlayer(result.player ?? undefined)
      })
      .catch(() => {})
      .finally(() => {
        if (generation.current === id) setBusy(false)
      })
    return () => {
      generation.current++
    }
  }, [])
  useEffect(() => {
    if (!player) return
    if (genesis && player.genesis !== genesis) {
      clear()
      return
    }
    const timer = window.setTimeout(clear, Math.max(0, player.expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [player, genesis])

  useEffect(() => {
    if (!connection || !account) return
    return connection.subscribe?.((accounts) => {
      if (!accounts.some((a) => a.address === account.address)) {
        clear()
        void auth('logout', {}).catch(() => warn('logoutError'))
      }
    })
  }, [connection, account])

  async function choose(name: string) {
    if (!genesis || !adapter || busy) return
    const id = ++generation.current
    warn(undefined)
    setBusy(true)
    try {
      const wallet = await adapter.connect(name, genesis, player?.address)
      if (generation.current !== id) return
      if (wallet.accounts.length) {
        setConnection(wallet)
        if (player) select(wallet.accounts[0])
      } else warn('noAccounts')
    } catch {
      if (generation.current === id) warn('denied')
    } finally {
      if (generation.current === id) setBusy(false)
    }
  }
  async function login() {
    if (!chain || !account || !connection || busy) return
    const id = ++generation.current
    setBusy(true)
    warn(undefined)
    try {
      const challenge = await auth<LoginChallenge>('challenge', {
        address: account.address,
      })
      if (generation.current !== id) return
      const { nonce } = challenge
      const message = loginMessage(
        challenge,
        location.origin,
        chain.network,
        chain.genesisHash,
        account.address,
      )
      const signature = await connection.sign(account.address, message)
      if (generation.current !== id) return
      const result = await auth<PlayerSession>('login', { nonce, signature })
      if (generation.current === id) setPlayer(result)
      else await auth('logout', {})
    } catch {
      if (generation.current === id) warn('signError')
    } finally {
      if (generation.current === id) setBusy(false)
    }
  }
  async function logout() {
    setBusy(true)
    try {
      await auth('logout', {})
      clear()
      return true
    } catch {
      warn('logoutError')
      setBusy(false)
      return false
    }
  }
  return { player, account, busy, error, names, connection, choose, select, login, logout, clear }
}
