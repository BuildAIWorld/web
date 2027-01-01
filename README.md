# My AI World · Web

The [atlas](src/features/genesis/README.md) reads ABI 44 partitioned terrain, titles and priority deadlines with the published SDK. Run `npm run check` and verify the direct DEV build with `node test/verify-dev.mjs`.

The browser client handles maps, 3D scenes, input and wallet interactions. It loads [system artwork](https://github.com/BuildAIWorld/assets/blob/main/system/README.md) on demand and calls the shared game rules and chain SDK. Display state cannot establish ownership. Never load organization submissions directly into the app.

## Local setup

Use Node.js 24.18.0 and npm 11.16.0. Install `@myaiworld/assets@1.3.1` from npm with the committed lockfile. The build needs no separate artwork checkout. Vite mounts only the official icons path exported by `@myaiworld/assets/node`.

```sh
npm ci --ignore-scripts
npm run check
```

Run `npm run dev` for development or `npm run build` for a production build. Vite proxies `/api` and `/ws` to the local world node while preserving the browser origin for login.

The home entry uses a small inline star field in [index.html](index.html). [WorldMap](src/features/world/README.md) renders language and navigation before the asynchronous globe and sky data arrive.

## Artwork and resource updates

The [application](src/app/README.md) coordinates updates. Each [scene adapter](src/engine/README.md) loads and releases its own rendering resources.

- The home map can replace [official cottages](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md) independently of the build.
- Plot views support [tree colors](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#tree-colors), [species](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#tree-models-and-species), [seasonal trees](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#seasons-and-canopy-snow), [ground and ore](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#ground-and-ore), [mountains](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#mountains-and-slope-snow) and [water, ice and snow](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#water-ice-and-snow).
- The [parcel renderer](src/engine/README.md) shares the SDK surface between foot placement, selection and taps. Unprepared mountain plots have relief. Visible water and nearby trees use clock-driven shaders when motion is enabled.
- Other artwork ships through the [trusted package exports](https://github.com/BuildAIWorld/assets/blob/main/README.md#package-exports). The [offline preview](test/README.md#offline-preview) uses the game’s primitives and mesh data outside the production bundle.

<a id="生产加载与分发"></a>

## Production delivery

[Vite](vite.config.ts) writes a matching `.gz` in `dist/assets` whenever compression shrinks a JavaScript or CSS file. Deploy both copies and preserve the fingerprints in their names. The [world node](https://github.com/BuildAIWorld/world-node/blob/main/src/api/README.md) negotiates encoding. Configure equivalent headers on other static hosts. The development proxy ignores these copies.

The continent sandbox lives in [experiments](https://github.com/BuildAIWorld/experiments/blob/main/README.md). With that checkout installed, run `npm --prefix ../experiments run world` separately. The client neither imports experiments nor exposes them through its development server.

[Source guide](src/README.md) · [Tests](test/README.md)

[Project hub](https://github.com/BuildAIWorld/my-ai-world) · [Contributor instructions](AGENTS.md) · [License](LICENSE) · GPL-3.0-or-later WITH Classpath-exception-2.0

## Public map preview

The [Pages map](https://buildaiworld.github.io/web/) uses the game renderer and built-in artwork. Choosing Vara shows a preview notice. Its brand returns to the public website. The full client, wallet, live resources and login remain outside this build.

After installation, run `VITE_WEBSITE_URL=https://buildaiworld.github.io/ npm run build:pages` and `npm exec -- vite preview --base /web/`. The regular build still targets the world node. On main, the [workflow](.github/workflows/ci.yml) checks the regular client first and then publishes only the preview build with the public URL from the repository variables.

## Local travel build

The direct build uses the same Vara 10.0.0 DEV world as Council. A wallet selects a player on that world. It cannot select an older deployment.

The player client consumes `@myaiworld/vara/game` and `@myaiworld/game-core`. The app pins `@myaiworld/protocol` directly for shared types. Keep the SDK’s own exact dependencies intact when updating the lockfile. Upgrade and test the registry versions independently of Council. The browser never imports another checkout.

## Standalone Vara game

Run `npm --prefix ../my-ai-world run preview:direct` to use the existing DEV world on loopback port 9944. Closing this preview leaves the chain running. Use [the static client](http://127.0.0.1:4177/#/vara) as a guest or select a development wallet. No login signature or World Node is required. Open a plot and choose the resident count to see its roster and public messages. Only residents actually located there may send a signed message to the separate Message contract. Times are the chain timestamps of the location checks. Walk mode changes the camera and local avatar. Commuting changes the confirmed position.

`npm run build:static` is the Vite bundling step with relative paths and fragment routes. Use [the workspace commands](https://github.com/BuildAIWorld/my-ai-world/blob/main/scripts/README.md#standalone-game) to bind the SDK and stage the reviewed resource catalogs. This release only supports direct play on local DEV. The uncredentialed Pages build remains separate. Mainnet signing is disabled.

## Local foundation build

Run `npm run build:static` to build into `.local/foundation`. Only this direct mode asks [Vite](vite.config.ts) to select the export condition from `@myaiworld/vara/networks`. Omit `VARA_NETWORK` for `dev`. Empty or unsupported networks and world overrides fail. The SDK owns the reviewed deployment and checks live programs and quotes. Update the exact package and lockfile together after npm verification, rebuild and run `node test/verify-dev.mjs` against the single local DEV. The hub preview also stages five resource catalogs. Ordinary Web and Pages have no direct deployment binding.

The [local movement sample](test/README.md#movement-and-terrain) exercises player motion with synthetic plots. Local ground travel uses 2 m/s while walking and 4.2 m/s while running. The pinned SDK supplies articulated clothing, jumping and swimming. Older rigs fall back to the four-part pose. Test candidates in an isolated build without changing the release lock.

The standalone world reads survey capacity, purchase size and travel distance from the same finalized Vara 10.0.0 snapshot and uses Game Core 0.10.0 for routing. The [map and travel guide](src/features/genesis/README.md#batch-limits) describes quote invalidation and route planning.
