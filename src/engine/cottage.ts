import {
  read,
  stage,
  resourceFeed,
  ResourceMissing,
  type CacheStore,
  type Staging,
  type ResourceChange,
} from '../app/sceneResources.js'
import {
  catalog,
  catalogLimit,
  preview,
  purpose,
  type Catalog,
} from '@myaiworld/assets/schemas/cottage.mjs'
import { collection, indexLimit } from '@myaiworld/assets/schemas/collection.mjs'
import { loadCollection } from '../app/sceneCollection.js'
import type { Blueprint } from '@myaiworld/game-core'

const key = purpose + '/catalog-1/tiers-1'
const encode = (text: string) => new TextEncoder().encode(text)

function compatible(next: Catalog, previous?: Catalog) {
  if (
    previous &&
    (next.revision < previous.revision ||
      (next.revision === previous.revision &&
        (next.sha256 !== previous.sha256 || next.length !== previous.length)))
  )
    throw Error('Stale or conflicting revision')
}

export async function loadCottage<T>(
  signal: AbortSignal,
  store: CacheStore,
  apply: (plan: Blueprint, record: Catalog) => T,
  beforeCommit?: () => Promise<void>,
  active?: Village,
) {
  const current = async () => catalog(await read('cottage.json', catalogLimit, signal))
  const next = await current()
  function checkpoint() {
    const saved = store.getItem(key)
    if (saved !== null) compatible(next, catalog(encode(saved)))
  }
  checkpoint()
  const directory = JSON.stringify(next)
  if (active?.directory === directory && store.getItem(key) === directory) {
    signal.throwIfAborted()
    return apply(active.plans[0]!, next)
  }
  const contentKey = key + '/body'
  const { content, values } = await stage([next], preview, () => store.getItem(contentKey), signal)
  const confirmed = await current()
  compatible(next, confirmed)
  compatible(confirmed, next)
  await beforeCommit?.()
  signal.throwIfAborted()
  checkpoint()
  if (directory !== store.getItem(key)) store.setItem(key, directory)
  store.setItem(contentKey, new TextDecoder().decode(content.get(next.sha256)!))
  return apply(values.get(next.sha256)!, next)
}

const groupKey = purpose + '/catalog-2/tiers-1'

interface Village {
  directory: string
  plans: readonly Blueprint[]
  revision: number
  identity: string
  format: string
}

export async function loadVillage(
  signal: AbortSignal,
  store: CacheStore,
  active?: Village,
  pending?: Staging,
): Promise<Village> {
  const current = async () => collection(await read('index.json', indexLimit, signal))
  const optional = async () => {
    try {
      return await current()
    } catch (error) {
      if (
        !(error instanceof ResourceMissing) ||
        active?.format === 'catalog/2' ||
        store.getItem(groupKey) !== null
      )
        throw error
      return undefined
    }
  }
  const next = await optional()
  signal.throwIfAborted()
  if (!next) {
    return loadCottage(
      signal,
      store,
      (plan, record) => {
        return {
          directory: JSON.stringify(record),
          plans: [plan],
          revision: record.revision,
          identity: record.sha256,
          format: record.format,
        }
      },
      async () => {
        if (await optional()) throw Error('Resource index changed')
      },
      active,
    )
  }
  const directory = JSON.stringify(next)
  // No new activation or cache restore on an unchanged, already rendered revision.
  if (active?.directory === directory && store.getItem(groupKey) === directory) return active
  const result = await loadCollection(signal, store, groupKey, next, current, {
    accepts: () => true,
    decode: preview,
    pending,
    legacy: store.getItem(key + '/body'),
  })
  signal.throwIfAborted()
  return {
    directory,
    plans: result,
    revision: next.revision,
    identity: next.entries.map((e) => e.sha256).join(','),
    format: next.format,
  }
}

const subscribe = resourceFeed<Village>(key, (signal, active, pending) =>
  loadVillage(signal, localStorage, active, pending),
)

export function watchCottage(
  prepare: (plans: readonly Blueprint[]) => ResourceChange,
  canvas: HTMLCanvasElement,
) {
  let digest = ''
  canvas.dataset.cottage = 'builtin'
  const stop = subscribe(
    ({ plans, identity }) => (digest !== identity ? prepare(plans) : undefined),
    () => {
      canvas.dataset.cottage = digest ? 'stale' : 'builtin-fallback'
    },
    ({ revision, identity, format }) => {
      digest = identity
      canvas.dataset.cottageFormat = format
      canvas.dataset.cottage = 'verified-' + revision
      canvas.dataset.cottageDigest = digest
    },
  )
  return () => {
    stop()
    delete canvas.dataset.cottage
    delete canvas.dataset.cottageDigest
    delete canvas.dataset.cottageFormat
  }
}
