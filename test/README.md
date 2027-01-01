# Browser client tests

[Map guide tests](mapGuide.test.ts) cover rapid clicks, exclusion across delayed responses, manual overrides, errors and retries. [The DEV read](verify-dev.mjs) checks two distinct globally suggested plots and their terrain.

Use the [exploration recovery fixture](ui.html?demo&recovery=fail#atlas) to pick a frontier plot and request a quote. The first refresh fails. Retry the read, then request a new quote. The body data-survey attribute counts quotes, refreshes and simulated submissions in order. Expect 1/1/0, 1/2/0 and 2/2/0. Use recovery=ready for one successful refresh, quota for a reduction to four plots, route for a route error, session for expiry and sign for a simulated signature cancellation. Use recovery=switch with or without slow to change residents during a request. Run the atlasData and travel tests for coalescing, stale reads and target validity.

Open [the partial resident map](ui.html?partial#atlas) on Vite. It starts at (-1, 82) with 30 of 141 revealed plots loaded and nine origins. Zoom out rapidly off center after reload. Without another snapshot the view should spring back to nine separated markers. At 1421×791 the 512 m scale settles near 80.46 CSS pixels. Repeat with the zoom button and a narrow viewport.

Run `node --import tsx --test test/atlasData.test.ts` for cross-sector outlines, holes, corridors, unread edges and origin ring clearance. On [the survey map](ui.html?survey#atlas), switch from waiting to partial and complete disclosure. Check the outline follows newly visible plots, ownership symbols remain visible and the exploration controls move to the next shared edges. The fixture uses the SDK address codec and simulated coverage. On the direct preview select origin 05 at 320×568 and 390×844 and check the upper-right plot, preview and toolbar independently.

[Atlas tests](atlasData.test.ts) exercise one and nine origins, signed region seams, viewport framing, reduced motion, expanding bounds, partial coverage and stale responses during progressive reads. On the direct preview check the nine origin hit targets, zoom out with the mouse wheel or two fingers, release a drag, and return from a parcel. Check the dock coordinates and code before and after the visit.

[Viewport tests](viewport.test.ts) check loaded bounds, shared-edge expansion beyond the initial map, global capacity, route rejection and SDK address lookup with key zero. Run `npm run check`.

[Direct tests](direct.test.ts) render synthetic SS58 and Hex wallet aliases and check that the same bytes in a proof field stay unchanged.

The [browser suite](ui.html) runs the transfer walkthrough in all five locales and checks the inline keyboard cue, focused and busy button decorations and forced-color focus. Keep the selection fixture’s revealed count explicit and derive the shared birthplace ID with worldId from its displayed coordinates.

## Resident wallet

In [the resident fixture](ui.html?owned#resident), the active wallet starts with A and the birth signer starts with B. Check the two full copy values independently, toggle the proof without hiding the certificate, then verify the birthplace action navigates to the original plot.

Open the profile from the resident summary and expand the proof list. Check that the long resident ID wraps beside its copy icon and that the location card shows plot 11356, block 50583, position version 4 and control version 1.

Open [a simulated resident](ui.html?owned#resident) to inspect the profile, settings and four-step transfer. The fixture accepts dummy addresses and simulates a pending receipt. [An incoming offer](ui.html?incoming#resident) exposes both review paths. No network signing is involved. Reload when switching between fixtures.

## Test commands

In [the owned corridor](ui.html?owned#walk), readings arrive 300 ms after each crossing. Return to the recorded location and run right through the owned plot and adjoining estate. Compare the card dimensions and resource row before and after each sample, including the collapsed card on mobile.

Run `npm test` here for view models, interactions and scene adapters. Shared rules and chain protocol tests live with their implementations. For targeted tests:

```sh
node --import tsx --test test/{resources,trees,cottage}.test.ts
node --import tsx --test test/{landscape,water,preview}.test.ts
```

- [Walking](parcel.test.ts) checks vertical and oblique taps, the two boot samples, a translated peak, grading, a finite ray and the cache key for revealed shorelines. [Water](water.test.ts) also covers a snapshot received before an offline scene mounts, later coverage and thaw without a catalog.
- [Asset boundaries](asset-boundaries.test.ts) check development-server access to system art, submissions, the world node and experiments. [Dependency boundaries](boundaries.test.ts) keep UI and engine imports separate.
- [Cottages](cottage.test.ts) cover formats, caching, version changes, disconnection and cancellation.
- [Groups](resources.test.ts) use two official cottages and isolated HTTP responses. They check duplicate hashes and IDs, incremental reuse, bad bytes, conflicting lengths, catalog precedence, ordering, deletion, malformed responses, same-version conflicts, late arrivals and downgrade prevention. Other cases cover one check for unchanged catalogs, per-view selection, legacy migration, repair, eviction, shared subscriptions and last-unsubscribe cancellation. Storage tests use memory doubles. Verify IndexedDB separately in a browser.
- Group regressions include failed preparation and activation, joining a stale feed, retry and exit, expired candidates retaining the previous group, damaged staging and cancellation of parallel requests.
- [Trees](trees.test.ts) use real palettes, geometry adapters, recorded 2D commands and isolated HTTP. Check types, layered outline limits, species changes and ordering, original and display coordinates, slots, hidden plots, depleted inventory, distant fallback, cache corruption, late updates, conflicts, digest reuse, group rejection and blocked downgrades. Sixteen distinct digests test concurrency, out-of-order completion and catalog delivery order.
- Seasonal cases check strict validation, compatibility precedence, all five views, leaf loss, evergreens, local snow and defaults. Multiple subscribers exercise request-free environment updates, rollback, stale state, duplicate snapshots and final cleanup.
- [Landscape](landscape.test.ts) checks ranges, roles, revisions, caches, environment precedence, rollback, four geometry outputs, 2D thresholds, hidden plots and depletion. Mountain cases cover catalog limits, decoding, isolation, digest reuse, snow lines and five views. Compare geometry and island heights before and after thaw against prepared plots, plains and water.
- [Water](water.test.ts) covers format, digest reuse, public snapshot validation, rollback, layered thaw in five views, land, unknown cells, neighboring water, ice thresholds, original heights and ownership.

<a id="独立预览"></a>

## Offline preview

Use the installed Assets SDK /node helpers for official sample paths and packer commands. Tests exercise the same package as the app.

From the common parent run `web/node_modules/.bin/tsx web/test/preview.ts "$stage" "$output"` with an existing official staging directory and a new HTML filename. Follow the [full example](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#preview-and-batch-updates) to prepare and install data.

[preview.ts](preview.ts) reads finished packs through official validators and uses the production structure interpreter and `Geometry`. [thumbnail.ts](thumbnail.ts) uses orthographic projection and per-pixel depth tests to render transparent 384 × 384 PNGs. Each item is centered. The HTML has no scripts or external dependencies.

Tree samples cover close, plot preview, distant and seasonal views. Terrain, mountains and water show declared seasons and overlays. Individual samples omit selection weights, game cameras, motion and actual hit areas.

[Preview tests](preview.test.ts) check eight catalogs, reproducible output, digest binding, revision preflight, shared items, corruption, links, size limits, purpose isolation and installation results.

[Parent guide](../README.md) · [Contributor instructions](../AGENTS.md)

[check-pages.mjs](check-pages.mjs) runs after the dedicated Pages build. It checks the base path, website link and absence of full client markers in the public output.

[Travel](travel.test.ts) checks the position source, ten ordered targets, revealed-only cost lookup, cache reuse and rejection of a disconnected target. Requires the travel-enabled SDK and Game Core distributions described in the [setup guide](../README.md).

[Climate](climate.test.ts) checks visibility, height matching, cancellation, local time, legacy deployments and water versus land coverage.

Climate tests include solar time, pinned cloud samples, mixed heights and water classes. Marker and world control tests cover mobile navigation clearance, sphere rotation and restoring the planar camera. Check Babylon effects and wallet confirmations separately in a local browser.

[direct.test.ts](direct.test.ts) checks static fragment routing, contiguous journey replay and identity, location, position revision and expiry checks for confirmed speech. Run `npm test` after installing the matching workspace builds.

The same tests hold a snapshot open across multiple heights, then verify catch-up, duplicate suppression, recovery after an error and disposal of both successful and failed reads on a view change.

[Climate](climate.test.ts) and [travel](travel.test.ts) use fixed block hashes for frame selection. The climate test checks that local conditions require the climate capability. Browser signing and RPC interruption checks run with the [local foundation build](../README.md#local-foundation-build).

[World controls](worldControls.test.ts) covers full rotation, interruption, reduced motion, closed-region gestures and map restoration. [Climate](climate.test.ts) also checks the overview height, sunrise, sunset, date rollover and seasonal inversion. Run both with npm test.

Run `node --import tsx --test test/ripple.test.ts` from the web root for [ripple](ripple.test.ts) geometry, duration, cancellation and fallback cases. Check native submission and focus in a browser.

## Shared UI

Open [the origin checks](ui.html#origins) on Vite. Five locales cover single, square, rectangular and incomplete grids. Test desktop, short desktop, narrow and compact landscape viewports. The 16-center case uses synthetic data.

Run `node --import tsx --test test/shared-ui.test.ts` from the web root for [markup, precision, actions and wallet choices](shared-ui.test.ts). For browser interaction run `npm run dev` and open [/test/ui.html](ui.html) on that server. Reload at 320×568, 390×844, 844×390 and 1280×800. The title shows the assertion count or first failure.

[ui.browser.tsx](ui.browser.tsx) renders five locales using synthetic accounts and a failing clipboard writer. It temporarily activates reduced-motion and high-contrast styles in the test page and restores them. It checks focus, backdrop behavior, form submission, map access, wallet options and feedback. ResidentTransfer receives a local quote and simulated timeout, rejection and confirmation results to check duplicate suppression and visible receipts. The page is a development fixture. It does not request a signature, test a real extension or ship as a game entry.

The wallet sheet check mounts ResidentPanel with a synthetic player and no network reader. It measures the header gap or bottom edge, samples the exit midpoint for unchanged content, background and height, and checks focus return, stale completions, long content and immediate dismissal with transitions disabled.

The same browser page checks wallet status icons and settled colors, the responsive label and privacy, static versus editable caret styles, the unframed close target and the first closed frame of a cleared network Sheet.

The browser checks also cover ocean panels, the selected origin in five languages, hit testing on both sides of the network and wallet join and resident action colors during the ripple. Open [/test/ui.html#resident](ui.html#resident) on the development server to keep the simulated profile open. Hover and hold the create button to check that the icon and label stay dark. This mode performs no account or character operations.

The same fixture mounts Wilderness with simulated network, session, map loading, offline and unavailable states in each locale. It renders the terrain view separately and checks the shared waiting indicator. It checks the initial announcement, reduced motion, button visibility, touch size and a single call to each retry callback. Use [/test/ui.html#offline](ui.html#offline) for a static Chinese preview without stopping a node. It shows the component on its fallback sky without the full app header. Reconnect callbacks in the fixture only count calls.

Open [/test/ui.html#arrival](ui.html#arrival) or, with local weather support, [the night scene](ui.html?night#arrival) on the development server. Reload to replay a simulated birth on the walking map. These views use LandVisit and the real parcel renderer with fixture data, without the app header, wallet or RPC. Check that the camera stays still, the light gathers, the record fades and a map click passes through. In reduced motion the record appears immediately. The default suite checks five locales, block and coordinates, space above the tray and text selection on controls and editable content.

[Parcel tests](parcel.test.ts) check shared edges, occlusion window reuse, stale work, failed mesh recovery and disposal with Babylon NullEngine. Open [/test/ui.html#walk](ui.html#walk) for a nine-plot corridor without RPC or a wallet. Hold Shift+D to cross water and a steep plot, then Shift+A to return. Rotate the camera to tap beyond the next boundary. Verify the canvas survives each crossing, the plot changes and the initial status stays hidden.

In the walk fixture switch to survey, rotate and zoom, then cross water using Shift+D. Check the avatar stays visible, the camera keeps its orientation and the canvas survives. Tap a clear point to walk, then tap an adjacent plot to visit it. Repeat with touch emulation. Check that a focused field or open dialog blocks movement. [Atlas tests](atlasData.test.ts) cover shared plots, local priority and zoom grouping.

For survey tracking, keep zoom and orientation fixed during each run. Compare successive horizontal camera and walker positions after adding the current plot coordinates times 16 m to both. Their displacements should match within floating-point precision while walking, running, crossing an edge, reversing and stopping. Repeat with reduced motion and check that the camera stays level over water.

[Travel](travel.test.ts) checks that purchase planning starts at the recorded position, includes every selected plot and allows a free zero-step visit.

Run `node --import tsx --test test/travel.test.ts` for SDK purchase receipts, survey phases, permanent discoverer IDs, payer and world isolation, and rereading prior orders after a reload. These tests use SDK fixtures. The direct DEV browser check runs with the [hub preview](../README.md#local-foundation-build).

The browser suite checks palette inheritance and overrides. Open [the owned corridor](ui.html?owned#walk) to test the amber card, collapse, help, local commute callback and the switch to public land. Compare stakes in survey and walk modes. [The resident fixture](ui.html?owned#resident) shows wood 24 and ore 8. Both use simulated data.

## Atlas

Run `node --import tsx --test test/atlasRelief.test.ts` for continuous edges, negative coordinates, river inlets, bounds, deposits, flat fallback and cancelled reads. In the direct DEV map select origin 06 at (85, 0). Check the nine plots form a single surface, switch to (86, 0) and back, and rotate the preview in both directions. The nearest corner should follow horizontal movement and stop on release or cancellation. Repeat with touch at 390×844. The main map should stay still. The fixture without survey support shows a flat schematic.

Run `node --import tsx --test test/atlasData.test.ts` for ordered deletion, repeated visits and draft versus quoted geometry. Open [the mixed-title map](ui.html#atlas) or [cloudy midnight](ui.html?night#atlas) on Vite. The fixture uses simulated positions, surfaces and quotes, with signing disabled. Add three stops, delete the middle one, check numbering, request a commute quote, edit and clear. Drag the 3D preview and check the marker stays over the same plot.

## Survey

Run `node test/verify-dev.mjs` on the shared DEV to check terrain 8 and the first available river outlet. Climate tests distinguish the river bed from the downstream level.

Open [the survey fixture](ui.html?survey#atlas) on Vite. Select waiting, sampling, waiting for automatic settlement, offline, timeout, another resident, partial and complete disclosure in the top left. Click a star for coordinates and the count to locate the batch. Verify no stale stars after switching residents. The fixture simulates snapshots without signing. Run `node --import tsx --test test/atlasData.test.ts test/travel.test.ts` for visibility, framing and phase boundaries.

## Atlas actor

Open [model 7](ui.html?actor#atlas) on Vite. Use 模拟通勤 to replay the simulated journey in either direction. Check turns, the resting pose, clicks through to the plot and the marker below 44 CSS pixels per cell. With [model 16 and a neighbor](ui.html?actor&crowd&model=16#atlas), verify the shared count before departure and separate positions on arrival at phone width. No wallet is required.

## Atlas legend

Open [the Chinese map](ui.html#atlas) or [the English map](ui.html?locale=en#atlas). The locale parameter also accepts zh-Hant, ja and ko. Check that unowned land and owner listings have separate labels. Check that all four symbols remain visible before selecting a plot, beneath the 3D preview and after closing it. At 375 × 667 verify that the controls clear the action card. Run the atlasData suite for localized labels.

## Plot card

Open [the plot fixture](ui.html?panel#atlas) on Vite. Select a red flag for a simulated owner address, terrain height and relief, stock and actions. Verify a single coordinate, the locate button and the top-right close control. Check the two rightmost plots in the last row together, then remove one. Add a waypoint and request the simulated commute quote. Confirm that a disabled signature stays disabled. Use locale=en, zh-Hans, zh-Hant, ja or ko. At 375 × 667 check action rows and at 320 × 568 scroll to the final action. The fixture has no signing account.

## Purchase quote

Open the [3D purchase fixture](ui.html?visit&demo#atlas) and choose Buy. Expand the route, open fee help and press Escape. Check that the itinerary stays open, then confirm the simulated purchase. The arrival card sits above the action bar. Close it and check that gathering still opens the separate offer. Compare [zero steps](ui.html?visit&demo&here#atlas), [already sold](ui.html?visit&demo&sold#atlas), [low balance](ui.html?visit&low#atlas) and [no itinerary](ui.html?visit&legacy#atlas). Only the demo itinerary simulates settlement. Other offers in this fixture are preview-only. Use `locale=en` or another supported locale and check the signing action at 568 × 320.

The browser suite checks five locales, quote precision, route disclosure, help dismissal and focus, replacement, insufficient funds and a zero-step purchase. In [the simulated map](ui.html?panel#atlas), select the bottom-right plot and choose Buy to inspect the quote. Add its left neighbor before quoting to test multiple purchases, or select the occupied center plot to buy in place. [Low balance](ui.html?panel&low#atlas) disables confirmation. No wallet or transaction is used. The simulated submit function always rejects.

## Map transaction progress

[Demo](ui.html?panel&demo#atlas) opts into simulated submission and receipt timers in the browser fixture only. Select the lower right plot and request a commute or purchase. Verify the spinner, wallet, submission and receipt states and check the purchase result and dismissal at 360 × 720. No wallet or funds are used. The browser suite checks commute fees and mixed outcomes. travel.test.ts covers stage labels in five locales.

The map transaction demo returns a standalone action 23 for commutes. Verify a single fare row and destination at 320 px. The browser suite also covers rejected travel, combined surveys and absent destinations.

## World v4 checks

Run `node --import tsx --test test/fees.test.ts test/travel.test.ts` for exact fee splits, cached surface repricing and seam crossings. In [changed rules](ui.html?panel&changed#atlas), select the center plot: purchase is disabled when its price is unavailable. In [delayed quote](ui.html?panel&slow#atlas), request the purchase and immediately switch rules. The old response must not restore the confirm button. Both fixtures are local simulations.

Run npm run check with the locked dependencies. Travel tests vary SDK capabilities independently of deployment, including unavailable actions and changed base fares. Build the direct client with npm run build:static.

Run `node test/verify-dev.mjs` to check the direct Vite export condition and read a finalized game snapshot on loopback before starting the preview. The check compares ABI 45, revision 11, one to nine centers, per-origin populations, the active 400 million cell cap, deadline-based plots, Grid 2, terrain 8, cumulative generation and the genesis/registry pair with the direct SDK and reports its RPC. No address file is required.

## Movement and terrain

[Parcel tests](parcel.test.ts) replay corner heights at (-3,-86) and (86,85) and check near and distant scree against the indexed ground, including the 12 cm height limit. In a direct DEV build, open #/vara/land/-3/-86/walk. Run east and back, tap the slope, switch views and select ore and trees. Check Tab and Enter on the mode switch, including the focus tint without a text underline. Collapse the top left card and check that the status and plot ID each stay on one line, with room for the chevron and zoom controls. Repeat at 320 and 798 CSS pixels in all five locales, then expand to check the measurements.

Run npm run dev and open [the surveyed sample](roam.html?survey) for a northbound river, slopes and a snowy ridge. The original link below keeps the legacy surface. Select the river, walk across its bank, switch survey mode, freeze and thaw, then repeat with reduced motion. Neither fixture signs or reads a wallet. [Climate tests](climate.test.ts) exercise the independent finalized read, cancellation, cache scope and upstream ring. [Parcel tests](parcel.test.ts) cover the shared edge, elevated ray hits, depth, ice and disposal of the water mesh.

Open [the roaming sample](roam.html) in a local Vite build. [roam.ts](roam.ts) mounts the actual parcel scene with synthetic public terrain and no wallet. The installed SDK provides jumping and swimming. Use A and D for a side view, Shift to run, Space to jump and the river selector to compare strokes, open water and full ice. Switch characters, zoom, swap seasons, return to a landmark and toggle survey. Verify that returning to the same scene restores the mesh and material counts. The [parcel tests](parcel.test.ts) also exercise distance, jump recovery, coast sampling and walking, sprinting and stopping at 24, 60 and 120 updates per second. [Character tests](character.test.ts) compare matching elbow and knee vertices in world space with the articulated SDK. Check the character picker at 152 pixels per cell for hat clipping and verify a steady camera during a full step on level ground.

## Selection limits

Use [the quota fixture](ui.html?panel&quota#atlas) to select two purchasable plots. Activate 60/64 and check that both remain selected, the new purchase limit is one and confirmation is unavailable. Round statistics show four entries left. [Travel tests](travel.test.ts) exercise 20-cell surveys, eight-target quotes, exhausted capacity and lower limits.

The browser suite checks the selection count, full indicator, replacement hint, excess count and quote state in five languages. In [the two-plot fixture](ui.html?panel&small&demo#atlas), select two adjacent plus signs and try a third. Repeat with the center plot and the two plots at the bottom right. Check that the third click leaves the selection and price intact, keeps statistics closed and shows one hint. Deselect a plot, choose another and open the quote. Check the information button separately. In [the full round](ui.html?panel&empty#atlas), click a plus sign to check the zero-allowance message without an order.

[Travel tests](travel.test.ts) cover twelve-target exact search, larger orders in selection order, and rejection when a route or order exceeds the current limit.

## Atlas styles

Check the map style picker beside the legend and below it on narrow screens. With and without a plot preview, verify the arrow stays inset, all four names fit without changing width, and the 44 px native select covers the label. Focus from the keyboard and check the visible tint, a transparent caret and the forced-colors outline. In English, type d for Diorama, tab away and reload. Repeat with touch emulation and check the selected name.

Run `node --import tsx --test test/atlasStyle.test.ts` for signed sector seams, projected picks, unavailable storage, concurrency, cache reuse and late responses. On [the mixed-title fixture](ui.html?locale=zh-Hans#atlas), a compatible mapArt.js enables the style selector. Check all four choices, reload, add a stop, quote a trip and change styles without signing. Check both portrait and short landscape, the preview, the frontier and two-finger zoom. With the original package the selector stays hidden. Keep candidate installations isolated.
