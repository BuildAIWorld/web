import { planPurchase, planRoute, surfaceFee, surveyChoices } from '@myaiworld/game-core'
import {
  openFrontier,
  worldId,
  type GenesisClient,
  type openFoundationGame,
  type GenesisSnapshot,
} from '@myaiworld/vara/wallet'

// A revealed natural surface is permanent within a verified world and model version.
type Surface = NonNullable<Awaited<ReturnType<GenesisClient['surface']>>>
const surfaces = new WeakMap<GenesisClient, Map<number, Surface>>()
export async function naturalSurface(
  client: GenesisClient,
  at: string,
  p: Pick<GenesisSnapshot['plots'][number], 'id' | 'elevation'>,
) {
  const cache = surfaces.get(client) ?? new Map<number, Surface>()
  surfaces.set(client, cache)
  const surface = cache.get(p.id) ?? (await client.surface(at, p.id))
  if (!surface || surface.terrain !== p.elevation) throw Error('MISSING_SURFACE')
  cache.set(p.id, surface)
  return surface
}

type FoundationGame = Awaited<ReturnType<typeof openFoundationGame>>
type Latest = Awaited<ReturnType<FoundationGame['snapshot']>>['latest']
export function releaseAt(latest: GenesisSnapshot['latest']) {
  return (latest as Latest)?.releaseAt
}
export function purchaseOf(latest: GenesisSnapshot['latest']) {
  return (latest as Latest)?.purchase
}
async function fareMap(client: GenesisClient, s: GenesisSnapshot) {
  const map = new Map<number, bigint>()
  for (let i = 0; i < s.plots.length; i += 6) {
    await Promise.all(
      s.plots.slice(i, i + 6).map(async (p) => {
        map.set(p.id, surfaceFee(await naturalSurface(client, s.at, p)))
      }),
    )
  }
  return map
}
export async function preparePurchase(
  client: GenesisClient,
  s: GenesisSnapshot,
  targets: number[],
) {
  if (!s.position || s.deployment !== 28) throw Error('POSITION_REQUIRED')
  const { path, fare } = planPurchase(await fareMap(client, s), s.position.id, targets)
  const current = client as unknown as FoundationGame
  return current.quoteTravel(s, path, fare, targets, 'buy')
}
export function resumePurchase(client: GenesisClient, nonce: string) {
  return (client as unknown as FoundationGame).resumePurchase(nonce)
}

export async function prepareTravel(
  client: GenesisClient,
  s: GenesisSnapshot,
  targets: number[],
  to?: number,
  via: readonly number[] = [],
) {
  if (!s.position) throw Error('POSITION_REQUIRED')
  const known = new Set(s.plots.map((p) => p.id))
  const frontier = new Set(openFrontier(s.plots).map((p) => worldId(p.x, p.z)))
  const choices = surveyChoices(known, frontier, targets, s.cap)
  const map = await fareMap(client, s)
  const { path, fare, steps } = planRoute(
    map,
    s.position.id,
    to === undefined ? { targets } : { to },
    choices,
    via,
  )
  if (steps > 256) throw Error('TOO_FAR')
  return client.quoteTravel(s, path, fare, targets)
}

const labels = {
  en: [
    'On chain',
    'Viewing',
    'Return to location',
    'Travel here',
    'Fare',
    'Exploration deposit',
    'Arrival and fare stand if registration fails. Unsuccessful plots are refunded.',
    'No connected route. Check the selection or travel in shorter stages.',
    'Arrived. Registration declined.',
    'Steps',
    'Maximum total',
    'Checking transaction',
    'Add waypoint',
    'Full route',
  ],
  'zh-Hans': [
    '链上所在',
    '正在查看',
    '回到所在位置',
    '通勤到这里',
    '路费',
    '探索预付',
    '登记失败仍会抵达并收取路费。未中签的地块退还探索费。',
    '没有可用路线。请检查选区或分段通勤。',
    '已抵达，登记未成功。',
    '步数',
    '最高支出',
    '正在核对交易',
    '添加途经点',
    '完整路线',
  ],
  'zh-Hant': [
    '鏈上所在',
    '正在查看',
    '回到所在位置',
    '通勤到這裡',
    '路費',
    '探索預付',
    '登記失敗仍會抵達並收取路費。未中籤的地塊退還探索費。',
    '沒有可用路線。請檢查選區或分段通勤。',
    '已抵達，登記未成功。',
    '步數',
    '最高支出',
    '正在核對交易',
    '新增途經點',
    '完整路線',
  ],
  ja: [
    'チェーン上の現在地',
    '表示中',
    '現在地に戻る',
    'ここに移動',
    '移動費',
    '探索の前払い',
    '登録に失敗しても移動費がかかり、到着します。落選した区画は返金されます。',
    '経路がありません。選択範囲を確認するか、移動を分けてください。',
    '到着しました。登録は失敗しました。',
    '歩数',
    '最大支出',
    '取引を確認中',
    '経由地を追加',
    '経路全体',
  ],
  ko: [
    '체인 위치',
    '보는 중',
    '현재 위치로',
    '여기로 이동',
    '이동 비용',
    '탐사 선불금',
    '등록에 실패해도 도착하며 이동 비용이 부과됩니다. 낙첨된 토지는 환불됩니다.',
    '경로가 없습니다. 선택 영역을 확인하거나 나누어 이동하세요.',
    '도착했습니다. 등록에 실패했습니다.',
    '걸음 수',
    '최대 지출',
    '거래 확인 중',
    '경유지 추가',
    '전체 경로',
  ],
} as const
export function travelCopy(locale: keyof typeof labels) {
  const [
    here,
    view,
    back,
    move,
    fare,
    deposit,
    risk,
    unreachable,
    partial,
    steps,
    total,
    checking,
    waypoint,
    route,
  ] = labels[locale]
  return {
    here,
    view,
    back,
    move,
    fare,
    deposit,
    risk,
    unreachable,
    partial,
    steps,
    total,
    checking,
    waypoint,
    route,
  }
}

const purchaseWords = {
  en: [
    'Land deposit',
    'You pay the fare once you arrive, even if nothing sells. Unsold plots are refunded.',
    'Arrived',
    'Resume settlement',
    'Sampling',
    'Bought',
    'Invalid route',
    'Unavailable',
    'Already sold',
    'Priority changed',
    'Reserved',
    'Quote expired',
    'Conflict',
  ],
  'zh-Hans': [
    '预付地价',
    '按路线到场后收取路费，即使全部未成交。未成交地价原路退回。',
    '已到场',
    '继续结算',
    '跨块取样',
    '已购入',
    '行程无效',
    '不可购买',
    '已售出',
    '优先期变化',
    '他人优先',
    '报价已失效',
    '交割冲突',
  ],
  'zh-Hant': [
    '預付地價',
    '到場後收取路費，即使全部未成交。未成交地價原路退回。',
    '已到場',
    '繼續結算',
    '跨區塊取樣',
    '已購入',
    '行程無效',
    '無法購買',
    '已售出',
    '優先期變更',
    '他人優先',
    '報價已失效',
    '交割衝突',
  ],
  ja: [
    '土地の前払い',
    '到着後は購入できなくても移動費がかかります。未購入分は返金されます。',
    '到着済み',
    '決済を再開',
    'ブロック抽選',
    '購入済み',
    '経路無効',
    '購入不可',
    '売却済み',
    '優先期間変更',
    '予約済み',
    '期限切れ',
    '競合',
  ],
  ko: [
    '토지 선결제',
    '도착하면 구매에 실패해도 이동비가 부과됩니다. 미구매 금액은 환불됩니다.',
    '도착',
    '정산 재개',
    '블록 추첨',
    '구매 완료',
    '무효 경로',
    '구매 불가',
    '판매 완료',
    '우선 기간 변경',
    '예약됨',
    '견적 만료',
    '거래 충돌',
  ],
} as const
export function purchaseCopy(locale: keyof typeof purchaseWords) {
  const [deposit, risk, arrived, resume, sampling, ...reasons] = purchaseWords[locale]
  return { deposit, risk, arrived, resume, sampling, reasons }
}
