import { AmountField } from '../../ui/fields'
import { Disclosure } from '../../ui/display'
import { SigningStatus } from '../auth/WalletChoices'
import { Button } from '../../ui/controls'
import { useState, useEffect } from 'react'
import { ChevronDown, Hammer } from 'lucide-react'
import {
  formatVara,
  serviceActions,
  type Services,
  type ServiceAction,
  type GenesisClient,
} from '@myaiworld/vara/game'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { fullAddress, shortAddress } from '../world/copy'
import { genesisCopy, quoteNotice } from './copy'
import { transferCopy } from './transferCopy'
import { serviceCopy } from './serviceCopy'
import type { Live } from './useGenesis'

type Offer = Awaited<ReturnType<GenesisClient['quoteService']>>
export function ResidentServices({
  live: { s, client },
  wallet,
  locale,
  offline,
}: {
  live: Live
  wallet: Game['wallet']
  locale: Locale
  offline: boolean
}) {
  const [open, expand] = useState(false)
  const [data, set] = useState<Services | null>()
  const [changed, setChanged] = useState(false)
  const [input, type] = useState('')
  const [lookup, find] = useState('')
  const [busy, wait] = useState(false)
  const [quote, review] = useState<Offer>()
  const [notice, say] = useState<{ message: string; tone: 'info' | 'error' }>()
  const c = serviceCopy[locale],
    l = genesisCopy[locale]
  useEffect(() => {
    if (!open) return
    let active = true
    void client.services(s, lookup).then(
      (row) => {
        if (active) set(row)
      },
      (error) => {
        if (!active) return
        set(null)
        review(undefined)
        setChanged(!!quoteNotice(l, error))
      },
    )
    return () => {
      active = false
    }
  }, [open, client, s.at, lookup])
  useEffect(() => {
    set(undefined)
    review(undefined)
    say(undefined)
  }, [lookup, client, open, s.person?.controllerVersion, s.protocol?.rules.version])
  const ready =
    !!wallet.connection &&
    !offline &&
    !busy &&
    !!data &&
    data.actor === s.owner &&
    data.block === s.block
  const charter = data?.charter,
    shop = data?.workshop,
    order = shop?.order
  function label(action: ServiceAction) {
    if (action !== 'lock') return c[action]
    return charter ? c.lock(formatVara(charter.bondAmount), charter.bondBlocks) : l.failed
  }
  const actions = data ? serviceActions(data) : []
  async function proceed(action: ServiceAction) {
    if (!ready || !data || !wallet.connection) return
    wait(true)
    say(undefined)
    try {
      if (!quote) review(await client.quoteService(data, action))
      else {
        await quote.submit(wallet.connection)
        review(undefined)
        say({ tone: 'info', message: c.sent })
        if (action === 'reserve') find('')
      }
    } catch (error) {
      say({ tone: 'error', message: quoteNotice(l, error) ?? l.failed })
      review(undefined)
    } finally {
      wait(false)
    }
  }
  return (
    <Disclosure
      className="nationality resident-services"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        <Hammer />
        {c.title}
        <span className="push">{charter ? 'G' + charter.stage : ''}</span>
        <ChevronDown />
      </summary>
      {open && (
        <div className="service-sheet">
          {notice && <SigningStatus tone={notice.tone}>{notice.message}</SigningStatus>}
          {data === null && (
            <SigningStatus tone="error">{changed ? l.quoteChanged : l.failed}</SigningStatus>
          )}
          {data === undefined && <p>{messages[locale].loading}</p>}
          {data && (
            <>
              <small>
                #{data.block} · {l.wood} {data.wood} · {l.ore} {s.ore}
              </small>
              {shop ? (
                <section>
                  <b>
                    {c.tools} {shop.issued}/2 · {c.held} {shop.held} · {c[shop.writer.phase]}
                  </b>
                  <span>
                    {c.active} #{shop.since} {shop.closed && c.closed}{' '}
                    {shop.revoked ? '#' + shop.revoked : ''}
                  </span>
                  <code>{shop.shop}</code>
                  {shop.writer.address && shop.writer.address !== shop.shop && (
                    <code>→ {shop.writer.address}</code>
                  )}
                  {shop.balance !== undefined && (
                    <strong>
                      {c.units} {String(shop.balance)}
                    </strong>
                  )}
                  {order && (
                    <>
                      <b>
                        #{order.serial} ·{' '}
                        {order.state === 1 ? c.held : order.state === 2 ? c.issued : c.returned}
                      </b>
                      <span>
                        #{order.start} → #{order.end || order.until}
                      </span>
                      {order.asset && <code>{order.asset}</code>}
                      {order.source && (
                        <span>
                          {c.period} {order.period} · ✓ {order.source[2]} · {order.source[3]}/{shop.limit}
                        </span>
                      )}
                    </>
                  )}
                </section>
              ) : (
                <span>{c.empty}</span>
              )}
              {charter ? (
                <section>
                  {[charter.tech, charter.lead].map(
                    (o) =>
                      o && (
                        <div key={o.role}>
                          <b>
                            {o.role === 1 ? c.tech : 'G1'} · v{o.epoch}
                          </b>{' '}
                          <span title={fullAddress(o.holder)}>{shortAddress(o.holder)}</span>
                          {o.change && (
                            <p>
                              #{String(o.pending)} → {shortAddress(o.change[2])} · #{o.change[5]} –
                              #{o.change[6]}
                            </p>
                          )}
                        </div>
                      ),
                  )}
                  <b>
                    {c.bond} · {charter.bond ? `${formatVara(charter.bondAmount)} TVARA` : '—'}
                  </b>
                  {charter.bond && (
                    <span>
                      #{charter.bond[0]} · {c.expires} #{charter.bond[1]}
                    </span>
                  )}
                  <span>{c.account}</span>
                  <code>{data.actor}</code>
                  <p>{c.payer}</p>
                </section>
              ) : (
                <span>{c.genesis}</span>
              )}
              {!wallet.connection && <p>{messages[locale].resumeWallet}</p>}
              {quote ? (
                <section>
                  <b>{label(quote.action)}</b>
                  <code>{quote.endpoint}</code>
                  {quote.until && (
                    <span>
                      {c.expires} #{quote.until}
                    </span>
                  )}
                  <strong>
                    {c.maximum} {quote.maximum} TVARA
                  </strong>
                  {!quote.canPay && <span>{l.failed}</span>}
                  <div className="service-buttons">
                    <Button disabled={busy} onClick={() => review(undefined)}>
                      {transferCopy[locale].back}
                    </Button>
                    <Button
                      disabled={!ready || !quote.canPay || !actions.includes(quote.action)}
                      onClick={() => proceed(quote.action)}
                    >
                      {l.confirm}
                    </Button>
                  </div>
                </section>
              ) : (
                <div className="service-buttons">
                  {actions.map((a) => (
                    <Button key={a} disabled={!ready} onClick={() => proceed(a)}>
                      {label(a)}
                    </Button>
                  ))}
                </div>
              )}
            </>
          )}
          {(shop || lookup) && !quote && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                find(input)
              }}
            >
              <AmountField
                aria-label={c.lookup}
                placeholder={c.lookup}
                type="text"
                inputMode="numeric"
                maxLength={20}
                value={input}
                onChange={(e) => type(e.target.value)}
              />
              <Button disabled={busy || !/^[1-9]\d{0,19}$/.test(input)}>{c.check}</Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  type('')
                  find('')
                }}
              >
                {c.latest}
              </Button>
            </form>
          )}
        </div>
      )}
    </Disclosure>
  )
}
