import { createHash } from 'node:crypto'
import { validateDeployment } from '@myaiworld/vara/node'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { icons } from '@myaiworld/assets/node'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function devWorld() {
  const data = readFileSync(new URL('./game-dev-v29.json', import.meta.url))
  if (
    createHash('sha256').update(data).digest('hex') !==
    'e478cd3d9030de1440e88d81efa24b7f78749f52e9eb81edfd67bc056a63ec63'
  )
    throw Error('Untrusted DEV game configuration')
  return validateDeployment(JSON.parse(data.toString()), 'game').world
}

export default defineConfig(({ mode }) => {
  const apiHost = '127.0.0.1:' + (process.env.PORT || '3001')
  const network = process.env.VARA_NETWORK || 'dev'
  const foundation = mode === 'direct' && network === 'dev'
  if (process.env.MAW_FOUNDATION === '1' && !foundation)
    throw Error('Foundation requires a direct DEV build')
  if (mode === 'direct' && !foundation) throw Error('This SDK only supports local DEV')
  return {
    define: foundation ? { __foundationWorld: JSON.stringify(devWorld()) } : undefined,
    build:
      mode === 'direct'
        ? {
            outDir: '.local/foundation',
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
    publicDir: icons,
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
