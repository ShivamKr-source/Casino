import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 75_000 },
  esbuild: { jsx: 'automatic' },
})
