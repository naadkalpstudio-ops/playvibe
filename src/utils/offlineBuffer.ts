export const OFFLINE_BUFFER_CACHE_NAME = 'playvibe-offline-buffer-v1';
export const OFFLINE_BUFFER_MAX_BYTES = 18 * 1024 * 1024; // ~18 MB (~2 min buffer)

const inFlightPrefetches = new Map<string, Promise<boolean>>();

function isCacheableHttpVideoUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export async function hasOfflineVideoBuffer(videoUrl?: string): Promise<boolean> {
  if (!videoUrl || typeof caches === 'undefined') return false;
  if (!isCacheableHttpVideoUrl(videoUrl)) return false;
  try {
    const cache = await caches.open(OFFLINE_BUFFER_CACHE_NAME);
    const hit = await cache.match(new Request(videoUrl.trim()));
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function getOfflineBufferedVideoBlobUrl(videoUrl?: string): Promise<string | null> {
  if (!videoUrl || typeof caches === 'undefined') return null;
  if (!isCacheableHttpVideoUrl(videoUrl)) return null;
  try {
    const cache = await caches.open(OFFLINE_BUFFER_CACHE_NAME);
    const hit = await cache.match(new Request(videoUrl.trim()));
    if (!hit) return null;
    const blob = await hit.blob();
    if (!blob || blob.size === 0 || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function preloadLongVideoOfflineBuffer(videoUrl?: string): Promise<boolean> {
  if (!videoUrl || typeof caches === 'undefined' || typeof fetch === 'undefined') return false;
  const cleanUrl = videoUrl.trim();
  if (!isCacheableHttpVideoUrl(cleanUrl)) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return hasOfflineVideoBuffer(cleanUrl);
  }

  const existingPromise = inFlightPrefetches.get(cleanUrl);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const cache = await caches.open(OFFLINE_BUFFER_CACHE_NAME);
      const already = await cache.match(new Request(cleanUrl));
      if (already) {
        return true;
      }

      const rangeEnd = OFFLINE_BUFFER_MAX_BYTES - 1;
      const response = await fetch(cleanUrl, {
        headers: {
          Range: `bytes=0-${rangeEnd}`,
        },
        mode: 'cors',
      });

      if (!response.ok && response.status !== 206) {
        return false;
      }

      const contentType = response.headers.get('Content-Type') || 'video/mp4';
      const contentRange = response.headers.get('Content-Range') || '';
      const rangeMatch = contentRange.match(/bytes\s+\d+-\d+\/(\d+|\*)/i);
      const declaredTotal = rangeMatch && rangeMatch[1] !== '*' ? Number(rangeMatch[1]) : 0;

      // Read up to OFFLINE_BUFFER_MAX_BYTES safely even if origin returned HTTP 200
      const chunks: Uint8Array[] = [];
      let received = 0;

      if (response.body) {
        const reader = response.body.getReader();
        try {
          while (received < OFFLINE_BUFFER_MAX_BYTES) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            const remaining = OFFLINE_BUFFER_MAX_BYTES - received;
            if (value.byteLength > remaining) {
              chunks.push(value.subarray(0, remaining));
              received += remaining;
              try {
                await reader.cancel();
              } catch {
                // ignore cancel error
              }
              break;
            }
            chunks.push(value);
            received += value.byteLength;
          }
        } finally {
          try {
            reader.releaseLock();
          } catch {
            // ignore
          }
        }
      } else {
        const fullBuf = await response.arrayBuffer();
        const sliced = new Uint8Array(fullBuf.slice(0, OFFLINE_BUFFER_MAX_BYTES));
        chunks.push(sliced);
        received = sliced.byteLength;
      }

      if (received <= 0) return false;

      const combined = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        combined.set(c, offset);
        offset += c.byteLength;
      }

      const cachedResponse = new Response(combined, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(combined.byteLength),
          'Accept-Ranges': 'bytes',
          'X-PlayVibe-Buffered-Bytes': String(combined.byteLength),
          'X-PlayVibe-Total-Bytes': String(declaredTotal || combined.byteLength),
        },
      });

      // Keep cache bounded to recent long videos (max 5 videos ~ 90 MB)
      const keys = await cache.keys();
      if (keys.length >= 5) {
        await cache.delete(keys[0]);
      }
      await cache.put(new Request(cleanUrl), cachedResponse);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('pv-offline-buffer-ready', {
            detail: { url: cleanUrl, bytes: combined.byteLength },
          })
        );
      }
      return true;
    } catch {
      return false;
    } finally {
      inFlightPrefetches.delete(cleanUrl);
    }
  })();

  inFlightPrefetches.set(cleanUrl, task);
  return task;
}
