import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { DEFAULT_SERVER_PORT } from '../shared/constants.js'

const apiOrigin = process.env.TRAPFORGE_API_ORIGIN || `http://127.0.0.1:${DEFAULT_SERVER_PORT}`
const proxy = {
  '/socket.io': { target: apiOrigin, ws: true },
  '/api': { target: apiOrigin },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
    proxy,
  },
  preview: { proxy },
})
