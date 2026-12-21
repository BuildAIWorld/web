import {
  collection,
  treeCollection,
  modelCollection,
  seasonalCollection,
  waterCollection,
  type WaterCollection,
  mountainCollection,
  type MountainCollection,
  landscapeCollection,
  type LandscapeCollection,
  type SeasonalCollection,
  type ModelCollection,
  type TreeCollection,
  indexLimit,
  maxEntries,
  type Collection,
  type Entry,
} from '@myaiworld/assets/schemas/collection.mjs'
import { publicBodies, type BodyCache } from './sceneResourceCache.js'
import { stage, type CacheStore, type Staging } from './sceneResources.js'

type Catalog =
  | Collection
  | TreeCollection
  | ModelCollection
  | SeasonalCollection
  | LandscapeCollection
  | WaterCollection
  | MountainCollection

// Only the current group is retained. Cache bytes never authorize a revision.
function bodies(text: string | null): Record<string, string> {
  if (!text || text.length > maxEntries * (4096 * 2 + 80)) return {}
  try {
    const data = JSON.parse(text)
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

export async function loadCollection<T>(
  signal: AbortSignal,
  store: CacheStore,
  key: string,
  next: Catalog,
  current: () => Promise<Catalog>,
  view: {
    accepts: (entry: Entry) => boolean
    decode: (bytes: Uint8Array, entry: Entry) => T
    legacy?: string | null
    pending?: Staging
  },
  cache: BodyCache = publicBodies,
) {
  const identity = JSON.stringify(next)
  function checkpoint() {
    const saved = store.getItem(key)
    if (saved === null) return
    if (saved.length > indexLimit) throw Error('Invalid local index')
    const parse = {
      'tiers/1': collection,
      'tree-palette/1': treeCollection,
      'tree-model/1': modelCollection,
      'tree-model/2': seasonalCollection,
      'landscape/1': landscapeCollection,
      'mountain/1': mountainCollection,
      'water/1': waterCollection,
    }[next.capability]
    const previous = parse(new TextEncoder().encode(saved))
    if (
      previous.revision > next.revision ||
      (previous.revision === next.revision && JSON.stringify(previous) !== identity)
    )
      throw Error('Stale or conflicting index')
  }
  checkpoint()
  const contentKey = key + '/bodies'
  const saved = store.getItem(contentKey)
  const old = bodies(saved)
  const entries = next.entries.filter(view.accepts)
  if (!entries.length) throw Error('No compatible resources')
  const persisted = await cache.get(key, signal).catch(() => undefined)
  const { content, values } = await stage(
    entries,
    view.decode,
    (digest) => {
      const body = old[digest]
      return persisted?.get(digest) ?? (typeof body === 'string' ? body : view.legacy)
    },
    signal,
    view.pending,
  )
  // A superseded candidate must never evict the current group's bytes.
  signal.throwIfAborted()
  if (JSON.stringify(await current()) !== identity) throw Error('Resource index changed')
  signal.throwIfAborted()
  checkpoint()
  const hit =
    persisted &&
    persisted.size === content.size &&
    [...content].every(([hash, bytes]) => persisted.get(hash) === bytes)
  const stored =
    hit ||
    (await cache.put(key, content, signal).then(
      () => true,
      () => false,
    ))
  signal.throwIfAborted()
  checkpoint()
  if (stored) {
    if (saved !== null) store.removeItem?.(contentKey)
  } else {
    // Restricted JSON only. Browsers without IndexedDB keep the bounded v2 fallback.
    const encoded = JSON.stringify(
      Object.fromEntries(
        [...content].map(([digest, bytes]) => [digest, new TextDecoder().decode(bytes)]),
      ),
    )
    if (encoded !== saved) store.setItem(contentKey, encoded)
  }
  if (identity !== store.getItem(key)) store.setItem(key, identity)
  return entries.map((entry) => values.get(entry.sha256)!)
}
