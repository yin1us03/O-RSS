// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import path from 'path'

const DEV_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' https: http: data: blob:; connect-src 'self' ws: wss: http://localhost:* https:; font-src 'self' https://fonts.gstatic.com data:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'; media-src 'self' https: http:;"

function devCspPlugin(): Plugin {
  return {
    name: 'openrss-dev-csp',
    transformIndexHtml(html, ctx) {
      if (!ctx.server) return html
      return html.replace(
        /<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/?>/i,
        `<meta http-equiv="Content-Security-Policy" content="${DEV_CSP}" />`
      )
    },
  }
}

export default defineConfig({
  root: 'src/renderer',
  base: './',
  plugins: [
    devCspPlugin(),
    react(),
    electron([
      {
        entry: path.resolve(__dirname, 'src/main/index.ts'),
        onstart(args) {
          args.startup()
        },
        vite: {
          build: {
            outDir: path.resolve(__dirname, 'dist/main'),
            rollupOptions: {
              external: ['better-sqlite3'],
            },
          },
        },
      },
      {
        entry: path.resolve(__dirname, 'src/preload/index.ts'),
        onstart(args) {
          args.reload()
        },
        vite: {
          build: {
            outDir: path.resolve(__dirname, 'dist/preload'),
            emptyOutDir: true,
            lib: {
              entry: path.resolve(__dirname, 'src/preload/index.ts'),
              formats: ['cjs', 'es'],
              fileName: (format) => (format === 'cjs' ? 'index.cjs' : 'index.mjs'),
            },
            rollupOptions: {
              output: {
                inlineDynamicImports: true,
                assetFileNames: '[name].[ext]',
              },
            },
          },
        },
      },
    ]),
    renderer(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/renderer'),
    },
  },
  build: {
    outDir: '../../dist/renderer',
    emptyOutDir: true,
  },
})
