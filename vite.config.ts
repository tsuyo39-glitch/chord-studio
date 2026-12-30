import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // 演奏や編集の最中に勝手に再読み込みしないよう、更新はボタンで確認する
      registerType: 'prompt',
      manifest: {
        id: './',
        name: 'Chord Studio',
        short_name: 'Chord Studio',
        description: 'コードを選ぶだけで、ピアノとベースとドラムの曲が作れるアプリ',
        lang: 'ja',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#17161d',
        theme_color: '#17161d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // ピアノ音源も含めて、オフラインで全機能が動くようにする
        globPatterns: ['**/*.{js,css,html,svg,png,mp3}'],
      },
    }),
  ],
})
