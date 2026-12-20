export const CLOUDINARY_CLOUD_NAME = 'dnc8vhro';
export const CLOUDINARY_UPLOAD_PRESET = 'playvibe_upload';
export const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;

export const CLOUDINARY_CHUNK_THRESHOLD_BYTES = 95 * 1024 * 1024;
export const CLOUDINARY_CHUNK_SIZE_BYTES = 16 * 1024 * 1024;

export interface CloudinaryUploadProgress {
  pct: number;
  speedMBps: number;
  etaSeconds: number;
  loadedBytes: number;
  totalBytes: number;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  duration?: number;
  bytes?: number;
}

export function formatUploadEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Almost done';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded}s left`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}m ${secs}s left`;
}

let cloudinaryPresetBlockedInSession = false;

export function isCloudinaryPresetUnavailable(): boolean {
  return cloudinaryPresetBlockedInSession;
}

export function applyCloudinaryTrimUrl(url: string, durationSec: number): string {
  const clean = (url || '').trim();
  const safeDur = Math.max(1, Math.round(Number(durationSec) || 0));
  if (!clean || safeDur <= 0) return clean;
  if (!clean.includes('res.cloudinary.com') || !clean.includes('/video/upload/')) {
    return clean;
  }
  const marker = '/video/upload/';
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;
  const prefix = clean.slice(0, idx + marker.length);
  const rest = clean.slice(idx + marker.length);
  // Replace existing du_ transform or prepend du_<seconds>
  if (/^du_\d+(\.\d+)?(\/|,)/.test(rest)) {
    return `${prefix}${rest.replace(/^du_\d+(\.\d+)?/, `du_${safeDur}`)}`;
  }
  return `${prefix}du_${safeDur}/${rest}`;
}

function normalizeCloudinaryErrorMessage(raw: string): string {
  const clean = (raw || '').trim();
  const low = clean.toLowerCase();
  if (low.includes('unknown api key') || low.includes('upload preset')) {
    cloudinaryPresetBlockedInSession = true;
    return `Cloudinary unsigned preset "${CLOUDINARY_UPLOAD_PRESET}" requires Unsigned mode in cloud "${CLOUDINARY_CLOUD_NAME}".`;
  }
  return clean || 'Cloudinary upload failed.';
}

function sendSingleXhrUpload(
  fileOrBlob: Blob,
  fileName: string,
  extraHeaders: Record<string, string>,
  onByteProgress: (loadedBytes: number) => void
): Promise<{ secure_url?: string; public_id?: string; duration?: number; bytes?: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', CLOUDINARY_UPLOAD_URL, true);
    xhr.responseType = 'json';
    xhr.timeout = 0;
    Object.entries(extraHeaders).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onByteProgress(ev.loaded);
      }
    };

    xhr.onload = () => {
      const parsed = (xhr.response && typeof xhr.response === 'object'
        ? xhr.response
        : (() => {
            try {
              return JSON.parse(xhr.responseText || '{}');
            } catch {
              return {};
            }
          })()) as {
        secure_url?: string;
        public_id?: string;
        duration?: number;
        bytes?: number;
        error?: { message?: string };
      };
      if (xhr.status >= 200 && xhr.status < 300) {
        if (parsed.error?.message) {
          reject(new Error(normalizeCloudinaryErrorMessage(parsed.error.message)));
          return;
        }
        resolve(parsed);
      } else {
        const errMsg = parsed.error?.message || `Upload failed (HTTP ${xhr.status})`;
        reject(new Error(normalizeCloudinaryErrorMessage(errMsg)));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading to Cloudinary.'));
    xhr.onabort = () => reject(new Error('Upload was cancelled.'));

    const formData = new FormData();
    formData.append('file', fileOrBlob, fileName);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'playvibe');
    xhr.send(formData);
  });
}

export async function uploadFileToCloudinary(
  fileOrBlob: Blob,
  options?: {
    fileName?: string;
    onProgress?: (progress: CloudinaryUploadProgress) => void;
  }
): Promise<CloudinaryUploadResult> {
  if (cloudinaryPresetBlockedInSession) {
    throw new Error(
      `Cloudinary unsigned preset "${CLOUDINARY_UPLOAD_PRESET}" requires Unsigned mode in cloud "${CLOUDINARY_CLOUD_NAME}".`
    );
  }
  const totalBytes = Math.max(1, fileOrBlob.size || 1);
  const rawName =
    options?.fileName ||
    (fileOrBlob instanceof File && fileOrBlob.name) ||
    `playvibe_${Date.now()}`;
  const startedAt = Date.now();
  let lastReportAt = 0;

  const reportProgress = (loadedBytes: number) => {
    const now = Date.now();
    const clampedLoaded = Math.min(totalBytes, Math.max(0, loadedBytes));
    const pct = Math.min(99, Math.max(1, Math.round((clampedLoaded / totalBytes) * 100)));
    if (now - lastReportAt < 80 && pct > 1 && pct < 99) return;
    lastReportAt = now;
    const elapsedSec = Math.max(0.2, (now - startedAt) / 1000);
    const bytesPerSec = clampedLoaded / elapsedSec;
    const speedMBps = bytesPerSec / (1024 * 1024);
    const remainingBytes = Math.max(0, totalBytes - clampedLoaded);
    const etaSeconds = bytesPerSec > 1024 ? remainingBytes / bytesPerSec : 0;
    options?.onProgress?.({
      pct,
      speedMBps: Number(speedMBps.toFixed(2)),
      etaSeconds,
      loadedBytes: clampedLoaded,
      totalBytes,
    });
  };

  let response: { secure_url?: string; public_id?: string; duration?: number; bytes?: number } = {};

  if (totalBytes <= CLOUDINARY_CHUNK_THRESHOLD_BYTES) {
    response = await sendSingleXhrUpload(fileOrBlob, rawName, {}, (loaded) => {
      reportProgress(loaded);
    });
  } else {
    const uniqueUploadId = `pv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    let start = 0;
    while (start < totalBytes) {
      const end = Math.min(totalBytes, start + CLOUDINARY_CHUNK_SIZE_BYTES);
      const chunk = fileOrBlob.slice(start, end, fileOrBlob.type || 'application/octet-stream');
      const chunkStart = start;
      response = await sendSingleXhrUpload(
        chunk,
        rawName,
        {
          'X-Unique-Upload-Id': uniqueUploadId,
          'Content-Range': `bytes ${chunkStart}-${end - 1}/${totalBytes}`,
        },
        (loadedChunkBytes) => {
          reportProgress(chunkStart + loadedChunkBytes);
        }
      );
      start = end;
    }
  }

  if (!response.secure_url) {
    throw new Error('Cloudinary did not return a secure media URL.');
  }

  cloudinaryPresetBlockedInSession = false;

  const finalElapsedSec = Math.max(0.2, (Date.now() - startedAt) / 1000);
  options?.onProgress?.({
    pct: 100,
    speedMBps: Number((totalBytes / (1024 * 1024) / finalElapsedSec).toFixed(2)),
    etaSeconds: 0,
    loadedBytes: totalBytes,
    totalBytes,
  });

  return {
    secureUrl: response.secure_url,
    publicId: response.public_id || '',
    duration: typeof response.duration === 'number' ? response.duration : undefined,
    bytes: typeof response.bytes === 'number' ? response.bytes : totalBytes,
  };
}

export async function captureAutoThumbnailBlob(sourceUrl: string): Promise<Blob | null> {
  if (!sourceUrl || typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.crossOrigin = 'anonymous';
    let settled = false;

    const cleanup = (result: Blob | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // ignore
      }
      resolve(result);
    };

    const timeout = window.setTimeout(() => cleanup(null), 5500);

    vid.onloadeddata = () => {
      try {
        const target =
          vid.duration && Number.isFinite(vid.duration) && vid.duration > 2
            ? Math.min(2, vid.duration * 0.15)
            : 0.2;
        vid.currentTime = target;
      } catch {
        // draw immediately if seek fails
        drawAndFinish();
      }
    };

    const drawAndFinish = () => {
      try {
        const w = Math.min(1280, vid.videoWidth || 1280);
        const h = Math.round((w * (vid.videoHeight || 720)) / (vid.videoWidth || 1280));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(320, w);
        canvas.height = Math.max(180, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup(null);
          return;
        }
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => cleanup(blob), 'image/jpeg', 0.85);
      } catch {
        cleanup(null);
      }
    };

    vid.onseeked = drawAndFinish;
    vid.onerror = () => cleanup(null);
    vid.src = sourceUrl;
  });
}
