import { useMemo, useState } from 'react'
import type { GenesisClient, GenesisSnapshot } from '@myaiworld/vara/game'
import type { SurveyPlot } from '@myaiworld/assets/models.js'
import { SIDE, type Parcel, type SurveyWindow } from '../../app/sceneParcel.js'
import { useBlockRead } from './blockReads.js'
import { naturalSurface, usesSurveySurface, type SurfaceScope } from './travel.js'

const visible = (p: Parcel) => Math.max(Math.abs(p.dx), Math.abs(p.dz)) <= 2 * SIDE

// The extra ring only supplies ports and coast adjacency. Never expose it for visits or picking.
export async function readSurvey(
  client: GenesisClient,
  frame: { at: GenesisSnapshot['at']; protocol?: SurfaceScope },
  nearby: Parcel[],
  signal: AbortSignal,
): Promise<SurveyWindow> {
  const plots: SurveyPlot[] = [],
    halo: SurveyPlot[] = []
  for (let i = 0; i < nearby.length; i += 6) {
    signal.throwIfAborted()
    const batch = nearby.slice(i, i + 6)
    const rows = await Promise.all(
      batch.map((p) => naturalSurface(client, frame.at, p, frame.protocol)),
    )
    signal.throwIfAborted()
    for (const [j, p] of batch.entries()) {
      const { cornersDm, terrain, ports, flow } = rows[j]!
      if (ports === undefined || !flow) throw Error('MISSING_SURFACE')
      const target = visible(p) ? plots : halo
      target.push({ x: p.x, z: p.z, prepared: p.prepared, terrain, cornersDm, ports, flow })
    }
  }
  return { plots, halo }
}

export function useVisitSurface(
  client: GenesisClient,
  s: GenesisSnapshot,
  id: number,
  nearby: Parcel[],
  attempt: number,
) {
  const enabled = usesSurveySurface(s.protocol?.terrain)
  const world = s.protocol?.world
  // Stock and ownership can change every block without changing the natural surface.
  const key = enabled ? nearby.map((p) => [p.id, p.elevation, +p.prepared].join('/')).join(',') : ''
  const request = useMemo(
    () => ({ client, world, id, key, attempt }),
    [client, world, id, key, attempt],
  )
  const [result, set] = useState<{
    request: typeof request
    survey: SurveyWindow
    parcels: Parcel[]
  }>()
  const [error, fail] = useState<typeof request>()
  const loading = enabled && result?.request !== request
  useBlockRead(
    { client, s },
    id,
    loading
      ? {
          load: (signal) => readSurvey(client, s, nearby, signal),
          apply(survey) {
            set({ request, survey, parcels: nearby.filter(visible).map((p) => ({ ...p, survey })) })
            fail(undefined)
          },
          fail: () => fail(request),
        }
      : undefined,
    request,
  )
  const parcels = useMemo(() => {
    if (!enabled) return nearby
    // Retain the last good geometry during a crossing. Input stays locked until it catches up.
    if (loading)
      return result?.request.client === client && result.request.world === world
        ? result.parcels
        : undefined
    return nearby.filter(visible).map((p) => ({ ...p, survey: result!.survey }))
  }, [nearby, enabled, loading, result, client, world])
  return { parcels, loading, failed: loading && error === request }
}
