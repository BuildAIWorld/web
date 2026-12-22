# My AI World · Web

The browser client handles maps, 3D scenes, input and wallet interactions. It loads [system artwork](https://github.com/BuildAIWorld/assets/blob/main/system/README.md) on demand and calls the shared game rules and chain SDK. Display state cannot establish ownership. Never load organization submissions directly into the app.

## Local setup

Use Node.js 24. Follow the [package build instructions](https://github.com/BuildAIWorld/my-ai-world/blob/main/scripts/README.md#rebuild-the-private-packages) with the revisions in [game.json](https://github.com/BuildAIWorld/my-ai-world/blob/main/game.json). Once both digests pass, place `myaiworld-assets-0.2.0.tgz` and `myaiworld-vara-0.2.0.tgz` in this repository’s root. The lockfile checks both archives. Keep them out of Git.

```sh
npm ci
# For this development checkout run the local build below before checking.
npm --prefix ../my-ai-world run build:client
```

Run `npm run dev` for development or `npm run build` for a production build. Vite proxies `/api` and `/ws` to the local world node while preserving the browser origin for login.

The home entry uses a small inline star field in [index.html](index.html). [WorldMap](src/features/world/README.md) renders language and navigation before the asynchronous globe and sky data arrive.

## Artwork and resource updates

The [application](src/app/README.md) coordinates updates. Each [scene adapter](src/engine/README.md) loads and releases its own rendering resources.

- The home map can replace [official cottages](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md) independently of the build.
- Plot views support [tree colors](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#tree-colors), [species](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#tree-models-and-species), [seasonal trees](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#seasons-and-canopy-snow), [ground and ore](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#ground-and-ore), [mountains](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#mountains-and-slope-snow) and [water, ice and snow](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#water-ice-and-snow).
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

The resident travel client needs the matching Game Core, Assets and Vara builds from the development workspace. After the baseline installation, run `npm run build:client` in the sibling my-ai-world hub. Pass `-- /absolute/path/to/vara` for a trusted isolated Vara source build. Repeat after `npm ci`, which restores the earlier release packages. Only a client compiled with the target world's verified deployment manifest can interact with it.

## Standalone Vara game

Run `npm --prefix ../my-ai-world run preview:direct` to use the existing DEV world on loopback port 9944. Closing this preview leaves the chain running. Use [the static client](http://127.0.0.1:4177/#/vara) as a guest or select a development wallet. No login signature or World Node is required. Open a plot and choose the resident count to see its roster and public messages. Only residents actually located there may send a signed message to the separate Message contract. Times are the chain timestamps of the location checks. Walk mode changes the camera and local avatar. Commuting changes the confirmed position.

`npm run build:static` is the Vite bundling step with relative paths and fragment routes. Use [the workspace commands](https://github.com/BuildAIWorld/my-ai-world/blob/main/scripts/README.md#standalone-game) to bind the SDK and stage the reviewed resource catalogs. Use an isolated HTTPS origin for a testnet game. The uncredentialed Pages build remains separate. Mainnet signing is disabled.

## Local foundation build

Run `npm run build:static` for the DEV client in `.local/foundation`. The build uses `foundation.wallet.mjs`, `foundation.world.json` and `foundation.council.json` from the sibling `blockchain/vara/dist` or `MAW_FOUNDATION_SDK_DIR`. Generate them together with `npm run foundation:browser` in the Vara workspace. New DEV games use a seven-program game pin and an empty Council list. Existing ten-program worlds require the matching Council pin. Both require deployment and ABI 28. Use the hub’s `npm run build:client` to stage matching local game-core and Vara packages before bundling. The wallet hides workshop and governance controls in either case. The build checks the manifests against each other and the bundled identifiers. The SDK verifies the live chain and encodes transactions. Use the hub preview to include the five resource catalogs. Ordinary builds and Pages do not select this adapter.
