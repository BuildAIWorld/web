# Unclaimed Lands

Display the genesis map, birth, residents, plots and exploration. Use system [illustrations](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md) and [map layers](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md). Draw proposed plans and call the SDK after user confirmation. Free walking does not establish on-chain position.

[atlasMap.ts](atlasMap.ts) applies [shared subscriptions](../../app/sceneTrees.ts) to existing plot icons. Visible trees redraw synchronously during a resource commit. Drawing failure rolls back the group and restores the previous style. Panning and zooming still use animation frames. Preserve revealed plots, borders, ownership and zoom.

Pass ground and ore styles only to revealed cells. Detailed maps use the [tile rules](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md) for ore. Keep the original overview cache and fog rendering.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

[Shared controls](../../ui/README.md#shared-controls) — Birth uses shared fields and inline options. Transfer, services and neighborhood panels keep their own values and action handlers.

[Shared components](../../ui/README.md#shared-components) handle the origin and birth dialogs, visit tray, map toolbars and inline feedback. Birth keeps its own dismissal guard and gallery navigation. Verify that Escape returns from the gallery before leaving the form and that rotation preserves edits. Transfer keeps the submitted outcome separate from the pending action.

The [resident profile](ResidentPanel.tsx) supplies the contents of [WalletSheet](../auth/WalletSheet.tsx). [resident.css](resident.css) owns the dark surface and document layout. The wallet sheet owns placement and dismissal. Verify the surface and content during exit with the [browser checks](../../../test/README.md#shared-ui).

The wilderness leaves space for the floating map controls. Origin, birth, map preview and selection views use the shared CloseButton. Keep positioning local and leave the glyph and target size to [controls](../../ui/README.md#shared-components).
