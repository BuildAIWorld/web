// Check the exact same build input before starting a direct Web preview.
import { loadConfigFromFile } from 'vite'
import { gameNetwork, openWilderness } from '@myaiworld/vara/game'

const build = await loadConfigFromFile({ command: 'build', mode: 'direct' })
globalThis.__foundationWorld = JSON.parse(build.config.define.__foundationWorld)
const client = await openWilderness(gameNetwork.genesis)
try {
  const frame = await client.snapshot()
  console.log('Verified DEV world', frame.protocol.world, 'block', frame.block)
} finally {
  client.close()
}
