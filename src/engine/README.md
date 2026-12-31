# Babylon.js scene adapters

The engine implements primitives, meshes, materials, animation, picking, selection, walking and resource lifetimes. [System artwork](https://github.com/BuildAIWorld/assets/blob/main/system/README.md) supplies characters, trees, ore, buildings, scene composition and effects. Render only supplied world data. Terrain rules, resource allocation and pathfinding belong in the game logic, with authoritative checks in contracts.

## Home map

[cottage.ts](cottage.ts) checks [official cottages](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md) on mount, focus, reconnection and every 30 seconds in the foreground. Web Locks serialize same-origin updates with a five-second timeout. localStorage retains revision floors for both formats and the legacy item. Without a secure context, locks or revision storage, use built-in art. Clearing site data erases revision history.

The [group loader](../app/sceneCollection.ts) prefers `index.json`. Try `cottage.json` only on a first 404 before adopting the newer format. An unchanged displayed collection needs one check. On activation revalidate cached bytes by digest and recheck the catalog before switching. Cycle through models in catalog order. Reordering changes placement. A damaged item leaves the current display intact. This cache handles small JSON only.

[world.ts](world.ts) replaces all cottage meshes as a batch, updating picking and shadows while preserving terrain, camera and engine. Unmount cancels requests, timers and listeners. Canvas `data-cottage` reports `builtin`, `verified-<revision>`, `builtin-fallback` or `stale`. The last state retains the current version on check failure. `data-cottage-format` reports the catalog format and `data-cottage-digest` lists digests in placement order. These local diagnostics cannot prove chain authorization.

## Plot views

Mount and release [tree subscriptions](../app/sceneTrees.ts) with each scene. [watchScene](../app/sceneTrees.ts) coordinates inventory and environment changes. `Landscape.mountains` enables [mountains](https://github.com/BuildAIWorld/assets/blob/main/system/terrain/README.md#mountains-on-revealed-plots) independently.

- [parcelScene.ts](parcelScene.ts) keeps invisible harvest hulls for both resources. Each retains the original slot and moves vertically with the surface. Draw trees separately for fading and batch visible ore with the ground. A closer ridge occludes a harvest hit. The selection ring and feet sample the same relief as the camera.
- [scenery.ts](scenery.ts) intersects rays with ground and clipped water triangles, with legacy relief and flat picking for parcels without a survey. Tree motion uses the original metre coordinates. Reduced motion disables dynamic wind and freezes the water clock.
- [survey.ts](survey.ts) builds one Assets surveyedSurface per window and appearance. Ground vertices, normals, cover, ore, trees and hit heights share the SDK data. Use sea level as the vertical origin. Local X and Z range from −8 to 8 metres. The water mesh follows the cached ground as a child. Its current buffer, original coordinates modulo 64, local wake and continuous scene time feed currentShader. [parcelStream.ts](parcelStream.ts) releases both meshes together. Use sampled depth for wading and swimming. Full ice supports walking on the water surface.
- `atlasRelief.ts` clears old previews and redraws the selected plot by group.
- `island.ts` switches ground and resources together using the latest public inventory and original height table. Mountain-only updates retain inventory meshes.
- `expedition.ts` rebuilds batches from public inventory using plot coordinates and elevation from before layout changes.

Each scene retains its camera, map selection and world state. Cottage and tree views prepare candidate meshes synchronously while retaining the old meshes. `geometry.ts` removes incomplete uploads. On failure, discard candidates, restore the previous surface, harvest height and colors, and keep the preview cache. Ground and canopy changes share this rollback. Release old meshes only after success. Later frames and device context loss are outside synchronous rollback.

[Parent guide](../README.md) · [Contributor instructions](../../AGENTS.md)

In pages mode world.ts renders the built-in village without subscribing to world node updates.

The world camera switches between the atlas and a rotatable globe, preserving planar zoom and offset. [worldControls.ts](worldControls.ts) handles wheel, drag and pinch. The [official adapters](official/README.md) draw the globe and local weather. The walk camera keeps the plot identity and harvest targets independent of atmosphere changes.

[neighbors.ts](neighbors.ts) renders public models on nearby plots and projects name or speech labels into the parcel view. It prioritizes the focused plot and caps extra figures at eight on narrow or low-core devices and twenty elsewhere. Background residents stay within their plot. Their root, feet and labels use the same local surface as the player. Reduced motion freezes their idle walk. The view releases labels and meshes when residents leave.

With navigation attached, [world.ts](world.ts) starts on the globe. Layout reads the horizon diameter in CSS pixels. The canvas mask expands as the camera approaches the planar map, keeping the sky outside the moving sphere stationary. Horizontal motion follows the anchor latitudes, vertical motion offsets the view, and pointer capture interrupts inertial motion or an arrow transition. A closed or absent focus blocks every transition to the planar map. The renderer reports focus changes through WorldNavigation.changed without driving React on every frame.

[parcelScene](parcelScene.ts) uses the walking camera throughout birth. With motion enabled, the existing arrivalLight mesh follows the walker, contracts and fades over 2.4 seconds while the character appears. Reduced motion skips the mesh and wave. Use the [browser fixture](../../test/README.md) to check the camera and light in daylight and, when weather support is available, at night.

[parcelLayout](parcelLayout.ts) checks shared edges in the revealed window. [parcelScene](parcelScene.ts) shifts local coordinates on crossing, including the tap target. The focused plot owns resource picking and resource collisions. [rockContact.ts](rockContact.ts) caches projected near-detail faces per surveyed mountain tile, including adjacent tiles before a crossing. Faces rising more than 18 cm above the slope block a 38 cm walker radius. Entry searches locally if the center is blocked. Movement slides along a clear axis and the follow camera samples rock heights. This is a visual constraint on surveyed mountain plots, independent of inventory and chain travel. [parcelStream](parcelStream.ts) builds at most one adjacent plot per render tick in a five by five window, prioritizing nearby terrain and the current heading. It translates retained meshes, batches outer trees and retires distant meshes. The queue is replaced on new snapshots and renderer updates. A failed build keeps the previous mesh and signals a local retry. Check the window and rollback with the [parcel tests](../../test/parcel.test.ts).

Both parcel cameras share movement, resource picking and input locks. Survey taps walk inside the current plot or visit a neighbor directly. Over surveyed terrain the camera follows the sampled height and clears intervening terrain. The walker and both targets share the same origin shift on every crossing. Legacy survey views retain the fixed height. Verify both views with the [walk fixture](../../test/README.md#movement-and-terrain).

Switching views replaces the focused surface and toggles the title boundary. On surveyed terrain the overlay follows the ground or water and omits joined edges. The legacy path passes visibility to the fifth argument of the Assets landscape renderer. Use the [locked npm installation](../../README.md#local-setup).

[Atlas relief](atlasRelief.ts) caches the district by local position, terrain, resources and tenure. A separate locator rotates above the origin. Reduced motion uses a static pose. Disposal cancels the render frame and releases the scene. Check by dragging the preview in [the atlas fixture](../../test/README.md#atlas).

[Atlas actor](atlasActor.ts) renders one explorer on a transparent 160 × 160 canvas. The orthographic camera positions the feet at 78% of the canvas height. Pass heading and stride phase to show, omit the heading to settle into atlasRest, and call hide while offscreen. Check with the [actor fixture](../../test/README.md#atlas-actor).

[portrait.ts](portrait.ts) measures the posed head in the selection sheet and scales down tall designs within their cells while preserving the foot baseline.

### Articulated motion

[character.ts](character.ts) attaches meshes supplied by the optional resident rig to a Babylon parent. The optional seam callback binds matching end rings to the half rotation of the joint, updating the two position buffers only when the bend changes. The installed SDK uses the articulated rig. The four-part fallback remains available for older hosts. [locomotion.ts](locomotion.ts) advances gait from the horizontal distance after collision resolution, before a parcel rebase. Call speed once per update before resolving collisions. The 230 ms transition between 2 and 4.2 m/s also drives the stride and arm swing. Movement blends in over 160 ms and settles over 200 ms. Space starts one world-height arc outside interactive controls. The shadow follows the underlying surface. A revealed shoreline blends wading into swimming and the optional wake uniform uses original world coordinates. Full ice disables immersion. Water depth is visual and has no influence on travel. Check [the fixture](../../test/README.md#movement-and-terrain) with both camera modes and reduced motion.
