import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// D26: favicon and PWA icons come from suss.png. The source is 427×529, so the square icons are padded; icons that
// can't be transparent (maskable, Apple touch) sit on the brand cream.
const cream = { background: '#F4E9E2', fit: 'contain' } as const

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: cream },
    apple: { ...preset.apple, resizeOptions: cream },
  },
  images: ['public/suss.png'],
})
