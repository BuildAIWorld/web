export const en = {
  title: 'Explore the world',
  language: 'Language',
  auto: 'Use browser language',
  island: 'Aurora Island',
  continent: 'VARA CONTINENT',
  map: '3D view of Aurora Island. Drag to rotate and select plots along the edges.',
  preview: 'Sandbox',
  sessions: (n: number) => (n === 1 ? '1 connection' : n.toLocaleString('en') + ' connections'),
  reconnecting: 'Reconnecting…',
  loadFailed: 'Map unavailable. Check the API connection and WebGL support.',
  reload: 'Reload',
  loading: 'Building the island…',
  controls: 'Map controls',
  grid: 'Show grid',
  reset: 'Reset view',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  clear: 'Clear',
  close: 'Close',
  explore: 'Explore new plots',
  selected: (n: number) =>
    n === 1 ? '1 plot selected' : n.toLocaleString('en') + ' plots selected',
  hint: 'Tap + to select one or more plots',
  gridOff: 'Show the grid to select plots',
  estimate: 'View estimate',
  select: 'Select plots',
  network: 'Vara network',
  offline: 'Offline',
  connecting: 'Connecting…',
  readOnly: 'Read only',
  height: 'Finalized block height',
  currency: 'Native currency',
  checked: 'Last checked',
  hash: 'Finalized block hash',
  unavailable: 'RPC unavailable. You can still use the local sandbox.',
  refresh: 'Refresh status',
  guide: 'Exploration guide',
  guideTitle: 'Explore Aurora Island',
  instructions:
    'Drag left or right to rotate. Scroll to zoom. Tap a + to select a plot and tap again to deselect it. You can also choose coordinates from the list.',
  rules: (country: string, token: string, native: string) =>
    'In ' +
    country +
    ', building and goods are priced in ' +
    token +
    ', exploration in ' +
    native +
    '. This sandbox uses sample plots and prices. Land claims are simulated.',
  connect: 'Connect wallet',
  current: 'Current account',
  privacy: 'Connecting only reads public addresses. Choose an account to continue.',
  signIn: 'Sign in with wallet',
  signing: 'Check your wallet…',
  proof:
    'Sign this message to prove you own the account. No payment, transaction or passport purchase.',
  checkingSession: 'Checking session…',
  walletReady: 'Wallet connected',
  walletMissing: 'Wallet disconnected',
  resumeWallet: 'Reconnect wallet',
  chooseWalletAccount: 'Choose account',
  unsigned: 'Not signed in',
  expiredSession: 'Session expired. Sign in again.',
  signedUntil: 'Signed in until',
  resumeInfo: 'You can browse now. Reconnect the wallet for this address to sign transactions.',
  sessionError: 'Session check failed. Refresh to retry.',
  loginDuration: 'Sign-in lasts 24 hours. Transactions require separate signatures.',
  viewOnly: 'Read only',
  signedIn: 'Signed in',
  passportHint: 'You can explore the preview. A national passport will be required to claim land.',
  logout: 'Sign out',
  signError:
    'Sign-in failed or was cancelled. Try again with a wallet that supports message signing.',
  logoutError: 'Could not sign out. Check your connection and retry.',
  changeAccount: 'Change account',
  disconnect: 'Disconnect locally',
  retryWallet: 'Try again once the Vara connection is restored.',
  noWallet: 'No compatible wallet found. Enable SubWallet, Talisman or Polkadot.js and refresh.',
  noAccounts: 'No compatible accounts. Check your wallet network and permissions.',
  denied: 'Could not read accounts. Check permissions in your wallet.',
  review: 'Plot preview',
  simulation: 'Simulation only. No funds will be held and no transactions will be submitted.',
  rates: 'Private / public plot',
  limit: 'Max hold',
  refund: (amount: string) =>
    'In this example, each public plot releases ' +
    amount +
    '. Unsuccessful selections are refunded in full. Network fees are separate.',
  back: 'Back to map',
}

export type Messages = typeof en
