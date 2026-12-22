import { useState } from 'react'
import { IconButton } from '../../ui/controls'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'
import { messages, type Locale } from '../../i18n'
import { accountCopy } from './copy'
const privacy = 'myaiworld.hideBalance'
function initial() {
  try {
    return localStorage.getItem(privacy) === 'true'
  } catch {
    return false
  }
}

export function BalanceDisplay({
  amount,
  locale,
  symbol,
  onRetry,
}: {
  amount: string | null | undefined
  locale: Locale
  symbol: string
  onRetry: () => void
}) {
  const [hidden, hide] = useState(initial)
  const t = accountCopy[locale],
    common = messages[locale]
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
        <IconButton className="compact" aria-label={hidden ? t.reveal : t.hide} onClick={toggle}>
          {hidden ? <EyeOff /> : <Eye />}
        </IconButton>
      </div>
      <div className="amount">
        {hidden ? (
          <strong>••••••</strong>
        ) : amount === null ? (
          <button className="compact" onClick={onRetry}>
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
