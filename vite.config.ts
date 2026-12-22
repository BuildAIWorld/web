import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function devWallet() {
  const sdk = resolve(process.env.MAW_FOUNDATION_SDK_DIR || '../blockchain/vara/dist')
  const world = JSON.parse(readFileSync(join(sdk, 'foundation.world.json'), 'utf8'))
  const pins = JSON.parse(readFileSync(join(sdk, 'foundation.council.json'), 'utf8'))
  const gameOnly = Object.hasOwn(world, 'game')
  const pin = gameOnly ? world.game : pins[0]
  const count = gameOnly ? 7 : 10
  const wallet = join(sdk, 'foundation.wallet.mjs')
  // The DEV wallet is prebundled with its own pins. Catch a stale bundle before serving it.
  const source = readFileSync(wallet, 'utf8')
  if (
    !Array.isArray(pins) ||
    pins.length !== (gameOnly ? 0 : 1) ||
    Boolean(pin?.root?.charter) === gameOnly ||
    pin?.deployment !== 28 ||
    pin.abi !== 28 ||
    pin.root?.address !== world.registry ||
    pin.root?.origin !== world.world ||
    pin.block !== world.first ||
    !Array.isArray(pin.codes) ||
    pin.codes.length !== count ||
    new Set(pin.codes).size !== count ||
    pin.root?.code !== pin.codes[0] ||
    ![pin.network, pin.block, pin.root.address, pin.root.origin, pin.birth, ...pin.codes].every(
      (id) => typeof id === 'string' && /^0x[0-9a-f]{64}$/.test(id) && !/^0x0+$/.test(id),
    ) ||
    ![pin.network, world.first, world.world, world.registry, ...pin.codes].every((id) => source.includes(id))
  )
    throw Error('Inconsistent DEV game bundle. Run foundation:browser in blockchain/vara.')
  return wallet
}

export default defineConfig(({ mode }) => {
  const apiHost = '127.0.0.1:' + (process.env.PORT || '3001')
  const network = process.env.VARA_NETWORK || 'dev'
  const foundation = mode === 'direct' && network === 'dev'
  if (process.env.MAW_FOUNDATION === '1' && !foundation)
    throw Error('Foundation requires a direct DEV build')
  if (mode === 'direct' && !foundation && (network !== 'test' || !process.env.MAW_DISPOSABLE))
    throw Error('Use the verified testnet manifest build for a non-DEV game')
  return {
    resolve: foundation
      ? {
          alias: {
            '@myaiworld/vara/wallet': devWallet(),
          },
        }
      : undefined,
    build:
      mode === 'direct'
        ? {
            outDir: foundation ? '.local/foundation' : '.local/testnet',
          }
        : undefined,
    plugins: [
      react(),
      mode === 'pages' && {
        name: 'public-map-entry',
        transformIndexHtml: {
          order: 'pre',
          handler: (html) => html.replace('/src/main.tsx', '/src/pages.tsx'),
        },
      },
      {
        name: 'gzip-web-assets',
        apply: 'build',
        async writeBundle({ dir }, bundle) {
          if (!dir || mode === 'pages') return
          for (const file of Object.values(bundle)) {
            if (!/^assets\/.+\.(js|css)$/.test(file.fileName)) continue
            const source = file.type === 'chunk' ? file.code : file.source
            const compressed = gzipSync(source)
            if (compressed.length < Buffer.byteLength(source))
              await writeFile(join(dir, file.fileName + '.gz'), compressed)
          }
        },
      },
    ],
    publicDir: fileURLToPath(
      new URL('system/static/', import.meta.resolve('@myaiworld/assets/package.json')),
    ),
    // Avoid reloading the form the first time a lazy character preview opens.
    optimizeDeps: { include: ['@babylonjs/core/Meshes/transformNode.js'] },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      // Do not serve local wallet files through Vite's workspace /@fs/ route.
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/mnemonic-seed.txt*',
          '**/.local/**',
          '**/world-node/**',
          '**/experiments/**',
          '**/assets/organizations/**',
          '**/blockchain/*/scripts/**',
          '**/blockchain/*/node/**',
          '**/blockchain/*/contracts/**',
        ],
      },
      watch: { ignored: ['**/.local/**'] },
      proxy:
        mode === 'direct'
          ? undefined
          : {
              // Keep the browser's Host so signed login messages bind to the visible origin.
              '/api': { target: 'http://' + apiHost, changeOrigin: false },
              '/ws': { target: 'ws://' + apiHost, ws: true },
            },
    },
  }
})
