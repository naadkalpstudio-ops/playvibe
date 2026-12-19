export const OFFLINE_BUFFER_CACHE_NAME = 'playvibe-offline-buffer-v1';
export const SHORTS_CACHE_NAME = 'playvibe-shorts-cache-v1';
export const OFFLINE_BUFFER_TARGET_SECONDS = 120; // 2 minutes (120 seconds)
export const OFFLINE_BUFFER_MAX_BYTES = 20 * 1024 * 1024; // ~20 MB safe ceiling (~2 min HD)
export const OFFLINE_BUFFER_MIN_BYTES = 6 * 1024 * 1024;
export const SHORT_CACHE_MAX_BYTES = 16 * 1024 * 1024; // ~16 MB max per Short
const MAX_LONG_VIDEOS_CACHED = 4; // ~80 MB worst-case safe cap
const MAX_SHORTS_CACHED = 18; // keeps recent & upcoming Shorts offline safely

const inFlightPrefetches = new Map<string, Promise<boolean>>();
const inFlightShortPrefetches = new Map<string, Promise<boolean>>();

const KNOWN_NON_CORS_HOSTS = [
  'media.w3.org',
  'download.blender.org',
  'cdn.plyr.io',
  'archive.org',
];

const KNOWN_NON_CORS_URL_PREFIXES: string[] = [];

function isCacheableHttpVideoUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export function supportsCorsFetch(url?: string): boolean {
  if (!url) return false;
  try {
    const clean = url.trim();
    if (KNOWN_NON_CORS_URL_PREFIXES.some((prefix) => clean.startsWith(prefix))) {
      return false;
    }
    const parsed = new URL(
      clean,
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost'
    );
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return true;
    }
    const host = parsed.hostname.toLowerCase();
    return !KNOWN_NON_CORS_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}

export function isNetworkSlowOrOffline(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (navigator.onLine === false) return true;
  const conn = (navigator as Navigator & {
    connection?: { effectiveType?: string; downlink?: number; saveData?: boolean };
  }).connection;
  if (!conn) return false;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') {
    return true;
  }
  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.2) {
    return true;
  }
  return false;
}

function estimateBytesForWindow(totalBytes: number, durationSec?: number, targetSec = OFFLINE_BUFFER_TARGET_SECONDS): number {
  if (totalBytes > 0 && durationSec && durationSec > 0 && isFinite(durationSec)) {
    const bytesPerSec = totalBytes / durationSec;
    const needed = Math.ceil(bytesPerSec * targetSec);
    return Math.min(OFFLINE_BUFFER_MAX_BYTES, Math.max(OFFLINE_BUFFER_MIN_BYTES, needed));
  }
  return OFFLINE_BUFFER_MAX_BYTES;
}

async function readStreamUpToLimit(
  response: Response,
  limitBytes: number,
  signal?: AbortSignal
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let received = 0;

  if (response.body) {
    const reader = response.body.getReader();
    try {
      while (received < limitBytes) {
        if (signal?.aborted) {
          try {
            await reader.cancel();
          } catch {
            // ignore cancel error
          }
          break;
        }
        const { done, value } = await reader.read();
        if (done || !value) break;
        const remaining = limitBytes - received;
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
    const sliced = new Uint8Array(fullBuf.slice(0, limitBytes));
    chunks.push(sliced);
    received = sliced.byteLength;
  }

  const backing = new ArrayBuffer(received);
  const combined = new Uint8Array(backing);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return combined;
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

export interface LongVideoBufferOptions {
  currentTimeSec?: number;
  durationSec?: number;
  signal?: AbortSignal;
}

export async function preloadLongVideoOfflineBuffer(
  videoUrl?: string,
  options?: LongVideoBufferOptions
): Promise<boolean> {
  if (!videoUrl || typeof caches === 'undefined' || typeof fetch === 'undefined') return false;
  const cleanUrl = videoUrl.trim();
  if (!isCacheableHttpVideoUrl(cleanUrl)) return false;
  if (!supportsCorsFetch(cleanUrl)) return false;
  if (options?.signal?.aborted) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return hasOfflineVideoBuffer(cleanUrl);
  }

  const existingPromise = inFlightPrefetches.get(cleanUrl);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const cache = await caches.open(OFFLINE_BUFFER_CACHE_NAME);
      const existingRes = await cache.match(new Request(cleanUrl));
      const curSec = Math.max(0, options?.currentTimeSec || 0);
      const durSec = options?.durationSec && options.durationSec > 0 ? options.durationSec : 0;

      if (existingRes) {
        const prevEndSec = Number(existingRes.headers.get('X-PlayVibe-Buffered-End-Sec') || 0);
        const prevBytes = Number(existingRes.headers.get('X-PlayVibe-Buffered-Bytes') || 0);
        const totalBytes = Number(existingRes.headers.get('X-PlayVibe-Total-Bytes') || 0);
        const alreadyFull = totalBytes > 0 && prevBytes >= totalBytes;
        const alreadyCoversTarget =
          alreadyFull ||
          (durSec > 0 && prevEndSec >= Math.min(durSec, curSec + OFFLINE_BUFFER_TARGET_SECONDS - 15)) ||
          (prevBytes >= OFFLINE_BUFFER_MAX_BYTES && curSec < 30);
        if (alreadyCoversTarget) {
          return true;
        }
      }

      // Compute safe target byte ceiling covering up to the next 2 minutes (120s)
      let targetLimitBytes = OFFLINE_BUFFER_MAX_BYTES;
      if (existingRes) {
        const totalBytes = Number(existingRes.headers.get('X-PlayVibe-Total-Bytes') || 0);
        if (totalBytes > 0 && durSec > 0) {
          const desiredEndSec = Math.min(durSec, curSec + OFFLINE_BUFFER_TARGET_SECONDS);
          const bytesNeededFromZero = Math.ceil((totalBytes / durSec) * desiredEndSec);
          targetLimitBytes = Math.min(
            OFFLINE_BUFFER_MAX_BYTES,
            Math.max(estimateBytesForWindow(totalBytes, durSec), bytesNeededFromZero)
          );
        }
      }

      const rangeEnd = targetLimitBytes - 1;
      const response = await fetch(cleanUrl, {
        headers: {
          Range: `bytes=0-${rangeEnd}`,
        },
        mode: 'cors',
        signal: options?.signal,
      });

      if (!response.ok && response.status !== 206) {
        return false;
      }

      const contentType = response.headers.get('Content-Type') || 'video/mp4';
      const contentRange = response.headers.get('Content-Range') || '';
      const rangeMatch = contentRange.match(/bytes\s+\d+-\d+\/(\d+|\*)/i);
      const declaredTotal = rangeMatch && rangeMatch[1] !== '*' ? Number(rangeMatch[1]) : 0;

      const effectiveLimit =
        declaredTotal > 0 && durSec > 0
          ? Math.min(targetLimitBytes, estimateBytesForWindow(declaredTotal, durSec))
          : targetLimitBytes;

      const combined = await readStreamUpToLimit(response, effectiveLimit, options?.signal);
      if (combined.byteLength <= 0 || options?.signal?.aborted) return false;

      const estimatedBufferedSec =
        declaredTotal > 0 && durSec > 0
          ? Math.min(durSec, (combined.byteLength / declaredTotal) * durSec)
          : OFFLINE_BUFFER_TARGET_SECONDS;

      const cachedResponse = new Response(combined, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(combined.byteLength),
          'Accept-Ranges': 'bytes',
          'X-PlayVibe-Buffered-Bytes': String(combined.byteLength),
          'X-PlayVibe-Buffered-End-Sec': String(Math.round(estimatedBufferedSec)),
          'X-PlayVibe-Total-Bytes': String(declaredTotal || combined.byteLength),
        },
      });

      // LRU eviction to keep long video cache memory & storage usage safe
      const keys = await cache.keys();
      if (keys.length >= MAX_LONG_VIDEOS_CACHED) {
        const toDelete = keys.filter((k) => k.url !== cleanUrl);
        while (toDelete.length >= MAX_LONG_VIDEOS_CACHED) {
          const oldest = toDelete.shift();
          if (oldest) await cache.delete(oldest);
        }
      }
      await cache.put(new Request(cleanUrl), cachedResponse);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('pv-offline-buffer-ready', {
            detail: {
              url: cleanUrl,
              bytes: combined.byteLength,
              bufferedSeconds: Math.round(estimatedBufferedSec),
            },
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

// ---- Instagram Reels-Style Short Video Offline Preload Cache ----

export async function hasCachedShort(videoUrl?: string): Promise<boolean> {
  if (!videoUrl || typeof caches === 'undefined') return false;
  if (!isCacheableHttpVideoUrl(videoUrl)) return false;
  try {
    const cache = await caches.open(SHORTS_CACHE_NAME);
    const hit = await cache.match(new Request(videoUrl.trim()));
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function getCachedShortBlobUrl(videoUrl?: string): Promise<string | null> {
  if (!videoUrl || typeof caches === 'undefined') return null;
  if (!isCacheableHttpVideoUrl(videoUrl)) return null;
  try {
    const cache = await caches.open(SHORTS_CACHE_NAME);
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

export async function preloadShortIntoCache(
  videoUrl?: string,
  signal?: AbortSignal
): Promise<boolean> {
  if (!videoUrl || typeof caches === 'undefined' || typeof fetch === 'undefined') return false;
  const cleanUrl = videoUrl.trim();
  if (!isCacheableHttpVideoUrl(cleanUrl)) return false;
  if (!supportsCorsFetch(cleanUrl)) return false;
  if (signal?.aborted) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return hasCachedShort(cleanUrl);
  }

  const existingPromise = inFlightShortPrefetches.get(cleanUrl);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const cache = await caches.open(SHORTS_CACHE_NAME);
      const already = await cache.match(new Request(cleanUrl));
      if (already) {
        return true;
      }

      const response = await fetch(cleanUrl, {
        mode: 'cors',
        signal,
      });
      if (!response.ok && response.status !== 206) {
        return false;
      }

      const contentType = response.headers.get('Content-Type') || 'video/mp4';
      const combined = await readStreamUpToLimit(response, SHORT_CACHE_MAX_BYTES, signal);
      if (combined.byteLength <= 0 || signal?.aborted) return false;

      const cachedResponse = new Response(combined, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(combined.byteLength),
          'Accept-Ranges': 'bytes',
          'X-PlayVibe-Cached-At': String(Date.now()),
        },
      });

      // Keep Shorts cache safely bounded to recent/upcoming 18 Shorts
      const keys = await cache.keys();
      if (keys.length >= MAX_SHORTS_CACHED) {
        const overflow = keys.length - MAX_SHORTS_CACHED + 1;
        for (let i = 0; i < overflow; i += 1) {
          if (keys[i].url !== cleanUrl) {
            await cache.delete(keys[i]);
          }
        }
      }
      await cache.put(new Request(cleanUrl), cachedResponse);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('pv-short-cached', {
            detail: { url: cleanUrl, bytes: combined.byteLength },
          })
        );
      }
      return true;
    } catch {
      return false;
    } finally {
      inFlightShortPrefetches.delete(cleanUrl);
    }
  })();

  inFlightShortPrefetches.set(cleanUrl, task);
  return task;
}
