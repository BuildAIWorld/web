import { useEffect, useState } from 'react'
import { setSceneEnvironment } from '../../app/sceneEnvironment'
import type { Live } from './useGenesis'
import { sampleConditions, type Conditions } from './climate'
import { useBlockRead } from './blockReads'

export function useClimate({ s, client }: Live, anchor?: number) {
  const [result, set] = useState<{ client: Live['client']; id: number; current?: Conditions }>()
  useEffect(() => {
    set(undefined)
    // Coordinate-keyed overrides survive a boundary until the next sample.
    return () => setSceneEnvironment([])
  }, [client])
  useBlockRead(
    { client, s },
    anchor,
    anchor === undefined
      ? undefined
      : {
          load: (signal) => sampleConditions(client, s, anchor, signal),
          apply(snapshot) {
            if (!snapshot) return
            setSceneEnvironment(snapshot.environment)
            set({ client, id: anchor, current: snapshot.current })
          },
          fail() {
            set(undefined)
            setSceneEnvironment([])
          },
        },
  )
  return result?.client === client && result.id === anchor ? result.current : undefined
}
