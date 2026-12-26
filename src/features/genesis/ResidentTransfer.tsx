import { SigningStatus } from '../auth/WalletChoices'
import { PendingAction } from '../../ui/feedback'
import { Button, Checkbox, Input } from '../../ui/controls'
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import type { GenesisClient, Handover } from '@myaiworld/vara/game'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { serial } from './Birth'
import { feeAmount, feeSplit } from './fees'
import { travelCopy } from './travel'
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
  onBusy,
}: {
  live: Live
  wallet: Game['wallet']
  locale: Locale
  offline: boolean
  onBusy?: (busy: boolean) => void
}) {
  const { s, client } = live
  const { outgoing, incoming, ttl } = s.transfers
  const offers = s.person ? [] : incoming
  const c = transferCopy[locale],
    l = genesisCopy[locale]
  const [signing, setSigning] = useState(false)
  const revision = useRef(0)
  const panel = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState('')
  const [quote, review] = useState<Quote>()
  const escrow = quote ? quote.escrow : s.handoverFee
  const feeInfo = (
    <div className="transfer-fee">
      <strong>
        {c.fee} <span>{feeAmount(locale, escrow)}</span>
      </strong>
      <span>
        {feeSplit(
          locale,
          s.protocol?.rules,
          'transfer',
          escrow,
          quote ? quote.share : s.handoverShare,
        )}
      </span>
      <p>{quote?.action === 'accept' ? c.sponsored : c.escrow}</p>
    </div>
  )
  const [checked, confirm] = useState(false)
  const [busy, setBusy] = useState(false)
  function wait(value: boolean) {
    setBusy(value)
    onBusy?.(value)
  }
  const [notice, setNotice] = useState<{ message: string; tone: 'success' | 'info' | 'error' }>()
  function notify(message: string, tone: 'success' | 'info' | 'error' = 'error') {
    setNotice(message ? { message, tone } : undefined)
  }
  // Bridge the gap between the offer receipt and the first finalized transfer snapshot.
  const sent = notice?.tone === 'info'
  useEffect(() => {
    if (sent && (outgoing || !s.person)) setNotice(undefined)
  }, [outgoing, s.person, sent])
  useEffect(() => {
    // A quote references its original chain connection and controller.
    revision.current++
    review(undefined)
    confirm(false)
    setSigning(false)
    setTarget('')
  }, [
    client,
    offline,
    wallet.connection,
    s.owner,
    s.person?.serial,
    s.person?.controllerVersion,
    s.protocol?.rules.version,
    s.capabilities?.handover,
  ])
  const ready = wallet.connection && !offline && !busy
  const valid =
    quote &&
    (quote.action === 'offer'
      ? s.capabilities?.handover &&
        s.person?.serial === quote.serial &&
        !outgoing &&
        !s.pending.length
      : quote.action === 'cancel'
        ? outgoing?.ticket === quote.ticket
        : offers.some((o) => o.ticket === quote.ticket))
  const moving = quote?.action === 'offer' || quote?.action === 'accept'
  async function preview(request: Handover) {
    if (!ready) return
    const current = revision.current
    wait(true)
    setSigning(false)
    notify('')
    confirm(false)
    try {
      const result = await client.quoteHandover(request, s.protocol?.rules.version)
      if (current === revision.current) review(result)
    } catch (e) {
      if (current !== revision.current) return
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
      if (quote.action === 'offer' && result.state === 1) {
        notify(c.sent, 'info')
      } else if (result.state === 2)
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
  const offering = valid && quote?.action === 'offer'
  const step = outgoing || sent ? 4 : offering ? (signing ? 3 : 2) : 1
  const stage = valid ? quote.action + step : String(step)
  const previous = useRef(stage)
  useEffect(() => {
    if (previous.current === stage) return
    previous.current = stage
    panel.current?.closest('dialog')?.scrollTo(0, 0)
    panel.current?.focus({ preventScroll: true })
  }, [stage])
  return (
    <div className="resident-transfer" ref={panel} tabIndex={-1}>
      {s.person && (!valid || offering) && (
        <>
          <ol className="transfer-steps">
            {[c.target, c.review, c.sign, c.outgoing].map((label, i) => (
              <li
                key={label}
                aria-current={i + 1 === step ? 'step' : undefined}
                data-done={i + 1 < step}
              >
                <b>{i + 1 < step ? <Check /> : i + 1}</b>
                {label}
              </li>
            ))}
          </ol>
          <p className="transfer-guide" role="status">
            {c.guidance[step - 1]}
          </p>
        </>
      )}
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
              {(!offering || signing) && (
                <label>
                  <Checkbox
                    checked={checked}
                    disabled={busy}
                    onChange={(e) => confirm(e.target.checked)}
                  />
                  {c.check}
                </label>
              )}
            </>
          )}
          {!moving && <p>{c.refund}</p>}
          <p>
            {l.gas} {feeAmount(locale, quote.reserve)} {!quote.canPay && l.low}
            <br />
            {travelCopy(locale).total} {feeAmount(locale, quote.maximum)}
          </p>
          <div className="actions">
            <Button
              disabled={busy}
              onClick={() => {
                confirm(false)
                if (offering && signing) setSigning(false)
                else review(undefined)
              }}
            >
              {c.back}
            </Button>
            {offering && !signing ? (
              <Button
                className="sign"
                disabled={!ready || !quote.canPay}
                onClick={() => setSigning(true)}
              >
                {c.next}
              </Button>
            ) : (
              <PendingAction
                pending={busy}
                className="sign"
                disabled={!ready || !quote.canPay || (moving && !checked)}
                onClick={sign}
              >
                {c[quote.action]}
              </PendingAction>
            )}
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
      ) : sent ? null : s.person ? (
        <>
          <p>{c.scope}</p>
          <p>{c.lock}</p>
          {feeInfo}
          {s.pending.length ? (
            <p className="warning">{c.pending}</p>
          ) : (
            <>
              <div className="transfer-limit">
                {c.limit}
                <b>{ttl}</b>
              </div>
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
                disabled={!ready || !s.capabilities?.handover || !target.trim()}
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
      {!s.person && !offers.length && !busy && !notice && <p>{c.empty}</p>}
    </div>
  )
}
