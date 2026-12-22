# Page shell

Manage pages, global styles, viewports and zoom. Keep feature interactions in `features` and rendering in `engine`. [WorldHome.tsx](WorldHome.tsx) shows the entry map. [App.tsx](App.tsx) shows the continent. Both use [Language.tsx](Language.tsx). The entry point supplies engine loaders so the UI never imports the engine.

[Parent guide](../README.md) · [Contributor instructions](../../AGENTS.md)

WorldHome accepts the active language from its caller and an optional website URL for the preview brand. Public image URLs use the Vite base path.

WorldHome forwards optional public sky values from the full client. Static Pages uses the same navigation controls without network data.

## Shared controls

Both application entries load [style.css](style.css), which includes [controls.css](controls.css). A feature can import [controls.tsx](controls.tsx) without loading a scene, network client or wallet.

```tsx
import { Button, OptionButton, Input, Checkbox, Select } from '../../ui/controls'
```

Use `<Button type="button" variant="primary" onClick={open}>View</Button>` for a main action. The default secondary button has no ripple. Native props, refs and form submission rules apply. Set `type="button"` for non-submit actions inside forms. The primary ripple starts at the pointer or the center for keyboard activation, lasts 650 ms and respects reduced motion.

OptionButton fills the row by default. Use `inline` for compact groups and supply `aria-pressed` for a persistent check mark. Input and Checkbox retain native validation and change events. Select uses native options. Use `overlay` only with a visible labelled trigger as in [Language.tsx](Language.tsx). Pages own labels, layout and business state.
