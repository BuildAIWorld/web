# Application coordination

This layer owns routing, scene lifetimes, network selection and data flow between features. It delegates rendering to the engine and computation to shared packages.

[sceneParcel.ts](sceneParcel.ts) passes optional SurveyWindow records from [the visit reader](../features/genesis/visitSurface.ts) to [the terrain adapter](../engine/survey.ts). The rendered window and the disjoint upstream ring share one finalized view. Only rendered parcels participate in movement and picking. Inventory, joined titles and model slots remain separate from terrain.

<a id="场景公共资源"></a>

## Shared scene resources

[sceneResources.ts](sceneResources.ts) bounds reads, checks digests, stages groups and schedules refreshes for restricted JSON. `stage` takes validated descriptors and decoders and returns all bytes and decoded values for the round. Callers check purpose and revision, commit caches and switch scenes.

Deduplicate in catalog order. At most four tasks per group share one deadline. One failure cancels the remaining requests. A subscription stages only verified public bytes. On retry retain only required digests and revalidate them before reuse. Never share staging across purposes or retain it after the final unsubscribe.

[sceneResourceCache.ts](sceneResourceCache.ts) stores one digest-to-bytes map per purpose in the `myaiworld-public-resources` IndexedDB database. A single transaction replaces the group. Cached bytes cannot authorize a revision. Revalidate legacy localStorage groups and clear them only after a successful asynchronous write and recheck. A bounded JSON fallback remains available without IndexedDB. Clearing site data also removes revision history.

[sceneCollection.ts](sceneCollection.ts) enforces the minimum accepted revision, rejects conflicting content at the same revision and rechecks the catalog before activation. Check the catalog and revision before writing to IndexedDB, then recheck cancellation and the revision floor.

## Subscriptions and activation

Consumers of one purpose share a `resourceFeed`. The host selects entries with `accepts` and decodes them with `decode`. The last unsubscribe cancels requests, removes listeners and releases references.

[sceneTrees.ts](sceneTrees.ts) tries `tree-models-v2.json`, `tree-models.json` and `trees.json` in order. Fall back only on an explicit 404 before adopting the higher capability. Store revisions and bytes separately. Check on initial load, focus, reconnection and every 30 seconds in the foreground, with a five-second timeout. Identical species IDs, digests and environments do not trigger another draw.

Canvas `data-trees` reports `builtin`, `seasonal-<revision>`, `models-<revision>`, legacy `verified-<revision>`, `builtin-fallback` or `stale`. Keep the current view on refresh failure, or use the built-in style if no version is available. This layer depends on neither Babylon.js nor UI code.

Within one synchronous call, `resourceFeed` collects a `ResourceChange` from each view, then calls each `commit`. On failure, call `rollback` in reverse order. Only after success may views `release` old resources and update display markers. `replacement` wraps old and new values, display callbacks and disposal. A verified revision can be retried after display failure. A new subscriber may share an active in-memory version marked `stale` after revalidation fails. Once everyone leaves, revalidate before reuse.

## Environment snapshots

[useGame](useGame.ts) exposes `setSceneEnvironment` and its alias `setTreeEnvironment`. Supply a complete list of revealed Vara plots using original `x` and `z` coordinates. Optional fields are:

| Fields | Values |
| --- | --- |
| `season` | `spring`, `summer`, `autumn`, `winter` |
| `surface` | `grass`, `soil`, `sand` |
| `canopySnow`, `wet`, `groundSnow`, `slopeSnow` | Independent booleans |
| `waterStyle` | Stable [water catalog](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#water-ice-and-snow) ID, falling back to `default` |
| `waterIce`, `iceSnow` | Integers from 0 to 10000, default 0. Ice snow is hidden below 1000 ice. |

Missing fields use base visuals. An empty list removes all overrides. Duplicate coordinates, invalid types and unknown enum values are rejected. Supply only these fields. No system clock or live weather service supplies them.

[sceneEnvironment.ts](sceneEnvironment.ts) copies the fields, skips duplicate snapshots and updates all subscribers synchronously through [applyChanges](sceneResources.ts). Failure restores the prior snapshot. Updates require no downloads, revision changes or clearing of stale markers. The last unmount discards the snapshot.

[sceneLandscape.ts](sceneLandscape.ts) loads `landscape.json`, `mountains.json` and `water.json` through `terrainGroup`. Each has a decoder, revision floor and digest cache. Reuse checks the category. Reordering alone advances the revision without redrawing. [watchScene](sceneTrees.ts) combines trees, ground and ore, mountains and water with the current environment. Built-in terrain and water receive the current snapshot on mount and subsequent changes even when no catalog has loaded. Tree-only subscribers still wait for a compatible tree model. Missing catalogs affect only their own groups. All views switch together. Changing canopy alone leaves the ground intact.

[Parent guide](../README.md) · [Contributor instructions](../../AGENTS.md)

`WorldNavigation` carries the seasonal sky, orientation and view commands. The home view provides diameter(), firstFrame() and failed() for sizing, first draw and shader errors. These signals are independent of the climate request. Parcel controls receive a public weather snapshot or undefined for the default lighting. Environment validation also checks the independent frost flag. No control receives wallet or chain clients.

[direct.ts](direct.ts) selects the direct build and parses its fragment routes. In that mode [network.ts](network.ts) disables server reads and presence. [sceneResources.ts](sceneResources.ts) resolves public catalogs and digest bodies relative to the static entry with the same size, type and digest checks. [sceneParcel.ts](sceneParcel.ts) passes public figures to the renderer without any wallet data.

[sceneGlobe.ts](sceneGlobe.ts) shares the illustrated anchors, focus comparison and display-only clock projection between the globe and its controls. Angles in the catalog are degrees relative to Vara's 90° E meridian. The renderer receives radians. Only the Vara sample carries its Gear height through [scene.ts](scene.ts). Adding a coast also requires the matching asset, Region type, planar projection, translations and network icon.

[sceneParcel](sceneParcel.ts) accepts an array or a coordinate index of revealed plots. The radius is in plots and defaults to one. The walk scene uses two. The mount callback reports the first ready frame and neighbor build failures separately. Refresh the same scene with the new origin after a crossing.

[sceneTerrain.ts](sceneTerrain.ts) loads the [atlas actor](../engine/atlasActor.ts) on demand. The caller owns the canvas and disposes the returned AtlasActor on identity changes and unmount.
