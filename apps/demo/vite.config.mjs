import { defineConfig } from 'vite';

export default defineConfig({
  base: '/oldtab/',
  build: { target: 'es2024', outDir: 'dist/oldtab' },
  worker: { format: 'es' },
});
