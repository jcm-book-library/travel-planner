/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/travel-planner/',
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon-32.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Travel Planner',
        short_name: 'Planner',
        start_url: '/travel-planner/',
        scope: '/travel-planner/',
        display: 'standalone',
        background_color: '#05070a',
        theme_color: '#05070a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/travel-planner/index.html',
        // Includes the map library, its worker and the country shapes, so the plain globe opens offline.
        globPatterns: ['**/*.{js,mjs,css,html,json}'],
        // Adding a place needs a connection anyway.
        globIgnores: ['**/cities*.json'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
  },
})
