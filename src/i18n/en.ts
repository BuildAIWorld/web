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
    '. This sandbox uses sample plots and prices. No asset contracts are connected.',
  connect: 'Connect wallet',
  current: 'Current account',
  privacy:
    'Only your public address is read in this browser. No signature is requested. Connecting does not sign you in or grant a passport.',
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
