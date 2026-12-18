import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => {
  const backend = '127.0.0.1:' + (process.env.PORT || '3001')
  return {
    plugins: [react()],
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
          '**/backend/**',
          '**/blockchain/*/scripts/**',
          '**/blockchain/*/node/**',
          '**/blockchain/*/contracts/**',
        ],
      },
      watch: { ignored: ['**/.local/**'] },
      proxy: {
        // Keep the browser's Host so signed login messages bind to the visible origin.
        '/api': { target: 'http://' + backend, changeOrigin: false },
        '/ws': { target: 'ws://' + backend, ws: true },
      },
    },
  }
})
