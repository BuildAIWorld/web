import type { Country, Network } from '@myaiworld/protocol'

// Codes are permanent. The display order and sprite coordinates are presentation only.
// 0 cat, 1 bird, 2 fish (retired), 3 rabbit were issued before the flat portrait set.
export const portraits = [
  { code: 0, species: 'cat' },
  { code: 4, species: 'fox' },
  { code: 3, species: 'rabbit' },
  { code: 5, species: 'bear' },
  { code: 6, species: 'red-panda' },
  { code: 7, species: 'owl' },
  { code: 8, species: 'dalmatian' },
  { code: 9, species: 'wolf' },
  { code: 10, species: 'otter' },
  { code: 11, species: 'panda' },
  { code: 12, species: 'deer' },
  { code: 1, species: 'duck' },
  { code: 13, species: 'lion' },
  { code: 14, species: 'koala' },
  { code: 15, species: 'raccoon' },
  { code: 16, species: 'tabby' },
] as const
export type Species = (typeof portraits)[number]['species']

export function portraitFor(code: number) {
  return portraits.find((p) => p.code === code)
}

export function birthplace(countries: Country[]) {
  const records = countries
    .filter((c) => c.passport)
    .sort((a, b) => a.passport!.issuedAt - b.passport!.issuedAt)
  const first = records[0]
  // Two purchases in one block have no trustworthy ordering by timestamp alone.
  if (!first || records[1]?.passport?.issuedAt === first.passport!.issuedAt) return undefined
  return first
}

const designs = new Map<string, 'aurora' | 'solara'>([
  ['vara:0', 'aurora'],
  ['vara:1', 'solara'],
] as const)
export function designFor(network: Network, country: Pick<Country, 'issuerCode' | 'id'>) {
  const key = network + ':' + country.issuerCode
  const design = designs.get(key)
  return design === country.id ? design : undefined
}
