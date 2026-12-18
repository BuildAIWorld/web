export interface Account {
  address: string
  name?: string
  genesisHash?: string | null
}
interface Extension {
  enable: (appName: string) => Promise<{ accounts: { get(): Promise<Account[]> } }>
}
declare global {
  interface Window {
    injectedWeb3?: Record<string, Extension>
  }
}
export function walletNames() {
  return Object.keys(window.injectedWeb3 ?? {})
}

// Ask for public accounts only, on an explicit user action. Never request signing.
export async function accounts(name: string, genesisHash: string): Promise<Account[]> {
  const source = window.injectedWeb3?.[name]
  if (!source) throw Error('WALLET_UNAVAILABLE')
  const extension = await source.enable('MyAIWorld')
  const result = await extension.accounts.get()
  return result.filter((a) => a.address && (!a.genesisHash || a.genesisHash === genesisHash))
}
