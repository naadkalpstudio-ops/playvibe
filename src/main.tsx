import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Automatic PWA & Netlify deploy auto-update (skipWaiting + clientsClaim + instant reload)
if (typeof window !== 'undefined') {
  let hasReloaded = false;
  const triggerCleanReload = async () => {
    if (hasReloaded) return;
    hasReloaded = true;
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith('workbox-') || k.includes('playvibe'))
            .map((k) => caches.delete(k))
        );
      }
    } catch {
      // ignore cache cleanup errors
    }
    window.location.reload();
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      void triggerCleanReload();
    });
  }

  let swRegistration: ServiceWorkerRegistration | undefined;
  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (registration) {
        window.setInterval(() => {
          void registration.update().catch(() => {});
        }, 60 * 1000);
      }
    },
    onNeedRefresh() {
      void updateSW(true);
    },
  });

  // Check remote /version.json on focus, visibility return, online reconnect, and every 60s
  const checkLiveBuildVersion = async () => {
    try {
      if (swRegistration) {
        void swRegistration.update().catch(() => {});
      }
      if (!import.meta.env.PROD) return;
      const res = await fetch(`/version.json?t=${Date.now()}`, {cache: 'no-store'});
      if (!res.ok) return;
      const data = (await res.json()) as {buildId?: string};
      if (data?.buildId && typeof __BUILD_ID__ === 'string' && data.buildId !== __BUILD_ID__) {
        await triggerCleanReload();
      }
    } catch {
      // ignore offline/network errors
    }
  };

  window.addEventListener('focus', () => void checkLiveBuildVersion());
  window.addEventListener('online', () => void checkLiveBuildVersion());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkLiveBuildVersion();
    }
  });
  window.setInterval(() => void checkLiveBuildVersion(), 60 * 1000);
}

createRoot(document.getElementById('root')!).render(<App />);
