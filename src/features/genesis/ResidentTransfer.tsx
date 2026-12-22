import { Disclosure } from '../../ui/display'
import { SigningStatus } from '../auth/WalletChoices'
import { PendingAction } from '../../ui/feedback'
import { Button, Checkbox, Input } from '../../ui/controls'
import { useEffect, useState } from 'react'
import { ArrowRightLeft, ChevronDown } from 'lucide-react'
import type { GenesisClient, Handover } from '@myaiworld/vara/wallet'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { serial } from './Birth'
import { ceremony } from './ceremonyCopy'
import { genesisCopy, quoteNotice } from './copy'
import { transferCopy } from './transferCopy'
import type { Live } from './useGenesis'
import './transfer.css'

type Quote = Awaited<ReturnType<GenesisClient['quoteHandover']>>

export function ResidentTransfer({
  live,
  wallet,
  locale,
  offline,
}: {
  live: Live
  wallet: Game['wallet']
  locale: Locale
  offline: boolean
}) {
  const { s, client } = live
  const { outgoing, incoming, ttl } = s.transfers
  const offers = s.person ? [] : incoming
  const c = transferCopy[locale],
    l = genesisCopy[locale]
  const [expanded, expand] = useState(!!outgoing || !!offers.length)
  const [target, setTarget] = useState('')
  const [quote, review] = useState<Quote>()
  const feeCopy = ceremony[locale]
  const feeInfo = (
    <div className="transfer-fee">
      <strong>
        {c.fee} <span>{quote?.escrow ?? s.handoverFee} TVARA</span>
      </strong>
      <span>
        {feeCopy.project} {quote?.share ?? s.handoverShare} · {feeCopy.sink}{' '}
        {quote?.share ?? s.handoverShare} TVARA
      </span>
      <p>{quote?.action === 'accept' ? c.sponsored : c.escrow}</p>
    </div>
  )
  const [checked, confirm] = useState(false)
  const [busy, wait] = useState(false)
  const [notice, setNotice] = useState<{ message: string; tone: 'success' | 'info' | 'error' }>()
  function notify(message: string, tone: 'success' | 'info' | 'error' = 'error') {
    setNotice(message ? { message, tone } : undefined)
  }
  useEffect(() => {
    if (outgoing || offers.length) expand(true)
  }, [outgoing?.ticket, offers[0]?.ticket])
  useEffect(() => {
    // A quote references its original chain connection and controller.
    review(undefined)
    confirm(false)
    setTarget('')
  }, [client, s.person?.serial, s.protocol?.rules.version])
  const ready = wallet.connection && !offline && !busy
  const valid =
    quote &&
    (quote.action === 'offer'
      ? s.person?.serial === quote.serial && !outgoing && !s.pending.length
      : quote.action === 'cancel'
        ? outgoing?.ticket === quote.ticket
        : offers.some((o) => o.ticket === quote.ticket))
  const moving = quote?.action === 'offer' || quote?.action === 'accept'
  async function preview(request: Handover) {
    if (!ready) return
    wait(true)
    notify('')
    confirm(false)
    try {
      review(await client.quoteHandover(request, s.protocol?.rules.version))
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      notify(
        code === 'ORDER_HELD'
          ? c.orderHeld
          : code === 'TARGET'
            ? c.invalid
            : code === 'OCCUPIED'
              ? c.occupied
              : code === 'PENDING'
                ? c.pending
                : (quoteNotice(l, e) ?? l.failed),
      )
    } finally {
      wait(false)
    }
  }
  async function sign() {
    if (!wallet.connection || !ready || !quote || !valid || !quote.canPay || (moving && !checked))
      return
    wait(true)
    try {
      const result = await quote.submit(wallet.connection)
      // The sender's receipt stays pending while the recipient can still decline.
      if (quote.action === 'offer' && result.state === 1) notify(c.sent, 'info')
      else if (result.state === 2)
        notify(quote.action === 'accept' ? c.accepted : l.confirmed, 'success')
      else throw Error('REJECTED')
      setTarget('')
    } catch (error) {
      notify(
        error instanceof Error && error.message === 'ORDER_HELD'
          ? c.orderHeld
          : (quoteNotice(l, error) ?? l.failed),
      )
    } finally {
      review(undefined)
      wait(false)
    }
  }
  if (!s.person && !offers.length && !busy && !notice) return null
  return (
    <Disclosure className="resident-transfer" open={expanded}>
      <summary
        onClick={(event) => {
          event.preventDefault()
          expand(!expanded)
        }}
      >
        <ArrowRightLeft />
        {s.person ? c.title : c.receive}
        <span className="push">{outgoing ? c.outgoing : offers.length ? offers.length : ''}</span>
        <ChevronDown />
      </summary>
      {quote && valid ? (
        <>
          <div className="handover-info">
            <b dir="auto">{quote.bundle.name}</b>
            <code>{serial(quote.serial)}</code>
            {moving && (
              <p>
                {l.plot} {quote.bundle.land} · {l.wood} {quote.bundle.wood} · {l.ore}{' '}
                {quote.bundle.ore} · {l.priority} {quote.bundle.priority}
              </p>
            )}
            {c.from}
            <code>{quote.from}</code>
            {c.target}
            <code>{quote.target}</code>
          </div>
          {moving && (
            <>
              <p>{c.scope}</p>
              {quote.action === 'offer' && <p className="warning">{c.risk}</p>}
              <p>
                {quote.action === 'offer'
                  ? c.limit + ' · ' + ttl
                  : c.expires + ' #' + offers.find((o) => o.ticket === quote.ticket)?.expires}
              </p>
              {feeInfo}
              <label>
                <Checkbox
                  checked={checked}
                  disabled={busy}
                  onChange={(e) => confirm(e.target.checked)}
                />
                {c.check}
              </label>
            </>
          )}
          {!moving && <p>{c.refund}</p>}
          <p>
            {l.gas} {quote.reserve} TVARA {!quote.canPay && l.low}
          </p>
          <div className="actions">
            <Button disabled={busy} onClick={() => review(undefined)}>
              {c.back}
            </Button>
            <PendingAction
              pending={busy}
              className="sign"
              disabled={!ready || !quote.canPay || (moving && !checked)}
              onClick={sign}
            >
              {c[quote.action]}
            </PendingAction>
          </div>
        </>
      ) : outgoing ? (
        <>
          <p>{c.lock}</p>
          {feeInfo}
          <div className="handover-info">
            {c.target}
            <code>{outgoing.target}</code>
            {c.expires} #{outgoing.expires}
          </div>
          <Button disabled={!ready} onClick={() => preview({ ...outgoing, action: 'cancel' })}>
            {c.cancel}
          </Button>
        </>
      ) : s.person ? (
        <>
          <p>{c.scope}</p>
          <p>{c.lock}</p>
          {feeInfo}
          {s.pending.length ? (
            <p className="warning">{c.pending}</p>
          ) : (
            <>
              <Input
                type="text"
                aria-label={c.target}
                placeholder={c.target}
                value={target}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                disabled={busy}
                onChange={(e) => {
                  setTarget(e.target.value)
                  notify('')
                }}
              />
              <Button
                className="sign"
                disabled={!ready || !target.trim()}
                onClick={() => preview({ action: 'offer', target, serial: s.person!.serial })}
              >
                {c.preview}
              </Button>
            </>
          )}
        </>
      ) : (
        offers.map((o) => (
          <div key={o.ticket} className="handover-info">
            <code>{serial(o.serial)}</code>
            {c.from}
            <code>{o.from}</code>
            {c.expires} #{o.expires}
            <div className="actions">
              <Button disabled={!ready} onClick={() => preview({ ...o, action: 'decline' })}>
                {c.decline}
              </Button>
              <Button
                disabled={!ready}
                className="sign"
                onClick={() => preview({ ...o, action: 'accept' })}
              >
                {c.preview}
              </Button>
            </div>
          </div>
        ))
      )}
      {!wallet.connection && <p>{messages[locale].resumeWallet}</p>}
      {(busy || notice) && (
        <SigningStatus tone={busy ? 'pending' : notice?.tone}>
          {busy ? c.waiting : notice?.message}
        </SigningStatus>
      )}
    </Disclosure>
  )
}
