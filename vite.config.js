import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  server: {
    port: 8001,
    host: true,
    fs: {
      // Allow serving files from wasm-geometry/pkg for dev mode
      allow: ['.', 'wasm-geometry/pkg'],
    },
  },
  build: {
    target: 'esnext',
  },
  optimizeDeps: {
    // Don't pre-bundle the WASM module - it needs special handling
    exclude: ['svgnest_wasm'],
  },
  worker: {
    format: 'es',
  },
  resolve: {
    alias: {
      // Allow importing from wasm-geometry/pkg in dev mode
      'wasm-geometry': path.resolve(__dirname, 'wasm-geometry'),
    },
  },
});
