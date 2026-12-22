import { direct } from './direct'
import { useEffect, useState } from 'react'
import type { Presence } from '@myaiworld/protocol'
export async function read<T>(path: string): Promise<T> {
  if (direct) throw Error('SERVER_DISABLED')
  const res = await fetch('/api/' + path, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw Error(String(res.status))
  return res.json()
}

export function usePresence() {
  const [sessions, set] = useState(0)
  useEffect(() => {
    if (direct) return
    let stop = false,
      ws: WebSocket,
      timer: number
    function open() {
      ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws',
      )
      ws.onmessage = (e) => {
        const event: Presence = JSON.parse(e.data)
        if (event.type === 'presence') set(event.sessions)
      }
      ws.onclose = () => {
        if (!stop) {
          set(0)
          timer = window.setTimeout(open, 3000)
        }
      }
    }
    open()
    return () => {
      stop = true
      clearTimeout(timer)
      ws.close()
    }
  }, [])
  return sessions
}
