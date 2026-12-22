import { resourceId } from '@myaiworld/assets/schemas/collection.mjs'
import type { Environment } from '@myaiworld/assets/schemas/landscape.mjs'
import { applyChanges, type ResourceChange } from './sceneResources.js'

type Snapshot = ReadonlyMap<string, Environment>
let current: Snapshot = new Map()
type Observer = (snapshot: Snapshot, canopy: boolean, ground: boolean) => ResourceChange | undefined
const views = new Set<Observer>()

export function sceneEnvironment() {
  return current
}

export function observeEnvironment(prepare: Observer) {
  views.add(prepare)
  return () => {
    if (views.delete(prepare) && !views.size) current = new Map()
  }
}

function coverage(value: number | undefined) {
  return value === undefined || (Number.isInteger(value) && value >= 0 && value <= 10000)
}

// The host supplies a complete public snapshot. Only copy supported fields.
export function setSceneEnvironment(plots: readonly (Environment & { x: number; z: number })[]) {
  const next = new Map<string, Environment>()
  let canopy = false,
    ground = false,
    retained = 0
  for (const {
    x,
    z,
    season,
    canopySnow,
    surface,
    wet,
    frost,
    groundSnow,
    slopeSnow,
    waterStyle,
    waterIce,
    iceSnow,
  } of plots) {
    const id = x + ',' + z
    if (
      !Number.isSafeInteger(x) ||
      !Number.isSafeInteger(z) ||
      next.has(id) ||
      (waterStyle !== undefined && !resourceId(waterStyle)) ||
      !coverage(waterIce) ||
      !coverage(iceSnow) ||
      (season !== undefined && !['spring', 'summer', 'autumn', 'winter'].includes(season)) ||
      (surface !== undefined && !['grass', 'soil', 'sand'].includes(surface)) ||
      [wet, frost, groundSnow, slopeSnow, canopySnow].some(
        (v) => v !== undefined && typeof v !== 'boolean',
      )
    )
      throw Error('Invalid public scene environment')
    const row = {
      season,
      surface,
      canopySnow: !!canopySnow,
      wet: !!wet,
      ...(frost ? { frost: true } : {}),
      groundSnow: !!groundSnow,
      slopeSnow: !!slopeSnow,
      waterStyle,
      waterIce: waterIce ?? 0,
      iceSnow: iceSnow ?? 0,
    }
    next.set(id, row)
    const old = current.get(id)
    if (old) retained++
    if (!old || old.season !== season || old.canopySnow !== row.canopySnow) canopy = true
    if (
      !old ||
      old.season !== season ||
      old.surface !== surface ||
      old.wet !== row.wet ||
      old.frost !== row.frost ||
      old.groundSnow !== row.groundSnow ||
      old.slopeSnow !== row.slopeSnow ||
      old.waterStyle !== row.waterStyle ||
      old.waterIce !== row.waterIce ||
      old.iceSnow !== row.iceSnow
    )
      ground = true
  }
  // Dropping a row removes both of its overrides.
  if (retained !== current.size) canopy = ground = true
  if (!canopy && !ground) return
  applyChanges(views, (prepare) => prepare(next, canopy, ground))
  current = next
}
export const setTreeEnvironment = setSceneEnvironment
