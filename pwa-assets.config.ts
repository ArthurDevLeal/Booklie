import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// A arte já é quadrada e sangrada no vinho: sem padding (o iOS arredonda sozinho).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { sizes: [512], padding: 0 },
    apple: { sizes: [180], padding: 0 },
  },
  images: ['public/amelie.png'],
})
