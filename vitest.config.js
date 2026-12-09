import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    testTimeout: 180_000,
    hookTimeout: 240_000,
    fileParallelism: false,
    setupFiles: ['tests/setup.js'],
  },
});
