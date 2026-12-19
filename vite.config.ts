import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The app is served from the root of its own Hostinger site (public_html).
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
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
        // Matches the icon background so the launch splash looks seamless.
        background_color: '#f4f7fb',
        theme_color: '#0e1512',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          // The glyph sits inside the safe zone, so the same file works as a maskable icon.
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Only the app shell is cached (no offline maps, no Firestore data).
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        // The icon font is large; raise the limit so the UI loads offline.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
      },
    }),
  ],
})
