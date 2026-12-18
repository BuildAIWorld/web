import { useEffect, useState } from 'react'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'
import type { AtlasReader, PlayerSession } from '@myaiworld/protocol'
import { messages, type Locale } from '../../i18n'
import { wallets } from '../../networks'
import { accountCopy } from './copy'

const privacy = 'myaiworld.hideBalance'
function initial() {
  try {
    return localStorage.getItem(privacy) === 'true'
  } catch {
    return false
  }
}

// Mounted only while this account is visible. Closing the panel releases the RPC connection.
export function Balance({
  player,
  symbol,
  locale,
}: {
  player: PlayerSession
  symbol: string
  locale: Locale
}) {
  const [hidden, hide] = useState(initial)
  const [amount, set] = useState<string | null>()
  const [attempt, retry] = useState(0)
  const t = accountCopy[locale],
    common = messages[locale]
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
  function toggle() {
    hide(!hidden)
    try {
      localStorage.setItem(privacy, String(!hidden))
    } catch {}
  }
  const [whole, fraction] = amount?.split('.') ?? []
  return (
    <div className="native-balance">
      <div className="account-flex">
        <span>{t.balance}</span>
        <button className="compact" aria-label={hidden ? t.reveal : t.hide} onClick={toggle}>
          {hidden ? <EyeOff /> : <Eye />}
        </button>
      </div>
      <div className="amount">
        {hidden ? (
          <strong>••••••</strong>
        ) : amount === null ? (
          <button className="compact" onClick={() => retry((n) => n + 1)}>
            <RefreshCw />
            {common.reload}
          </button>
        ) : (
          <strong>
            {whole ? BigInt(whole).toLocaleString(locale) : '…'}
            {fraction && <span className="fraction">.{fraction}</span>}
          </strong>
        )}{' '}
        <span>{symbol}</span>
      </div>
    </div>
  )
}
