import { BadgeCheck, ChevronRight, LogOut, ShieldCheck } from 'lucide-react'
import type { Messages } from '../../i18n/en'
import type { usePlayer } from './usePlayer'
export function WalletPanel({
  t,
  state,
  online,
  passports,
  label,
}: {
  t: Messages
  state: ReturnType<typeof usePlayer>
  online: boolean
  passports: () => void
  label: string
}) {
  const { player, account, busy, error, names, connection, choose, select, login, logout, clear } =
    state
  return (
    <>
      <h2 id="dialog-title">{player ? t.signedIn : account ? t.current : t.connect}</h2>
      {player ? (
        <>
          <div className="player-id">
            <BadgeCheck />
            World ID <strong>{player.worldId}</strong>
          </div>
          <code>{player.address}</code>
          <p>{t.passportHint}</p>
          <button className="dark option" disabled={busy || !online} onClick={passports}>
            {label}
            <ChevronRight />
          </button>
          <button className="option" disabled={busy} onClick={logout}>
            <LogOut />
            {t.logout}
          </button>
        </>
      ) : account ? (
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
      {error && <p role="alert">{t[error]}</p>}
    </>
  )
}
