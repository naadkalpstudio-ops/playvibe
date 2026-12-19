const SW_BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'v33';
const APP_SHELL_CACHE = 'playvibe-app-' + SW_BUILD_ID;
const MEDIA_CACHE = 'playvibe-media-v33';
const OFFLINE_VIDEO_CACHE = 'playvibe-offline-buffer-v1';
const SHORTS_CACHE = 'playvibe-shorts-cache-v1';
const KEEP_CACHES = new Set([APP_SHELL_CACHE, MEDIA_CACHE, OFFLINE_VIDEO_CACHE, SHORTS_CACHE]);

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => !KEEP_CACHES.has(key))
            .map((key) => caches.delete(key))
        );
      } catch {
        // ignore cache cleanup failure
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isVideoRequest(req, urlObj) {
  const dest = req.destination || '';
  const rangeHeader = req.headers.get('range');
  const url = urlObj.href;
  return (
    dest === 'video' ||
    Boolean(rangeHeader) ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(urlObj.pathname) ||
    url.includes('/video/upload/')
  );
}

function isAppShellOrBundle(req, urlObj) {
  if (req.mode === 'navigate' || req.destination === 'document') {
    return true;
  }
  if (urlObj.origin !== self.location.origin) {
    return false;
  }
  const pathname = urlObj.pathname || '/';
  if (pathname === '/' || pathname === '/index.html') {
    return true;
  }
  if (
    req.destination === 'script' ||
    req.destination === 'style' ||
    /\.(html|js|mjs|css)(\?|$)/i.test(pathname)
  ) {
    return true;
  }
  return false;
}

function isCacheableMediaOrFont(req, urlObj) {
  const dest = req.destination || '';
  if (dest === 'image' || dest === 'font') {
    return true;
  }
  if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)(\?|$)/i.test(urlObj.pathname)) {
    return true;
  }
  if (
    urlObj.hostname === 'fonts.googleapis.com' ||
    urlObj.hostname === 'fonts.gstatic.com'
  ) {
    return true;
  }
  return false;
}

async function handleVideoWithOfflineFallback(req) {
  const rangeHeader = req.headers.get('range');
  try {
    return await fetch(req);
  } catch (err) {
    const reqKey = new Request(req.url);
    const longCache = await caches.open(OFFLINE_VIDEO_CACHE);
    let cached = await longCache.match(reqKey);
    if (!cached) {
      const shortsCache = await caches.open(SHORTS_CACHE);
      cached = await shortsCache.match(reqKey);
    }
    if (!cached) {
      throw err;
    }

    const buf = await cached.arrayBuffer();
    const total = buf.byteLength;
    if (!total || total <= 0) {
      throw err;
    }
    const contentType = cached.headers.get('Content-Type') || 'video/mp4';

    if (rangeHeader) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      const start = match ? Math.min(total - 1, Number(match[1]) || 0) : 0;
      const reqEnd = match && match[2] ? Number(match[2]) : total - 1;
      const end = Math.min(total - 1, Math.max(start, reqEnd));
      const sliced = buf.slice(start, end + 1);

      return new Response(sliced, {
        status: 206,
        statusText: 'Partial Content',
        headers: {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(sliced.byteLength),
        },
      });
    }

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(total),
      },
    });
  }
}

async function handleNetworkFirstAppAsset(req, urlObj) {
  const isSameOrigin = urlObj.origin === self.location.origin;
  try {
    const networkRequest = isSameOrigin
      ? new Request(req.url, { cache: 'no-store', credentials: 'same-origin' })
      : req;
    const networkResponse = await fetch(networkRequest);

    if (networkResponse && networkResponse.ok && isSameOrigin) {
      const contentType = networkResponse.headers.get('content-type') || '';
      const isBundle = /\.(js|mjs|css)(\?|$)/i.test(urlObj.pathname);
      if (!isBundle || !contentType.includes('text/html')) {
        const cache = await caches.open(APP_SHELL_CACHE);
        const cacheKey =
          req.mode === 'navigate' && urlObj.pathname !== '/' && urlObj.pathname !== '/index.html'
            ? new Request('/index.html')
            : req;
        await cache.put(cacheKey, networkResponse.clone()).catch(() => {});
      }
    }
    return networkResponse;
  } catch (err) {
    const cache = await caches.open(APP_SHELL_CACHE);
    const cached = await cache.match(req);
    if (cached) {
      return cached;
    }
    if (req.mode === 'navigate' || req.destination === 'document') {
      const fallback = (await cache.match('/index.html')) || (await cache.match('/'));
      if (fallback) {
        return fallback;
      }
    }
    throw err;
  }
}

async function handleMediaCacheFirst(req) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(req);

  const networkFetch = fetch(req)
    .then(async (res) => {
      if (res && (res.ok || res.type === 'opaque')) {
        await cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    })
    .catch(() => null);

  if (cached) {
    void networkFetch;
    return cached;
  }

  const netRes = await networkFetch;
  if (netRes) {
    return netRes;
  }
  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let urlObj;
  try {
    urlObj = new URL(req.url);
  } catch {
    return;
  }

  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return;

  // Never intercept version checks, SW script, manifests, API routes, or external auth/DB traffic
  if (
    urlObj.origin === self.location.origin &&
    (urlObj.pathname === '/sw.js' ||
      urlObj.pathname === '/version.json' ||
      urlObj.pathname === '/manifest.webmanifest' ||
      urlObj.pathname === '/manifest.json' ||
      urlObj.pathname.startsWith('/api/') ||
      urlObj.pathname.startsWith('/__/'))
  ) {
    return;
  }

  if (
    urlObj.hostname.includes('googleapis.com') &&
    !urlObj.hostname.startsWith('fonts.') &&
    !urlObj.hostname.startsWith('commondatastorage.')
  ) {
    return;
  }
  if (
    urlObj.hostname.includes('accounts.google.com') ||
    urlObj.hostname.includes('firebaseio.com') ||
    urlObj.hostname.includes('firebaseapp.com')
  ) {
    return;
  }

  // 1. Video streams (network first with offline Range-supported buffer fallback)
  if (isVideoRequest(req, urlObj)) {
    event.respondWith(handleVideoWithOfflineFallback(req));
    return;
  }

  // 2. HTML, /, index.html, JS & CSS app bundles -> strict Network-First
  if (isAppShellOrBundle(req, urlObj)) {
    event.respondWith(handleNetworkFirstAppAsset(req, urlObj));
    return;
  }

  // 3. Static media, icons, thumbnails, fonts -> cached offline with background refresh
  if (isCacheableMediaOrFont(req, urlObj)) {
    event.respondWith(handleMediaCacheFirst(req));
  }
});
