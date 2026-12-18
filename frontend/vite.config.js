import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(import.meta.dirname),
  base: '/static/',
  publicDir: resolve(import.meta.dirname, 'public'),
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/healthz': 'http://127.0.0.1:8000',
      '/manifest.webmanifest': 'http://127.0.0.1:8000',
      '/sw.js': 'http://127.0.0.1:8000',
      '/static': 'http://127.0.0.1:8000',
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
      },
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, '../static'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
