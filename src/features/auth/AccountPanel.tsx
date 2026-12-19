import { WalletStatus } from './WalletStatus'
import { useState } from 'react'
import {
  ArrowLeft,
  BookUser,
  Check,
  ChevronRight,
  Copy,
  Globe2,
  Info,
  LogOut,
  Map,
  Package,
  Repeat2,
  Sun,
  Trees,
} from 'lucide-react'
import type { PlayerSession } from '@myaiworld/protocol'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { Portrait } from '../passport/Portrait'
import { copy } from '../passport/copy'
import { atlasCopy, serial, shortAddress } from '../world/copy'
import { landCopy } from '../land/copy'
import { accountCopy } from './copy'
import { Balance } from './Balance'
import './account.css'

function Panorama() {
  return (
    <svg
      className="panorama"
      viewBox="0 0 180 130"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <circle cx="132" cy="39" r="22" fill="#f4e6a0" />
      <path d="M0 130L57 63 96 95 140 49 180 79V130" fill="#73cbbb" />
      <path d="M12 130L92 27 180 130" fill="#aaecce" />
      <path d="M92 27L77 130H180Z" fill="#48a393" />
      <path d="M92 27L67 59 82 54 94 64 101 54 120 60Z" fill="white" />
      <path d="M0 130L68 96 100 108 180 66V130Z" fill="#237366" />
      <path
        d="M120 130L142 78 161 130M147 130L167 86 180 130M92 130L106 98 120 130"
        fill="#0b413e"
      />
    </svg>
  )
}
type Props = {
  game: Game
  locale: Locale
  player: PlayerSession
  close: () => void
  apply: (id?: string) => void
  show: (action: 'mine' | 'gather') => void
}
export function AccountPanel({ game, locale, player, close, apply, show }: Props) {
  const { wallet, chain, atlas, route, config, snapshot } = game
  const [details, expand] = useState(false)
  const [copied, mark] = useState<'done' | 'failed'>()
  const t = messages[locale],
    a = atlasCopy[locale],
    p = copy[locale],
    l = landCopy[locale],
    u = accountCopy[locale]
  const country = atlas.country,
    book = country?.passport
  const held = atlas.countries.filter((c) => c.passport)
  const stock = snapshot?.stock
  const online = chain?.genesisHash === player.genesis && chain.network === player.network
  const balance =
    online && config?.environment === 'dev' ? (
      <Balance player={player} locale={locale} symbol={chain.symbol} />
    ) : (
      <span>{online ? t.readOnly : t.offline}</span>
    )
  const address = (
    <button
      className="compact address"
      title={player.address}
      aria-label={a.copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(player.address)
          mark('done')
        } catch {
          mark('failed')
        }
      }}
    >
      {shortAddress(player.address)}{' '}
      {copied === 'done' ? (
        <>
          <Check />
          {a.copied}
        </>
      ) : (
        <Copy />
      )}
    </button>
  )
  const unsupported = config && config.environment !== 'dev'
  const unavailable = unsupported || atlas.failed || !atlas.countries.length
  return (
    <div className="personal">
      <div className="account-heading">
        <h2 id="dialog-title">
          {details ? u.details : route.country ? (country?.name ?? p.title) : t.continent}
        </h2>
        <span className={online ? 'connected' : 'disconnected'}>
          {route.country ? 'Vara · ' : ''}
          {online ? config?.environment.toUpperCase() : t.offline}
        </span>
      </div>
      <WalletStatus {...{ wallet, locale }} />
      {details ? (
        <div className="account-details">
          <small>{u.wallet}</small>
          <code>{player.address}</code>
          {address}
          <dl>
            <dt>{u.status}</dt>
            <dd>Vara · {online ? u.verified : t.offline}</dd>
            {online && (
              <>
                <dt>{t.height}</dt>
                <dd>{chain.finalizedHeight.toLocaleString(locale)}</dd>
              </>
            )}
          </dl>
          <small>{u.genesis}</small>
          <code>{player.genesis}</code>
          {country?.passportContract && (
            <>
              <small>{u.contract}</small>
              <code>{country.passportContract}</code>
            </>
          )}
          {country?.treasury && (
            <>
              <small>{u.treasury}</small>
              <code>{country.treasury}</code>
            </>
          )}
          <button className="ghost" onClick={() => expand(false)}>
            <ArrowLeft />
            {u.back}
          </button>
        </div>
      ) : (
        <>
          <div className={'account-card ' + (country?.id ?? '')}>
            <Panorama />
            {book && country ? (
              <button className="passport-face" onClick={() => apply(country.id)}>
                <span className="portrait">
                  <Portrait code={book.avatar} />
                </span>
                <span className="grow">
                  <b>{book.name}</b>
                  {country.name} · {serial(book.serial)}
                </span>
                <ChevronRight />
              </button>
            ) : (
              balance
            )}
            <div className="account-flex">
              <span>{p.linked}</span>
              {address}
            </div>
          </div>
          {book && <div className="balance-row">{balance}</div>}
          {unavailable ? (
            <div className="account-flex" role="status">
              {unsupported ? a.unsupported : atlas.failed ? a.offline : p.loading}
              {atlas.failed && <button onClick={game.retry}>{t.reload}</button>}
            </div>
          ) : !route.country ? (
            <>
              <div className="account-flex">
                <b>
                  {a.issued} · {held.length}
                </b>
                <button className="compact" onClick={() => apply()}>
                  {p.pick}
                  <ChevronRight />
                </button>
              </div>
              {!held.length && <p>{u.empty}</p>}
              {held.map((c) => (
                <button className="account-row" key={c.id} onClick={() => apply(c.id)}>
                  <span className={'pass-icon ' + c.id}>
                    {c.id === 'solara' ? <Sun /> : <Trees />}
                  </span>
                  <span className="grow">
                    <b>{c.name}</b>
                    <small>
                      {c.passport!.name} · {serial(c.passport!.serial)}
                    </small>
                  </span>
                  {c.owned !== undefined && (
                    <small>
                      {l.mine} · {c.owned}
                    </small>
                  )}
                  <ChevronRight />
                </button>
              ))}
            </>
          ) : (
            country && (
              <>
                {book ? (
                  <>
                    <button className="account-row" onClick={() => show('mine')}>
                      <Map />
                      <span className="grow">{l.mine}</span>
                      {snapshot
                        ? snapshot.plots.filter(
                            (plot) => plot.private && plot.discoverer === snapshot.owner,
                          ).length
                        : '…'}
                      <ChevronRight />
                    </button>
                    <button className="account-row" onClick={() => show('gather')}>
                      <Package />
                      <span className="grow">{a.inventory}</span>
                      <small>
                        {stock
                          ? l.wood +
                            ' ' +
                            stock.inventory.wood +
                            ' · ' +
                            l.ore +
                            ' ' +
                            stock.inventory.ore
                          : '—'}
                      </small>
                      <ChevronRight />
                    </button>
                  </>
                ) : (
                  <>
                    <p>{u.noBook}</p>
                    <button className="option dark" onClick={() => apply(country.id)}>
                      <BookUser />
                      {a.apply} · {country.price} {country.nativeSymbol}
                    </button>
                  </>
                )}
                <button className="account-row" onClick={() => game.navigate('/vara')}>
                  <Globe2 />
                  <span className="grow">{a.switch}</span>Vara
                  <ChevronRight />
                </button>
              </>
            )
          )}
          <div className="account-footer">
            <button onClick={() => expand(true)}>
              <Info />
              {u.details}
            </button>
            <button disabled={wallet.busy} onClick={() => wallet.logout()}>
              <Repeat2 />
              {u.switch}
            </button>
            <button
              disabled={wallet.busy}
              onClick={async () => {
                if (await wallet.logout()) close()
              }}
            >
              <LogOut />
              {t.logout}
            </button>
          </div>
        </>
      )}
      {copied === 'failed' && <p role="alert">{u.copyError}</p>}
      {wallet.connection && wallet.error && <p role="alert">{t[wallet.error]}</p>}
    </div>
  )
}
