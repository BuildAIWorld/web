import { PendingAction } from '../../ui/feedback'
import { Disclosure } from '../../ui/display'
import { useEffect, useState } from 'react'
import { formatVara, worldPoint } from '@myaiworld/vara/game'
import { key } from '@myaiworld/game-core'
import type { Locale } from '../../i18n'
import type { Live } from './useGenesis'
import { ceremony } from './ceremonyCopy'
import { travelCopy, purchaseCopy, purchaseSummary, releaseAt } from './travel'
import { genesisCopy } from './copy'

const states = {
  en: ['Awaiting payment', 'Sent', 'Credited', 'Won', 'Lost', 'Expired', 'Locked'],
  'zh-Hans': ['待支付', '已发送', '已入账', '中签', '未中签', '已超时', '已锁存'],
  'zh-Hant': ['待支付', '已傳送', '已入帳', '中籤', '未中籤', '已逾時', '已鎖存'],
  ja: ['支払い待ち', '送信済み', '入金済み', '当選', '落選', '期限切れ', 'ロック済み'],
  ko: ['지급 대기', '전송됨', '입금됨', '당첨', '낙첨', '만료', '잠김'],
} as const

type Props = Live & {
  locale: Locale
  progress?: string | undefined
  disabled: boolean
  resume: (nonce: string) => Promise<void>
}

export async function readOrder(
  { s, client }: Live,
  nonce: string,
  kind: 'survey' | 'buy' | 'latest',
) {
  const { latest, at } = s
  const receipt = latest?.nonce === nonce ? latest : await client.receipt(nonce, at)
  if (!receipt || receipt.nonce !== nonce) throw Error('UNKNOWN_ORDER')
  const survey = [1, 24].includes(receipt.action)
  if ((kind === 'survey' && !survey) || (kind === 'buy' && receipt.action !== 2))
    throw Error('WRONG_ORDER')
  const [exploration, order] = await Promise.all([
    survey ? client.exploration(at, nonce) : undefined,
    client.orderAt(at, nonce),
  ])
  return { receipt, exploration, order }
}

function OrderDetails(props: Props & { nonce: string; kind: 'survey' | 'buy' | 'latest' }) {
  const { client, s, nonce, kind, locale, disabled, resume } = props
  const [log, set] = useState<Awaited<ReturnType<typeof readOrder>> | null>()
  const l = genesisCopy[locale]
  const [due, sent, credited, won, lost, expired, locked] = states[locale]
  useEffect(() => {
    let active = true
    void readOrder({ s, client }, nonce, kind).then(
      (result) => {
        if (active) set(result)
      },
      () => {
        if (active) set(null)
      },
    )
    return () => {
      active = false
    }
  }, [client, s.at, kind, nonce])
  const receipt = kind === 'latest' ? s.latest : log?.receipt
  const recoverAt = releaseAt(receipt) ?? 0
  return (
    <>
      {kind === 'buy' && receipt && (
        <span>
          {l.buy} ·{' '}
          {purchaseSummary(locale, receipt) ??
            [l.rejected, l.pending, l.confirmed, l.refund][receipt.state]}
        </span>
      )}
      {s.capabilities?.purchaseReceipt && receipt?.action === 2 && receipt.state === 1 && (
        <PendingAction
          pending={!!props.progress}
          disabled={disabled || s.block < recoverAt}
          onClick={() => void resume(nonce)}
        >
          {props.progress ??
            (recoverAt ? l.refund + ' · #' + recoverAt : purchaseCopy(locale).resume)}
        </PendingAction>
      )}
      {!log && <span>{log === null ? l.failed : travelCopy(locale).checking}</span>}
      {log?.exploration && (
        <Disclosure>
          <summary>
            {l.explore} · #{log.exploration.round} · {l.dueRefund} {log.exploration.refund} TVARA
          </summary>
          {log.exploration.results.map((r) => (
            <div key={r.id}>
              {key(worldPoint(r.id))} · {[l.rejected, l.pending, won, expired, lost][r.status]} ·{' '}
              {r.paid} TVARA
            </div>
          ))}
        </Disclosure>
      )}
      {log?.order && (
        <>
          {!!log.order.locked && (
            <span>
              {locked} · {formatVara(log.order.locked)} TVARA
            </span>
          )}
          {log.order.payments.map((p) => (
            <span key={p.index}>
              {p.purpose === 2 ? l.refund : ceremony[locale].project} · {formatVara(p.value)} TVARA
              · {{ due, sent, credited }[p.state as 'due' | 'sent' | 'credited']}
            </span>
          ))}
        </>
      )}
    </>
  )
}

export function TravelLog(props: Props) {
  const { s, client, locale, history } = props
  const { person, position, latest, at } = s
  const [journey, set] = useState<Awaited<ReturnType<typeof client.journey>>>()
  useEffect(() => {
    if (!person || !position?.revision) return
    let active = true
    void client.journey(at, person.serial, position.revision).then(
      (row) => {
        if (active) set(row)
      },
      () => {
        if (active) set(undefined)
      },
    )
    return () => {
      active = false
    }
  }, [client, at, person?.serial, position?.revision])
  return (
    <>
      {journey && (
        <Disclosure>
          <summary>
            {travelCopy(locale).fare} {journey.fare} TVARA · #{journey.height}
          </summary>
          {journey.path.map((id) => key(worldPoint(id))).join(' → ')}
        </Disclosure>
      )}
      {latest && <OrderDetails {...props} nonce={latest.nonce} kind="latest" />}
      {(['buy', 'survey'] as const).map((kind) => {
        const nonce = history?.[kind]
        return nonce && nonce !== latest?.nonce ? (
          <OrderDetails key={kind + nonce} {...props} nonce={nonce} kind={kind} />
        ) : null
      })}
    </>
  )
}
