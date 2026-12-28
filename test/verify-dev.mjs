// Exercise the same SDK export condition as the direct browser build.
import { execFileSync } from 'node:child_process'
import { directCondition } from '@myaiworld/vara/networks'
import { loadConfigFromFile } from 'vite'

const environment = process.env.VARA_NETWORK ?? 'dev'
const condition = directCondition(environment)
const flag = '--conditions=' + condition
if (!process.execArgv.includes(flag)) {
  execFileSync(process.execPath, [flag, process.argv[1]], { stdio: 'inherit' })
} else {
  const build = await loadConfigFromFile({ command: 'build', mode: 'direct' })
  if (!build?.config.resolve?.conditions?.includes(condition)) throw Error('Missing SDK condition')
  const { createGameClient } = await import('@myaiworld/vara/game')
  const client = await createGameClient({ environment })
  try {
    const frame = await client.snapshot()
    if (client.target.abi !== 38 || client.target.revision !== 7 || frame.protocol.grid !== 2 ||
        frame.cap !== 400_000_000 || frame.plots.some((p) => 'sale' in p || !Number.isInteger(p.until)) ||
        frame.protocol.terrain !== 6 || frame.program !== client.target.registry ||
        frame.protocol.world !== client.target.genesis + '/' + client.target.registry)
      throw Error('Unexpected DEV deployment or terrain protocol')
    const river = frame.plots.find((p) => p.elevation === -2)
    if (river) {
      const surface = await client.surface(frame.at, river.id)
      if (!surface?.flow.outlet || surface.terrain !== river.elevation)
        throw Error('Missing river outlet')
      console.log('Verified river', river.x, river.z, surface.ports, surface.flow.outlet)
    }
    console.log('Verified DEV world', client.target.rpc, client.target.world, frame.protocol.world, 'block', frame.block)
  } finally {
    client.close()
  }
}
