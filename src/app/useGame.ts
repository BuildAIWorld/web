import { setTreeEnvironment, setSceneEnvironment } from './sceneEnvironment'
import type { MountParcel } from './sceneParcel'
import { useEffect, useRef, useState } from 'react'
import { holdings, key, landMap } from '@myaiworld/game-core'
import { useLand } from '../features/land/useLand'
import { usePlayer } from '../features/auth/usePlayer'
import { useAtlas, useNetwork } from '../features/world/useAtlas'
import { usePresence } from './network'
import { cameraView } from './routes'
import type { useRoute } from './useRoute'
import type { SceneControls, MountScene, MountAtlas } from './scene'

export function useGame(
  loadScene: () => Promise<MountScene>,
  loadAtlas: () => Promise<MountAtlas>,
  navigation: ReturnType<typeof useRoute>,
  loadParcel: () => Promise<MountParcel>,
) {
  const sessions = usePresence()
  const { config, chain, reconnect } = useNetwork()
  const { route, navigate, locate, path } = navigation
  const wallet = usePlayer(chain)
  const { country, plot: focused } = route
  const atlas = useAtlas(country ? config : undefined, chain, wallet.player, country)
  const active = !!atlas.country?.passport && !!wallet.player
  const land = useLand(wallet.player, country ?? '', active)
  const snapshot = land.live?.state ?? atlas.snapshot
  const world =
    snapshot && atlas.country ? { country: atlas.country, ...landMap(snapshot) } : undefined
  const [selection, select] = useState<string[]>([])
  const [grid, setGrid] = useState(true)
  const [error, fail] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [mounted, setScene] = useState<{ controls: SceneControls; id: string }>()
  const sceneId = snapshot ? [atlas.scope, country, snapshot.round, active].join('/') : undefined
  const scene = mounted && mounted.id === sceneId ? mounted.controls : undefined
  const plot = snapshot?.plots.find((p) => key(p) === focused)
  const site = snapshot?.stock?.sites.find((p) => key(p) === focused)
  const limit = useRef(0)
  limit.current = active && snapshot && !snapshot.pending.length && !land.error ? snapshot.batch : 0
  function toggle(id: string) {
    if (!limit.current) return
    locate(undefined)
    select((current) =>
      current.includes(id)
        ? current.filter((x) => x !== id)
        : current.length < limit.current
          ? [...current, id]
          : current,
    )
  }
  useEffect(() => {
    setGrid(true)
  }, [country, atlas.scope])
  useEffect(() => {
    let stopped = false,
      instance: SceneControls | undefined
    select([])
    fail(false)
    setScene(undefined)
    if (!sceneId || !snapshot || !world) return
    loadScene()
      .then((mount) => {
        if (stopped || !canvas.current) return
        instance = mount(
          canvas.current,
          {
            explored: world.explored,
            frontier: active ? world.frontier : [],
            region: country,
            plots: snapshot.plots.map(({ x, z, elevation, private: isPrivate }) => ({
              x,
              z,
              elevation,
              private: isPrivate,
            })),
          },
          toggle,
          locate,
          (view) => {
            try {
              sessionStorage.setItem(atlas.scope + location.pathname, JSON.stringify(view))
            } catch {}
          },
        )
        setScene({ controls: instance, id: sceneId })
      })
      .catch(() => {
        if (!stopped) fail(true)
      })
    return () => {
      stopped = true
      instance?.dispose()
    }
    // The map is immutable within a finalized round. Stock and camera change independently.
  }, [sceneId, loadScene])
  useEffect(() => {
    scene?.update(selection, grid)
  }, [scene, selection, grid])
  useEffect(() => {
    if (!scene || !snapshot) return
    scene.resources(
      snapshot.stock && !land.error && !atlas.failed
        ? snapshot.stock.sites.map(({ x, z, wood, ore }) => ({ x, z, wood, ore }))
        : [],
    )
    const group = plot
      ? holdings(snapshot).find((g) => g.some((p) => key(p) === focused))
      : undefined
    scene.focus(plot ? focused : undefined, group?.map(key) ?? (plot ? [key(plot)] : []))
  }, [scene, snapshot, land.error, atlas.failed, plot, focused])
  useEffect(() => {
    if (!scene) return
    try {
      const view = cameraView(sessionStorage.getItem(atlas.scope + path))
      if (view) scene.restore(view)
    } catch {}
  }, [scene, path, atlas.scope])
  function reset() {
    locate(undefined)
    scene?.reset()
  }
  const retry = () => {
    reconnect()
    atlas.refresh()
    land.refresh()
  }
  return {
    setTreeEnvironment,
    setSceneEnvironment,
    loadScene,
    loadParcel,
    loadAtlas,
    path,
    route,
    navigate,
    config,
    atlas,
    land,
    snapshot,
    locate,
    plot,
    site,
    sessions,
    world,
    chain,
    selection,
    grid,
    wallet,
    account: wallet.player ?? wallet.account,
    canvas,
    ready: !!scene,
    error: error || land.error || atlas.failed,
    toggle,
    clear: () => select([]),
    setGrid,
    reset,
    scale: (factor: number) => scene?.scale(factor),
    reconnect,
    retry,
  }
}
export type Game = ReturnType<typeof useGame>
