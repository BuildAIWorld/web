# Page shell

Manage pages, global styles, viewports and zoom. Keep feature interactions in `features` and rendering in `engine`. [WorldHome.tsx](WorldHome.tsx) shows the entry map. [App.tsx](App.tsx) shows the continent. Both use [Language.tsx](Language.tsx). The entry point supplies engine loaders so the UI never imports the engine.

[Parent guide](../README.md) · [Contributor instructions](../../AGENTS.md)

WorldHome accepts the active language from its caller and an optional website URL for the preview brand. Public image URLs use the Vite base path.
