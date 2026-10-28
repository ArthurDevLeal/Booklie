import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      pwaAssets: { config: true },
      // fonte e Amelie no precache: o app abre offline já com a cara certa
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,ico}'] },
      manifest: {
        name: 'BookLie',
        short_name: 'BookLie',
        description: 'Sua estante, suas metas de leitura e a Amelie torcendo por você.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FDF1F4',
        theme_color: '#FDF1F4',
      },
    }),
  ],
})
