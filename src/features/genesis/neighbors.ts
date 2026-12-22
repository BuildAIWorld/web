import { useRef, useState } from 'react'
import { useBlockRead } from './blockReads'
import type { Neighbor, GenesisClient } from '@myaiworld/vara/wallet'
import type { Live } from './useGenesis'

export type Walker = Neighbor & { route?: number[]; start?: number }
export async function arrivals(
  client: Pick<GenesisClient, 'journey'>,
  at: string,
  old: Walker[],
  people: Neighbor[],
) {
  const prior = new Map(old.map((p) => [p.serial, p]))
  const rows: Walker[] = []
  for (const p of people) {
    const a = prior.get(p.serial)
    if (a && p.revision === a.revision && p.id === a.id) {
      rows.push(a)
      continue
    }
    if (a && p.revision === a.revision + 1) {
      const journey = await client.journey(at, p.serial, p.revision).catch(() => undefined)
      if (journey && journey.path[0] === a.id && journey.path.at(-1) === p.id) {
        rows.push({ ...p, route: journey.path, start: performance.now() })
        continue
      }
    }
    rows.push(p)
  }
  return rows
}
export function useNeighbors({ client, s }: Live, visit?: number) {
  const [loaded, set] = useState<{ client: GenesisClient; rows: Walker[] }>()
  const previous = useRef(loaded)
  useBlockRead({ client, s }, visit, {
    async load(signal) {
      if (![23, 28].includes(s.deployment) || !s.population) return []
      const home = s.plots.find((p) => p.id === visit)
      const view = home
        ? s.plots.filter((p) => Math.max(Math.abs(home.x - p.x), Math.abs(home.z - p.z)) <= 1)
        : s.plots
      const before = previous.current?.client === client ? previous.current.rows : []
      const people = await client.people(
        s,
        view.map((p) => p.id),
      )
      signal.throwIfAborted()
      return arrivals(client, s.at, before, people)
    },
    apply(rows) {
      previous.current = { client, rows }
      set(previous.current)
    },
    fail: () => set(undefined),
  })
  return loaded?.client === client ? loaded.rows : empty
}
const empty: Walker[] = []
