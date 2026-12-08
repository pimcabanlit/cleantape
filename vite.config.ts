/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Only VITE_-prefixed variables reach the browser; none may hold a secret (a test checks .env names).
  envPrefix: 'VITE_',
  build: {
    // No source maps in production: they would publish the source, and the key rule covers them (CLAUDE.md).
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
