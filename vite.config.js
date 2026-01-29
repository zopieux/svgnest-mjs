import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 8001,
    host: true,
  },
  build: {
    target: 'esnext',
  },
});
