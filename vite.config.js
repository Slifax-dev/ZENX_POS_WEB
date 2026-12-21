import { env } from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode, isPreview }) => {
  const config = { plugins: [react(), tailwindcss()] }
  if (command === 'serve' && !isPreview && mode === 'development') {
    const { VITE_API_BASE_URL: target } = loadEnv(mode, import.meta.dirname)
    if (!target) throw new Error('Missing VITE_API_BASE_URL')
    config.server = {
      proxy: { '/api/': { target, changeOrigin: true } },
    }
  }
  // Vercel rewrites /api requests to the production backend.
  if (config.server || (command === 'build' && env.VERCEL === '1')) {
    config.define = { 'import.meta.env.VITE_API_BASE_URL': 'window.location.origin' }
  }
  return config
})
