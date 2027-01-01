import { coverage, inside, loadedChoices, revealed } from './atlasData.js'
import { selectedRoute } from './purchaseRoute.js'
import { key, planRoute, surfaceFee, surveyChoices } from '@myaiworld/game-core'
import { genesisCopy } from './copy.js'
import {
  openFrontier,
  worldId,
  worldPoint,
  type GenesisClient,
  type GenesisSnapshot,
} from '@myaiworld/vara/game'

// A revealed natural surface is permanent within a verified world and model version.
export type SurfaceScope = Pick<NonNullable<GenesisSnapshot['protocol']>, 'world' | 'terrain'>
export const usesSurveySurface = (terrain: SurfaceScope['terrain'] | undefined) => terrain === 8
type Surface = NonNullable<Awaited<ReturnType<GenesisClient['surface']>>>
const surfaces = new WeakMap<GenesisClient, Map<string, Surface>>()
export async function naturalSurface(
  client: GenesisClient,
  at: string,
  p: Pick<GenesisSnapshot['plots'][number], 'id' | 'elevation'>,
  protocol?: SurfaceScope,
) {
  const id = [protocol?.world, protocol?.terrain, p.id].join(':')
  const cache = surfaces.get(client) ?? new Map<string, Surface>()
  surfaces.set(client, cache)
  const cached = cache.get(id)
  if (cached) {
    if (cached.terrain !== p.elevation) throw Error('MISSING_SURFACE')
    return cached
  }
  const surface = await client.surface(at, p.id)
  if (
    !surface ||
    surface.terrain !== p.elevation ||
    (usesSurveySurface(protocol?.terrain) && (!surface.flow || surface.ports === undefined))
  )
    throw Error('MISSING_SURFACE')
  if (cache.size >= 8192) cache.delete(cache.keys().next().value!)
  cache.set(id, surface)
  return surface
}

export function releaseAt(latest: GenesisSnapshot['latest']) {
  return latest?.releaseAt
}
export function purchaseOf(latest: GenesisSnapshot['latest']) {
  return latest?.purchase
}

type Receipt = NonNullable<GenesisSnapshot['latest']>
type Language = keyof typeof genesisCopy
export function arrivedOnly(receipt: Receipt) {
  return (
    receipt.action === 24 &&
    receipt.state === 0 &&
    ('arrivedOnly' in receipt ? receipt.arrivedOnly === true : receipt.paid !== '0')
  )
}

export function purchaseSummary(locale: Language, receipt: Receipt) {
  const p = purchaseOf(receipt)
  if (!p) return
  const l = genesisCopy[locale],
    buy = purchaseCopy(locale)
  const parts = [
    p.arrived ? buy.arrived + ' ' + key(worldPoint(p.end)) : l.rejected,
    travelCopy(locale).fare + ' ' + p.fare + ' TVARA',
    ...p.cells.map(
      ({ id, reason }) =>
        key(worldPoint(id)) +
        ' ' +
        buy.reasons[reason] +
        (reason === 0 ? ' ' + l.landPrice + ' ' + p.unit + ' TVARA' : ''),
    ),
  ]
  if (receipt.refund !== '0') parts.push(l.dueRefund + ' ' + receipt.refund + ' TVARA')
  return parts.join(' · ')
}

type SurveyClock = Pick<GenesisSnapshot, 'block' | 'deadline' | 'surveyTiming'> & {
  capabilities: Pick<GenesisSnapshot['capabilities'], 'roundStatus'>
}

export function surveyExpired(s: SurveyClock) {
  return !!s.capabilities?.roundStatus && !!s.deadline && !!s.surveyTiming &&
    s.block >= s.surveyTiming.expiryBlock
}

export function surveyPhase(s: SurveyClock, locale: Language) {
  const l = genesisCopy[locale]
  if (!s.capabilities?.roundStatus || !s.deadline || s.block < s.deadline) return l.queued
  if (!s.surveyTiming) return l.queued
  if (surveyExpired(s)) return l.roundExpired
  return s.block < s.surveyTiming.revealBlock ? purchaseCopy(locale).sampling : l.settling
}

export function discoveries(s: Pick<GenesisSnapshot, 'plots' | 'last' | 'person'>) {
  const serial = s.person?.serial
  if (!s.last || !serial) return []
  const [round, ids] = s.last
  const targets = new Set(ids)
  return s.plots.filter(
    (p) => p.round === round && p.discovererSerial === serial && targets.has(p.id),
  )
}

// Store references only. Re-read results and payment evidence from the signed-in payer's SDK.
export function orderHistory() {
  const memory = new Map<string, string>()
  return (s: GenesisSnapshot) => {
    if (!s.capabilities?.purchaseReceipt || !s.owner || !s.protocol?.world) return {}
    function reference(kind: 'survey' | 'buy', actions: number[]) {
      const name = ['game-order', s.protocol!.world, s.owner, kind].join('/')
      const row = s.latest
      const current = row && actions.includes(row.action) ? row.nonce : undefined
      if (current) memory.set(name, current)
      let saved = memory.get(name)
      try {
        const value = globalThis.localStorage?.getItem(name)
        if (current && value !== current) globalThis.localStorage?.setItem(name, current)
        if (!current && value) saved = value
      } catch {
        // The in-memory reference still works when browser storage is disabled.
      }
      return saved && /^[1-9][0-9]{0,38}$/.test(saved) && BigInt(saved) < 2n ** 128n
        ? saved
        : undefined
    }
    return { survey: reference('survey', [1, 24]), buy: reference('buy', [2]) }
  }
}
async function fareMap(client: GenesisClient, s: GenesisSnapshot) {
  const base = s.protocol?.rules.travel
  if (!s.capabilities?.travel || typeof base !== 'bigint' || !s.protocol?.rules.stepLimit)
    throw Error('WORLD_RULES')
  const map = new Map<number, bigint>()
  for (let i = 0; i < s.plots.length; i += 6) {
    await Promise.all(
      s.plots.slice(i, i + 6).map(async (p) => {
        const surface = await naturalSurface(client, s.at, p, s.protocol)
        map.set(p.id, surfaceFee(surface, base))
      }),
    )
  }
  return map
}
export function surveyAllowance(s: GenesisSnapshot) {
  return Math.max(0, Math.min(s.surveyAvailable, s.cap - revealed(s)))
}

function surveyFrontier(s: GenesisSnapshot, targets: number[]) {
  const known = new Set(s.plots.map((p) => p.id))
  const frontier = new Set(openFrontier(s.plots).map((p) => worldId(p.x, p.z)))
  return loadedChoices(coverage(s), surveyChoices(known, frontier, targets, s.cap))
}

// Recheck the draft against public data only. A new quote still needs a click.
export function surveyDraft(s: GenesisSnapshot, ids: number[], via: number[]) {
  const bounds = coverage(s)
  if (
    [...ids, ...via, ...(s.position ? [s.position.id] : [])].some(
      (id) => !inside(bounds, worldPoint(id)),
    )
  )
    return 'outside'
  if (!s.capabilities?.explore || s.pending.length || (s.deadline && s.block >= s.deadline))
    return 'closed'
  if (ids.length > surveyAllowance(s)) return 'adjust'
  const choices = surveyFrontier(s, ids)
  if (ids.some((id) => !choices.has(id))) return 'adjust'
  return 'ready'
}

// Only transfer public map data. The client, wallet and final quote stay on this thread.
export async function purchaseRoute(...args: Parameters<typeof selectedRoute>) {
  if ((args[0].size < 1024 && args[2].length <= 8) || typeof Worker === 'undefined')
    return selectedRoute(...args)
  const worker = new Worker(new URL('./purchase.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<ReturnType<typeof selectedRoute>>((resolve, reject) => {
      worker.onmessage = ({ data }) =>
        data.route ? resolve(data.route) : reject(Error(data.error))
      worker.onerror = worker.onmessageerror = () => reject(Error('UNREACHABLE'))
      worker.postMessage(args)
    })
  } finally {
    worker.terminate()
  }
}

export async function preparePurchase(
  client: GenesisClient,
  s: GenesisSnapshot,
  targets: number[],
) {
  if (!s.position) throw Error('POSITION_REQUIRED')
  if (!s.capabilities?.buy) throw Error('WORLD_RULES')
  if (!targets.length || targets.length > s.batch) throw Error('INVALID_TARGETS')
  const { path, fare } = await purchaseRoute(
    await fareMap(client, s),
    s.position.id,
    targets,
    s.protocol.rules.stepLimit,
    s.batch,
  )
  return client.quoteTravel(s, path, fare, targets, 'buy')
}
export function resumePurchase(client: GenesisClient, nonce: string) {
  return client.resumePurchase(nonce)
}

export async function prepareTravel(
  client: GenesisClient,
  s: GenesisSnapshot,
  targets: number[],
  to?: number,
  via: readonly number[] = [],
) {
  if (!s.position) throw Error('POSITION_REQUIRED')
  if (targets.length && !s.capabilities?.explore) throw Error('WORLD_RULES')
  if (targets.length && (targets.length > surveyAllowance(s) || to !== undefined))
    throw Error('INVALID_TARGETS')
  const bounds = coverage(s)
  if (
    [s.position.id, ...targets, ...via, ...(to === undefined ? [] : [to])].some(
      (id) => !inside(bounds, worldPoint(id)),
    )
  )
    throw Error('OUTSIDE_VIEWPORT')
  const choices = surveyFrontier(s, targets)
  const map = await fareMap(client, s)
  const { path, fare, steps } = planRoute(
    map,
    s.position.id,
    to === undefined ? { targets, limit: surveyAllowance(s) } : { to },
    choices,
    via,
  )
  if (steps > s.protocol.rules.stepLimit) throw Error('TOO_FAR')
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
const planning = {
  en: [
    'Visit order',
    'Clear all',
    'Remove waypoint',
    'Waypoint added',
    'Waypoints cleared',
    'Edit route',
  ],
  'zh-Hans': ['顺序示意', '清空全部', '移除途经点', '已添加途经点', '已清空途经点', '编辑路线'],
  'zh-Hant': ['順序示意', '清空全部', '移除途經點', '已新增途經點', '已清空途經點', '編輯路線'],
  ja: [
    '経由順',
    'すべて消去',
    '経由地を削除',
    '経由地を追加しました',
    '経由地を消去しました',
    '経路を編集',
  ],
  ko: ['방문 순서', '모두 지우기', '경유지 삭제', '경유지 추가됨', '경유지 삭제됨', '경로 편집'],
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
  const [order, clear, remove, added, cleared, edit] = planning[locale]
  return {
    order,
    clear,
    remove,
    added,
    cleared,
    edit,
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
