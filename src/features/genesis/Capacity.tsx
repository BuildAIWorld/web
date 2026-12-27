import { useState } from 'react'
import type { GenesisSnapshot } from '@myaiworld/vara/game'
import type { Locale } from '../../i18n'
import { exactPurchaseLimit } from '@myaiworld/game-core'
import { surveyAllowance, travelCopy } from './travel'
import { genesisCopy } from './copy'

export const noSurvey = {
  en: 'No exploration requests are available right now.',
  'zh-Hans': '当前无法申报探索，请稍后再试。',
  'zh-Hant': '目前無法申報探索，請稍後再試。',
  ja: '現在、探索を申請できません。',
  ko: '지금은 탐사를 신청할 수 없습니다.',
}

const limits = {
  en: {
    survey: 'Limit reached',
    buy: 'Order limit reached',
    swap: 'Plot not added. Deselect a plot to choose another.',
    reduce: (max: number, extra: number) => `New limit: ${max}. Deselect ${extra} to continue.`,
  },
  'zh-Hans': {
    survey: '已达本次上限',
    buy: '已达单笔上限',
    swap: '未添加。先点已选地块取消，再选新地块。',
    reduce: (max: number, extra: number) => `本次最多可选 ${max} 格，请取消 ${extra} 格。`,
  },
  'zh-Hant': {
    survey: '已達本次上限',
    buy: '已達單筆上限',
    swap: '未新增。要更換地塊，請先點選已選地塊取消選取。',
    reduce: (max: number, extra: number) => `本次最多可選 ${max} 格，請取消 ${extra} 格。`,
  },
  ja: {
    survey: '今回の上限に達しました',
    buy: '購入上限に達しました',
    swap: '追加できません。別の区画を選ぶには、選択済みの区画をタップして解除してください。',
    reduce: (max: number, extra: number) =>
      `上限は${max}区画です。${extra}区画の選択を解除してください。`,
  },
  ko: {
    survey: '이번 탐사 한도 도달',
    buy: '주문 한도 도달',
    swap: '추가되지 않았습니다. 다른 토지를 선택하려면 선택한 토지를 눌러 해제하세요.',
    reduce: (max: number, extra: number) =>
      `최대 ${max}칸까지 선택할 수 있습니다. ${extra}칸을 해제하세요.`,
  },
}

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
    'Round remaining',
    'Request limit',
    'Purchase',
    'Selected',
    'Limits changed. Check your selection.',
    'Select plots to buy.',
  ],
  'zh-Hans': [
    '每人上限',
    '参与人数',
    '本轮格次',
    '本轮剩余',
    '本次最多可选',
    '单笔购地',
    '已选',
    '额度已变，请重新核对所选地块。',
    '请选择本次要购买的地块。',
  ],
  'zh-Hant': [
    '每人上限',
    '參與人數',
    '本輪格次',
    '本輪剩餘',
    '本次最多可選',
    '單筆購地',
    '已選',
    '額度已變，請重新核對所選地塊。',
    '請選擇本次要購買的地塊。',
  ],
  ja: [
    '1人の上限',
    '参加者',
    '申請総数',
    '今ラウンドの残り',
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
    '이번 라운드 잔여',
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
  selecting,
  blocked,
}: {
  s: GenesisSnapshot
  locale: Locale
  buying?: boolean
  count?: number
  choose?: boolean
  selecting?: boolean
  blocked?: boolean
}) {
  const [personal, residents, entries, left, available, purchase, selected, changed, prompt] =
    copy[locale]
  const { round, playersUsed, entriesUsed, remaining } = s.limits
  const allowance = surveyAllowance(s)
  const max = buying ? s.batch : allowance
  const label = limits[locale]
  const action = genesisCopy[locale]
  const full = selecting && max > 0 && count === max
  // The selection key changes only when the player changes plots or switches modes.
  const [initialMax] = useState(max)
  return (
    <div className="plot-capacity" aria-live="polite">
      {count !== undefined && (count > 0 || max > 0) && (
        <div className="capacity-selection">
          <strong>
            {selecting && (buying ? action.buy : action.explore) + ' · '}
            {selected} {count}/{max}
          </strong>
          {full && <span>{buying ? label.buy : label.survey}</span>}
        </div>
      )}
      {full && blocked && <b>{label.swap}</b>}
      {count !== undefined && count > max && <b>{label.reduce(max, count - max)}</b>}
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
          {s.person && !selecting && (
            <strong>
              {available} {allowance}
            </strong>
          )}
        </>
      )}
      {buying !== false && !selecting && (
        <span>
          {purchase} {s.batch}
        </span>
      )}
      {!!s.protocol?.rules.stepLimit && (
        <span>{travelCopy(locale).steps} ≤ {s.protocol.rules.stepLimit}</span>
      )}
      {buying && count !== undefined && count > exactPurchaseLimit && <b>{orderedRoute[locale]}</b>}
      {count !== undefined &&
        (count > 0 && count <= max && initialMax !== max ? (
          <b>{changed}</b>
        ) : (
          choose && count === 0 && <b>{prompt}</b>
        ))}
    </div>
  )
}
