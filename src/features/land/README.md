# Legacy national land views

Show plot selection, holdings and gathering for earlier country programs. The adjacent `genesis` feature handles the Unclaimed Lands.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

[Shared controls](../../ui/README.md#shared-controls) — Holdings and gathering use shared buttons and options. Selection and submission remain in the panels.

[PlotTray](PlotTray.tsx) exposes details in a non-modal MapTray. Gathering keeps amount input as text until validation. Holdings, plot details and gathering use [shared fields and feedback](../../ui/README.md#shared-components). Check that expanding the tray leaves map controls accessible.

PlotTray and the missing-plot view use the shared CloseButton to reset the selection without blocking the map.
