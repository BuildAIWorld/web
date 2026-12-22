import { BadgeCheck, Eye, LoaderCircle, Wallet } from 'lucide-react'
import type { Ref } from 'react'
import { Button } from '../../ui/controls'
import { messages, type Locale } from '../../i18n'
import { walletLabel } from './WalletStatus'
import type { usePlayer } from './usePlayer'

export function WalletButton({
  ref,
  wallet,
  locale,
  expanded,
  onOpen,
}: {
  ref?: Ref<HTMLButtonElement>
  wallet: ReturnType<typeof usePlayer>
  locale: Locale
  expanded: boolean
  onOpen: () => void
}) {
  const t = messages[locale]
  const status = walletLabel({ wallet, locale })
  const ready = !!wallet.player && !!wallet.connection
  const waiting =
    wallet.reconnecting || wallet.phase === 'checking' || (wallet.busy && !wallet.player)
  const Icon = ready ? BadgeCheck : waiting ? LoaderCircle : wallet.player ? Eye : Wallet
  return (
    <Button
      ref={ref}
      type="button"
      className="wallet"
      aria-label={status}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      data-phase={wallet.phase}
      data-connected={ready}
      onClick={onOpen}
    >
      <Icon aria-hidden="true" className={waiting ? 'ui-busy' : undefined} />
      <span>{ready ? t.walletReady : wallet.player && !waiting ? t.viewOnly : status}</span>
    </Button>
  )
}
