# Unclaimed Lands

Display the genesis map, birth, residents, plots and exploration. Use system [illustrations](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md) and [map layers](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md). Draw proposed plans and call the SDK after user confirmation. Free walking does not establish on-chain position.

[atlasMap.ts](atlasMap.ts) applies [shared subscriptions](../../app/sceneTrees.ts) to existing plot icons. Visible trees redraw synchronously during a resource commit. Drawing failure rolls back the group and restores the previous style. Panning and zooming still use animation frames. Preserve revealed plots, borders, ownership and zoom.

Pass ground and ore styles only to revealed cells. Detailed maps use the [tile rules](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md) for ore. Keep the original overview cache and fog rendering.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

## Position and exploration

The resident certificate retains the birthplace. The atlas starts at the finalized location when available. [Travel planning](travel.ts) reads only revealed natural surfaces, caches entry costs per client and passes an explicit Game Core path and signed targets to the SDK. Keep selection order, enforce separate limits and never treat a camera jump as a move. The contract caps each move at 256 steps. [Travel history](TravelLog.tsx) reads the most recent journey and local order reference, including per-target decisions and payment evidence. Reopening a wallet or changing identity invalidates pending quotes.

[Climate](climate.ts) samples revealed plots within four cells of the active location using one finalized block. [useClimate](useClimate.ts) discards obsolete reads and feeds the shared environment subscription. Catalogs control which seasonal layers are available. The local game clock never uses the device timezone. The travel UI accepts ordered waypoints, reprices each step and draws the quoted path before signing.

The active plot shows bed elevation and relief from SurfaceAt. Confirm the permanent terrain class against the public plot before pricing. Select sea, deep ocean, lake and river styles independently of stock. Water and steep plots support overview and continuous walk mode at the viewing surface. Overview lighting uses the viewport center and four atmospheric samples, drawn below routes.

[ResidentPanel](ResidentPanel.tsx) displays the wallet balance, birth and transfer controls. The game does not mount [ResidentServices](ResidentServices.tsx) or request workshop, governance or voting bond actions. A pending reservation still blocks transfer. Verify that the wallet has no service section after reopening it, including for accounts with a voting bond.

## Residents and public speech

[useGenesis.ts](useGenesis.ts) coalesces finalized block notifications in direct mode. A disconnected view keeps its last snapshot and disables writes. [neighbors.ts](neighbors.ts) compares permanent serials, positions and revisions. Only a contiguous verified journey animates in [atlasMap.ts](atlasMap.ts). Missing history snaps to the latest plot. Reveals and resource counts follow confirmed plot changes.

[blockReads.ts](blockReads.ts) gives residents, conversations and weather independent read queues. Each finishes one finalized snapshot and then reads the newest pending height. Changing clients or plots cancels the old view. Tracking a new message also refreshes its confirmation query at the current height. Only use these queues for reads.

[Neighborhood.tsx](Neighborhood.tsx) provides the plot roster, recent messages, paging and per-world local muting in [LandVisit.tsx](LandVisit.tsx). Speech requires a reviewed quote and controller signature. The separate Message program exposes the ledger proof time and height. A queued transaction is pending until a matching public record appears with the same serial, controller epoch, plot, position revision and text. Results can remain unknown after a disconnect or history eviction. Never automatically resubmit. Text is public, limited to 180 UTF-8 bytes and displayed literally. Walking locally cannot grant speaking rights. Older ledgers without the service only show residents.

The explicit DEV wallet build supplies deployment 28 through the same game client interface. The map, climate, neighbors, transfer fee notice and conversation controls accept this deployment. Use the DEV build described in the [Web guide](../../../README.md#local-foundation-build) and run `npm run check` for the standard client.

For deployment 28, show partial arrival only when the combined receipt retained a positive fare. A rejection with a full refund leaves the resident at the original position.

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
