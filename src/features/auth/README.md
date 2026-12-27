# Account UI

WalletChoices uses the SDK-backed fullAddress and shortAddress helpers for accounts. Copy and display the Vara SS58 value while selecting the original WalletAccount. Explicit raw fields preserve the bytes shown in resident certificates.

Handle sign-in, wallet selection and feedback. The wallet adapter implements signing protocols. The server verifies identity.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

In the standalone game [useDirectWallet.ts](useDirectWallet.ts) selects a compatible account without a login challenge. A tab remembers only the extension name, genesis and address. Reload supplies the previous address to the SDK and requires a single verified match, including when only the display prefix changed. Account removal, expiry or disconnect clears the selection. The SDK requires a transaction signer for each write.

[Shared controls](../../ui/README.md#shared-controls) — Wallet and account choices use OptionButton with wrapping labels. The caller owns account selection and connection state.

## Components

[WalletButton](WalletButton.tsx) forwards a button ref to [WalletSheet](WalletSheet.tsx). Mount the sheet only while open. Its trigger defines the desktop right edge and the 12 px gap. [account.css](account.css) docks it at the bottom up to 740 px wide or up to 960 px wide and 480 px tall. Use the child callback’s dismiss action for ordinary exits. It makes the dialog inert until its transitions finish. A route or identity change can unmount directly without retaining wallet data.

Pass the same player state to [WalletPanel](WalletPanel.tsx), [WalletStatus and Reconnect](WalletStatus.tsx) and the account view. [WalletChoices](WalletChoices.tsx) exports WalletList, AccountPicker, AccountAddress and SigningStatus. Selection and copying are separate actions. Use the full address as the copy value even for compact labels.

[usePlayer](usePlayer.ts) distinguishes a restored read-only session from a matching signer. Reconnection requires the saved address on the current network. [useDirectWallet](useDirectWallet.ts) selects without server login. Keep extension access and signing in the existing adapter flow. UI components never initiate a signature on mount, resume or dismissal.

[Balance](Balance.tsx) scopes the reader to the account and genesis and ignores late responses. [BalanceDisplay](BalanceDisplay.tsx) accepts a decimal string, undefined while loading or null for manual retry. The visibility toggle stores a local preference and omits hidden digits from the markup. Hiding the value leaves the mounted reader active. See [browser checks](../../../test/README.md#shared-ui).

The floating WalletButton shows an icon and status on desktop and the icon alone on phones. It retains its accessible status in both layouts. Never put an address, portrait or name in the trigger or its tooltip. Keep identity verification inside the panel.

WalletSheet applies the shared `ui-ocean` class to guest, account and resident views. The header wallet stays mounted beside the network button. Use the wallet button itself as the desktop alignment reference, including when the block height changes.

Direct connection and wallet discovery use the game SDK. Clear the active session on account or network change.
