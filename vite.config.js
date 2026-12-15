import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200 }, esbuild: { target: 'es2022' }, optimizeDeps: { esbuildOptions: { target: 'es2022' } } });
