import { direct } from '../../app/direct'
import { gameNetwork } from '@myaiworld/vara/wallet'
import type { NetworkStatus } from '@myaiworld/protocol'
import { openWilderness, type GenesisClient } from '@myaiworld/vara/wallet'
import { read } from '../../app/network'
import type { WorldSky } from '../../app/scene'
import { atmosphereAt } from './sky'

export function watchSky(show: (sky?: WorldSky) => void) {
  let active = true,
    client: GenesisClient | undefined,
    timer: number
  async function refresh() {
    try {
      const genesisHash = direct
        ? gameNetwork.genesis
        : (await read<NetworkStatus>('networks/vara')).genesisHash
      if (!active) return
      const reader = (client = await openWilderness(genesisHash))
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
