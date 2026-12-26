# Browser client source

[main.tsx](main.tsx) loads the home page immediately. Entering a continent loads [Continent.tsx](Continent.tsx) and its dependencies. The continent entry injects asynchronous island, plot and map loaders into `useGame`. The lazy boundary renders [WorldStatus](ui/WorldStatus.tsx) while loading the map or when a module fails. Reload the current route to retry a failed module. When changing chunks, inspect home-page requests for premature continent, wallet or chain code.

[app](app/README.md) coordinates routes, shared resource checks, caching and tree subscriptions for 2D and 3D views. Each view draws and disposes of its resources. [features](features/README.md) owns workflows, [engine](engine/README.md) renders scenes, [ui](ui/README.md) provides the page shell and [i18n](i18n/README.md) handles languages.

[Parent guide](../README.md) · [Contributor instructions](../AGENTS.md)

[pages.tsx](pages.tsx) is the static map entry for Vite pages mode. It supplies the public site URL and a preview notice instead of mounting continent routes.

Both entries use the [shared UI modules](ui/README.md#shared-components). The static preview uses Dialog directly. Keep [wallet views](features/auth/README.md#components) in the continent workflow to preserve the offline preview and lazy entry.

Network selection uses the published Vara game entry. DEV bindings are supplied at build time.
