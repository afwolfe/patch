import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { marked } from 'marked'
import { defineConfig, type Plugin } from 'vite'

const rootPkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../package.json'), 'utf8'))

const POLICY_CSS = `:root{color-scheme:light dark}body{max-width:46rem;margin:0 auto;padding:1rem;font:16px/1.55 system-ui,sans-serif}
table{border-collapse:collapse;display:block;overflow-x:auto}td,th{border:1px solid #8886;padding:.4rem .6rem;text-align:left;vertical-align:top}code{font-size:.9em}`

/** Publishes docs/privacy-policy.md as privacy-policy.html, the URL registered with YNAB. */
function privacyPolicy(): Plugin {
  return {
    name: 'privacy-policy-page',
    apply: 'build',
    generateBundle() {
      const md = fs.readFileSync(path.resolve(import.meta.dirname, '../docs/privacy-policy.md'), 'utf8')
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy Policy: Glance for YNAB</title><style>${POLICY_CSS}</style></head><body>${marked.parse(md, { async: false })}</body></html>`
      this.emitFile({ type: 'asset', fileName: 'privacy-policy.html', source: html })
    },
  }
}

export default defineConfig({
  // GitHub Pages project site. The OAuth redirect URL depends on this path.
  base: '/glance-for-ynab/',
  define: { __APP_VERSION__: JSON.stringify(rootPkg.version) },
  plugins: [react(), tailwindcss(), privacyPolicy()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        callback: path.resolve(import.meta.dirname, 'oauth/callback.html'),
      },
    },
  },
})
