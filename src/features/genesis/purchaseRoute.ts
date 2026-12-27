import { exactPurchaseLimit, planPurchase, planRoute } from '@myaiworld/game-core'

// Beyond the exact search budget, selections are ordered waypoints. The final
// quote still validates the whole trip, including revisits and its last cell.
export function selectedRoute(...args: Parameters<typeof planPurchase>) {
  const [map, start, targets, steps = 256, batch = 4, path] = args
  if (targets.length <= exactPurchaseLimit || path !== undefined)
    return planPurchase(...args)
  if (targets.length > batch || new Set(targets).size !== targets.length)
    throw Error('INVALID_TARGETS')
  const route = [start]
  for (const to of targets) {
    const leg = planRoute(map, route.at(-1)!, { to }, new Set())
    if (route.length - 1 + leg.steps > steps) throw Error('TOO_FAR')
    for (const id of leg.path.slice(1)) route.push(id)
  }
  return planPurchase(map, start, targets, steps, batch, route)
}
