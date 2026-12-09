import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { DEFAULT_SERVER_PORT } from '../shared/constants.js'

const apiOrigin = process.env.TRAPFORGE_API_ORIGIN || `http://127.0.0.1:${DEFAULT_SERVER_PORT}`
const proxy = {
  '/socket.io': { target: apiOrigin, ws: true },
  '/api': { target: apiOrigin },
}

function requireSitesBackend(mode) {
  const { VITE_GAME_SERVER_URL } = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)))
  const backend = URL.parse(VITE_GAME_SERVER_URL ?? '')
  const local = /^(?:.*\.)?localhost\.?$|^127\.|^\[::1?\]$|^0\.0\.0\.0$/i

  if (!backend || backend.protocol !== 'https:' || local.test(backend.hostname) ||
      backend.username || backend.password || backend.pathname !== '/' || backend.search || backend.hash) {
    throw new Error('Set VITE_GAME_SERVER_URL to the public HTTPS origin of the TrapForge game server before building for Sites.')
  }
}

export default defineConfig(({ mode }) => {
  if (mode === 'sites') requireSitesBackend(mode)

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
      proxy,
    },
    preview: { proxy },
    build: mode === 'sites'
      ? { outDir: fileURLToPath(new URL('../dist/client/', import.meta.url)), emptyOutDir: true }
      : undefined,
  }
})
