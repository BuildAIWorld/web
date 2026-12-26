import { direct } from '../../app/direct'
import { createGameClient, gameConfig, type GenesisClient } from '@myaiworld/vara/game'
import type { WorldSky } from '../../app/scene'
import { atmosphereAt } from './sky'

export function watchSky(show: (sky?: WorldSky) => void) {
  if (!direct) return
  let active = true,
    client: GenesisClient | undefined,
    timer: number
  async function refresh() {
    try {
      const reader = (client = await createGameClient({ environment: gameConfig.environment }))
      if (!active) return
      const frame = await atmosphereAt(reader, await reader.finalizedHash())
      if (active) show(frame)
    } catch {
      if (active) show()
    } finally {
      client?.close()
      client = undefined
      if (active) timer = window.setTimeout(refresh, 15000)
    }
  }
  void refresh()
  return () => {
    active = false
    window.clearTimeout(timer)
    client?.close()
  }
}
