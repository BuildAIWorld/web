# Unclaimed Lands

[Wilderness](Wilderness.tsx) and [LandVisit](LandVisit.tsx) offer primary purchase for priority holders and open parcels. Unsold parcels allow gathering from the deadline onward if stock remains. The public artwork in [the legend](AtlasPreview.tsx) means unowned. Owner listings stay distinct. The SDK rechecks permission when quoting.

[Polling](useGenesis.ts) coalesces map movement and finality changes. [Atlas data](atlasData.ts) distinguishes the loaded rectangle from the global reveal count. [The map](atlasMap.ts) shades unloaded territory and clips exploration choices to loaded cells. The info panel uses the SDK's required address lookup. Local title lists show their bounds. Route preparation uses loaded terrain only. The global reveal count comes from the verified snapshot, even when the loaded rectangle is empty.

Pass raw to the copy control for certificate fields and resident identifiers. The current wallet uses the complete Vara copy value. Compact office and landowner labels use the same SDK formatter.

[ResidentPanel](ResidentPanel.tsx) keeps the full birth certificate visible in the profile. It shows the active player address below the serial. Only the proof disclosure shows the original birth signer. Both use the full address when copying. The birthplace thumbnail and coordinates share an unframed row with the return button.

The resident profile reads the current plot ID, last location update block and location revision from the same position snapshot. The controller version belongs to the resident and may be unavailable. The proof list preserves complete, copyable identifiers.

The wallet home shows the resident summary, balance, stock and pending transfers. [ResidentPanel](ResidentPanel.tsx) opens profile and security settings within one sheet. [ResidentTransfer](ResidentTransfer.tsx) uses the SDK timeout, checks the full quote before signing and waits for the recipient. Cancellation, acceptance and rejection retain separate confirmations. Test with [synthetic wallets](../../../test/README.md#resident-wallet). The owned plot badge uses a shield with a house cutout. Map controls use the [shared focus styles](../../ui/README.md#shared-controls).

[LandVisit](LandVisit.tsx) reserves space for the estate, forecast, surface and location controls in [visit.css](visit.css). Supported deployments show dashes until the current plot has readings. The card remains scrollable on short screens.

Display the genesis map, birth, residents, plots and exploration. Use system [illustrations](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md) and [map layers](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md). Draw proposed plans and call the SDK after user confirmation. Free walking does not establish on-chain position.

[atlasMap.ts](atlasMap.ts) applies [shared subscriptions](../../app/sceneTrees.ts) to existing plot icons. Visible trees redraw synchronously during a resource commit. Drawing failure rolls back the group and restores the previous style. Panning and zooming still use animation frames. Preserve revealed plots, borders, ownership and zoom.

Pass ground and ore styles only to revealed cells. Detailed maps use the [tile rules](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md) for ore. Keep the original overview cache and fog rendering.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

## Position and exploration

The resident certificate retains the birthplace. The atlas starts at the finalized location when available. [Travel planning](travel.ts) reads only revealed natural surfaces, caches immutable surfaces per client and recalculates entry costs from the finalized travel base and passes an explicit Game Core path and signed targets to the SDK. Keep selection order, enforce separate limits and never treat a camera jump as a move. The verified snapshot supplies the current travel and order limits. [Travel history](TravelLog.tsx) reads the most recent journey and local order reference, including per-target decisions and payment evidence. Reopening a wallet or changing identity invalidates pending quotes.

[Climate](climate.ts) samples revealed plots within four cells of the active location using one finalized block. [useClimate](useClimate.ts) discards obsolete reads and feeds the shared environment subscription. Catalogs control which seasonal layers are available. The local game clock never uses the device timezone. The travel UI accepts ordered waypoints, reprices each step and draws the quoted path before signing.

The detailed atlas reads the visible, confirmed rivers and adjacent water plots in groups of four through the verified game client. It draws the returned ports in map coordinates, clips strokes to the tile and drops obsolete viewport reads. Adjacent water alone does not establish a channel. The active plot shows the terrain class and, for flowing rivers, water level and outlet elevation after the bed readings.

The active plot shows bed elevation and relief from SurfaceAt. Confirm the permanent terrain class against the public plot before pricing. Select sea, deep ocean, lake and river styles independently of stock. Water and steep plots support overview and continuous walk mode at the viewing surface. Overview lighting uses the viewport center and four atmospheric samples, drawn below routes.

[ResidentPanel](ResidentPanel.tsx) displays the wallet balance, birth and transfer controls. The game does not mount [ResidentServices](ResidentServices.tsx) or request workshop, governance or voting bond actions. A pending reservation still blocks transfer. Verify that the wallet has no service section after reopening it, including for accounts with a voting bond.

## Residents and public speech

[useGenesis.ts](useGenesis.ts) coalesces finalized block notifications in direct mode. A disconnected view keeps its last snapshot and disables writes. [neighbors.ts](neighbors.ts) compares permanent serials, positions and revisions. Only a contiguous verified journey animates in [atlasMap.ts](atlasMap.ts). Missing history snaps to the latest plot. Reveals and resource counts follow confirmed plot changes.

[blockReads.ts](blockReads.ts) gives residents, conversations and weather independent read queues. Each finishes one finalized snapshot and then reads the newest pending height. Changing clients or plots cancels the old view. Tracking a new message also refreshes its confirmation query at the current height. Only use these queues for reads.

[Neighborhood.tsx](Neighborhood.tsx) provides the plot roster, recent messages, paging and per-world local muting in [LandVisit.tsx](LandVisit.tsx). Speech requires a reviewed quote and controller signature. The separate Message program exposes the ledger proof time and height. A queued transaction is pending until a matching public record appears with the same serial, controller epoch, plot, position revision and text. Results can remain unknown after a disconnect or history eviction. Never automatically resubmit. Text is public, limited to 180 UTF-8 bytes and displayed literally. Walking locally cannot grant speaking rights. Older ledgers without the service only show residents.

[The DEV client](../../../README.md#local-foundation-build) opens `createGameClient` with the SDK environment and optional player. It uses the game SDK snapshot's capabilities, step limit, prices and actual speech windows. Only diagnostics show the deployment number. A missing capability disables the dependent action. Preserve zero prices. Changing connections or accounts invalidates unfinished quotes.

Show partial arrival only when the combined receipt retained a positive fare. A rejection with a full refund leaves the resident at the original position.

[Shared controls](../../ui/README.md#shared-controls) — Birth uses shared fields and inline options. Transfer, services and neighborhood panels keep their own values and action handlers.

[Shared components](../../ui/README.md#shared-components) handle the origin and birth dialogs, visit tray, map toolbars and inline feedback. Birth keeps its own dismissal guard and gallery navigation. Verify that Escape returns from the gallery before leaving the form and that rotation preserves edits. Transfer keeps the submitted outcome separate from the pending action. Services, travel and neighborhood use native disclosures.

The [resident profile](ResidentPanel.tsx) supplies the contents of [WalletSheet](../auth/WalletSheet.tsx). [resident.css](resident.css) lays out the profile over the shared ocean surface. The new resident card reuses Panorama from the public asset bundle and the shared primary button. [OriginDialog](OriginDialog.tsx) uses the same surface with a fill and check mark for the selected origin. The wallet sheet owns placement and dismissal. Verify the surface and content during exit with the [browser checks](../../../test/README.md#shared-ui).

The wilderness leaves space for the floating map controls. Origin, birth, map preview, selection and neighborhood views use the shared CloseButton. Keep positioning local and leave the glyph and target size to [controls](../../ui/README.md#shared-components).

[Wilderness](Wilderness.tsx) uses the initial connection view before mounting the map. An undefined chain is still pending even when the direct reader has reported a failure. A null chain shows the network notice. A known chain with a failed initial snapshot shows the world data notice. Both retry through the existing world and network callbacks. The [shared status view](../../ui/WorldStatus.tsx) distinguishes network connection, session checks and map loading. Once a snapshot exists, the map retains its existing offline guard. See the [browser checks](../../../test/README.md#shared-ui).

[LandVisit](LandVisit.tsx) uses the full terrain wait only for a cold direct link. From the atlas the map stays visible until the first ready frame. Slow transitions show a small status after 600 ms. A failed scene import can be retried in place. It portals the guarded return button into the header and displays the plot ID and X, Z coordinates from the snapshot. [visit.css](visit.css) aligns the frosted panel under the header and hides it while the neighborhood conversation is open. The zoom and reset toolbar aligns with the top of the plot card and runs horizontally in short landscape views. Tap a revealed neighboring plot in the scene to visit it. Check this in overview and walking mode, including the return to the continent map.

Wilderness keys the birth visit separately so registering from an open plot also starts a fresh scene. Returning to the atlas clears the visit key. Crossing a boundary keeps the same visit and does not replay birth. LandVisit starts the 6.2-second [birth record](Birth.tsx) when the scene is ready. It uses the resident serial, birth height and timestamp, labeling the plot's x and z as X and Y. The text lets pointer events reach the map. On short landscape screens the two groups flank the character. On narrow screens secondary plot details return after dismissal. See the [browser checks](../../../test/README.md).

During a walk, the engine reports each edge crossing. Wilderness replaces the plot route while LandVisit keeps the canvas and camera. The coordinate index belongs to the revealed snapshot. Changing the viewed plot clears the selected resource, quote and conversation. Local weather readings are keyed to the plot while the previous lighting stays in place until the next sample arrives. The chain position changes only through an explicit commute.

[Atlas markers](atlasMap.ts) use the current resident serial and public positions. A journey contributes one interpolated point per frame. [Screen grouping](atlasData.ts) combines shared positions and merges crowded neighbors at low zoom, reserving the local anchor first. The non-interactive glow uses CSS so an idle map needs no repaint. Check counts with [atlasData tests](../../../test/atlasData.test.ts).

[Travel](travel.ts) plans the least-cost known route from the recorded position for both [map](Wilderness.tsx) and [3D](LandVisit.tsx) purchases. The quote lists route, fare and deposit. Read the order after confirmation to distinguish valid arrival, per-plot sale failures and refunds. For interrupted settlement recheck the original pending order before signing a zero-deposit continuation.

[Order history](travel.ts) stores the latest observed survey and purchase nonce separately for each verified world and payer. Browser storage is optional. [Transaction details](TravelLog.tsx) reread those references at the displayed final block, check their action and distinguish a refund due from the SDK's delivery evidence. The player must initiate any recovery. [Snapshot polling](useGenesis.ts) keeps the last complete map read-only during stock delivery. Only the finalized map and the resident serial identify discoveries.

LandVisit uses the shared owned tone only when titleState returns mine. Its collapsible card groups the parcel stock, residents, confirmed location and commute callback. Short screens start collapsed. The help button toggles movement hints. ResidentPanel displays the character inventory from the live snapshot. Use the [owned fixtures](../../../test/README.md) to check the two quantities independently.

The plot toggle leaves the panel texture visible on hover. Keep the badge fill and keyboard focus indicator independent of the row.

[Wilderness](Wilderness.tsx) keeps the ordered stops separate from the selected plot. [Atlas data](atlasData.ts) removes a single visit and collapses adjacent duplicates. [Atlas route](atlasRoute.ts) projects the draft order as a dashed line or the quoted path as a solid line on a pointer-transparent canvas. The overlay redraws independently at up to 30 fps while idle. [Atlas map](atlasMap.ts) draws known detail tiles above atmospheric shading from 17 CSS pixels and corner symbols from 30 pixels. [Atlas preview](AtlasPreview.tsx) uses titleState for its heading and sampled plots. Verify with [the browser fixture](../../../test/README.md#atlas).

[SurveyStatus](SurveyStatus.tsx) distinguishes registration, sampling at close and two blocks later, waiting for the beacon proof, and expiry. Only the finalized disclosure supplies the result. It renders the localized phase, block heights, optional coordinates and batch locator. [Atlas data](atlasData.ts) excludes revealed cells from pending IDs and fits the remaining bounds. [Atlas map](atlasMap.ts) renders the stars independently of selectable frontier cells and plays a 1.1 second burst on disclosure. Account changes clear effects. Reduced motion, offline and expired states keep static marks. See [the survey fixture](../../../test/README.md#survey).

[Atlas figure](atlasFigure.ts) anchors the local resident by the feet and shows the shared count without intercepting clicks. At 44 CSS pixels per cell and above, [atlasMap](atlasMap.ts) uses the resident model once ready. Returning home targets at least 48 pixels. Smaller scales and unavailable models use the ordinary marker. Only confirmed journeys drive atlasStride in [atlasData](atlasData.ts). Check [turns and arrival](../../../test/atlasData.test.ts) and the [actor fixture](../../../test/README.md#atlas-actor).

[AtlasLegend](AtlasPreview.tsx) uses atlasSymbols and cover from the public assets package. [Wilderness](Wilderness.tsx) keeps the legend mounted when the relief closes. The swatches sample a plain, and the gold tag describes a private listing. Neither input nor ownership flows through the legend. [Atlas styles](atlas.css) reserve space for the corner panel and tools. Verify the [atlas fixture](../../../test/README.md#atlas) in portrait and landscape.

The resident plot card in [Wilderness](Wilderness.tsx) shares a top-right CloseButton between the land list and the active selection. Closing the list returns to the previous selection. Closing the selection calls reset and remains disabled during submission. A single plot keeps its toggle in the title until route planning begins. Multiple plots and discovery results retain individual toggles. [Wilderness styles](wilderness.css) separate navigation and resource actions and wrap localized labels. See [plot card checks](../../../test/README.md#plot-card).

[PurchaseQuote](PurchaseQuote.tsx) shows the map purchase itinerary, network reserve and maximum from the quoted trip. [Purchase styles](purchase.css) group the original amount strings and coordinate labels. The help button opens a dismissible Dialog anchored to the fee heading. Replacing the trip closes it. Wilderness retains the attached value, signing control and eligibility checks. See [purchase fixture checks](../../../test/README.md#purchase-quote).

## Map transactions

[LandVisit](LandVisit.tsx) shares the map card, PurchaseQuote and PurchaseReceipt for quoted purchases in both 3D views. [Visit styles](visit.css) keep the title and signing action visible while the itinerary scrolls. Closing the result clears the notice and leaves the action bar available. Purchases without an itinerary, gathering and land preparation use the original visit offer. See the [3D purchase fixture](../../../test/README.md#purchase-quote).

[Transaction labels](transaction.ts) combine the requested action with quote preparation, wallet signing, SDK submission and finalized receipt lookup. Wilderness and LandVisit use PendingAction and keep original amounts. TravelLog recovery only reports submission. [PurchaseQuote](PurchaseQuote.tsx) also renders commute and survey routes, with deposits omitted for commute. PurchaseReceipt reads structured purchase results from useOrderNotice for immediate and nonce-matched late receipts. Refunds shown here are due amounts. Check payment delivery separately in TravelLog.

The shared receipt shows a commute endpoint from the submitted route and the SDK paid amount only for standalone travel (action 23, state 2). useOrderNotice retains the endpoint through a nonce-matched late result. Neither receipt treats the pre-signing network reserve as actual gas.

## World v4 pricing and availability

[Wilderness](Wilderness.tsx) uses the full capacity and verified neighbour masks, including outside the original 256-square grid. Selection is limited by remaining capacity and survey size. The stats panel shows the rule version and scheduled change height. [Quote scope](useGenesis.ts) discards late replies after a rule, controller or location change. The SDK rechecks the call before signing.

[Fee displays](fees.ts) use base units and separate business splits from network reserves. Missing splits and ledger totals are unavailable, not zero. Missing sale or survey prices disable the corresponding actions on the map and in [LandVisit](LandVisit.tsx); pending receipts stay accessible. A zero travel base cannot fund a standalone move. Missing speech windows disable sending, not reading. Bond terms are dynamic in the unmounted services view.

## Batch limits

The map selection card shows a full batch inline. Further taps on eligible targets keep the original selection and show how to replace a plot. [Capacity](Capacity.tsx) separates the personal allowance from the round balance and reports the number to deselect if a limit drops. [Wilderness](Wilderness.tsx) keeps this feedback separate from order notices. The information button and pending order flows still open statistics. Check [selection limits](../../../test/README.md#selection-limits) with the simulated map.

[Capacity](Capacity.tsx) reads the open round, remaining entries, residents, personal availability, global space and new order size. [Wilderness](Wilderness.tsx) keeps selections across limit changes and asks for a selection when discoveries exceed a purchase. [Quote scope](useGenesis.ts) drops stale requests. [Travel](travel.ts) supplies explicit limits to Game Core. For more than eight targets or at least 1,024 revealed cells, [the purchase worker](purchase.worker.ts) computes the bounded route off the main thread when available. It receives only public costs, the origin, target IDs and bounds. [Purchase routing](purchaseRoute.ts) requests exact search through twelve targets. For larger orders it follows the displayed selection order and passes the entire route back to Game Core for validation. Reorder or split a selection if the journey exceeds the active step limit. The SDK checks the route and live terms before signing.
