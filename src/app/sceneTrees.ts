import { builtInTree, type Landscape } from '@myaiworld/assets/models.js'
import { watchLandscape, watchMountains, watchWater } from './sceneLandscape.js'
import { sceneEnvironment, observeEnvironment } from './sceneEnvironment.js'
export { setTreeEnvironment, setSceneEnvironment } from './sceneEnvironment.js'
import {
  seasonalCollection,
  modelCollection,
  treeCollection,
  indexLimit,
} from '@myaiworld/assets/schemas/collection.mjs'
import {
  treeId,
  treePurpose,
  treeCapability,
  treeStyle,
  modelCapability,
  treeModel,
  seasonalCapability,
  seasonalTree,
  type TreeModel,
  type SeasonalTree,
  type TreeAppearance,
} from '@myaiworld/assets/schemas/trees.mjs'
import { loadCollection } from './sceneCollection.js'
import {
  applyChanges,
  read,
  resourceFeed,
  ResourceMissing,
  type CacheStore,
  type ResourceChange,
  type Staging,
} from './sceneResources.js'

const key = treePurpose + '/catalog-2/' + treeCapability
const catalogs = [
  { name: 'tree-models-v2.json', capability: seasonalCapability, parse: seasonalCollection },
  { name: 'tree-models.json', capability: modelCapability, parse: modelCollection },
  { name: 'trees.json', capability: treeCapability, parse: treeCollection },
]

interface Trees {
  directory: string
  digest: string
  revision: number
  capability: string
  style: TreeAppearance
}

export async function loadTrees(
  signal: AbortSignal,
  store: CacheStore,
  active?: Trees,
  pending?: Staging,
): Promise<Trees> {
  async function current() {
    for (const { name, capability, parse } of catalogs) {
      signal.throwIfAborted()
      try {
        return parse(await read(name, indexLimit, signal))
      } catch (error) {
        if (
          !(error instanceof ResourceMissing) ||
          active?.capability === capability ||
          store.getItem(treePurpose + '/catalog-2/' + capability) !== null
        )
          throw error
      }
    }
    throw new ResourceMissing('trees.json')
  }
  const index = await current()
  signal.throwIfAborted()
  const { capability, revision } = index
  const cacheKey = treePurpose + '/catalog-2/' + capability
  const directory = JSON.stringify(index)
  if (active?.directory === directory && store.getItem(cacheKey) === directory) return active
  if (capability === treeCapability) {
    const styles = await loadCollection(signal, store, cacheKey, index, current, {
      accepts: (entry) => entry.id === treeId,
      decode: treeStyle,
      pending,
    })
    return { directory, capability, revision, digest: index.entries[0]!.sha256, style: styles[0]! }
  }
  const values = await loadCollection<TreeModel | SeasonalTree>(
    signal,
    store,
    cacheKey,
    index,
    current,
    {
      accepts: () => true,
      decode: capability === seasonalCapability ? seasonalTree : treeModel,
      pending,
    },
  )
  const digest = index.entries
    .map((e) => e.id + '=' + e.sha256)
    .sort()
    .join(',')
  const style = { models: index.entries.map(({ id }, i) => ({ id, model: values[i]! })) }
  return { directory, digest, revision, capability, style }
}

const subscribe = resourceFeed<Trees>(key, (signal, active, pending) =>
  loadTrees(signal, localStorage, active, pending),
)

export function watchTrees(
  canvas: HTMLCanvasElement,
  prepare: (style: TreeAppearance) => ResourceChange,
) {
  return watchScene(canvas, prepare, false)
}

// Each view keeps its last committed styles. A failed candidate cannot leak into a later update.
export function watchScene(
  canvas: HTMLCanvasElement,
  prepare: (style: TreeAppearance, land?: Landscape) => ResourceChange,
  includeLand = true,
) {
  let trees: TreeAppearance = builtInTree
  let land: Landscape | undefined
  let treeDigest = ''
  function swap(style: TreeAppearance, next?: Landscape) {
    const change = prepare(style, next)
    return {
      commit: () => change.commit(),
      rollback: () => change.rollback(),
      release() {
        trees = style
        land = next
        change.release()
      },
    }
  }
  // A public snapshot may arrive before the scene or before any catalog.
  // Built-in water and terrain consume it even while offline.
  const current = sceneEnvironment()
  if (includeLand && current.size)
    applyChanges([current], (environment) => swap(trees, { environment }))
  const unobserve = observeEnvironment((environment, canopy, ground) => {
    const seasonal = canopy && 'models' in trees && trees.environment
    if (!seasonal && !(ground && includeLand)) return
    return swap(
      seasonal ? { ...trees, environment } : trees,
      ground && includeLand ? { ...land, environment } : land,
    )
  })
  canvas.dataset.trees = 'builtin'
  const stop = subscribe(
    (next) => {
      if (next.digest === treeDigest) return
      const seasonal = next.capability === seasonalCapability && 'models' in next.style
      return swap(seasonal ? { ...next.style, environment: sceneEnvironment() } : next.style, land)
    },
    () => {
      canvas.dataset.trees = treeDigest ? 'stale' : 'builtin-fallback'
    },
    (next) => {
      treeDigest = next.digest
      canvas.dataset.trees =
        (next.capability === seasonalCapability
          ? 'seasonal-'
          : 'models' in next.style
            ? 'models-'
            : 'verified-') + next.revision
    },
  )
  // Merge only the validated fields of the updated group, retaining other active catalogs.
  const update = (style: Landscape) =>
    swap(trees, { ...land, ...style, environment: sceneEnvironment() })
  const stopLand = includeLand ? watchLandscape(canvas, update) : undefined
  const stopWater = includeLand ? watchWater(canvas, update) : undefined
  const stopMountains = includeLand ? watchMountains(canvas, update) : undefined
  return () => {
    stop()
    stopLand?.()
    stopMountains?.()
    stopWater?.()
    unobserve()
    delete canvas.dataset.trees
  }
}
