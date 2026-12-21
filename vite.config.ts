import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => {
  const apiHost = '127.0.0.1:' + (process.env.PORT || '3001')
  return {
    plugins: [react()],
    publicDir: fileURLToPath(new URL('../assets/system/static/', import.meta.url)),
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
