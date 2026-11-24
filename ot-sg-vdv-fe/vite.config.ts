/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { resolveAppVersion } from './src/lib/app-version.ts'

// Date formatting in tests must not depend on the machine: the app's users are in Serbia.
process.env.TZ = 'Europe/Belgrade'

export default defineConfig(({ mode }) => {
  // The repo-root .env is the single source for the Google client id in local dev.
  const rootEnv = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '')
  // Same BUILD_NUMBER (set by CI/CD, default "develop") as the backend's Maven version.
  const appVersion = resolveAppVersion(process.env.BUILD_NUMBER)
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        // Icons are generated into public/ by `pwa-assets-generator` (pwa-assets.config.ts).
        includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
        manifest: {
          id: '/',
          name: 'Од врата до врата Стари град',
          short_name: 'ВдВ Стари град',
          description: 'Управљање активистима и акцијама кампање од врата до врата',
          lang: 'sr-Cyrl',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: '#B40000',
          background_color: '#F4E9E2',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        // App shell only: no API or data caching.
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
          // /pocetna must always come from nginx; suss.png is only the icon-generator source.
          globIgnores: ['pocetna.html', 'suss.png'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/pocetna/],
          runtimeCaching: [],
        },
      }),
      {
        name: 'app-version-meta',
        transformIndexHtml: () => [
          { tag: 'meta', attrs: { name: 'app-version', content: appVersion }, injectTo: 'head' },
        ],
      },
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    define: {
      'import.meta.env.VITE_GOOGLE_CLIENT_ID': JSON.stringify(
        process.env.VITE_GOOGLE_CLIENT_ID ?? rootEnv.GOOGLE_CLIENT_ID ?? '',
      ),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
    },
    server: { proxy: { '/api': 'http://localhost:8080' } },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})
