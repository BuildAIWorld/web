import { useMemo, useState } from 'react'
import type { SurveyPlot } from '@myaiworld/assets/models.js'
import { cell, type Plot } from './atlasData.js'
import { useBlockRead } from './blockReads.js'
import { naturalSurface, usesSurveySurface, type SurfaceScope } from './travel.js'
import type { Live } from './useGenesis.js'

type Site = Pick<Plot, 'id' | 'x' | 'z' | 'elevation' | 'prepared'>
type Sample = readonly { plot: Site }[]

// Keep visible rows first. Only known neighbours may supply upstream levels and coast corners.
export function reliefWindow(tiles: Sample, known: ReadonlyMap<number, Site>) {
  const rows = [...tiles]
  const ids = new Set(tiles.map(({ plot }) => plot.id))
  for (const { plot } of tiles) {
    if (plot.elevation > 0) continue
    for (let z = plot.z - 1; z <= plot.z + 1; z++) {
      for (let x = plot.x - 1; x <= plot.x + 1; x++) {
        const id = cell(x, z)
        if (id === undefined || ids.has(id)) continue
        const neighbor = known.get(id)
        if (neighbor) {
          ids.add(id)
          rows.push({ plot: neighbor })
        }
      }
    }
  }
  return rows
}

// The circular atlas sample includes visible plots outside the walking window.
export async function readRelief(
  { client, s }: { client: Live['client']; s: { at: string; protocol?: SurfaceScope } },
  tiles: Sample,
  signal: AbortSignal,
) {
  const plots: SurveyPlot[] = []
  for (let i = 0; i < tiles.length; i += 4) {
    signal.throwIfAborted()
    const batch = tiles.slice(i, i + 4)
    const rows = await Promise.all(
      batch.map(({ plot }) => naturalSurface(client, s.at, plot, s.protocol)),
    )
    signal.throwIfAborted()
    for (const [j, { plot }] of batch.entries()) {
      const { terrain, cornersDm, ports, flow } = rows[j]!
      if (
        ports === undefined ||
        !flow ||
        cornersDm.length !== 4 ||
        !cornersDm.every(Number.isFinite)
      )
        throw Error('MISSING_SURFACE')
      plots.push({ x: plot.x, z: plot.z, prepared: plot.prepared, terrain, cornersDm, ports, flow })
    }
  }
  return plots
}

export function useReliefSurface({ client, s }: Live, id: number, tiles: Sample) {
  const { world, terrain } = s.protocol ?? {}
  const enabled = s.capabilities?.climate && usesSurveySurface(terrain)
  const key = enabled
    ? tiles.map(({ plot: p }) => [p.id, p.elevation, +p.prepared].join('/')).join(',')
    : ''
  const request = useMemo(
    () => ({ client, world, terrain, id, key }),
    [client, world, terrain, id, key],
  )
  const [result, set] = useState<{ request: typeof request; plots: SurveyPlot[] }>()
  const plots = result?.request === request ? result.plots : undefined
  useBlockRead(
    { client, s },
    id,
    enabled && !plots
      ? {
          load: (signal) => readRelief({ client, s }, tiles, signal),
          apply: (plots) => set({ request, plots }),
          // Keep the flat preview while waiting for another finalized head.
          fail: () => set(undefined),
        }
      : undefined,
    request,
  )
  return plots
}
