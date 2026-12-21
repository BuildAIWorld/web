import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  const apiHost = '127.0.0.1:' + (process.env.PORT || '3001')
  return {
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
      proxy: {
        // Keep the browser's Host so signed login messages bind to the visible origin.
        '/api': { target: 'http://' + apiHost, changeOrigin: false },
        '/ws': { target: 'ws://' + apiHost, ws: true },
      },
    },
  }
})
