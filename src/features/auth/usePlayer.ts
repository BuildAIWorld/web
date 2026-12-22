import { direct } from '../../app/direct'
import { useDirectWallet } from './useDirectWallet'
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

import { previousWallet, sameSession, walletPhase } from './session'

const hintKey = 'myaiworld.tabWallet'
function remember(player?: PlayerSession, provider?: string) {
  try {
    if (player && provider) {
      const { address, genesis, expiresAt } = player
      sessionStorage.setItem(hintKey, JSON.stringify({ provider, address, genesis, expiresAt }))
    } else sessionStorage.removeItem(hintKey)
  } catch {}
}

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

export const usePlayer = direct ? useDirectWallet : useSession
function useSession(chain: NetworkStatus | null | undefined) {
  const [checking, check] = useState(true)
  const [expired, expire] = useState(false)
  const [reconnecting, reconnect] = useState(false)
  const [provider, setProvider] = useState<string>()
  const restored = useRef(false)
  const [player, setPlayer] = useState<PlayerSession>()
  const [busy, setBusy] = useState(true)
  const [error, warn] = useState<
    'denied' | 'noAccounts' | 'signError' | 'logoutError' | 'sessionError'
  >()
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
    remember()
    reconnect(false)
    setProvider(undefined)
    check(false)
    expire(false)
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
        if (generation.current !== id) return
        if (result.player && result.player.expiresAt > Date.now()) setPlayer(result.player)
        else {
          try {
            const previous = JSON.parse(sessionStorage.getItem(hintKey) ?? 'null')
            if (previous?.expiresAt <= Date.now()) expire(true)
          } catch {}
          remember()
        }
      })
      .catch(() => {
        if (generation.current === id) warn('sessionError')
      })
      .finally(() => {
        if (generation.current === id) {
          setBusy(false)
          check(false)
        }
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
    const current = player
    const timeout = () => {
      clear()
      expire(true)
    }
    const timer = window.setTimeout(timeout, Math.max(0, player.expiresAt - Date.now()))
    let active = true
    async function validate() {
      if (document.hidden) return
      if (current.expiresAt <= Date.now()) return timeout()
      const id = generation.current
      try {
        const session = await auth<{ player: PlayerSession | null }>('session')
        if (
          active &&
          generation.current === id &&
          !sameSession(current, session.player, Date.now())
        )
          clear()
      } catch {
        /* A transient offline interval cannot extend the expiry. */
      }
    }
    document.addEventListener('visibilitychange', validate)
    window.addEventListener('pageshow', validate)
    const channel =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel('maiw-session') : undefined
    if (channel) channel.onmessage = validate
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('pageshow', validate)
      document.removeEventListener('visibilitychange', validate)
      channel?.close()
    }
  }, [player, genesis])

  useEffect(() => {
    if (!connection) return
    return connection.subscribe?.((accounts) => {
      if (!account) {
        if (connection.accounts.some((a) => !accounts.some((row) => a.address === row.address)))
          clear()
        return
      }
      if (!accounts.some((a) => a.address === account.address)) {
        clear()
        void auth('logout', {})
          .then(notifySession)
          .catch(() => warn('logoutError'))
      }
    })
  }, [connection, account])

  useEffect(() => {
    if (!player || !genesis || player.genesis !== genesis || busy || connection || restored.current)
      return
    restored.current = true
    try {
      const name = previousWallet(sessionStorage.getItem(hintKey), player, names, Date.now())
      if (name) void choose(name, true)
    } catch {}
  }, [player, genesis, busy, connection])

  async function choose(name: string, restoring = false) {
    if (!genesis || !adapter || busy) return
    const id = ++generation.current
    warn(undefined)
    expire(false)
    setBusy(true)
    reconnect(!!player)
    let timer: number | undefined
    try {
      const attempt = adapter.connect(name, genesis, player?.address)
      const wallet = restoring
        ? await Promise.race([
            attempt,
            new Promise<never>((_, reject) => {
              timer = window.setTimeout(() => reject(Error('RESTORE_TIMEOUT')), 6000)
            }),
          ])
        : await attempt
      if (generation.current !== id) return
      const existing = player && wallet.accounts.find((a) => a.address === player.address)
      if (player && !existing) {
        warn('noAccounts')
        return
      }
      if (wallet.accounts.length) {
        setProvider(name)
        setConnection(wallet)
        if (player && existing) {
          select(existing)
          remember(player, name)
        }
      } else warn('noAccounts')
    } catch (e) {
      if (generation.current === id && !restoring)
        warn(e instanceof Error && e.message === 'SIGNING_UNAVAILABLE' ? 'signError' : 'denied')
    } finally {
      clearTimeout(timer)
      if (generation.current === id) {
        setBusy(false)
        reconnect(false)
      }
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
      if (generation.current === id) {
        remember(result, provider)
        setPlayer(result)
        notifySession()
      } else await auth('logout', {})
    } catch {
      if (generation.current === id) warn('signError')
    } finally {
      if (generation.current === id) setBusy(false)
    }
  }
  function notifySession() {
    if (typeof BroadcastChannel !== 'function') return
    const ch = new BroadcastChannel('maiw-session')
    ch.postMessage('changed')
    ch.close()
  }
  async function logout() {
    generation.current++
    setBusy(true)
    try {
      await auth('logout', {})
      notifySession()
      clear()
      return true
    } catch {
      warn('logoutError')
      setBusy(false)
      return false
    }
  }
  const phase = walletPhase(checking, !!player, !!connection, !!account, expired)
  return {
    phase,
    reconnecting,
    provider,
    player,
    account,
    busy,
    error,
    names,
    connection,
    choose,
    select,
    login,
    logout,
    clear,
  }
}
