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
    console.log('Verified DEV world', client.target.rpc, frame.protocol.world, 'block', frame.block)
  } finally {
    client.close()
  }
}
