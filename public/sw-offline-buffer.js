const PLAYVIBE_CACHE_NAME = 'playvibe-cache-v30';
const PLAYVIBE_OFFLINE_CACHE = 'playvibe-offline-buffer-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter(
              (key) =>
                key !== PLAYVIBE_CACHE_NAME &&
                key !== PLAYVIBE_OFFLINE_CACHE &&
                !key.startsWith(PLAYVIBE_CACHE_NAME) &&
                (key.startsWith('playvibe-cache') || key.startsWith('workbox-'))
            )
            .map((key) => caches.delete(key))
        );
      } catch {
        // ignore cache cleanup failure
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  const url = req.url || '';
  if (!/^https?:\/\//i.test(url)) return;

  const rangeHeader = req.headers.get('range');
  const dest = req.destination || '';
  const looksLikeVideo =
    dest === 'video' ||
    Boolean(rangeHeader) ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) ||
    url.includes('/video/upload/');

  if (!looksLikeVideo) return;

  event.respondWith(
    (async () => {
      try {
        const netRes = await fetch(req);
        return netRes;
      } catch (err) {
        const cache = await caches.open(PLAYVIBE_OFFLINE_CACHE);
        const cached = await cache.match(new Request(url));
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
    })()
  );
});
