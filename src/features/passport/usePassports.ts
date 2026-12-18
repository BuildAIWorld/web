import { useEffect, useState } from 'react'
import type {
  Country,
  PassportClient,
  PassportQuote,
  PlayerSession,
  PublicProfile,
  WalletConnection,
} from '@myaiworld/protocol'
import { wallets } from '../../networks'

export function usePassports(
  player: PlayerSession,
  enabled: boolean,
  initial: string | undefined,
  issuedBook: () => void,
) {
  const [client, setClient] = useState<PassportClient>()
  const [countries, list] = useState<Country[]>([])
  const [country, select] = useState<Country>()
  const [issuedHash, setIssuedHash] = useState<string>()
  const [quote, review] = useState<PassportQuote>()
  const [round, reload] = useState(0)
  const [error, warn] = useState<'failure' | 'unavailable'>()
  const [progress, show] = useState<'loading' | 'signing' | 'pending'>()
  useEffect(() => {
    if (!enabled) return
    let disposed = false,
      opened: PassportClient | undefined
    async function open() {
      show('loading')
      try {
        const adapter = wallets[player.network]
        if (!adapter?.passports) throw Error()
        opened = await adapter.passports(player)
        if (disposed) return opened.close()
        const result = await opened.list()
        if (disposed) return
        list(result)
        select(result.find((c) => c.id === initial))
        setClient(opened)
      } catch {
        if (!disposed) warn('unavailable')
      } finally {
        if (!disposed) show(undefined)
      }
    }
    void open()
    return () => {
      disposed = true
      opened?.close()
    }
  }, [player, round, enabled, initial])

  async function estimate(profile: PublicProfile) {
    if (!client || !country || progress) return
    show('loading')
    try {
      review(await client.quote(country.id, profile))
    } catch {
      warn('failure')
    } finally {
      show(undefined)
    }
  }
  async function pay(wallet: WalletConnection) {
    if (!quote || !country || progress) return
    show('signing')
    try {
      const passport = await quote.pay(wallet, () => show('pending'))
      const issued = { ...country, passport }
      list((items) => items.map((item) => (item.id === country.id ? issued : item)))
      setIssuedHash(passport.hash)
      select(issued)
      issuedBook()
      review(undefined)
    } catch {
      warn('failure')
    } finally {
      show(undefined)
    }
  }
  function refresh() {
    warn(undefined)
    select(undefined)
    setClient(undefined)
    review(undefined)
    list([])
    reload((n) => n + 1)
  }
  return {
    client,
    countries,
    country,
    select,
    quote,
    estimate,
    pay,
    progress,
    error,
    refresh,
    issuedHash,
    edit: () => review(undefined),
  }
}
