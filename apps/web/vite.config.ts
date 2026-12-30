import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Layer 4 of SECURITY 2.2. It is inherited by the blob: documents of the book. Only the build gets it:
 * the development server needs inline scripts. The Android app reaches the server the user chooses, so
 * any address is allowed here (the app itself refuses plain HTTP outside the local network, ADR 0008); the server sends a stricter policy to the web app it serves. Images,
 * fonts and styles stay local, and scripts from a book never run.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline' blob:",
  "img-src 'self' blob: data:",
  "font-src 'self' blob: data:",
  "media-src 'self' blob:",
  'frame-src blob:',
  "connect-src 'self' blob: https: http:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

const contentSecurityPolicy: Plugin = {
  name: 'mimir-csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
};

export default defineConfig({
  plugins: [
    react(),
    contentSecurityPolicy,
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Mimir',
        short_name: 'Mimir',
        description: 'Leitor de EPUB que funciona sem internet.',
        lang: 'pt-BR',
        start_url: '.',
        display: 'standalone',
        background_color: '#080808',
        theme_color: '#080808',
        icons: [
          { src: 'mimir-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'mimir-icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'mimir-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Everything the app needs to run is cached on the first visit, including fonts and SQLite.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm}'],
        maximumFileSizeToCacheInBytes: 5 * 2 ** 20,
      },
    }),
  ],
  base: './',
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  build: { target: 'es2024', assetsInlineLimit: 0 },
});
