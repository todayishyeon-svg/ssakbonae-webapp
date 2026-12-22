import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // 홈 화면에 추가 (PWA). 서비스 워커는 앱 파일(빌드 결과)만 미리 저장한다.
    // Firestore·Google 로그인 요청은 runtimeCaching을 두지 않아 건드리지 않는다(Firestore는 자체 오프라인 저장을 쓴다).
    VitePWA({
      registerType: 'prompt', // 새 버전이 있으면 "새 버전이 있어요 [새로고침]" (components/UpdatePrompt.jsx)
      injectRegister: false,
      includeManifestIcons: false, // 아이콘은 globPatterns(png)로 이미 미리 저장된다 (중복 방지)
      manifest: {
        id: '/',
        name: '싹보내',
        short_name: '싹보내',
        description: '농가를 위한 고객·주문·송장 관리',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#15803D',
        background_color: '#F7F6F1',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,ico}'], // manifest.webmanifest는 플러그인이 직접 넣는다
        globIgnores: ['samples/**'], // 예시 파일은 받을 때만
        navigateFallback: '/index.html',
        // Firebase 로그인 도우미(/__/auth/…)는 서비스 워커가 가로채지 않는다
        navigateFallbackDenylist: [/^\/__\//],
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  build: {
    // 큰 라이브러리는 따로 묶어 첫 화면을 가볍게 하고, 앱만 바뀌면 라이브러리 파일은 다시 받지 않게 한다
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/xlsx/')) return 'xlsx';
          if (/[\\/]node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore)/.test(id)) return 'firestore';
          if (/[\\/]node_modules[\\/](@firebase|firebase)[\\/]/.test(id)) return 'firebase';
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|@remix-run)[\\/]/.test(id)) return 'react';
          return 'vendor';
        },
      },
    },
  },
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
});
