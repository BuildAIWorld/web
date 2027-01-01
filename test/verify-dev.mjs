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
  const { createGameClient, worldPoint } = await import('@myaiworld/vara/game')
  const client = await createGameClient({ environment })
  try {
    const frame = await client.snapshot({ x: 0, z: 0, radius: 86 })
    const first = await client.randomBirthplace()
    const second = await client.randomBirthplace(first)
    if (first === second) throw Error('Birth suggestion repeated the selected tile')
    for (const id of [first, second]) {
      const plot = await client.surface(frame.at, id)
      if (!plot) throw Error('Unrevealed birthplace')
    }
    const { centers, originPopulation, protocol } = frame
    if (
      client.target.abi !== 45 || client.target.revision !== 11 ||
      frame.observation < 2 || frame.grace < 1 ||
      (frame.deadline > 0) !== (frame.surveyTiming !== null) ||
      protocol.grid !== 2 || protocol.terrain !== 8 ||
      ![frame.generated.wood, frame.generated.ore].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      'wood' in protocol || 'ore' in protocol ||
      frame.cap !== 400_000_000 || frame.active !== frame.cap || frame.revealed > frame.cap ||
      centers.length < 1 || centers.length > 9 || new Set(centers).size !== centers.length ||
      originPopulation.length !== centers.length || frame.revealed < centers.length * 9 ||
      (centers.length === 1 && (worldPoint(centers[0]).x !== 0 || worldPoint(centers[0]).z !== 0)) ||
      frame.plots.some((p) => 'sale' in p || !Number.isInteger(p.until)) ||
      frame.program !== client.target.registry ||
      protocol.world !== client.target.genesis + '/' + client.target.registry
    ) throw Error('Unexpected DEV deployment or terrain protocol')
    console.log('Origins', centers.map(worldPoint), 'revealed', frame.revealed, 'capacity', frame.cap)
    console.log('Cumulative generation', frame.generated)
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
