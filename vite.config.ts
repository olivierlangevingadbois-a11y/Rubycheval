import { defineConfig } from 'vite';

// Le mode « apercu » regroupe tout dans une seule page HTML (voir scripts/apercu.mjs).
export default defineConfig(({ mode }) => ({
  base: './',
  assetsInclude: ['**/*.bin'],
  build: {
    target: 'chrome91', // WebView des tablettes Fire (Fire OS 7 et 8)
    outDir: mode === 'apercu' ? 'dist-apercu' : 'dist',
    assetsInlineLimit: mode === 'apercu' ? 10_000_000 : 4096,
    chunkSizeWarningLimit: 1200,
  },
}));
