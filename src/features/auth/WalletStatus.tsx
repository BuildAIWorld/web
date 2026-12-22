import { OptionButton } from '../../ui/controls'
import { Wallet, ShieldCheck, Unplug } from 'lucide-react'
import { messages, type Locale } from '../../i18n'
import { walletName } from './session'
import type { usePlayer } from './usePlayer'
type Props = { wallet: ReturnType<typeof usePlayer>; locale: Locale }

export function walletLabel({ wallet, locale }: Props) {
  const t = messages[locale]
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
        <p role="status">{t.reconnecting}</p>
      ) : wallet.names.length ? (
        wallet.names.map((name) => (
          <OptionButton
            disabled={wallet.busy}
            key={name}
            type="button"
            onClick={() => void wallet.choose(name)}
          >
            <Wallet />
            {t.resumeWallet} · {walletName(name)}
          </OptionButton>
        ))
      ) : (
        <p>{t.noWallet}</p>
      )}
      {wallet.error && <p role="alert">{t[wallet.error]}</p>}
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
          {t.signedIn}
        </b>
        <span>
          {ready ? <Wallet /> : <Unplug />}
          {ready ? t.walletReady : wallet.reconnecting ? t.reconnecting : t.walletMissing}
          {ready && wallet.provider ? ' · ' + walletName(wallet.provider) : ''}
        </span>
      </div>
      <small>
        {t.signedUntil}{' '}
        <time dateTime={expires.toISOString()}>
          {expires.toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
        </time>
      </small>
      {!ready && <Reconnect wallet={wallet} locale={locale} />}
    </div>
  )
}
