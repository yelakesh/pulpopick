import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The app is served from a subfolder of the shared hosting (public_html/rutas).
export default defineConfig({
  base: '/rutas/',
  plugins: [react(), tailwindcss()],
})
