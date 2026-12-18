import { useEffect, useRef, useState } from 'react'
import type { NetworkStatus, World } from '@myaiworld/protocol'
import { landMap } from '@myaiworld/game-core'
import { useLand } from '../features/land/useLand'
import { usePlayer } from '../features/auth/usePlayer'
import { read, usePresence } from './network'
import type { SceneControls, MountScene } from './scene'

export function useGame(loadScene: () => Promise<MountScene>) {
  const sessions = usePresence()
  const [country, setCountry] = useState('aurora')
  const [demo, setDemo] = useState<World>()
  const [entered, setEntered] = useState<string>()
  const [error, setError] = useState(false)
  const [chain, setChain] = useState<NetworkStatus | null>()
  const [selection, select] = useState<string[]>([])
  const [grid, setGrid] = useState(true)
  const wallet = usePlayer(chain)
  const active = !!entered && wallet.player?.address === entered && demo?.environment === 'dev'
  const land = useLand(wallet.player, country, active)
  const snapshot = land.live?.state
  const world = demo && snapshot ? { ...demo, ...landMap(snapshot) } : demo
  const account = wallet.player ?? wallet.account
  const canvas = useRef<HTMLCanvasElement>(null)
  const ref = useRef<SceneControls | null>(null)
  const [ready, setReady] = useState(false)
  const locked = useRef(false)
  locked.current = active && (!snapshot || !!snapshot.pending.length || land.error)
  const cap = useRef(Infinity)
  cap.current = snapshot?.batch ?? Infinity
  function toggle(id: string) {
    if (locked.current) return
    select((current) =>
      current.includes(id)
        ? current.filter((x) => x !== id)
        : current.length < cap.current
          ? [...current, id]
          : current,
    )
  }
  const continent = world?.continent
  function refresh() {
    if (!continent) return
    read<NetworkStatus>('networks/' + continent)
      .then(setChain)
      .catch(() => setChain(null))
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 20000)
    return () => clearInterval(timer)
  }, [continent])
  useEffect(() => {
    let stop = false
    setReady(false)
    setError(false)
    setDemo(undefined)
    read<World>('world?country=' + encodeURIComponent(country))
      .then((data) => {
        if (!stop) setDemo(data)
      })
      .catch(() => {
        if (!stop) setError(true)
      })
    return () => {
      stop = true
    }
  }, [country])
  useEffect(() => {
    if (!demo || demo.country.id !== country) return
    let stop = false
    setReady(false)
    select([])
    const map = snapshot ? landMap(snapshot) : demo
    loadScene()
      .then((mount) => {
        if (stop || !canvas.current) return
        ref.current = mount(
          canvas.current,
          {
            explored: map.explored,
            frontier: map.frontier,
            region: country,
            plots: snapshot?.plots,
          },
          toggle,
        )
        setReady(true)
      })
      .catch(() => {
        if (!stop) setError(true)
      })
    return () => {
      stop = true
      ref.current?.dispose()
      ref.current = null
    }
    // A finalized round is immutable. Polling the block height must not reset the camera.
  }, [demo, country, loadScene, snapshot?.round])
  useEffect(() => {
    if (!wallet.player) setEntered(undefined)
  }, [wallet.player])
  useEffect(() => {
    ref.current?.update(selection, grid)
  }, [selection, grid, ready])

  return {
    land,
    sessions,
    world,
    chain,
    selection,
    grid,
    wallet,
    account,
    canvas,
    ready,
    error,
    toggle,
    clear: () => select([]),
    enter(id: string) {
      select([])
      setGrid(true)
      ref.current?.reset()
      setCountry(id)
      setEntered(wallet.player?.address)
    },
    setGrid,
    preview: () => setEntered(undefined),
    reset: () => ref.current?.reset(),
    scale: (factor: number) => ref.current?.scale(factor),
    reconnect: () => {
      setChain(undefined)
      refresh()
    },
  }
}
