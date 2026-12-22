# Unclaimed Lands

Display the genesis map, birth, residents, plots and exploration. Use system [illustrations](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md) and [map layers](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md). Draw proposed plans and call the SDK after user confirmation. Free walking does not establish on-chain position.

[atlasMap.ts](atlasMap.ts) applies [shared subscriptions](../../app/sceneTrees.ts) to existing plot icons. Visible trees redraw synchronously during a resource commit. Drawing failure rolls back the group and restores the previous style. Panning and zooming still use animation frames. Preserve revealed plots, borders, ownership and zoom.

Pass ground and ore styles only to revealed cells. Detailed maps use the [tile rules](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md) for ore. Keep the original overview cache and fog rendering.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

[Shared controls](../../ui/README.md#shared-controls) — Birth uses shared fields and inline options. Transfer, services and neighborhood panels keep their own values and action handlers.
