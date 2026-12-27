import fs from 'fs';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    {
      name: 'wasm-binary',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('.wasm')) {
          const b64 = fs.readFileSync(id).toString('base64');
          return `export default Uint8Array.from(atob(${JSON.stringify(b64)}), c => c.charCodeAt(0));`;
        }
      }
    }
  ],
  test: {
    environment: 'jsdom',
    exclude: ['**/node_modules/**', '**/dist/**', '**/.direnv/**'],
    include: ['tests/**/*.{test,spec}.js']
  },
});
