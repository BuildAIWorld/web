import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, Pencil, Sun, Trees, Wallet } from 'lucide-react'
import type { PlayerSession } from '@myaiworld/protocol'
import type { usePlayer } from '../auth/usePlayer'
import { messages, type Locale } from '../../i18n'
import { Portrait } from './Portrait'
import { portraits, birthplace } from './catalog'
import { PassportBook } from './PassportBook'
import { copy, portraitNames } from './copy'
import { usePassports } from './usePassports'
import './passport.css'

export function PassportPanel({
  locale,
  player,
  wallet,
  enabled,
  initial,
  issuedBook,
}: {
  locale: Locale
  player: PlayerSession
  wallet: ReturnType<typeof usePlayer>
  enabled: boolean
  initial?: string
  issuedBook: () => void
}) {
  const t = copy[locale],
    common = messages[locale]
  const {
    client,
    countries,
    country,
    select,
    quote,
    estimate,
    pay,
    progress,
    error,
    refresh,
    edit,
    issuedHash,
  } = usePassports(player, enabled, initial, issuedBook)
  const [draftName, setName] = useState<string>()
  const [bio, setBio] = useState('')
  const [selected, setAvatar] = useState<number>()
  const [consent, agree] = useState(false)
  const book = country?.passport
  const previous = birthplace(countries)?.passport
  const name = draftName ?? previous?.name ?? ''
  const avatar =
    selected ??
    (previous && portraits.some((p) => p.code === previous.avatar) ? previous.avatar : 0)
  const messageLimit = country?.messageLimit ?? 160
  const count = Array.from(bio.trim()).length
  const valid =
    Array.from(name.trim()).length <= 32 && count <= messageLimit && !/\p{Cc}/u.test(name + bio)
  const money = (value: string, symbol = country?.nativeSymbol) => value + ' ' + symbol
  const connection = wallet.connection
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    panel.current?.closest('dialog')?.scrollTo(0, 0)
  }, [country, quote, error])
  return (
    <div className="passports" ref={panel}>
      <h2 id="dialog-title">{book ? t.title : quote ? t.review : (country?.name ?? t.pick)}</h2>
      {!enabled ? (
        <p>{t.dev}</p>
      ) : error ? (
        <>
          <p role="alert">{t[error]}</p>
          <button className="option" onClick={refresh}>
            {t.retry}
          </button>
        </>
      ) : !country ? (
        <>
          <p>{t.terms}</p>
          {countries.map((item) => {
            const Icon = item.id === 'aurora' ? Trees : Sun
            return (
              <button
                className={'country ' + item.id}
                key={item.id}
                onClick={() => {
                  select(item)
                  agree(false)
                  setBio('')
                }}
              >
                <Icon />
                <span>
                  <strong>{item.name}</strong>
                  {item.token}
                  <small>{item.id === 'aurora' ? t.aurora : t.solara}</small>
                </span>
                <b>{item.passport ? t.issued : money(item.price, item.nativeSymbol)}</b>
                <ChevronRight />
              </button>
            )
          })}
        </>
      ) : (
        <>
          {client && (book || quote) ? (
            <PassportBook
              key={book?.hash ?? 'preview'}
              newlyIssued={!!book && issuedHash === book.hash}
              client={client}
              player={player}
              country={country}
              countries={countries}
              profile={book ?? { name: name.trim(), avatar, bio: bio.trim() }}
              locale={locale}
            />
          ) : (
            <form
              id="profile"
              onSubmit={(event) => {
                event.preventDefault()
                if (valid && name.trim() && consent)
                  void estimate({ name: name.trim(), bio: bio.trim(), avatar })
              }}
            >
              <fieldset disabled={!!progress}>
                <legend>{t.avatar}</legend>
                <div className="avatars">
                  {portraits.map(({ code, species }) => (
                    <button
                      type="button"
                      key={code}
                      aria-label={portraitNames[locale][species]}
                      aria-pressed={code === avatar}
                      onClick={() => setAvatar(code)}
                    >
                      <Portrait code={code} />
                    </button>
                  ))}
                </div>
                <label>
                  {t.name}
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="off"
                  />
                </label>
                <label>
                  {t.bio}{' '}
                  <small>
                    {count} / {messageLimit}
                  </small>
                  <input value={bio} onChange={(e) => setBio(e.target.value)} autoComplete="off" />
                </label>
                {!valid && <p role="alert">{t.invalid.replace('{limit}', String(messageLimit))}</p>}
                {!previous && <p className="issuance-hint">{t.identityHint}</p>}
                <label className="consent">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => agree(e.target.checked)}
                  />
                  {t.warning}
                </label>
              </fieldset>
            </form>
          )}
          {!book && (
            <>
              <dl>
                <dt>{t.title}</dt>
                <dd>{money(country.price)}</dd>
                <dt>
                  {t.treasury} / {t.operator}
                </dt>
                <dd>
                  {country.treasuryShare} / {money(country.operatorShare)}
                </dd>
                {quote && (
                  <>
                    <dt>{t.fee}</dt>
                    <dd>≈ {money(quote.estimatedFee)}</dd>
                  </>
                )}
              </dl>
              {!quote ? (
                <button
                  form="profile"
                  className="dark option"
                  disabled={!valid || !consent || !name.trim() || !!progress}
                >
                  {t.review}
                  <ChevronRight />
                </button>
              ) : !quote.canPay ? (
                <p role="alert">{t.low}</p>
              ) : !connection ? (
                <>
                  <p>{wallet.names.length ? t.connect : common.noWallet}</p>
                  {wallet.names.map((n) => (
                    <button
                      key={n}
                      className="option"
                      disabled={wallet.busy}
                      onClick={() => wallet.choose(n)}
                    >
                      {n}
                    </button>
                  ))}
                  {wallet.error && <p role="alert">{common[wallet.error]}</p>}
                </>
              ) : (
                <button
                  className="dark option"
                  disabled={!!progress}
                  onClick={() => pay(connection)}
                >
                  <Wallet />
                  {t.confirm}
                </button>
              )}
              {quote && (
                <button className="ghost option" disabled={!!progress} onClick={edit}>
                  <Pencil />
                  {t.edit}
                </button>
              )}
            </>
          )}
        </>
      )}
      {progress && <p role="status">{progress === 'signing' ? common.signing : t[progress]}</p>}
    </div>
  )
}
