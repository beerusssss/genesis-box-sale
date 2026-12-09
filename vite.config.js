import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  root: 'web',
  publicDir: 'public',
  plugins: [react()],
  resolve: { alias: { '@cfg': path.resolve('config/sale.config.json') } },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { port: 5173, host: true, fs: { allow: ['..'] } },
  define: { 'process.env': {} },
});
