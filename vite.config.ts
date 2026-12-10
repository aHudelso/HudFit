import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
// @ts-expect-error plain JS module
import { kitPlugin } from './scripts/kit-plugin.mjs';
// @ts-expect-error plain JS module
import { ocrPlugin } from './scripts/ocr-plugin.mjs';

// GitHub Pages serves the site from /<repo name>/. The deploy workflow passes the exact path.
const base = process.env.BASE_PATH ? process.env.BASE_PATH.replace(/\/?$/, '/') : '/HudFit/';

// Only let the app run its own code and talk to GitHub. This protects the saved token.
const csp = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "connect-src 'self' https://api.github.com", "manifest-src 'self'", "worker-src 'self'", "font-src 'self'",
  "base-uri 'none'", "form-action 'none'",
].join('; ');

export default defineConfig({
  base,
  plugins: [
    svelte(),
    kitPlugin(),
    ocrPlugin(),
    {
      name: 'hudfit-csp',
      apply: 'build',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' as const }],
    },
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'HudFit', short_name: 'HudFit', description: 'Fitness and lifestyle coaching',
        display: 'standalone', orientation: 'portrait', start_url: base, scope: base,
        background_color: '#0a101d', theme_color: '#0a101d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png}'], cleanupOutdatedCaches: true,
        // The label reader is big, so it's only downloaded when it's first used. After that, it works offline.
        globIgnores: ['ocr/**'],
        runtimeCaching: [{ urlPattern: /\/ocr\/[0-9a-f]+\//, handler: 'CacheFirst', options: { cacheName: 'label-reader', expiration: { maxEntries: 3 }, cacheableResponse: { statuses: [200] } } }],
      },
    }),
  ],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 20000 },
});
