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
  return (
    <>
      <h2 id="dialog-title">{account ? t.current : t.connect}</h2>
      {!account && !connection && <p>{u.visitor}</p>}
      {account ? (
        <>
          <code>{account.address}</code>
          <p>{online ? t.proof : t.retryWallet}</p>
          <button className="dark option" disabled={busy || !online} onClick={login}>
            <ShieldCheck />
            {busy ? t.signing : t.signIn}
          </button>
          <button className="ghost option" disabled={busy} onClick={clear}>
            {t.changeAccount}
          </button>
        </>
      ) : !online ? (
        <p>{t.retryWallet}</p>
      ) : connection ? (
        <>
          {connection.accounts.map((a) => (
            <button className="option" key={a.address} onClick={() => select(a)}>
              {a.name} {a.address.slice(0, 8)}…{a.address.slice(-6)}
              <ChevronRight />
            </button>
          ))}
          <button className="ghost option" onClick={clear}>
            {t.disconnect}
          </button>
        </>
      ) : names.length ? (
        <>
          <p>{t.privacy}</p>
          {names.map((name) => (
            <button className="option" key={name} disabled={busy} onClick={() => choose(name)}>
              {name}
              <ChevronRight />
            </button>
          ))}
        </>
      ) : (
        <p>{t.noWallet}</p>
      )}
      {!account && !connection && (
        <button className="option ghost" onClick={close}>
          {u.explore}
        </button>
      )}
      {error && <p role="alert">{t[error]}</p>}
    </>
  )
}
