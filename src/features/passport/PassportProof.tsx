import { useState, useEffect } from 'react'
import { Copy, Check } from 'lucide-react'
import type { Country, PassportClient, PassportReceipt, PlayerSession } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import { accountCopy } from '../auth/copy'
import { atlasCopy, serial } from '../world/copy'
import { copy } from './copy'
import './proof.css'

function Identifier({ label, value, locale }: { label: string; value: string; locale: Locale }) {
  const [copied, report] = useState<boolean>()
  useEffect(() => {
    if (copied === undefined) return
    const timer = window.setTimeout(() => report(undefined), 2400)
    return () => window.clearTimeout(timer)
  }, [copied])
  const t = copy[locale]
  const action = copied ? atlasCopy[locale].copied : t.copyValue.replace('{field}', label)
  return (
    <div className="identifier">
      <div>
        {label}
        <code dir="ltr">{value}</code>
      </div>
      <button
        type="button"
        aria-label={action}
        title={action}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            report(true)
          } catch {
            report(false)
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
      {copied === false && <span role="alert">{t.copyFailed}</span>}
    </div>
  )
}

export function PassportProof({
  country,
  birth,
  player,
  locale,
  client,
}: {
  country: Country
  birth?: Country
  player: PlayerSession
  locale: Locale
  client: PassportClient
}) {
  const t = copy[locale],
    a = accountCopy[locale],
    book = country.passport!
  const [receipt, set] = useState<PassportReceipt | null>()
  const [first, setFirst] = useState<PassportReceipt | null>()
  useEffect(() => {
    let active = true
    const load = (source: Country) => client.receipt(source.id, source.passport!).catch(() => null)
    const here = load(country)
    void here.then((r) => {
      if (active) set(r)
    })
    const origin = birth === country ? here : birth ? load(birth) : Promise.resolve(null)
    void origin.then((r) => {
      if (active) setFirst(r)
    })
    return () => {
      active = false
    }
  }, [client, country, birth])
  const height = (record: PassportReceipt | null | undefined) =>
    record ? '#' + record.height.toLocaleString(locale) : record === null ? t.missing : '…'
  const issued = new Date(book.issuedAt).toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
  return (
    <div className="proof">
      <h3>
        {country.name} · {t.passport}
        <span>{serial(book.serial)}</span>
      </h3>
      <h4>{t.identity}</h4>
      <Identifier locale={locale} label={t.fingerprint} value={book.hash} />
      {country.passportContract && (
        <Identifier locale={locale} label={a.contract} value={country.passportContract} />
      )}
      <Identifier locale={locale} label={t.holder} value={player.address} />
      <h4>{t.issuance}</h4>
      <dl>
        <dt>{t.birthBlock}</dt>
        <dd>
          {birth?.name} {height(first)}
        </dd>
        <dt>{t.issueBlock}</dt>
        <dd>{height(receipt)}</dd>
        <dt>{t.timestamp}</dt>
        <dd>{issued}</dd>
      </dl>
      {receipt && <Identifier locale={locale} label={t.blockHash} value={receipt.blockHash} />}
      {receipt?.transaction ? (
        <Identifier locale={locale} label={t.transaction} value={receipt.transaction} />
      ) : (
        <dl>
          <dt>{t.transaction}</dt>
          <dd>{receipt ? t.unverifiedTx : height(receipt)}</dd>
        </dl>
      )}
      <h4>{t.properties}</h4>
      <dl>
        <dt>{t.countryCode}</dt>
        <dd>{country.issuerCode}</dd>
        <dt>{t.avatarCode}</dt>
        <dd>{book.avatar}</dd>
        <dt>{t.transfer}</dt>
        <dd>{t.fixed}</dd>
        <dt>{t.validity}</dt>
        <dd>{t.lifetime}</dd>
      </dl>
    </div>
  )
}
