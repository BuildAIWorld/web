import { WalletList, AccountPicker, AccountAddress, SigningStatus } from './WalletChoices'
import { InlineNotice, EmptyState, PendingAction } from '../../ui/feedback'
import { OptionButton } from '../../ui/controls'
import { direct } from '../../app/direct'
import { walletName } from './session'
import { ShieldCheck } from 'lucide-react'
import { messages, type Locale } from '../../i18n'
import { accountCopy } from './copy'
import type { usePlayer } from './usePlayer'

export function WalletPanel({
  state,
  locale,
  online,
  close,
}: {
  state: ReturnType<typeof usePlayer>
  locale: Locale
  online: boolean
  close: () => void
}) {
  const t = messages[locale],
    u = accountCopy[locale]
  const { account, busy, error, names, connection, choose, select, login, clear } = state
  if (state.phase === 'checking') return <h2 id="dialog-title">{t.checkingSession}</h2>
  return (
    <>
      <h2 id="dialog-title">
        {account ? t.signIn : connection ? t.chooseWalletAccount : t.connect}
      </h2>
      {state.phase === 'expired' && <InlineNotice>{t.expiredSession}</InlineNotice>}
      {connection && (
        <p role="status">
          {t.walletReady} · {walletName(state.provider ?? '')}
          {!direct && ' · ' + t.unsigned}
        </p>
      )}
      {!account && !connection && <p>{u.visitor}</p>}
      {account ? (
        <>
          <AccountAddress value={account.address} locale={locale} full className="wallet-address" />
          <p>{online ? t.proof + ' ' + t.loginDuration : t.retryWallet}</p>
          <PendingAction
            variant="primary"
            pending={busy}
            className="option"
            disabled={!online}
            onClick={login}
          >
            <ShieldCheck />
            {t.signIn}
          </PendingAction>
          {busy && <SigningStatus>{t.signing}</SigningStatus>}
          <OptionButton type="button" className="ghost" disabled={busy} onClick={clear}>
            {t.changeAccount}
          </OptionButton>
        </>
      ) : !online ? (
        <p>{t.retryWallet}</p>
      ) : connection ? (
        <>
          <AccountPicker
            accounts={connection.accounts}
            select={select}
            busy={busy}
            locale={locale}
          />
          <OptionButton type="button" className="ghost" disabled={busy} onClick={clear}>
            {t.disconnect}
          </OptionButton>
        </>
      ) : names.length ? (
        <>
          <p>{direct ? t.chooseWalletAccount : t.privacy}</p>
          {busy && <SigningStatus>{t.connecting}</SigningStatus>}
          <WalletList {...{ names, busy, choose, locale }} />
        </>
      ) : (
        <EmptyState>{t.noWallet}</EmptyState>
      )}
      {!account && !connection && (
        <OptionButton className="ghost" onClick={close}>
          {u.explore}
        </OptionButton>
      )}
      {error && <SigningStatus tone="error">{t[error]}</SigningStatus>}
    </>
  )
}
