import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['zcf-logo.jpg', 'icons/zcf-192.png', 'icons/zcf-512.png', 'icons/zcf-192.svg', 'icons/zcf-512.svg'],
      manifest: {
        name: 'জিয়া সাইবার ফোর্স - ZCF',
        short_name: 'ZCF',
        description: 'ZCF সদস্য পোস্ট, র‍্যাংক এবং নির্বাচন ব্যবস্থাপনা',
        start_url: '/',
        display: 'standalone',
        background_color: '#f7f6ea',
        theme_color: '#0c5a1e',
        lang: 'bn',
        icons: [
          { src: '/icons/zcf-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: '/icons/zcf-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html'
      }
    })
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000'
    }
  }
});