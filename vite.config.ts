/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const walletBuild = (file: string) =>
  fileURLToPath(new URL(`./node_modules/@solana/kit-plugin-wallet/dist/${file}`, import.meta.url));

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
    // Vitest resolves the "node" build, where the wallet plugin skips wallet discovery (it is SSR-safe), so
    // the page tests load its browser build, as Vite does for the site.
    alias: [
      { find: /^@solana\/kit-plugin-wallet$/, replacement: walletBuild('index.browser.mjs') },
      { find: /^@solana\/kit-plugin-wallet\/react$/, replacement: walletBuild('react/index.browser.mjs') },
    ],
  },
});
