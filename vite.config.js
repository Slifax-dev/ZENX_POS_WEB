import { env } from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode, isPreview }) => {
  const config = { plugins: [react(), tailwindcss()] }
  const siteUrl = loadEnv(mode, import.meta.dirname).VITE_SITE_URL
  const domain = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
  if (siteUrl || domain) {
    const origin = new URL(siteUrl || `https://${domain}`).origin
    config.plugins.push({
      name: 'social-preview-url',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const html = bundle['index.html']
          if (!html) return
          // Vite has already resolved the logo to its hashed asset path.
          html.source = html.source.replace(
            /(<meta property="og:image" content=")(\/[^"]+)"/,
            (_, prefix, path) => `${prefix}${new URL(path, origin).href}"`
          )
        },
      },
    })
  }
  if (command === 'serve' && !isPreview && mode === 'development') {
    const { VITE_API_BASE_URL: target } = loadEnv(mode, import.meta.dirname)
    if (!target) throw new Error('Missing VITE_API_BASE_URL')
    config.server = {
      // Uploaded files (company logo) live on the API server too.
      proxy: {
        '/api/': { target, changeOrigin: true },
        '/uploads/': { target, changeOrigin: true },
      },
    }
  }
  // Vercel proxies /api through the rewrite in vercel.json.
  if (config.server || (command === 'build' && env.VERCEL === '1')) {
    config.define = { 'import.meta.env.VITE_API_BASE_URL': 'window.location.origin' }
  }
  return config
})
