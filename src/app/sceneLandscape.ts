import {
  landscapeCollection,
  waterCollection,
  type WaterCollection,
  mountainCollection,
  type LandscapeCollection,
  type MountainCollection,
  type Entry,
  indexLimit,
} from '@myaiworld/assets/schemas/collection.mjs'
import {
  landscapePurpose,
  landscapeCapability,
  landscapePart,
  type Ground,
  type Rock,
  waterPurpose,
  waterCapability,
  waterModel,
  mountainPurpose,
  mountainCapability,
  mountainModel,
} from '@myaiworld/assets/schemas/landscape.mjs'
import type { Landscape } from '@myaiworld/assets/models.js'
import { loadCollection } from './sceneCollection.js'
import {
  read,
  resourceFeed,
  type CacheStore,
  type Staging,
  type ResourceChange,
} from './sceneResources.js'

interface Group {
  directory: string
  digest: string
  revision: number
  style: Landscape
}

function terrainGroup<T>(
  name: 'landscape' | 'mountains' | 'water',
  key: string,
  parse: (bytes: Uint8Array) => LandscapeCollection | MountainCollection | WaterCollection,
  decode: (bytes: Uint8Array, id: string) => T,
  assemble: (entries: Entry[], parts: T[]) => Landscape,
) {
  async function load(
    signal: AbortSignal,
    store: CacheStore,
    active?: Group,
    pending?: Staging,
  ): Promise<Group> {
    const current = async () => parse(await read(name + '.json', indexLimit, signal))
    const index = await current()
    signal.throwIfAborted()
    const directory = JSON.stringify(index)
    if (active?.directory === directory && store.getItem(key) === directory) return active
    const parts = await loadCollection<T>(signal, store, key, index, current, {
      accepts: () => true,
      decode: (bytes, entry) => decode(bytes, entry.id),
      pending,
    })
    const digest = index.entries
      .map((e) => e.id + '=' + e.sha256)
      .sort()
      .join(',')
    return { directory, digest, revision: index.revision, style: assemble(index.entries, parts) }
  }
  const subscribe = resourceFeed<Group>(key, (signal, active, pending) =>
    load(signal, localStorage, active, pending),
  )
  function watch(canvas: HTMLCanvasElement, prepare: (style: Landscape) => ResourceChange) {
    let digest = ''
    canvas.dataset[name] = 'builtin'
    const stop = subscribe(
      (next) => (next.digest === digest ? undefined : prepare(next.style)),
      () => {
        canvas.dataset[name] = digest ? 'stale' : 'builtin-fallback'
      },
      (next) => {
        digest = next.digest
        canvas.dataset[name] = 'verified-' + next.revision
      },
    )
    return () => {
      stop()
      delete canvas.dataset[name]
    }
  }
  return { load, watch }
}

export const { load: loadLandscape, watch: watchLandscape } = terrainGroup(
  'landscape',
  landscapePurpose + '/catalog-2/' + landscapeCapability,
  landscapeCollection,
  landscapePart,
  (entries, parts) => {
    const rocks: { id: string; model: Rock }[] = []
    let ground: Ground | undefined
    for (const [i, model] of parts.entries()) {
      if (model.kind === 'ground') ground = model
      else rocks.push({ id: entries[i]!.id, model })
    }
    if (!ground) throw Error('Missing ground')
    return { ground, rocks }
  },
)
export const { load: loadMountains, watch: watchMountains } = terrainGroup(
  'mountains',
  mountainPurpose + '/catalog-2/' + mountainCapability,
  mountainCollection,
  mountainModel,
  (entries, parts) => ({ mountains: entries.map(({ id }, i) => ({ id, model: parts[i]! })) }),
)

export const { load: loadWater, watch: watchWater } = terrainGroup(
  'water',
  waterPurpose + '/catalog-2/' + waterCapability,
  waterCollection,
  waterModel,
  (entries, parts) => ({ water: new Map(entries.map(({ id }, i) => [id, parts[i]!])) }),
)
