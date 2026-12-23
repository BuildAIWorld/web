import type { GenesisAction } from '@myaiworld/vara/wallet'
import type { Locale } from '../../i18n'
import { genesisCopy } from './copy'

export type Operation = {
  kind: Exclude<GenesisAction, 'birth'> | 'move' | 'resume'
  phase: 'quote' | 'sign' | 'submitted' | 'finalized'
}
const stages = {
  'zh-Hans': [
    '计算费用中',
    '等待钱包签名',
    '等待链上确认',
    '核对回执中',
    '正在购地',
    '正在通勤',
    '正在登记探索',
    '正在结算购地',
  ],
  'zh-Hant': [
    '計算費用中',
    '等待錢包簽名',
    '等待鏈上確認',
    '核對回執中',
    '正在購地',
    '正在通勤',
    '正在登記探索',
    '正在結算購地',
  ],
  en: [
    'Calculating fees',
    'Waiting for wallet signature',
    'Waiting for chain confirmation',
    'Checking receipt',
    'Buying land',
    'Traveling',
    'Registering exploration',
    'Settling purchase',
  ],
  ja: [
    '費用を計算中',
    'ウォレットの署名待ち',
    'チェーンの確認待ち',
    '取引結果を確認中',
    '土地を購入中',
    '移動中',
    '探索を登録中',
    '購入を決済中',
  ],
  ko: [
    '비용 계산 중',
    '지갑 서명 대기 중',
    '체인 확인 대기 중',
    '거래 결과 확인 중',
    '토지 구매 중',
    '이동 중',
    '탐사 등록 중',
    '구매 정산 중',
  ],
} as const

export function progressLabel(locale: Locale, { kind, phase }: Operation) {
  const l = genesisCopy[locale]
  const [quote, sign, submitted, finalized, buy, move, explore, resume] = stages[locale]
  const action = {
    buy,
    move,
    explore,
    resume,
    wood: l.gatherWood,
    ore: l.gatherOre,
    prepare: l.prepare,
    expire: l.expire,
  }[kind]
  const name = phase === 'submitted' ? action : action.replace(/^正在/, '')
  return name + ' · ' + { quote, sign, submitted, finalized }[phase]
}
