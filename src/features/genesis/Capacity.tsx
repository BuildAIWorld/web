import { useState } from 'react'
import type { GenesisSnapshot } from '@myaiworld/vara/game'
import type { Locale } from '../../i18n'
import { exactPurchaseLimit } from '@myaiworld/game-core'
import { surveyAllowance, travelCopy } from './travel'

const orderedRoute = {
  en: 'The route follows your selection order. Change the order or split the purchase to shorten it.',
  'zh-Hans': '将按选地顺序通勤。可调整顺序或分单购买以缩短路线。',
  'zh-Hant': '將按選地順序通勤。可調整順序或分單購買以縮短路線。',
  ja: '選択した順に移動します。順番を変えるか、購入を分けると経路を短くできます。',
  ko: '선택한 순서대로 이동합니다. 순서를 바꾸거나 나누어 구매해 경로를 줄일 수 있습니다.',
}

const copy = {
  en: [
    'Per resident',
    'Residents',
    'Entries',
    'Left',
    'You can request',
    'Purchase',
    'Selected',
    'Limits changed. Check your selection.',
    'Select plots to buy.',
  ],
  'zh-Hans': [
    '每人上限',
    '参与人数',
    '本轮格次',
    '剩余',
    '本次可报',
    '单笔购地',
    '已选',
    '额度已变，请重新核对所选地块。',
    '请选择本次要购买的地块。',
  ],
  'zh-Hant': [
    '每人上限',
    '參與人數',
    '本輪格次',
    '剩餘',
    '本次可報',
    '單筆購地',
    '已選',
    '額度已變，請重新核對所選地塊。',
    '請選擇本次要購買的地塊。',
  ],
  ja: [
    '1人の上限',
    '参加者',
    '申請総数',
    '残り',
    '今回申請可能',
    '購入上限',
    '選択中',
    '枠が変わりました。選択を確認してください。',
    '購入する区画を選択してください。',
  ],
  ko: [
    '개인 한도',
    '참여 인원',
    '신청 수',
    '잔여',
    '신청 가능',
    '구매 한도',
    '선택',
    '한도가 변경되었습니다. 선택을 확인하세요.',
    '구매할 토지를 선택하세요.',
  ],
} as const

export function Capacity({
  s,
  locale,
  buying,
  count,
  choose,
}: {
  s: GenesisSnapshot
  locale: Locale
  buying?: boolean
  count?: number
  choose?: boolean
}) {
  const [personal, residents, entries, left, available, purchase, selected, changed, prompt] =
    copy[locale]
  const { round, playersUsed, entriesUsed, remaining } = s.limits
  const allowance = surveyAllowance(s)
  const max = buying ? s.batch : allowance
  // The selection key changes only when the player changes plots or switches modes.
  const [initialMax] = useState(max)
  return (
    <div className="plot-capacity" aria-live="polite">
      {count !== undefined && (
        <strong>
          {selected} {count}/{max}
        </strong>
      )}
      {!buying && (
        <>
          <span>
            {personal} {s.surveyLimit}
          </span>
          <span>
            {residents} {playersUsed}/{round.values.players}
          </span>
          <span>
            {entries} {entriesUsed}/{round.values.entries}
          </span>
          <span>
            {left} {remaining}
          </span>
          {s.person && (
            <strong>
              {available} {allowance}
            </strong>
          )}
        </>
      )}
      {buying !== false && (
        <span>
          {purchase} {s.batch}
        </span>
      )}
      {!!s.protocol?.rules.stepLimit && (
        <span>{travelCopy(locale).steps} ≤ {s.protocol.rules.stepLimit}</span>
      )}
      {buying && count !== undefined && count > exactPurchaseLimit && <b>{orderedRoute[locale]}</b>}
      {count !== undefined &&
        (count > max || (count > 0 && initialMax !== max) ? (
          <b>{changed}</b>
        ) : (
          choose && count === 0 && <b>{prompt}</b>
        ))}
    </div>
  )
}
