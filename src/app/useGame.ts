import { useEffect, useRef, useState } from 'react'
import type { NetworkStatus, World } from '@myaiworld/protocol'
import { usePlayer } from '../features/auth/usePlayer'
import { read, usePresence } from './network'
import type { SceneControls, MountScene } from './scene'

export function useGame(loadScene: () => Promise<MountScene>) {
  const sessions = usePresence()
  const [country, setCountry] = useState('aurora')
  const [world, setWorld] = useState<World>()
  const [error, setError] = useState(false)
  const [chain, setChain] = useState<NetworkStatus | null>()
  const [selection, select] = useState<string[]>([])
  const [grid, setGrid] = useState(true)
  const wallet = usePlayer(chain)
  const account = wallet.player ?? wallet.account
  const canvas = useRef<HTMLCanvasElement>(null)
  const ref = useRef<SceneControls | null>(null)
  const [ready, setReady] = useState(false)
  function toggle(id: string) {
    select((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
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
    read<World>('world?country=' + encodeURIComponent(country))
      .then(async (data) => {
        if (stop) return
        setWorld(data)
        const mount = await loadScene()
        if (stop || !canvas.current) return
        ref.current = mount(
          canvas.current,
          { explored: data.explored, frontier: data.frontier, region: data.country.id },
          toggle,
        )
        setReady(true)
      })
      .catch((e) => {
        if (stop) return
        console.error(e)
        setError(true)
      })
    return () => {
      stop = true
      ref.current?.dispose()
      ref.current = null
    }
  }, [country, loadScene])
  useEffect(() => {
    ref.current?.update(selection, grid)
  }, [selection, grid, ready])

  return {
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
    },
    setGrid,
    reset: () => ref.current?.reset(),
    scale: (factor: number) => ref.current?.scale(factor),
    reconnect: () => {
      setChain(undefined)
      refresh()
    },
  }
}
