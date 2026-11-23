/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { resolveAppVersion } from './src/lib/app-version.ts'

export default defineConfig(({ mode }) => {
  // The repo-root .env is the single source for the Google client id in local dev.
  const rootEnv = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '')
  // Same BUILD_NUMBER (set by CI/CD, default "develop") as the backend's Maven version.
  const appVersion = resolveAppVersion(process.env.BUILD_NUMBER)
  return {
    plugins: [
      react(),
      tailwindcss(),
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
