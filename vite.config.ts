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
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,ico}'],
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            // capas (Open Library redireciona 2x até o archive.org; Google Books): baixa uma vez e serve do aparelho.
            // só <img> comum (no-cors): o spineColor pede com CORS e não pode receber a resposta opaca daqui
            urlPattern: ({ request, sameOrigin }) => !sameOrigin && request.destination === 'image' && request.mode === 'no-cors',
            handler: 'CacheFirst',
            options: {
              cacheName: 'covers',
              // 0 = resposta opaca (Google não manda CORS); shortcut: um 404 opaco fica guardado e a capa cai no placeholder, como já cairia
              cacheableResponse: { statuses: [0, 200] },
              // 60: resposta opaca conta ~7 MB de cota no Chrome, não o tamanho real
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365, purgeOnQuotaError: true },
            },
          },
        ],
      },
      manifest: {
        name: 'BookLie',
        short_name: 'BookLie',
        description: 'Sua estante, suas metas de leitura e a Amelie torcendo por você.',
        lang: 'pt-BR',
        // tela cheia: no Android esconde a barra de status e a de navegação (o app vira uma coisa só); o iPhone trata como standalone
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#F4F0F1', // --bg do tema claro (tokens.css)
        theme_color: '#F4F0F1',
      },
    }),
  ],
})
