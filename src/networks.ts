import type { Network, WalletAdapter } from '@myaiworld/protocol'
import { varaWallet } from '@myaiworld/vara/wallet'

// Browser entry points only. Adding a continent does not fork the UI.
export const wallets: Partial<Record<Network, WalletAdapter>> = { vara: varaWallet }
