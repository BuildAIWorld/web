import { formatVara } from '@myaiworld/vara/game'
import type { Locale } from '../../i18n'
import { ceremony } from './ceremonyCopy'
import { genesisCopy } from './copy'

type Fee = 'birth' | 'transfer' | 'buy' | 'explore' | 'travel'
export type FeeRules = { version?: number } & Partial<Record<`${Fee}BurnBps`, number>>

export function feeAmount(locale: Locale, value?: string) {
  return value ? value + ' TVARA' : genesisCopy[locale].unavailable
}

function units(value?: string) {
  if (!value || !/^\d+(\.\d{1,12})?$/.test(value)) return undefined
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(12, '0'))
}

// Split only the quoted business charge, never the maximum (which includes network fees).
export function feeSplit(
  locale: Locale,
  rules: FeeRules | undefined,
  fee: Fee,
  amount: string | undefined,
  quotedBurn?: string,
) {
  const { project, sink } = ceremony[locale]
  const unknown = `${sink} / ${project}: ${genesisCopy[locale].unavailable}`
  const bps = rules?.[`${fee}BurnBps`]
  const total = units(amount)
  if (total === undefined) return unknown
  const rate =
    bps !== undefined && Number.isInteger(bps) && bps >= 0 && bps <= 10_000 ? bps : undefined
  const calculated = rate === undefined ? undefined : (total * BigInt(rate)) / 10_000n
  const burn = quotedBurn === undefined ? calculated : units(quotedBurn)
  if (burn === undefined || burn > total) return unknown
  const showRate = rate !== undefined && burn === calculated
  const locked = showRate ? `${sink} ${rate / 100}%` : sink
  const treasury = showRate ? `${project} ${(10_000 - rate) / 100}%` : project
  return `${locked}: ${formatVara(burn)} · ${treasury}: ${formatVara(total - burn)} TVARA`
}
