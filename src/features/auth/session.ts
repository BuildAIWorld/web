import type { PlayerSession } from '@myaiworld/protocol'

type Session = Pick<PlayerSession, 'address' | 'genesis' | 'expiresAt'>
export function sameSession(a: Session, b: Session | null, now: number) {
  return (
    !!b &&
    b.address === a.address &&
    b.genesis === a.genesis &&
    b.expiresAt === a.expiresAt &&
    b.expiresAt > now
  )
}

// A tab-local provider hint is never proof of identity. Restore only after
// /session succeeds and the extension exposes the same chain and public key.
export function previousWallet(raw: string | null, player: Session, names: string[], now: number) {
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data && sameSession(player, data, now) && names.includes(data.provider))
      return data.provider as string
  } catch {}
}

export function walletPhase(
  checking: boolean,
  loggedIn: boolean,
  connected: boolean,
  selected: boolean,
  expired: boolean,
) {
  if (checking) return 'checking'
  if (loggedIn) return connected ? 'ready' : 'readonly'
  if (expired) return 'expired'
  if (selected) return 'unsigned'
  if (connected) return 'select'
  return 'guest'
}

export function walletName(name: string) {
  switch (name.toLowerCase()) {
    case 'subwallet-js':
      return 'SubWallet'
    case 'polkadot-js':
      return 'Polkadot.js'
    case 'talisman':
      return 'Talisman'
    default:
      return name
  }
}
