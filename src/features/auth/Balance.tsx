import { useEffect, useState } from 'react'
import type { AtlasReader, PlayerSession } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import { wallets } from '../../networks'
import { BalanceDisplay } from './BalanceDisplay'
// Mounted only while this account is visible. Closing the panel releases the RPC connection.
export function Balance(props: { player: PlayerSession; symbol: string; locale: Locale }) {
  const { player } = props
  return <AccountBalance key={player.genesis + ':' + player.address} {...props} />
}
function AccountBalance({
  player,
  symbol,
  locale,
}: {
  player: PlayerSession
  symbol: string
  locale: Locale
}) {
  const [amount, set] = useState<string | null>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let ended = false,
      client: AtlasReader | undefined,
      timer: number
    set(undefined)
    async function poll() {
      try {
        const open = wallets[player.network]?.atlas
        if (!open) throw Error()
        client ??= await open(player.genesis, player.address)
        if (ended) return client.close()
        const next = await client.availableBalance()
        if (ended) return
        set(next)
        timer = window.setTimeout(poll, 12000)
      } catch {
        if (!ended) set(null)
      }
    }
    void poll()
    return () => {
      ended = true
      window.clearTimeout(timer)
      client?.close()
    }
  }, [player, attempt])
  return (
    <BalanceDisplay
      amount={amount}
      locale={locale}
      symbol={symbol}
      onRetry={() => retry((n) => n + 1)}
    />
  )
}
