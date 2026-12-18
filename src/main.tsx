import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {hasError: false, errorMessage: ''};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected playback or UI error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('PlayVibe recovered from error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      const preserveKeys = new Set([
        'playvibe_user',
        'playvibe_user_backup',
        'playvibe_saved_accounts',
        'playvibe_accounts_backup',
        'playvibe_owner_ads',
        'playvibe_studio_app_url',
      ]);
      const keysToClear: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && !preserveKeys.has(k)) {
          keysToClear.push(k);
        }
      }
      keysToClear.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C10] text-white flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#12131A] border border-cyan-500/35 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#00D2FF] to-[#8B5CF6] flex items-center justify-center text-xl font-black text-[#0B0C10]">
              !
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold">PlayVibe hit a quick glitch</h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                Tap Reload to recover immediately without losing your account or uploaded videos.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#00D2FF] to-[#3B82F6] text-[#0B0C10] text-xs font-extrabold hover:opacity-95"
              >
                Reload PlayVibe
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="flex-1 h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200"
              >
                Clear Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Automatic PWA & Netlify deploy auto-update (guarded for sandboxed iframes)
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
            .filter(
              (k) =>
                k !== 'playvibe-offline-buffer-v1' &&
                k !== 'playvibe-media-v32' &&
                (k.startsWith('workbox-') || k.includes('playvibe'))
            )
            .map((k) => caches.delete(k))
        );
      }
    } catch {
      // ignore cache cleanup errors
    }
    window.location.reload();
  };

  let swRegistration: ServiceWorkerRegistration | undefined;
  try {
    if ('serviceWorker' in navigator) {
      if (import.meta.env.PROD) {
        let shouldReloadOnControllerChange = Boolean(navigator.serviceWorker.controller);

        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!shouldReloadOnControllerChange) return;
          void triggerCleanReload();
        });

        void navigator.serviceWorker
          .register('/sw.js', {scope: '/', updateViaCache: 'none'})
          .then((registration) => {
            swRegistration = registration;

            if (registration.waiting) {
              shouldReloadOnControllerChange = true;
              registration.waiting.postMessage({type: 'SKIP_WAITING'});
            }

            registration.addEventListener('updatefound', () => {
              const installing = registration.installing;
              if (!installing) return;
              if (registration.active || navigator.serviceWorker.controller) {
                shouldReloadOnControllerChange = true;
              }
              installing.addEventListener('statechange', () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  shouldReloadOnControllerChange = true;
                  installing.postMessage({type: 'SKIP_WAITING'});
                }
              });
            });

            void navigator.serviceWorker.ready.then(() => {
              shouldReloadOnControllerChange = true;
            });

            void registration.update().catch(() => {});
            window.setInterval(() => {
              void registration.update().catch(() => {});
            }, 60 * 1000);
          })
          .catch(() => {});
      } else {
        void navigator.serviceWorker
          .getRegistrations()
          .then((regs) =>
            Promise.all(
              regs
                .filter((r) => r.active?.scriptURL?.includes('dev-sw'))
                .map((r) => r.unregister())
            )
          )
          .catch(() => {});
      }
    }
  } catch {
    // ignore service worker restrictions in sandboxed preview iframes
  }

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

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
