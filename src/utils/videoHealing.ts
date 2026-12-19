// Self-healing video stream resolver: primary MP4/IndexedDB Blob -> backup MP4 -> in-memory .webm moving video Blob
// Strictly video-only canvas/MediaRecorder (zero AudioContext / zero audio-wave screens).

export const BACKUP_MP4_STREAMS = [
  'https://media.w3.org/2010/05/sintel/trailer.mp4',
  'https://media.w3.org/2010/05/bunny/trailer.mp4',
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4',
  'https://vjs.zencdn.net/v/oceans.mp4',
  'https://media.w3.org/2010/05/bunny/movie.mp4',
];

const DEAD_LEGACY_STREAM_MAP: Record<string, string> = {
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4':
    'https://media.w3.org/2010/05/bunny/movie.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4':
    'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4':
    'https://cdn.plyr.io/static/demo/View_From_A_Blue_Moon_Trailer-720p.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4':
    'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4':
    'https://media.w3.org/2010/05/bunny/trailer.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4':
    'https://media.w3.org/2010/05/sintel/trailer.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4':
    'https://vjs.zencdn.net/v/oceans.mp4',
  'https://archive.org/download/CaminandesGranDillama/caminandes_gran_dillama_1080p.mp4':
    'https://archive.org/download/Caminandes2GranDillama/02_gran_dillama_1080p.mp4',
  'https://archive.org/download/CosmosLaundromatFirstCycle/Cosmos_Laundromat_-_First_Cycle.mp4':
    'https://archive.org/download/CosmosLaundromatFirstCycle/Cosmos%20Laundromat%20-%20First%20Cycle%20(1080p).mp4',
  'https://archive.org/download/Spring_Blender_Open_Movie/Spring.mp4':
    'https://archive.org/download/spring_blenderopenmovie/Spring%20-%20Blender%20Open%20Movie%20-%20YouTube.mp4',
  'https://download.blender.org/peach/bigbuckbunny_movies/BigBuckBunny_320x180.mp4':
    'https://archive.org/download/BigBuckBunny_328/BigBuckBunny_512kb.mp4',
};

export function resolveHealthyStreamUrl(url: string): string {
  const clean = (url || '').trim();
  if (!clean) return '';
  if (DEAD_LEGACY_STREAM_MAP[clean]) {
    return DEAD_LEGACY_STREAM_MAP[clean];
  }
  if (clean.includes('commondatastorage.googleapis.com/gtv-videos-bucket/sample/')) {
    return BACKUP_MP4_STREAMS[0];
  }
  return clean;
}

const webmBlobCache = new Map<string, Promise<string>>();

export function getNextBackupMp4(currentUrl: string): string | null {
  const idx = BACKUP_MP4_STREAMS.indexOf(currentUrl);
  if (idx === -1) return BACKUP_MP4_STREAMS[0];
  if (idx + 1 < BACKUP_MP4_STREAMS.length) return BACKUP_MP4_STREAMS[idx + 1];
  return null;
}

export function createInMemoryWebmVideo(options: {
  id: string;
  title: string;
  isShort?: boolean;
  posterUrl?: string;
}): Promise<string> {
  const cacheKey = `${options.id}:${options.isShort ? '9x16' : '16x9'}`;
  const existing = webmBlobCache.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
      resolve('');
      return;
    }

    const width = options.isShort ? 360 : 640;
    const height = options.isShort ? 640 : 360;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      resolve('');
      return;
    }

    let posterImg: HTMLImageElement | null = null;
    if (options.posterUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        posterImg = img;
      };
      img.src = options.posterUrl;
    }

    const mimeTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    try {
      const stream = canvas.captureStream(24);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 900_000 })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunks.length === 0) {
          resolve('');
          return;
        }
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        resolve(URL.createObjectURL(blob));
      };
      recorder.onerror = () => {
        stream.getTracks().forEach((t) => t.stop());
        resolve('');
      };

      const orbs = Array.from({ length: 14 }, (_, i) => ({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41) % 100) / 100,
        r: 18 + (i % 5) * 14,
        speed: 0.15 + (i % 4) * 0.08,
        hue: (i * 34 + 190) % 360,
      }));

      let rafId = 0;
      const startMs = performance.now();
      const durationMs = 3200;

      const drawFrame = (now: number) => {
        const t = (now - startMs) / 1000;

        // Cinematic moving backdrop
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#0D1021');
        grad.addColorStop(0.5, '#191339');
        grad.addColorStop(1, '#0A192F');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        if (posterImg && posterImg.complete && posterImg.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          const imgRatio = posterImg.naturalWidth / posterImg.naturalHeight;
          const boxRatio = width / height;
          let dw = width;
          let dh = height;
          if (imgRatio > boxRatio) {
            dh = height;
            dw = height * imgRatio;
          } else {
            dw = width;
            dh = width / imgRatio;
          }
          ctx.drawImage(posterImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
          ctx.restore();
        }

        // Smooth drifting light orbs & cinematic sweep
        for (const orb of orbs) {
          const cx = ((orb.x + t * orb.speed * 0.25) % 1.2 - 0.1) * width;
          const cy = (orb.y + Math.sin(t * 1.4 + orb.x * 6) * 0.08) * height;
          const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, orb.r * 2);
          rg.addColorStop(0, `hsla(${orb.hue}, 90%, 65%, 0.35)`);
          rg.addColorStop(1, 'transparent');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(cx, cy, orb.r * 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Moving horizon ribbon
        ctx.strokeStyle = 'rgba(0, 210, 255, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 16) {
          const y =
            height * 0.55 +
            Math.sin(x * 0.015 + t * 2.4) * (height * 0.08) +
            Math.cos(x * 0.008 - t * 1.6) * (height * 0.04);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Subtle live camera vignette + PlayVibe watermark badge
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.fillRect(16, height - 48, Math.min(width - 32, 340), 30);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(options.title.slice(0, 38), 26, height - 28);

        if (now - startMs < durationMs) {
          rafId = requestAnimationFrame(drawFrame);
        } else {
          cancelAnimationFrame(rafId);
          if (recorder.state === 'recording') recorder.stop();
        }
      };

      recorder.start(250);
      rafId = requestAnimationFrame(drawFrame);
    } catch {
      resolve('');
    }
  });

  webmBlobCache.set(cacheKey, promise);
  return promise;
}
