# World entry and map

The account display helpers in copy.ts delegate Vara conversion and shortening to @myaiworld/vara/game. Offline labels retain their existing abbreviation. Use these helpers only for account fields.

Show continents, networks, country markers and navigation. Route chain queries through adapters. Displaying a map never submits a transaction.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

WorldMap resolves network icons under the configured Vite base. The caller handles Vara selection, including the notice in the static map preview.

[WorldMap](WorldMap.tsx) includes the compass and globe toggle. Drag the sphere to rotate, zoom in to restore the previous planar camera, or use the compass to recenter. The full client loads [homeSky.ts](homeSky.ts) on demand. [sky.ts](sky.ts) samples the central clock and four public weather points at one finalized hash. An unavailable service leaves the illustration usable. Pages never starts this reader.

Only direct mode opens `createGameClient` as a guest to sample the home sky. The SDK resolves the same deployment used for player snapshots. The continent uses the SDK finalized-head subscription instead of the World Node status request. The separate public Pages entry stays offline.

The initial globe uses the original network SVGs. Arrows cycle through configured anchors. Only Vara permits zooming into the planar map. The clock shows the focused local time beside the finalized Gear height. Candidate regions preview the same snapshot with a longitude offset and hemisphere-specific seasons, without claiming a block height. Missing data uses a dash. On narrow phones [atlas.css](atlas.css) keeps the 46 px globe compass 24 px above the selector using the shared footer height. Test both the live client and offline Pages build, including narrow screens and each locale.

The globe starts with a CSS horizon and a stable header, clock and selection row. WorldMap keeps the language selector active while loading. The first globe draw starts one 700 ms rise, interruptible by pointer, wheel or keyboard. Reduced motion skips the rise. A failed module or shader leaves a reload action. To verify, delay the world chunk separately from the sky reader, then check the first draw, late values and planar return. The hidden horizon remains measurable after the transition.

[Shared controls](../../ui/README.md#shared-controls) — The primary Button starts the map transition immediately. The departing controls become inert while fading out. Map navigation appears separately to avoid overlap on phones.

[Atlas](Atlas.tsx) labels the [shared MapToolbar](../../ui/README.md#shared-components) in the selected language. Keep camera commands and compass interaction in the map. Check narrow layouts with both the public preview tag and the game header.

The game SDK supplies finality and sky data for direct play. Pages stays offline.
