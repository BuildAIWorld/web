import { Disclosure } from '../../ui/display'
import { useEffect, useState } from 'react'
import { formatVara, worldPoint } from '@myaiworld/vara/wallet'
import { key } from '@myaiworld/game-core'
import type { Locale } from '../../i18n'
import type { Live } from './useGenesis'
import { ceremony } from './ceremonyCopy'
import { travelCopy } from './travel'
import { genesisCopy } from './copy'

const states = {
  en: ['Awaiting payment', 'Sent', 'Credited', 'Won', 'Lost', 'Expired', 'Locked'],
  'zh-Hans': ['待支付', '已发送', '已入账', '中签', '未中签', '已超时', '已锁存'],
  'zh-Hant': ['待支付', '已傳送', '已入帳', '中籤', '未中籤', '已逾時', '已鎖存'],
  ja: ['支払い待ち', '送信済み', '入金済み', '当選', '落選', '期限切れ', 'ロック済み'],
  ko: ['지급 대기', '전송됨', '입금됨', '당첨', '낙첨', '만료', '잠김'],
} as const

async function replay({ s, client }: Live) {
  const { position, person, latest, at } = s
  const [journey, exploration, order] = await Promise.all([
    person && position?.revision ? client.journey(at, person.serial, position.revision) : undefined,
    latest && [1, 24].includes(latest.action) ? client.exploration(at, latest.nonce) : undefined,
    latest ? client.orderAt(at, latest.nonce) : undefined,
  ])
  return { journey, exploration, order }
}

export function TravelLog({ s, client, locale }: { locale: Locale } & Live) {
  const [log, set] = useState<Awaited<ReturnType<typeof replay>> | null>()
  const l = genesisCopy[locale],
    t = travelCopy(locale)
  const [due, sent, credited, won, lost, expired, locked] = states[locale]
  useEffect(() => {
    let active = true
    void replay({ s, client }).then(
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
  }, [client, s.at])
  if (!log) return <span>{log === null ? l.failed : t.checking}</span>
  return (
    <>
      {log.journey && (
        <Disclosure>
          <summary>
            {t.fare} {log.journey.fare} TVARA · #{log.journey.height}
          </summary>
          {log.journey.path.map((id) => key(worldPoint(id))).join(' → ')}
        </Disclosure>
      )}
      {log.exploration && (
        <Disclosure>
          <summary>
            {l.explore} · #{log.exploration.round} · {l.refund} {log.exploration.refund} TVARA
          </summary>
          {log.exploration.results.map((r) => (
            <div key={r.id}>
              {key(worldPoint(r.id))} · {[l.rejected, l.pending, won, expired, lost][r.status]} ·{' '}
              {r.paid} TVARA
            </div>
          ))}
        </Disclosure>
      )}
      {log.order && (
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
