import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { FORM_ENDPOINT } from './src/avisos/form.ts'

// Only this site's code can run, and data can only go to Firebase, the map tiles and the report form. Added at build
// time because the dev server needs inline scripts. Inline styles are needed by the map markers.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://tile.openstreetmap.org",
  "font-src 'self' data:",
  "media-src 'self' data:",
  `connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com ${FORM_ENDPOINT}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ')

// package.json is the only place where the version number is written.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// The app is served from the root of its own Hostinger site (public_html).
export default defineConfig({
  base: '/',
  // All three numbers: each report says exactly which version it is about.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Optional parts of jsPDF (drawing HTML and SVG) that are never used: about 400 KB less.
  build: { rolldownOptions: { external: ['html2canvas', 'dompurify', 'canvg'] } },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'csp',
      apply: 'build',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'PulpoPick',
        short_name: 'PulpoPick',
        description: 'Rutas de recogida: marca paradas con el GPS y recórrelas después.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a1118',
        theme_color: '#0a1118',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          // Smaller drawing: Android may crop this one to a circle.
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Only the app shell is cached (no offline maps, no Firestore data). mp3: recorded voice prompts.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2,mp3}'],
        // The icon font is large; raise the limit so the UI loads offline.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
      },
    }),
  ],
})
