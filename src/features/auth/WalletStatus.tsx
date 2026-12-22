import { InlineNotice } from '../../ui/feedback'
import { WalletList } from './WalletChoices'
import { direct } from '../../app/direct'
import { Wallet, ShieldCheck, Unplug } from 'lucide-react'
import { messages, type Locale } from '../../i18n'
import { walletName } from './session'
import type { usePlayer } from './usePlayer'
type Props = { wallet: ReturnType<typeof usePlayer>; locale: Locale }

export function walletLabel({ wallet, locale }: Props) {
  const t = messages[locale]
  if (direct && wallet.player) return t.walletReady
  switch (wallet.phase) {
    case 'checking':
      return t.checkingSession
    case 'expired':
      return t.signIn
    case 'unsigned':
      return t.signIn
    case 'select':
      return t.chooseWalletAccount
    case 'ready':
      return t.signedIn + ' · ' + t.walletReady
    case 'readonly':
      return t.signedIn + ' · ' + (wallet.reconnecting ? t.reconnecting : t.viewOnly)
    case 'guest':
      return wallet.busy ? t.connecting : t.connect
  }
}

export function Reconnect({ wallet, locale }: Props) {
  const t = messages[locale]
  return (
    <div className="wallet-reconnect">
      <small>{t.resumeInfo}</small>
      {wallet.reconnecting ? (
        <InlineNotice tone="pending">{t.reconnecting}</InlineNotice>
      ) : (
        <WalletList
          names={wallet.names}
          busy={wallet.busy}
          choose={wallet.choose}
          locale={locale}
          prefix={t.resumeWallet}
        />
      )}
      {wallet.error && <InlineNotice tone="error">{t[wallet.error]}</InlineNotice>}
    </div>
  )
}

export function WalletStatus({ wallet, locale }: Props) {
  const t = messages[locale]
  if (!wallet.player) return null
  const ready = !!wallet.connection
  const expires = new Date(wallet.player.expiresAt)
  return (
    <div className="session-status" data-ready={ready}>
      <div role="status">
        <b>
          <ShieldCheck />
          {direct ? walletName(wallet.provider ?? 'Vara') : t.signedIn}
        </b>
        <span>
          {ready ? <Wallet /> : <Unplug />}
          {ready ? t.walletReady : wallet.reconnecting ? t.reconnecting : t.walletMissing}
          {!direct && ready && wallet.provider ? ' · ' + walletName(wallet.provider) : ''}
        </span>
      </div>
      {!direct && (
        <small>
          {t.signedUntil}{' '}
          <time dateTime={expires.toISOString()}>
            {expires.toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
          </time>
        </small>
      )}
      {!ready && <Reconnect wallet={wallet} locale={locale} />}
    </div>
  )
}
