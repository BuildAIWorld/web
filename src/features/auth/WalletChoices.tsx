import { ChevronRight, Wallet, Check } from 'lucide-react'
import type { WalletAccount } from '@myaiworld/protocol'
import { messages, type Locale } from '../../i18n'
import { atlasCopy, fullAddress, shortAddress } from '../world/copy'
import { walletName } from './session'
import { OptionButton } from '../../ui/controls'
import { CopyButton, EmptyState, InlineNotice } from '../../ui/feedback'
import type { ReactNode } from 'react'

export function WalletList({
  names,
  busy,
  choose,
  prefix,
  locale,
}: {
  names: readonly string[]
  busy: boolean
  choose: (name: string) => void
  prefix?: string
  locale: Locale
}) {
  if (!names.length) return <EmptyState>{messages[locale].noWallet}</EmptyState>
  return (
    <div className="wallet-choices">
      {names.map((name) => (
        <OptionButton type="button" key={name} disabled={busy} onClick={() => choose(name)}>
          <Wallet aria-hidden="true" />
          <span>
            {prefix && prefix + ' · '}
            {walletName(name)}
          </span>
          <ChevronRight aria-hidden="true" />
        </OptionButton>
      ))}
    </div>
  )
}
export function AccountAddress({
  value,
  locale,
  label,
  full = false,
  raw = false,
  className,
}: {
  value: string
  locale: Locale
  label?: string
  full?: boolean
  raw?: boolean
  className?: string
}) {
  const a = atlasCopy[locale]
  const text = raw ? value : fullAddress(value)
  const compact = raw ? label : shortAddress(value)
  return (
    <CopyButton
      value={text}
      className={className}
      label={[a.copy, label, raw ? undefined : compact].filter(Boolean).join(' · ')}
      copied={a.copied}
    >
      <span dir="ltr">{raw || full ? text : compact}</span>
    </CopyButton>
  )
}
export function AccountPicker({
  accounts,
  select,
  busy,
  locale,
  current,
}: {
  accounts: readonly WalletAccount[]
  select: (a: WalletAccount) => void
  busy: boolean
  locale: Locale
  current?: string
}) {
  const t = messages[locale]
  if (!accounts.length) return <EmptyState>{t.noAccounts}</EmptyState>
  return (
    <div className="wallet-choices">
      {accounts.map((a) => (
        <div key={a.address} className="wallet-choice">
          <OptionButton
            type="button"
            aria-current={a.address === current ? true : undefined}
            disabled={busy}
            onClick={() => select(a)}
          >
            <span>
              {a.name}
              <code dir="ltr">{fullAddress(a.address)}</code>
            </span>
            {a.address === current ? <Check /> : <ChevronRight />}
          </OptionButton>
          <CopyButton
            value={fullAddress(a.address)}
            label={atlasCopy[locale].copy + ' · ' + shortAddress(a.address)}
            copied={atlasCopy[locale].copied}
          />
        </div>
      ))}
    </div>
  )
}
export function SigningStatus({
  children,
  tone = 'pending',
}: {
  children: ReactNode
  tone?: 'error' | 'pending' | 'success' | 'info'
}) {
  return <InlineNotice tone={tone}>{children}</InlineNotice>
}
