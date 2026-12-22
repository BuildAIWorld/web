import { useEffect, useRef } from 'react'
import type { Live } from './useGenesis'

type Read<T> = {
  load: (signal: AbortSignal) => Promise<T>
  apply: (value: T) => void
  fail: () => void
}

// Finish an in-flight snapshot even when the RPC is slower than block production.
// Only a change of view invalidates the result. Intermediate heads can be skipped.
export function blockReads<T>() {
  const controller = new AbortController()
  const { signal } = controller
  let height = -1
  let running = false
  let pending: Read<T> | undefined
  async function push(block: number, read: Read<T>) {
    if (signal.aborted || block <= height) return
    height = block
    pending = read
    if (running) return
    running = true
    try {
      while (pending && !signal.aborted) {
        const current = pending
        pending = undefined
        try {
          const value = await current.load(signal)
          if (!signal.aborted) current.apply(value)
        } catch {
          if (!signal.aborted) current.fail()
        }
      }
    } finally {
      running = false
    }
  }
  return {
    push,
    stop() {
      pending = undefined
      controller.abort()
    },
  }
}

export function useBlockRead<T>(
  { client, s }: Live,
  plot: number | undefined,
  read: Read<T> | undefined,
  request?: object,
) {
  const queue = useRef<ReturnType<typeof blockReads<T>>>(undefined)
  const enabled = !!read
  useEffect(() => {
    const current = blockReads<T>()
    queue.current = current
    return current.stop
  }, [client, plot, enabled, request])
  useEffect(() => {
    if (read) void queue.current?.push(s.block, read)
  }, [client, plot, enabled, request, s.at])
}
