import { direct, staticBase } from './direct'
const encode = (text: string) => new TextEncoder().encode(text)

export class ResourceMissing extends Error {}

export async function read(name: string, limit: number, signal: AbortSignal) {
  const response = await fetch(
    direct
      ? staticBase + 'resources/' + name + (/^[a-f0-9]{64}$/.test(name) ? '.json' : '')
      : '/api/resources/' + name,
    {
      signal,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-cache',
    },
  )
  const reader = response.body?.getReader()
  if (
    !reader ||
    response.status !== 200 ||
    Number(response.headers.get('content-length')) > limit ||
    response.headers.get('content-type')?.split(';')[0] !== 'application/json'
  ) {
    await reader?.cancel()
    if (response.status === 404) throw new ResourceMissing(name)
    throw Error('Unavailable resource')
  }
  const bytes = new Uint8Array(limit)
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return bytes.subarray(0, length)
      if (length + value.length > limit) throw Error('Oversized resource')
      bytes.set(value, length)
      length += value.length
    }
  } finally {
    await reader.cancel()
  }
}

async function verify(bytes: Uint8Array, record: Resource) {
  if (bytes.length !== record.length) throw Error('Length mismatch')
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  if (
    Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('') !==
    record.sha256
  )
    throw Error('Digest mismatch')
}

export interface Resource {
  length: number
  sha256: string
}

export type CacheStore = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>

// Only validated public bytes survive a retry. They never authorize a version.
export type Staging = Map<string, Uint8Array>

export async function stage<T, R extends Resource = Resource>(
  records: readonly R[],
  decode: (bytes: Uint8Array, record: R) => T,
  cached: (digest: string) => string | Uint8Array | undefined | null,
  signal: AbortSignal,
  pending: Staging = new Map(),
) {
  signal.throwIfAborted()
  const unique = new Map<string, R>()
  for (const record of records) {
    const prior = unique.get(record.sha256)
    if (prior && prior.length !== record.length) throw Error('Conflicting lengths')
    unique.set(record.sha256, record)
  }
  for (const digest of pending.keys()) if (!unique.has(digest)) pending.delete(digest)
  const queue = unique.values()
  const values = new Map<string, T>()
  const stop = new AbortController()
  const batch = AbortSignal.any([signal, stop.signal])
  async function worker() {
    // Consume a shared iterator without closing it when another worker fails.
    for (let item = queue.next(); !item.done; item = queue.next()) {
      batch.throwIfAborted()
      const record = item.value
      const digest = record.sha256
      const candidate = pending.get(digest) ?? cached(digest)
      let bytes: Uint8Array | undefined
      if (candidate?.length === record.length) {
        if (typeof candidate === 'string') bytes = encode(candidate)
        else if (candidate instanceof Uint8Array) bytes = candidate
      }
      if (bytes) {
        try {
          await verify(bytes, record)
        } catch {
          bytes = undefined
        }
      }
      if (!bytes) {
        batch.throwIfAborted()
        bytes = await read(digest, record.length, batch)
        await verify(bytes, record)
      }
      batch.throwIfAborted()
      values.set(digest, decode(bytes, record))
      pending.set(digest, bytes)
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(4, unique.size) }, worker))
    batch.throwIfAborted()
  } catch (error) {
    stop.abort()
    throw error
  }
  const content = new Map<string, Uint8Array>()
  const ordered = new Map<string, T>()
  for (const digest of unique.keys()) {
    content.set(digest, pending.get(digest)!)
    ordered.set(digest, values.get(digest)!)
  }
  return { content, values: ordered }
}

export function watchResources(
  key: string,
  load: (signal: AbortSignal) => Promise<void>,
  failed: () => void,
) {
  let active = true
  let pending: AbortController | undefined
  async function refresh() {
    if (pending || !active) return
    const controller = (pending = new AbortController())
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      await navigator.locks.request(key, { signal: controller.signal }, () =>
        load(controller.signal),
      )
    } catch {
      if (active) failed()
    } finally {
      clearTimeout(timer)
      pending = undefined
    }
  }
  void refresh()
  const interval = setInterval(() => {
    if (!document.hidden) void refresh()
  }, 30000)
  window.addEventListener('focus', refresh)
  window.addEventListener('online', refresh)
  return () => {
    active = false
    clearInterval(interval)
    pending?.abort()
    window.removeEventListener('focus', refresh)
    window.removeEventListener('online', refresh)
  }
}

// All preparation and swaps run in one turn, before the browser can paint.
export interface ResourceChange {
  commit(): void
  rollback(): void
  release(): void
}

export function replacement<T>(
  previous: T,
  next: T,
  show: (value: T) => void,
  dispose?: (value: T) => void,
): ResourceChange {
  let started = false
  return {
    commit() {
      started = true
      show(next)
    },
    rollback() {
      try {
        if (started) show(previous)
      } finally {
        dispose?.(next)
      }
    },
    release() {
      dispose?.(previous)
    },
  }
}

function cleanup(changes: ResourceChange[], action: 'rollback' | 'release') {
  for (const change of changes) {
    try {
      change[action]()
    } catch (error) {
      // One disposed canvas must not prevent cleanup of the remaining views.
      console.error('Resource cleanup failed', error)
    }
  }
}

export function applyChanges<T>(
  targets: Iterable<T>,
  prepare: (target: T) => ResourceChange | undefined,
) {
  const changes: ResourceChange[] = []
  try {
    for (const listener of targets) {
      const change = prepare(listener)
      if (change) changes.push(change)
    }
    for (const change of changes) change.commit()
  } catch (error) {
    cleanup(changes.reverse(), 'rollback')
    throw error
  }
  cleanup(changes, 'release')
}

// One watcher per host-defined scope. The last subscriber owns teardown.
export function resourceFeed<T>(
  key: string,
  load: (signal: AbortSignal, active: T | undefined, pending: Staging) => Promise<T>,
) {
  type Listener = {
    prepare: (value: T) => ResourceChange | undefined
    failed: () => void
    applied: (value: T) => void
  }
  const listeners = new Set<Listener>()
  let stop: (() => void) | undefined
  let active: T | undefined
  let stale = false
  function deliver(targets: Iterable<Listener>, value: T) {
    applyChanges(targets, (listener) => listener.prepare(value))
    for (const listener of targets) listener.applied(value)
  }
  function subscribe(
    prepare: Listener['prepare'],
    failed: Listener['failed'],
    applied: Listener['applied'],
  ) {
    const listener = { prepare, failed, applied }
    listeners.add(listener)
    if (!stop) {
      const pending: Staging = new Map()
      stop = watchResources(
        key,
        async (signal) => {
          const next = await load(signal, active, pending)
          signal.throwIfAborted()
          pending.clear()
          deliver(listeners, next)
          active = next
          stale = false
        },
        () => {
          stale = true
          for (const subscriber of listeners) subscriber.failed()
        },
      )
    } else {
      try {
        if (active !== undefined) deliver([listener], active)
        if (stale) failed()
      } catch {
        failed()
      }
    }
    return () => {
      if (!listeners.delete(listener) || listeners.size) return
      stop?.()
      stop = undefined
      active = undefined
      stale = false
    }
  }
  return subscribe
}
