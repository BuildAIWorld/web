import { KeyValueList } from '../../ui/display'
import { useState, useEffect } from 'react'
import { CopyButton } from '../../ui/feedback'
import type { Country, PassportClient, PassportReceipt, PlayerSession } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import { accountCopy } from '../auth/copy'
import { atlasCopy, serial } from '../world/copy'
import { copy } from './copy'
import './proof.css'

function Identifier({ label, value, locale }: { label: string; value: string; locale: Locale }) {
  const t = copy[locale]
  return (
    <div className="identifier">
      <div>
        {label}
        <code dir="ltr">{value}</code>
      </div>
      <CopyButton
        value={value}
        label={t.copyValue.replace('{field}', label)}
        copied={atlasCopy[locale].copied}
        failed={t.copyFailed}
      />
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
      <KeyValueList>
        <dt>{t.birthBlock}</dt>
        <dd>
          {birth?.name} {height(first)}
        </dd>
        <dt>{t.issueBlock}</dt>
        <dd>{height(receipt)}</dd>
        <dt>{t.timestamp}</dt>
        <dd>{issued}</dd>
      </KeyValueList>
      {receipt && <Identifier locale={locale} label={t.blockHash} value={receipt.blockHash} />}
      {receipt?.transaction ? (
        <Identifier locale={locale} label={t.transaction} value={receipt.transaction} />
      ) : (
        <KeyValueList>
          <dt>{t.transaction}</dt>
          <dd>{receipt ? t.unverifiedTx : height(receipt)}</dd>
        </KeyValueList>
      )}
      <h4>{t.properties}</h4>
      <KeyValueList>
        <dt>{t.countryCode}</dt>
        <dd>{country.issuerCode}</dd>
        <dt>{t.avatarCode}</dt>
        <dd>{book.avatar}</dd>
        <dt>{t.transfer}</dt>
        <dd>{t.fixed}</dd>
        <dt>{t.validity}</dt>
        <dd>{t.lifetime}</dd>
      </KeyValueList>
    </div>
  )
}
