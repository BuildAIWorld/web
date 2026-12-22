import { OptionButton } from '../../ui/controls'
import { walletName } from './session'
import { ChevronRight, ShieldCheck } from 'lucide-react'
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
      {state.phase === 'expired' && <p role="status">{t.expiredSession}</p>}
      {connection && (
        <p role="status">
          {t.walletReady} · {walletName(state.provider ?? '')} · {t.unsigned}
        </p>
      )}
      {!account && !connection && <p>{u.visitor}</p>}
      {account ? (
        <>
          <code>{account.address}</code>
          <p>{online ? t.proof + ' ' + t.loginDuration : t.retryWallet}</p>
          <OptionButton className="dark" disabled={busy || !online} onClick={login}>
            <ShieldCheck />
            {busy ? t.signing : t.signIn}
          </OptionButton>
          <OptionButton className="ghost" disabled={busy} onClick={clear}>
            {t.changeAccount}
          </OptionButton>
        </>
      ) : !online ? (
        <p>{t.retryWallet}</p>
      ) : connection ? (
        <>
          {connection.accounts.map((a) => (
            <OptionButton key={a.address} onClick={() => select(a)}>
              {a.name} {a.address.slice(0, 8)}…{a.address.slice(-6)}
              <ChevronRight />
            </OptionButton>
          ))}
          <OptionButton className="ghost" onClick={clear}>
            {t.disconnect}
          </OptionButton>
        </>
      ) : names.length ? (
        <>
          <p>{t.privacy}</p>
          {names.map((name) => (
            <OptionButton key={walletName(name)} disabled={busy} onClick={() => choose(name)}>
              {walletName(name)}
              <ChevronRight />
            </OptionButton>
          ))}
        </>
      ) : (
        <p>{t.noWallet}</p>
      )}
      {!account && !connection && (
        <OptionButton className="ghost" onClick={close}>
          {u.explore}
        </OptionButton>
      )}
      {error && <p role="alert">{t[error]}</p>}
    </>
  )
}
