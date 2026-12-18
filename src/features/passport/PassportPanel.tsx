import { useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  Bird,
  Cat,
  ChevronRight,
  Fish,
  Rabbit,
  Sun,
  Trees,
  Wallet,
} from 'lucide-react'
import type { PlayerSession } from '@myaiworld/protocol'
import type { usePlayer } from '../auth/usePlayer'
import { messages, type Locale } from '../../i18n'
import { copy } from './copy'
import { usePassports } from './usePassports'
import './passport.css'

const avatars = [Cat, Bird, Fish, Rabbit]

export function PassportPanel({
  locale,
  player,
  wallet,
  enabled,
  enter,
}: {
  locale: Locale
  player: PlayerSession
  wallet: ReturnType<typeof usePlayer>
  enabled: boolean
  enter: (id: string) => void
}) {
  const t = copy[locale],
    common = messages[locale]
  const { countries, country, select, quote, estimate, pay, progress, error, refresh, back } =
    usePassports(player, enabled)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [avatar, setAvatar] = useState(0)
  const [consent, agree] = useState(false)
  const book = country?.passport
  const Avatar = avatars[book?.avatar ?? avatar] ?? Cat
  const valid =
    Array.from(name.trim()).length <= 32 &&
    Array.from(bio.trim()).length <= 160 &&
    !/\p{Cc}/u.test(name + bio)
  const money = (value: string, symbol = country?.nativeSymbol) => value + ' ' + symbol
  const connection = wallet.connection
  return (
    <div className="passports">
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
          {book || quote ? (
            <div className={'book ' + country.id}>
              <div>
                {country.name} · VARA DEV{' '}
                <span>{book ? '#' + String(book.serial).padStart(6, '0') : country.token}</span>
              </div>
              <div>
                <Avatar />
                <strong>{book?.name ?? name.trim()}</strong>
              </div>
              {(book?.bio ?? bio.trim()) && <p>{book?.bio ?? bio.trim()}</p>}
              <div>
                {t.linked}
                <span title={player.address}>
                  {player.address.slice(0, 8)}…{player.address.slice(-6)}
                </span>
              </div>
              {book && (
                <div>
                  {t.date}
                  <span>{new Date(book.issuedAt).toLocaleDateString(locale)}</span>
                </div>
              )}
            </div>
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
                  {avatars.map((Icon, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={t.avatar + ' ' + (i + 1)}
                      aria-pressed={i === avatar}
                      onClick={() => setAvatar(i)}
                    >
                      <Icon />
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
                  {t.bio}
                  <input value={bio} onChange={(e) => setBio(e.target.value)} autoComplete="off" />
                </label>
                {!valid && <p role="alert">{t.invalid}</p>}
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
          {book ? (
            <>
              <p className="verified">
                <BadgeCheck />
                {t.proof}
              </p>
              <button className="dark option" onClick={() => enter(country.id)}>
                {t.enter}
                <ChevronRight />
              </button>
            </>
          ) : (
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
            </>
          )}
          <button className="ghost option" disabled={!!progress} onClick={back}>
            <ArrowLeft />
            {t.edit}
          </button>
        </>
      )}
      {progress && <p role="status">{progress === 'signing' ? common.signing : t[progress]}</p>}
    </div>
  )
}
