import { useId, useLayoutEffect, useRef, useState } from 'react'
import {
  CircleCheck,
  CircleAlert,
  ArrowRight,
  Box,
  ChevronDown,
  CircleHelp,
  Fuel,
  Layers,
  Route,
  Wallet,
} from 'lucide-react'
import { key } from '@myaiworld/game-core'
import { worldPoint } from '@myaiworld/vara/game'
import { messages, type Locale } from '../../i18n'
import { IconButton } from '../../ui/controls'
import { Dialog } from '../../ui/dialog'
import { Disclosure } from '../../ui/display'
import { genesisCopy } from './copy'
import { purchaseOf, purchaseCopy, travelCopy, type prepareTravel } from './travel'
import { feeSplit, type FeeRules } from './fees'
import './purchase.css'

type Trip = Pick<
  NonNullable<Awaited<ReturnType<typeof prepareTravel>>>,
  'path' | 'origin' | 'validBefore' | 'fare' | 'deposit' | 'reserve' | 'maximum' | 'canPay'
>

const words = {
  'zh-Hans': {
    fees: '费用',
    help: '费用说明',
    until: '截止',
    here: '原地购买',
    risk: '到场仍收路费，未成交地价退回。',
    refund: '未成交地价原路退回。',
    payment: '签名金额包含预付地价和路费。最高支出还包括网络费预留上限。',
  },
  'zh-Hant': {
    fees: '費用',
    help: '費用說明',
    until: '截止',
    here: '原地購買',
    risk: '到場仍收路費，未成交地價退回。',
    refund: '未成交地價原路退回。',
    payment: '簽名金額包含預付地價和路費。最高支出還包括網路費預留上限。',
  },
  en: {
    fees: 'Fees',
    help: 'How fees work',
    until: 'Expires',
    here: 'Buy here',
    risk: 'Fare applies on arrival. Unfilled purchases are refunded.',
    refund: 'Unspent land deposits return to the paying wallet.',
    payment:
      'You sign for the land deposit and fare. The maximum total also includes the network fee reserve.',
  },
  ja: {
    fees: '費用',
    help: '費用の内訳',
    until: '期限',
    here: '現在地で購入',
    risk: '到着後の移動費は発生し、不成立分の土地代は返金されます。',
    refund: '不成立分の土地代は支払元に返金されます。',
    payment:
      '署名額は土地代の前払いと移動費の合計です。支出上限にはネットワーク手数料の確保額も含まれます。',
  },
  ko: {
    fees: '비용',
    help: '비용 안내',
    until: '기한',
    here: '현재 위치에서 구매',
    risk: '도착 시 통행료가 부과되며 미체결 토지 대금은 환불됩니다.',
    refund: '미체결 토지 대금은 결제한 지갑으로 환불됩니다.',
    payment:
      '서명 금액은 토지 선납금과 통행료의 합계입니다. 최대 지출에는 네트워크 수수료 예비금도 포함됩니다.',
  },
} satisfies Record<Locale, Record<string, string>>

type QuoteProps = {
  trip: Trip
  locale: Locale
  rules?: FeeRules
  action?: 'buy' | 'move' | 'explore'
}
const fareHelp = {
  'zh-Hans': '签名金额为路费。最高支出还包括网络费预留上限。',
  'zh-Hant': '簽名金額為路費。最高支出還包括網路費預留上限。',
  en: 'You sign for the fare. The maximum total also includes the network fee reserve.',
  ja: '署名額は移動費です。支出上限にはネットワーク手数料の確保額も含まれます。',
  ko: '서명 금액은 통행료입니다. 최대 지출에는 네트워크 수수료 예비금도 포함됩니다.',
}

function FeeHelp({ trip, locale, rules, action = 'buy' }: QuoteProps) {
  const label = words[locale]
  const [open, show] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => show(false), [trip])

  // Use the top layer so scrolling the map card cannot clip the explanation.
  useLayoutEffect(() => {
    const node = tip.current
    const button = anchor.current
    if (!open || !node || !button) return
    const place = () => {
      const r = button.getBoundingClientRect()
      const { width, height } = node.getBoundingClientRect()
      const x = Math.min(innerWidth - width - 12, Math.max(12, r.left + r.width / 2 - width / 2))
      const y = r.top - height - 6
      node.style.left = x + 'px'
      node.style.top =
        (y >= 12 ? y : Math.max(12, Math.min(r.bottom + 6, innerHeight - height - 12))) + 'px'
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open, locale])

  return (
    <>
      <IconButton
        ref={anchor}
        aria-label={label.help}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <CircleHelp />
      </IconButton>
      <Dialog
        dialogRef={tip}
        className="ui-ocean purchase-tip"
        open={open}
        aria-labelledby={id}
        closeLabel={messages[locale].close}
        dismissOutside
        onRequestClose={() => show(false)}
      >
        <h2 id={id}>{label.help}</h2>
        {action === 'move' ? (
          <p>{fareHelp[locale]}</p>
        ) : action === 'explore' ? (
          <p>{travelCopy(locale).risk}</p>
        ) : (
          <>
            <p>{label.payment}</p>
            <p>{trip.path.length > 1 ? purchaseCopy(locale).risk : label.refund}</p>
          </>
        )}
        <p>
          {travelCopy(locale).fare} · {feeSplit(locale, rules, 'travel', trip.fare)}
        </p>
        {action !== 'move' && (
          <p>
            {action === 'buy' ? genesisCopy[locale].saleFee : genesisCopy[locale].surveyFee} ·{' '}
            {feeSplit(locale, rules, action, trip.deposit)}
          </p>
        )}
      </Dialog>
    </>
  )
}

export function PurchaseQuote({ trip, locale, rules, action = 'buy' }: QuoteProps) {
  const l = genesisCopy[locale]
  const travel = travelCopy(locale)
  const label = words[locale]
  const steps = trip.path.length - 1
  const fees = [
    [Route, travel.fare, trip.fare],
    ...(action === 'move'
      ? []
      : [
          [
            Layers,
            action === 'explore' ? travel.deposit : purchaseCopy(locale).deposit,
            trip.deposit,
          ] as const,
        ]),
    [Fuel, l.gas, trip.reserve],
  ] as const

  return (
    <div className="purchase-quote">
      {steps > 0 ? (
        <Disclosure className="purchase-route">
          <summary title={travel.route}>
            <span className="purchase-route-label">{travel.route}</span>
            <span className="purchase-coords">
              <code>{key(worldPoint(trip.origin.id))}</code>
              <ArrowRight aria-hidden="true" />
              <code>{key(worldPoint(trip.path[steps]!))}</code>
            </span>
            <span>
              {travel.steps} {steps} · {steps * 16} m
            </span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <div className="route-text">
            {trip.path.map((id, index) => (
              <span key={index}>
                {index > 0 && <ArrowRight aria-hidden="true" />}
                <code>{key(worldPoint(id))}</code>
              </span>
            ))}
          </div>
        </Disclosure>
      ) : (
        <div className="purchase-coords">
          <Layers aria-hidden="true" />
          {action === 'buy' ? label.here : l.explore}
        </div>
      )}
      <div className="purchase-heading">
        <b>{label.fees} · TVARA</b>
        <FeeHelp rules={rules} action={action} trip={trip} locale={locale} />
        <span>
          <Box aria-hidden="true" />
          {label.until} #{trip.validBefore}
        </span>
      </div>
      <dl className="purchase-fees">
        {fees.map(([Icon, name, value]) => (
          <div key={name}>
            <dt>
              <Icon aria-hidden="true" />
              {name}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="purchase-limit">
        <Wallet aria-hidden="true" />
        {travel.total}
        <strong>{trip.maximum} TVARA</strong>
      </div>
      {steps > 0 && action !== 'move' && <p>{action === 'buy' ? label.risk : travel.risk}</p>}
      {!trip.canPay && <b role="alert">{l.low}</b>}
    </div>
  )
}

export function PurchaseReceipt({
  receipt,
  moveEnd,
  locale,
  fallback,
}: {
  moveEnd?: number | undefined
  receipt: Parameters<typeof purchaseOf>[0]
  locale: Locale
  fallback: string
}) {
  const p = purchaseOf(receipt)
  // Only a standalone commute charges exactly the fare. Survey receipts may include deposits.
  const move = receipt?.action === 23 && receipt.state === 2 && moveEnd !== undefined
  if (!receipt || (!p && !move)) return <strong role="status">{fallback}</strong>
  const l = genesisCopy[locale],
    buy = purchaseCopy(locale)
  const arrived = p?.arrived ?? move
  const end = p?.end ?? moveEnd
  const single = p?.arrived && p.cells.length === 1 && p.cells[0]?.id === p.end
  const success = p ? p.arrived && p.cells.every((cell) => cell.reason === 0) : move
  const Icon = success ? CircleCheck : CircleAlert
  return (
    <div role="status" className="purchase-quote purchase-receipt" data-commute={move}>
      <div className="purchase-heading" data-success={success}>
        <Icon aria-hidden="true" />
        <b>{arrived ? buy.arrived : l.rejected}</b>
        {arrived && end !== undefined && <code>{key(worldPoint(end))}</code>}
        {single && <b>{buy.reasons[p.cells[0]!.reason]}</b>}
      </div>
      {!single &&
        p?.cells.map(({ id, reason }) => (
          <div className="purchase-heading" key={id}>
            <code>{key(worldPoint(id))}</code>
            {buy.reasons[reason]}
            {reason === 0 && (
              <span>
                {l.landPrice} {p.unit} TVARA
              </span>
            )}
          </div>
        ))}
      <dl className="purchase-fees">
        {single && success && (
          <div>
            <dt>
              <Layers />
              {l.landPrice}
            </dt>
            <dd>{p.unit} TVARA</dd>
          </div>
        )}
        <div>
          <dt>
            <Route />
            {travelCopy(locale).fare}
          </dt>
          <dd>{p?.fare ?? receipt.paid} TVARA</dd>
        </div>
        {p && receipt.refund !== '0' && (
          <div>
            <dt>
              <Wallet />
              {l.dueRefund}
            </dt>
            <dd>{receipt.refund} TVARA</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
