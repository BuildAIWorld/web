# Unclaimed Lands

Display the genesis map, birth, residents, plots and exploration. Use system [illustrations](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md) and [map layers](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md). Draw proposed plans and call the SDK after user confirmation. Free walking does not establish on-chain position.

[atlasMap.ts](atlasMap.ts) applies [shared subscriptions](../../app/sceneTrees.ts) to existing plot icons. Visible trees redraw synchronously during a resource commit. Drawing failure rolls back the group and restores the previous style. Panning and zooming still use animation frames. Preserve revealed plots, borders, ownership and zoom.

Pass ground and ore styles only to revealed cells. Detailed maps use the [tile rules](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md) for ore. Keep the original overview cache and fog rendering.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

[Shared controls](../../ui/README.md#shared-controls) — Birth uses shared fields and inline options. Transfer, services and neighborhood panels keep their own values and action handlers.

[Shared components](../../ui/README.md#shared-components) handle the origin and birth dialogs, visit tray, map toolbars and inline feedback. Birth keeps its own dismissal guard and gallery navigation. Verify that Escape returns from the gallery before leaving the form and that rotation preserves edits. Transfer keeps the submitted outcome separate from the pending action.

The [resident profile](ResidentPanel.tsx) supplies the contents of [WalletSheet](../auth/WalletSheet.tsx). [resident.css](resident.css) lays out the profile over the shared ocean surface. The new resident card reuses Panorama from the public asset bundle and the shared primary button. [OriginDialog](OriginDialog.tsx) uses the same surface with a fill and check mark for the selected origin. The wallet sheet owns placement and dismissal. Verify the surface and content during exit with the [browser checks](../../../test/README.md#shared-ui).

The wilderness leaves space for the floating map controls. Origin, birth, map preview and selection views use the shared CloseButton. Keep positioning local and leave the glyph and target size to [controls](../../ui/README.md#shared-components).

[Wilderness](Wilderness.tsx) uses the initial connection view before mounting the map. An undefined chain is still pending even when the direct reader has reported a failure. A null chain shows the network notice. A known chain with a failed initial snapshot shows the world data notice. Both retry through the existing world and network callbacks. The [shared status view](../../ui/WorldStatus.tsx) distinguishes network connection, session checks and map loading. Once a snapshot exists, the map retains its existing offline guard. See the [browser checks](../../../test/README.md#shared-ui).

[LandVisit](LandVisit.tsx) shows the terrain status until the parcel scene mounts. It portals the guarded return button into the header and displays the plot ID and X, Z coordinates from the snapshot. [visit.css](visit.css) aligns the frosted panel under the header and hides it while the neighborhood conversation is open. The zoom and reset toolbar aligns with the top of the plot card and runs horizontally in short landscape views. Tap a revealed neighboring plot in the scene to visit it. Check this in overview and walking mode, including the return to the continent map.

Wilderness keys the birth visit separately so registering from an open plot also starts a fresh scene. Leaving the birthplace clears the flag. LandVisit starts the 6.2-second [birth record](Birth.tsx) when the scene is ready. It uses the resident serial, birth height and timestamp, labeling the plot's x and z as X and Y. The text lets pointer events reach the map. On short landscape screens the two groups flank the character. On narrow screens secondary plot details return after dismissal. See the [browser checks](../../../test/README.md).
