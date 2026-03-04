import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  root: '.',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      filename: 'sw.js',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icons/kllino_logo_*.png'],
      manifest: false,
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/\.(?:png|jpg|jpeg|svg|gif|webp|ico|woff|woff2|ttf|eot)$/],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // Supabase API cache - NEVER cache auth endpoints to prevent token issues
            urlPattern: ({ url }) => {
              const isSupabase = /^https:\/\/.*\.supabase\.co\/.*/i.test(url.href)
              const isAuth = url.pathname.includes('/auth/')
              // Only cache non-auth Supabase requests
              return isSupabase && !isAuth
            },
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api-cache-v5',
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 5 },
              networkTimeoutSeconds: 10
            }
          },
          {
            urlPattern: /\.(?:js|css)$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'assets-cache-v5',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
              networkTimeoutSeconds: 5
            }
          }
        ]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    rollupOptions: { input: { main: 'index.html' } },
    outDir: 'dist'
  },
  server: { host: '0.0.0.0', port: 5174, strictPort: false },
  optimizeDeps: { exclude: ['lucide-react'] }
});
