import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../../', '')
  const backend = '127.0.0.1:' + (env.PORT || '3001')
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
          '**/.local/vara/**',
        ],
      },
      watch: { ignored: ['**/.local/vara/**'] },
      proxy: {
        '/api': 'http://' + backend,
        '/ws': { target: 'ws://' + backend, ws: true },
      },
    },
  }
})
