# Page shell

Manage pages, global styles, viewports and zoom. Keep feature interactions in `features` and rendering in `engine`. [WorldHome.tsx](WorldHome.tsx) shows the entry map. [App.tsx](App.tsx) shows the continent. Both use [Language.tsx](Language.tsx). The entry point supplies engine loaders so the UI never imports the engine.

[Parent guide](../README.md) · [Contributor instructions](../../AGENTS.md)

WorldHome accepts the active language from its caller and an optional website URL for the preview brand. Public image URLs use the Vite base path.

WorldHome forwards optional public sky values from the full client. Static Pages uses the same navigation controls without network data.

The direct shell uses the pinned network, relative assets and a wallet selection without server login. Country and passport routes remain outside the standalone game. Keep the Pages map independent of this shell.

## Shared controls

[Control styles](controls.css) keep normal focus feedback inside the control. Native fields and language overlays use a tint. Keyboard navigation tints the whole button and emphasizes icons. Buttons and disclosures keep their text undecorated. Underlines identify focused links. Preserve the system Highlight outline in forced colors and keep focus restoration on dismissal.

Both application entries load [style.css](style.css), which includes [controls.css](controls.css). A feature can import [controls.tsx](controls.tsx) without loading a scene, network client or wallet.

```tsx
import { Button, OptionButton, Input, Checkbox, Select } from '../../ui/controls'
```

Use `<Button type="button" variant="primary" onClick={open}>View</Button>` for a main action. The default secondary button has no ripple. Native props, refs and form submission rules apply. Set `type="button"` for non-submit actions inside forms. The primary ripple starts at the pointer or the center for keyboard activation, lasts 650 ms and respects reduced motion.

OptionButton fills the row by default. Use `inline` for compact groups and supply `aria-pressed` for a persistent check mark. Input and Checkbox retain native validation and change events. Select uses native options. Use `overlay` only with a visible labelled trigger as in [Language.tsx](Language.tsx). Pages own labels, layout and business state.

## Shared components

[style.css](style.css) imports [tokens.css](tokens.css), [controls.css](controls.css) and [components.css](components.css) once. Import the small modules directly from a feature. Keep translations, requests, selection, receipts and permission checks in the caller. [Wallet components](../features/auth/README.md#components) live with authentication.

```tsx
import { Sheet, DialogHeader, DialogBody, DialogActions } from '../../ui/dialog'
import { PendingAction } from '../../ui/feedback'

<Sheet open={open} aria-labelledby="review-title" closeLabel={t.close}
  onRequestClose={requestClose} dismissOutside>
  <DialogBody>
    <DialogHeader id="review-title">{title}</DialogHeader>
    {summary}
    <DialogActions>
      <PendingAction type="button" pending={busy} onClick={submit}>{action}</PendingAction>
    </DialogActions>
  </DialogBody>
</Sheet>
```

- [Dialog and Sheet](dialog.tsx) use native modal focus and restore the trigger on close. Pass stable refs for optional `dialogRef` and `initialFocus`. The page sets `open` and can decline `onRequestClose` for `button`, `escape` or the opt-in `backdrop`. The responsive Sheet keeps one form mounted across orientation changes. There is no swipe dismissal. Birth owns its gallery, pending and delayed exit rules.
- [IconButton](controls.tsx) needs an accessible label. [CopyButton](feedback.tsx) takes the complete `value` and translated `label` and `copied` strings. Failed copies expose selectable text. InlineNotice and EmptyState render in place. PendingAction disables activation while pending. Keep transaction outcomes visible independently of button state.
- [Field](fields.tsx) wraps one labelable child that forwards ARIA props. Pass `hint` and `error` for linked descriptions. AmountField takes a string to retain exact digits. ChoiceGroup and SegmentedControl label groups of native controls. Supply the selected state on each option.
- [Disclosure, KeyValueList and StatusBadge](display.tsx) wrap native details, description lists and labelled status text. Use a summary, dt/dd pairs and explicit status wording respectively. Passport artwork and layout stay local.
- [MapTray](layout.tsx) is non-modal. Children remain visible, with an optional `detail` panel toggled by a button named by `aria-label`. Use ActionBar for grouped actions and MapToolbar with a localized label for navigation. Its `floating` variant uses a section to avoid fixed nav styling. Map gestures, canvas placement and zoom remain with the view.

See the [component checks](../../test/README.md#shared-ui).

[App](App.tsx) mounts the [wallet sheet](../features/auth/WalletSheet.tsx) separately from the general Sheet. Keep the header trigger mounted to preserve alignment and focus return. The network, guide and authenticated passport views retain the general panel.

[App](App.tsx) uses the transparent game-hud header. Only the home mark, plot return button, language, block height and wallet accept pointer input. The map-return slot receives a portal from LandVisit. Its container width controls the visible label, while the accessible name stays on the button. [style.css](style.css) hides the caret on static game text and restores it for editable fields. Use [CloseButton](controls.tsx) with a localized aria-label and the caller’s existing close guard. It keeps a 44 px target around a 16 px unframed glyph. Generic dialogs hide immediately when closed so cleared content cannot paint. WalletSheet owns its exit while mounted.

Apply `ui-ocean` to a Dialog or Sheet for the ocean surface, dark color scheme and mint primary actions. [Theme variables](tokens.css) are scoped to the dialog. Keep feature hover colors off primary buttons and retain the shared dismiss glyph alignment. In App, `network-wallet` paints the common background behind adjacent buttons. Its curve belongs to the wallet button. Keep the two hit targets separate and aligned with their labels.

[WorldStatus](WorldStatus.tsx) presents a localized title over the sky with the Vara mark. Supply a problem type and optional hint and retry action for failure states. The caller owns loading and retries. Keep this view independent of the engine, wallet and chain clients so the entry can render it immediately.

[Shared styles](style.css) prevent text selection on controls, map toolbars, inventory and movement hints. Keep editable elements, prose, message bodies and manual copy fields selectable. Use semantic buttons for new actions. Check selection and focus with the [browser fixture](../../test/README.md).

App keeps Wilderness mounted across wallet and network updates. The board owns the session key, so reconnecting to the same world can keep its map while changing accounts isolates the old board. The full Vara wait is reserved for initialization. Missing data still uses the offline or failure view.

[Panel, Text and Button](controls.tsx) accept an optional `tone` of `primary`, `owned`, `warn` or `danger`. [CSS palettes](controls.css) cascade inside a toned panel. A child can select its own tone. Use `variant="primary"` for the ripple action. Untoned controls outside a panel keep the original styles. Check all palettes in the [browser suite](../../test/README.md).
