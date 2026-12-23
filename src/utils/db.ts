import {
  AppSettings,
  CircleSettings,
  CommentItem,
  CreatorCategory,
  LiveMetricsState,
  NotificationItem,
  OwnerAdSettings,
  PayoutSettings,
  PlaylistItem,
  ReactionsState,
  STUDIO_AUDIO_LANGUAGES,
  UserSession,
  VibePostItem,
  VideoAudioTrack,
  VideoItem,
} from '../types';

const DB_NAME = 'playvibe_media_db';
const DB_VERSION = 2;
const STORE_BLOBS = 'media_blobs';
const STORE_STATE = 'app_state';

const VAULT_DB_NAME = 'PlayVibeMediaVault';
const VAULT_DB_VERSION = 1;
const VAULT_STORE_MEDIA = 'media_files';

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openMediaVault(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VAULT_STORE_MEDIA)) {
        db.createObjectStore(VAULT_STORE_MEDIA);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSetState(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore IndexedDB quota/availability issues
  }
}

async function idbGetState<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const req = tx.objectStore(STORE_STATE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbDeleteState(key: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  try {
    const vault = await openMediaVault();
    await new Promise<void>((resolve, reject) => {
      const tx = vault.transaction(VAULT_STORE_MEDIA, 'readwrite');
      tx.objectStore(VAULT_STORE_MEDIA).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('PlayVibeMediaVault save failed, falling back:', e);
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_BLOBS, 'readwrite');
        tx.objectStore(STORE_BLOBS).put(blob, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore fallback error
    }
  }
}

export interface TurboUploadProgress {
  pct: number;
  loadedBytes: number;
  totalBytes: number;
  speedMBps: number;
}

export async function saveMediaBlobWithProgress(
  key: string,
  file: Blob,
  onProgress?: (progress: TurboUploadProgress) => void
): Promise<void> {
  const totalBytes = Math.max(1, file.size);
  const startMs = performance.now();

  onProgress?.({
    pct: 5,
    loadedBytes: 0,
    totalBytes,
    speedMBps: 0,
  });

  // High-speed stream touch/verify pass without converting binary to base64
  try {
    if (typeof file.stream === 'function' && totalBytes > 512 * 1024) {
      const reader = file.stream().getReader();
      let loaded = 0;
      let lastReportMs = startMs;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          loaded += value.byteLength;
          const nowMs = performance.now();
          if (nowMs - lastReportMs >= 65 || loaded >= totalBytes) {
            lastReportMs = nowMs;
            const elapsedSec = Math.max(0.05, (nowMs - startMs) / 1000);
            const speedMBps = Math.max(0.1, loaded / (1024 * 1024) / elapsedSec);
            const pct = Math.min(88, Math.max(8, Math.round((loaded / totalBytes) * 88)));
            onProgress?.({ pct, loadedBytes: loaded, totalBytes, speedMBps });
          }
        }
      }
    } else {
      onProgress?.({
        pct: 60,
        loadedBytes: Math.round(totalBytes * 0.6),
        totalBytes,
        speedMBps: Math.max(1.2, totalBytes / (1024 * 1024) / 0.08),
      });
    }
  } catch {
    onProgress?.({
      pct: 75,
      loadedBytes: Math.round(totalBytes * 0.75),
      totalBytes,
      speedMBps: 24.0,
    });
  }

  await saveMediaBlob(key, file);
  const elapsedSec = Math.max(0.05, (performance.now() - startMs) / 1000);
  const finalSpeed = Math.max(0.5, totalBytes / (1024 * 1024) / elapsedSec);
  onProgress?.({
    pct: 100,
    loadedBytes: totalBytes,
    totalBytes,
    speedMBps: finalSpeed,
  });
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  try {
    const vault = await openMediaVault();
    const fromVault = await new Promise<Blob | null>((resolve, reject) => {
      const tx = vault.transaction(VAULT_STORE_MEDIA, 'readonly');
      const req = tx.objectStore(VAULT_STORE_MEDIA).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
    if (fromVault) return fromVault;
  } catch {
    // fallback to legacy store
  }
  try {
    const db = await openDB();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(key: string): Promise<void> {
  try {
    const vault = await openMediaVault();
    await new Promise<void>((resolve, reject) => {
      const tx = vault.transaction(VAULT_STORE_MEDIA, 'readwrite');
      tx.objectStore(VAULT_STORE_MEDIA).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function getOfflineListKey(userId?: string): string {
  return `playvibe_offline_downloads_${userId || 'guest'}`;
}

export function getOfflineCacheKey(userId: string | undefined, videoId: string): string {
  return `playvibe_offline_downloads_${userId || 'guest'}_${videoId}`;
}

export function safeArray<T>(val: T[] | null | undefined, fallback?: T[]): T[];
export function safeArray<T = unknown>(val: unknown, fallback?: T[]): T[];
export function safeArray<T>(val: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(val)) return val as T[];
  return Array.isArray(fallback) ? fallback : [];
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function getAudioTrackSlug(language: string): string {
  const clean = (language || '').trim().toLowerCase();
  const match = STUDIO_AUDIO_LANGUAGES.find(
    (entry) =>
      entry.slug === clean ||
      entry.label.toLowerCase() === clean ||
      entry.short.toLowerCase() === clean
  );
  if (match) return match.slug;
  return clean.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'track';
}

export function getAudioTrackBlobKey(videoId: string, language: string): string {
  return `audiotrack_${videoId}_${getAudioTrackSlug(language)}`;
}

export function normalizeCreatorCategory(
  raw?: string,
  opts?: { isShort?: boolean; isLive?: boolean; isFullMovie?: boolean; language?: string }
): CreatorCategory {
  if (opts?.isFullMovie) return 'Full Movie';
  const low = (raw || '').trim().toLowerCase();
  if (low === 'news' || low.startsWith('news ') || low.includes('breaking') || low.includes('headline') || low.includes('samachar')) return 'News';
  if (low === 'odia songs' || low.includes('odia song') || low.includes('odia music')) return 'Music';
  if (low.startsWith('comedy')) return 'Comedy';
  if (low.startsWith('full movie')) return 'Full Movie';
  if (low.includes('kids') || low.includes('animation') || low.includes('cartoon')) return 'Kids & Animation';
  if (low.startsWith('music')) return 'Music';
  if (low.startsWith('vlogs')) return 'Vlogs';
  if (low.startsWith('shorts') || low.startsWith('short film')) return 'Shorts';
  if (low.startsWith('live')) return 'Live';
  if (low === 'tech' || low.startsWith('tech ') || low.includes('ai & tech')) return 'Tech';
  if (low.startsWith('gaming')) return 'Gaming';
  if (low.startsWith('education')) return 'Education';
  if (low.startsWith('devotional') || low.startsWith('bhakti') || low.includes('bhajan')) return 'Devotional';
  if (opts?.isLive) return 'Live';
  if (opts?.isShort) return 'Shorts';
  return 'Vlogs';
}

function normalizeVideoItem(v: VideoItem): VideoItem {
  const rawTracks = Array.isArray(v.audioTracks)
    ? v.audioTracks
        .filter((t): t is VideoAudioTrack => isPlainObject(t) && typeof t.language === 'string')
        .map((t) => ({
          language: t.language,
          audioUrl: typeof t.audioUrl === 'string' ? t.audioUrl : undefined,
          hasLocalBlob: Boolean(t.hasLocalBlob),
          fileName: typeof t.fileName === 'string' ? t.fileName : undefined,
        }))
    : undefined;
  const rawPoll =
    isPlainObject(v.videoPoll) &&
    typeof v.videoPoll.question === 'string' &&
    Array.isArray(v.videoPoll.options)
      ? {
          question: v.videoPoll.question,
          options: safeArray<{ id: string; text: string; votes: number }>(v.videoPoll.options).filter(
            (opt) => isPlainObject(opt) && typeof opt.id === 'string' && typeof opt.text === 'string'
          ),
        }
      : undefined;
  return {
    ...v,
    title: typeof v.title === 'string' && v.title ? v.title : 'Untitled Video',
    description: typeof v.description === 'string' ? v.description : '',
    channelId:
      typeof v.channelId === 'string' && v.channelId
        ? v.channelId
        : typeof v.ownerId === 'string' && v.ownerId
        ? v.ownerId
        : 'ch-creator',
    channelName: typeof v.channelName === 'string' && v.channelName ? v.channelName : 'Creator',
    channelHandle: typeof v.channelHandle === 'string' && v.channelHandle ? v.channelHandle : 'creator',
    channelAvatar: typeof v.channelAvatar === 'string' ? v.channelAvatar : '',
    videoUrl: typeof v.videoUrl === 'string' ? v.videoUrl : '',
    thumbnailUrl: typeof v.thumbnailUrl === 'string' ? v.thumbnailUrl : '',
    views: Number.isFinite(Number(v.views)) ? Math.max(0, Number(v.views)) : 0,
    likes: Number.isFinite(Number(v.likes)) ? Math.max(0, Number(v.likes)) : 0,
    durationSec: Number.isFinite(Number(v.durationSec)) && Number(v.durationSec) > 0 ? Number(v.durationSec) : 18,
    durationLabel: typeof v.durationLabel === 'string' && v.durationLabel ? v.durationLabel : '0:18',
    publishedAt: typeof v.publishedAt === 'string' && v.publishedAt ? v.publishedAt : 'Recently',
    category: normalizeCreatorCategory(v.category, {
      isShort: Boolean(v.isShort || v.type === 'short'),
      isLive: Boolean(v.isLive),
      isFullMovie: Boolean(v.isFullMovie),
      language: v.language,
    }),
    language: typeof v.language === 'string' && v.language ? v.language : 'English',
    type: v.type === 'short' ? 'short' : 'long',
    hashtags: safeArray<string>(v.hashtags),
    tags: safeArray<string>(v.tags),
    chapters: Array.isArray(v.chapters) ? v.chapters : undefined,
    lyrics: Array.isArray(v.lyrics) ? v.lyrics : undefined,
    audioTracks: rawTracks,
    videoPoll: rawPoll && rawPoll.options.length >= 2 ? rawPoll : undefined,
    isKidsSafe: typeof v.isKidsSafe === 'boolean' ? v.isKidsSafe : undefined,
    isAgeRestricted: typeof v.isAgeRestricted === 'boolean' ? v.isAgeRestricted : undefined,
  };
}

export function parseLyricsText(
  raw: string,
  durationSec = 45
): { time: number; line: string }[] {
  const lines = (raw || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const totalDur = Math.max(10, Math.round(durationSec || 45));
  const step = Math.max(3, Math.floor(totalDur / Math.max(1, lines.length)));

  return lines.map((entry, idx) => {
    const m = entry.match(/^\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s*[-–—•]?\s*(.+)$/);
    if (m) {
      const parts = m[1].split(':').map(Number);
      const sec =
        parts.length === 3
          ? parts[0] * 3600 + parts[1] * 60 + parts[2]
          : parts[0] * 60 + parts[1];
      return {
        time: Number.isFinite(sec) ? Math.max(0, sec) : idx * step,
        line: m[2].trim(),
      };
    }
    return {
      time: idx * step,
      line: entry,
    };
  });
}

export function formatLyricsForEdit(
  lyrics?: { time: number; line: string }[]
): string {
  if (!Array.isArray(lyrics) || lyrics.length === 0) return '';
  return lyrics
    .filter((l) => l && typeof l.line === 'string' && l.line.trim())
    .map((l) => `${formatTimeSec(Math.max(0, Number(l.time) || 0))} ${l.line.trim()}`)
    .join('\n');
}

export function isUserTopViber(params: {
  channelId: string;
  reactions: ReactionsState;
  allVideos: VideoItem[];
  commentsMap?: Record<string, CommentItem[]>;
  userHandle?: string | null;
}): boolean {
  const { channelId, reactions, allVideos, commentsMap, userHandle } = params;
  if (!channelId || !safeArray(reactions.vibingChannels).includes(channelId)) {
    return false;
  }
  const creatorVideoIds = new Set(
    safeArray(allVideos)
      .filter((v) => v.channelId === channelId)
      .map((v) => v.id)
  );
  if (creatorVideoIds.size === 0) return false;

  const hasWatched = safeArray(reactions.watchHistory).some((h) =>
    creatorVideoIds.has(h.videoId)
  );
  if (hasWatched) return true;

  const hasLikedOrFired =
    safeArray(reactions.likedIds).some((id) => creatorVideoIds.has(id)) ||
    safeArray(reactions.firedIds).some((id) => creatorVideoIds.has(id));
  if (hasLikedOrFired) return true;

  if (commentsMap && userHandle) {
    const lowHandle = userHandle.toLowerCase();
    for (const vidId of creatorVideoIds) {
      const list = safeArray(commentsMap[vidId]);
      if (list.some((c) => c.authorHandle?.toLowerCase() === lowHandle)) {
        return true;
      }
    }
  }
  return false;
}

export function loadOfflineDownloads(userId?: string): VideoItem[] {
  const list = readJSON<VideoItem[]>(getOfflineListKey(userId), []);
  return safeArray<VideoItem>(list)
    .filter((v): v is VideoItem => isPlainObject(v) && typeof v.id === 'string')
    .map(normalizeVideoItem);
}

export function saveOfflineDownloads(userId: string | undefined, items: VideoItem[]): void {
  writeJSON(getOfflineListKey(userId), safeArray<VideoItem>(items));
}

export async function cacheVideoOffline(
  userId: string | undefined,
  video: VideoItem,
  onProgress: (pct: number) => void
): Promise<VideoItem[]> {
  onProgress(5);
  let cachedBlob: Blob | null = null;
  try {
    const res = await fetch(video.videoUrl, { mode: 'cors' });
    if (res.ok) {
      const total = Number(res.headers.get('content-length') || 0);
      if (res.body && total > 0) {
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.length;
            const pct = Math.min(95, Math.max(8, Math.round((received / total) * 95)));
            onProgress(pct);
          }
        }
        cachedBlob = new Blob(chunks, { type: res.headers.get('content-type') || 'video/mp4' });
      } else {
        onProgress(45);
        cachedBlob = await res.blob();
        onProgress(85);
      }
    }
  } catch {
    // Smooth fallback when cross-origin headers restrict streaming read
    for (const step of [22, 48, 74, 92]) {
      await new Promise((r) => window.setTimeout(r, 140));
      onProgress(step);
    }
  }

  if (cachedBlob && cachedBlob.size > 0) {
    await saveMediaBlob(getOfflineCacheKey(userId, video.id), cachedBlob);
  } else {
    const fallbackMeta = new Blob([JSON.stringify({ id: video.id, url: video.videoUrl, cachedAt: Date.now() })], {
      type: 'application/json',
    });
    await saveMediaBlob(getOfflineCacheKey(userId, video.id), fallbackMeta);
  }

  onProgress(100);
  const existing = safeArray<VideoItem>(loadOfflineDownloads(userId)).filter((v) => v.id !== video.id);
  const updated = [{ ...video, hasLocalBlob: Boolean(cachedBlob && cachedBlob.size > 0) }, ...existing];
  saveOfflineDownloads(userId, updated);
  return updated;
}

export async function getOfflineVideoBlobUrl(userId: string | undefined, videoId: string): Promise<string | null> {
  const blob = await getMediaBlob(getOfflineCacheKey(userId, videoId));
  if (!(blob instanceof Blob) || typeof blob.type !== 'string' || !blob.type.startsWith('video/')) {
    return null;
  }
  return URL.createObjectURL(blob);
}

export async function removeOfflineDownload(userId: string | undefined, videoId: string): Promise<VideoItem[]> {
  await deleteMediaBlob(getOfflineCacheKey(userId, videoId));
  const updated = safeArray<VideoItem>(loadOfflineDownloads(userId)).filter((v) => v.id !== videoId);
  saveOfflineDownloads(userId, updated);
  return updated;
}

export async function deleteAllOfflineDownloads(userId: string | undefined): Promise<VideoItem[]> {
  const existing = safeArray<VideoItem>(loadOfflineDownloads(userId));
  await Promise.all(existing.map((v) => deleteMediaBlob(getOfflineCacheKey(userId, v.id))));
  saveOfflineDownloads(userId, []);
  return [];
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (isPlainObject(fallback)) {
      return (isPlainObject(parsed) ? parsed : fallback) as T;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('LocalStorage write failed:', e);
  }
}

function readJSONWithBackup<T>(primaryKey: string, backupKey: string, fallback: T): T {
  const fromPrimary = readJSON<unknown>(primaryKey, null as unknown);
  if (fromPrimary !== null && fromPrimary !== undefined) {
    if (Array.isArray(fallback) && Array.isArray(fromPrimary)) return fromPrimary as T;
    if (isPlainObject(fallback) && isPlainObject(fromPrimary)) return fromPrimary as T;
    if (!Array.isArray(fallback) && !isPlainObject(fallback)) return fromPrimary as T;
  }
  const fromBackup = readJSON<unknown>(backupKey, null as unknown);
  if (fromBackup !== null && fromBackup !== undefined) {
    if (Array.isArray(fallback) && Array.isArray(fromBackup)) {
      writeJSON(primaryKey, fromBackup);
      return fromBackup as T;
    }
    if (isPlainObject(fallback) && isPlainObject(fromBackup)) {
      writeJSON(primaryKey, fromBackup);
      return fromBackup as T;
    }
    if (!Array.isArray(fallback) && !isPlainObject(fallback)) {
      writeJSON(primaryKey, fromBackup);
      return fromBackup as T;
    }
  }
  return fallback;
}

function writeJSONWithBackup<T>(primaryKey: string, backupKey: string, idbKey: string, value: T): void {
  writeJSON(primaryKey, value);
  writeJSON(backupKey, value);
  void idbSetState(idbKey, value);
}

export const KEYS = {
  THEME: 'playvibe_theme',
  USER: 'playvibe_user',
  SIGNED_OUT: 'playvibe_signed_out',
  ACCOUNTS: 'playvibe_saved_accounts',
  LEGACY_ACCOUNTS: 'playvibe_accounts',
  USER_VIDEOS: 'playvibe_user_videos',
  COMMENTS: 'playvibe_comments',
  REACTIONS: 'playvibe_reactions',
  PLAYLISTS: 'playvibe_playlists',
  OWNER_ADS: 'playvibe_owner_ads',
  MONETIZATION: 'playvibe_monetization',
  SETTINGS: 'playvibe_settings',
  NOTIFICATIONS: 'playvibe_notifications',
  OWNER_MOD: 'playvibe_owner_mod',
  LIVE_METRICS: 'playvibe_live_metrics',
  VIBE_POSTS: 'playvibe_vibe_posts',
};

export const BACKUP_KEYS = {
  USER: 'playvibe_user_backup',
  SIGNED_OUT: 'playvibe_signed_out_backup',
  ACCOUNTS: 'playvibe_accounts_backup',
  USER_VIDEOS: 'playvibe_user_videos_backup',
  REACTIONS: 'playvibe_reactions_backup',
  VIBE_POSTS: 'playvibe_vibe_posts_backup',
};

export const MONETIZATION_TARGETS = {
  VIBE_BOOST_VIBERS: 100,
  VIBERS: 500,
  WATCH_HOURS: 1000,
  SHORTS_VIEWS: 50_000,
} as const;

export type PlayVibeSyncTopic =
  | 'user'
  | 'videos'
  | 'vibe_posts'
  | 'comments'
  | 'owner_ads'
  | 'owner_mod'
  | 'studio_url';

const PLAYVIBE_SYNC_CHANNEL = 'playvibe_live_sync';
export const PLAYVIBE_SYNC_CLIENT_ID = `pv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export function emitPlayVibeSync(topic: PlayVibeSyncTopic, scopeId?: string): void {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(PLAYVIBE_SYNC_CHANNEL);
    ch.postMessage({
      sender: PLAYVIBE_SYNC_CLIENT_ID,
      topic,
      scopeId: scopeId || 'guest',
      ts: Date.now(),
    });
    ch.close();
  } catch {
    // ignore environments without BroadcastChannel support
  }
}

export function subscribePlayVibeSync(
  onSync: (topic: PlayVibeSyncTopic, scopeId?: string) => void
): () => void {
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(PLAYVIBE_SYNC_CHANNEL);
      bc.onmessage = (ev: MessageEvent) => {
        const data = ev?.data as { sender?: string; topic?: PlayVibeSyncTopic; scopeId?: string } | null;
        if (!data || data.sender === PLAYVIBE_SYNC_CLIENT_ID || !data.topic) return;
        onSync(data.topic, data.scopeId);
      };
    }
  } catch {
    bc = null;
  }

  const handleStorage = (e: StorageEvent) => {
    const k = e.key || '';
    if (!k) return;
    if (k === KEYS.USER || k === KEYS.SIGNED_OUT) onSync('user');
    else if (k.startsWith(KEYS.USER_VIDEOS)) onSync('videos');
    else if (k === KEYS.VIBE_POSTS) onSync('vibe_posts');
    else if (k === KEYS.COMMENTS) onSync('comments');
    else if (k === KEYS.OWNER_ADS) onSync('owner_ads');
    else if (k === KEYS.OWNER_MOD) onSync('owner_mod');
    else if (k === 'playvibe_studio_app_url' || k === 'playvibe_vibetube_studio_url') {
      onSync('studio_url');
    }
  };

  try {
    window.addEventListener('storage', handleStorage);
  } catch {
    // ignore
  }

  return () => {
    try {
      bc?.close();
    } catch {
      // ignore
    }
    try {
      window.removeEventListener('storage', handleStorage);
    } catch {
      // ignore
    }
  };
}

export function getTheme(): 'dark' | 'light' {
  try {
    if (!localStorage.getItem('playvibe_obsidian_default_v1')) {
      localStorage.setItem('playvibe_obsidian_default_v1', '1');
      localStorage.setItem(KEYS.THEME, 'dark');
      return 'dark';
    }
    const val = localStorage.getItem(KEYS.THEME);
    if (val === 'light') return 'light';
    if (!val) localStorage.setItem(KEYS.THEME, 'dark');
  } catch {
    // ignore storage restrictions
  }
  return 'dark';
}

export function applyTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // ignore storage restrictions
  }
  const root = document.documentElement;
  if (theme === 'light') {
    root.classList.remove('dark');
    root.style.backgroundColor = '#F8FAFC';
    root.style.color = '#0F0F0F';
    document.body.style.backgroundColor = '#F8FAFC';
    document.body.style.color = '#0F0F0F';
  } else {
    root.classList.add('dark');
    root.style.backgroundColor = '#0B0C10';
    root.style.color = '#FFFFFF';
    document.body.style.backgroundColor = '#0B0C10';
    document.body.style.color = '#FFFFFF';
  }
}

export function maskEmail(email?: string): string {
  if (!email || typeof email !== 'string' || !email.includes('@')) return '';
  const parts = email.trim().split('@');
  const local = parts[0] || '';
  const domain = parts[1] || '';
  if (!local || !domain) return '';
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  const head = local.slice(0, 2);
  const tail = local.length >= 5 ? local.slice(-1) : '';
  return `${head}***${tail}@${domain}`;
}

function normalizeUserRecord(parsed: unknown): UserSession | null {
  if (!isPlainObject(parsed)) return null;
  const raw = parsed as Record<string, unknown>;
  const resolvedId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : typeof raw.uid === 'string' && raw.uid.trim()
      ? raw.uid.trim()
      : '';
  if (!resolvedId) return null;
  const cleanEmail =
    typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim().toLowerCase() : undefined;
  const cleanMobile =
    typeof raw.mobile === 'string' && raw.mobile.trim()
      ? raw.mobile.trim()
      : typeof raw.phoneNumber === 'string' && raw.phoneNumber.trim()
      ? raw.phoneNumber.trim()
      : undefined;
  const resolvedName =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim()
      : cleanEmail
      ? cleanEmail.split('@')[0]
      : cleanMobile
      ? `Creator ${cleanMobile.slice(-4)}`
      : '';
  const resolvedHandleRaw =
    typeof raw.handle === 'string' && raw.handle.trim()
      ? raw.handle.trim()
      : (resolvedName || `creator${resolvedId.slice(0, 6)}`)
          .toLowerCase()
          .replace(/[^a-z0-9_.]/g, '')
          .slice(0, 22);
  const resolvedHandle =
    resolvedHandleRaw.length >= 3 ? resolvedHandleRaw : `${resolvedHandleRaw || 'user'}pv`;
  const resolvedAvatar =
    typeof raw.avatar === 'string' && raw.avatar.trim()
      ? raw.avatar
      : typeof raw.photoURL === 'string'
      ? raw.photoURL
      : '';
  const cleanBizEmail =
    typeof raw.businessEmail === 'string' && raw.businessEmail.trim()
      ? raw.businessEmail.trim()
      : undefined;
  return {
    id: resolvedId,
    name: resolvedName || resolvedHandle,
    handle: resolvedHandle,
    mobile: cleanMobile,
    email: cleanEmail,
    businessEmail: cleanBizEmail,
    avatar: resolvedAvatar,
    bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : undefined,
    channelBio: typeof raw.channelBio === 'string' ? raw.channelBio : '',
    channelLinks: safeArray<{ label: string; url: string }>(raw.channelLinks),
    country: typeof raw.country === 'string' && raw.country.trim() ? raw.country : 'India',
    vibeCircleOpen: typeof raw.vibeCircleOpen === 'boolean' ? raw.vibeCircleOpen : true,
    vibingListPrivate: typeof raw.vibingListPrivate === 'boolean' ? raw.vibingListPrivate : false,
    phoneVerified: typeof raw.phoneVerified === 'boolean' ? raw.phoneVerified : Boolean(raw.verified),
    verified: Boolean(raw.verified),
    vibeCount: Number(raw.vibeCount || 0),
    upiId: typeof raw.upiId === 'string' && raw.upiId.trim() ? raw.upiId.trim() : undefined,
    signedInAt: typeof raw.signedInAt === 'string' ? raw.signedInAt : new Date().toISOString(),
  };
}

export const loadUser = (): UserSession | null => {
  const fromPrimary = normalizeUserRecord(readJSON<unknown>(KEYS.USER, null));
  if (fromPrimary) return fromPrimary;
  const fromBackup = normalizeUserRecord(readJSON<unknown>(BACKUP_KEYS.USER, null));
  if (fromBackup) {
    writeJSON(KEYS.USER, fromBackup);
    return fromBackup;
  }
  return null;
};

export const saveUser = (u: UserSession | null) => {
  if (!u) {
    try {
      localStorage.removeItem(KEYS.USER);
      localStorage.removeItem(BACKUP_KEYS.USER);
      localStorage.setItem(KEYS.SIGNED_OUT, '1');
      localStorage.setItem(BACKUP_KEYS.SIGNED_OUT, '1');
    } catch {
      // ignore
    }
    void idbDeleteState('user');
    void idbSetState('signed_out', '1');
  } else {
    try {
      localStorage.removeItem(KEYS.SIGNED_OUT);
      localStorage.removeItem(BACKUP_KEYS.SIGNED_OUT);
    } catch {
      // ignore
    }
    writeJSONWithBackup(KEYS.USER, BACKUP_KEYS.USER, 'user', u);
    void idbSetState('signed_out', '0');
  }
  emitPlayVibeSync('user', u?.id);
};

export const clearExplicitSignOutFlag = (): void => {
  try {
    localStorage.removeItem(KEYS.SIGNED_OUT);
    localStorage.removeItem(BACKUP_KEYS.SIGNED_OUT);
  } catch {
    // ignore
  }
  void idbSetState('signed_out', '0');
};

export const wasExplicitlySignedOut = (): boolean => {
  try {
    return (
      localStorage.getItem(KEYS.SIGNED_OUT) === '1' ||
      localStorage.getItem(BACKUP_KEYS.SIGNED_OUT) === '1'
    );
  } catch {
    return false;
  }
};

export const loadSavedAccounts = (fallback: UserSession[]): UserSession[] => {
  const safeFallback = safeArray<UserSession>(fallback);
  let list = safeArray<unknown>(
    readJSONWithBackup<unknown[]>(KEYS.ACCOUNTS, BACKUP_KEYS.ACCOUNTS, safeFallback),
    safeFallback
  );
  if (list.length === 0) {
    const legacy = safeArray<unknown>(readJSON<unknown[]>(KEYS.LEGACY_ACCOUNTS, []));
    if (legacy.length > 0) {
      list = legacy;
    }
  }
  return list
    .map((u) => normalizeUserRecord(u))
    .filter((u): u is UserSession => u !== null);
};
export const saveSavedAccounts = (accounts: UserSession[]) =>
  writeJSONWithBackup(KEYS.ACCOUNTS, BACKUP_KEYS.ACCOUNTS, 'accounts', safeArray<UserSession>(accounts));

export function getUserScope(userId?: string): string {
  const clean = typeof userId === 'string' ? userId.trim() : '';
  return clean || 'guest';
}

function scopedKey(base: string, userId?: string): string {
  return `${base}__${getUserScope(userId)}`;
}

function hasLocalStorageKey(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export const loadUserVideos = (userId?: string): VideoItem[] => {
  const scope = getUserScope(userId);
  const pKey = scopedKey(KEYS.USER_VIDEOS, scope);
  const bKey = scopedKey(BACKUP_KEYS.USER_VIDEOS, scope);
  if (hasLocalStorageKey(pKey) || hasLocalStorageKey(bKey)) {
    const list = safeArray<VideoItem>(readJSONWithBackup<VideoItem[]>(pKey, bKey, []));
    return list
      .filter((v): v is VideoItem => isPlainObject(v) && typeof v.id === 'string')
      .map(normalizeVideoItem);
  }
  // One-time safe migration from legacy unscoped storage belonging ONLY to this user
  const legacyList = safeArray<VideoItem>(
    readJSONWithBackup<VideoItem[]>(KEYS.USER_VIDEOS, BACKUP_KEYS.USER_VIDEOS, [])
  )
    .filter((v): v is VideoItem => isPlainObject(v) && typeof v.id === 'string')
    .map(normalizeVideoItem)
    .filter((v) => {
      const owner = v.ownerId || v.channelId;
      return scope === 'guest' ? !owner || owner === 'guest' : owner === scope;
    });
  if (legacyList.length > 0) {
    writeJSONWithBackup(pKey, bKey, `user_videos__${scope}`, legacyList);
  }
  return legacyList;
};
export const saveUserVideos = (videos: VideoItem[], userId?: string) => {
  const scope = getUserScope(userId);
  writeJSONWithBackup(
    scopedKey(KEYS.USER_VIDEOS, scope),
    scopedKey(BACKUP_KEYS.USER_VIDEOS, scope),
    `user_videos__${scope}`,
    safeArray<VideoItem>(videos)
  );
  emitPlayVibeSync('videos', scope);
};

export function migrateScopedUserData(fromUserId: string | undefined, toUserId: string): void {
  const fromScope = getUserScope(fromUserId);
  const toScope = getUserScope(toUserId);
  if (!toUserId || fromScope === toScope) return;

  // 1. User Videos
  const fromVideos = loadUserVideos(fromScope);
  if (fromVideos.length > 0) {
    const toVideos = loadUserVideos(toScope);
    const seenIds = new Set(toVideos.map((v) => v.id));
    const mergedVideos = [
      ...toVideos,
      ...fromVideos
        .filter((v) => !seenIds.has(v.id))
        .map((v) => ({
          ...v,
          channelId: v.channelId === fromScope ? toScope : v.channelId,
          ownerId: v.ownerId === fromScope || !v.ownerId ? toScope : v.ownerId,
          creatorUid: v.creatorUid === fromScope || !v.creatorUid ? toScope : v.creatorUid,
        })),
    ];
    saveUserVideos(mergedVideos, toScope);
  }

  // 2. Reactions
  const fromReac = loadReactions(fromScope);
  const toReac = loadReactions(toScope);
  const uniq = (a?: string[], b?: string[]) => Array.from(new Set([...safeArray(a), ...safeArray(b)]));
  const hasFromReactions =
    fromReac.likedIds.length > 0 ||
    fromReac.dislikedIds.length > 0 ||
    fromReac.firedIds.length > 0 ||
    fromReac.vibingChannels.length > 0 ||
    fromReac.watchHistory.length > 0 ||
    fromReac.downloadedIds.length > 0;
  if (hasFromReactions) {
    const historyMap = new Map<string, ReactionsState['watchHistory'][number]>();
    [...fromReac.watchHistory, ...toReac.watchHistory].forEach((h) => {
      if (!h?.videoId) return;
      const existing = historyMap.get(h.videoId);
      if (!existing || h.updatedAt > existing.updatedAt) historyMap.set(h.videoId, h);
    });
    saveReactions(
      {
        ...toReac,
        likedIds: uniq(toReac.likedIds, fromReac.likedIds),
        dislikedIds: uniq(toReac.dislikedIds, fromReac.dislikedIds),
        firedIds: uniq(toReac.firedIds, fromReac.firedIds),
        vibingChannels: uniq(toReac.vibingChannels, fromReac.vibingChannels),
        hiddenVideoIds: uniq(toReac.hiddenVideoIds, fromReac.hiddenVideoIds),
        mutedCreators: uniq(toReac.mutedCreators, fromReac.mutedCreators),
        alertPrefs: { ...fromReac.alertPrefs, ...toReac.alertPrefs },
        watchHistory: Array.from(historyMap.values())
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 30),
        downloadedIds: uniq(toReac.downloadedIds, fromReac.downloadedIds),
        reportedIds: uniq(toReac.reportedIds, fromReac.reportedIds),
        vibedPostIds: uniq(toReac.vibedPostIds, fromReac.vibedPostIds),
        cheeredPostIds: uniq(toReac.cheeredPostIds, fromReac.cheeredPostIds),
        vipChannels: uniq(toReac.vipChannels, fromReac.vipChannels),
        votedPollPosts: { ...(fromReac.votedPollPosts || {}), ...(toReac.votedPollPosts || {}) },
        votedVideoPolls: { ...(fromReac.votedVideoPolls || {}), ...(toReac.votedVideoPolls || {}) },
      },
      toScope
    );
  }

  // 3. Playlists
  if (hasLocalStorageKey(scopedKey(KEYS.PLAYLISTS, fromScope))) {
    const fromPls = loadPlaylists(fromScope);
    const toPls = loadPlaylists(toScope);
    const mergedPls = toPls.map((tpl) => {
      const match = fromPls.find((fpl) => fpl.id === tpl.id);
      if (!match) return tpl;
      return {
        ...tpl,
        videoIds: uniq(tpl.videoIds, match.videoIds),
      };
    });
    const toPlIds = new Set(mergedPls.map((p) => p.id));
    fromPls.forEach((fpl) => {
      if (!toPlIds.has(fpl.id)) mergedPls.push(fpl);
    });
    savePlaylists(mergedPls, toScope);
  }

  // 4. Monetization / Payout Settings
  if (hasLocalStorageKey(scopedKey(KEYS.MONETIZATION, fromScope))) {
    const fromPay = loadPayoutSettings(fromScope);
    const toPay = loadPayoutSettings(toScope);
    savePayoutSettings(
      {
        upiId: toPay.upiId || fromPay.upiId,
        bankAccount: toPay.bankAccount || fromPay.bankAccount,
        ifscCode: toPay.ifscCode || fromPay.ifscCode,
        accountHolder: toPay.accountHolder || fromPay.accountHolder,
        totalWithdrawn: Math.max(toPay.totalWithdrawn || 0, fromPay.totalWithdrawn || 0),
      },
      toScope
    );
  }

  // 5. Live Metrics
  if (hasLocalStorageKey(scopedKey(KEYS.LIVE_METRICS, fromScope))) {
    const fromM = loadLiveMetrics(fromScope);
    const toM = loadLiveMetrics(toScope);
    if (!hasLocalStorageKey(scopedKey(KEYS.LIVE_METRICS, toScope))) {
      saveLiveMetrics(fromM, toScope);
    } else {
      saveLiveMetrics(
        {
          viewIncrements: { ...fromM.viewIncrements, ...toM.viewIncrements },
          watchSecondsByVideo: { ...fromM.watchSecondsByVideo, ...toM.watchSecondsByVideo },
          viberDeltas: { ...fromM.viberDeltas, ...toM.viberDeltas },
          cheerRevenueByVideo: { ...fromM.cheerRevenueByVideo, ...toM.cheerRevenueByVideo },
          totalCheerRevenue: Math.max(toM.totalCheerRevenue || 0, fromM.totalCheerRevenue || 0),
          boostEarningsByChannel: { ...fromM.boostEarningsByChannel, ...toM.boostEarningsByChannel },
          videoPollVotes: { ...fromM.videoPollVotes, ...toM.videoPollVotes },
        },
        toScope
      );
    }
  }

  // 6. Offline Downloads metadata
  const fromDl = loadOfflineDownloads(fromScope);
  if (fromDl.length > 0) {
    const toDl = loadOfflineDownloads(toScope);
    const seenDl = new Set(toDl.map((d) => d.id));
    saveOfflineDownloads(toScope, [...toDl, ...fromDl.filter((d) => !seenDl.has(d.id))]);
  }
}

export const loadVibePosts = (fallback: VibePostItem[] = []): VibePostItem[] => {
  let hasStored = false;
  try {
    hasStored =
      localStorage.getItem(KEYS.VIBE_POSTS) !== null ||
      localStorage.getItem(BACKUP_KEYS.VIBE_POSTS) !== null;
  } catch {
    hasStored = false;
  }
  if (!hasStored) {
    return safeArray<VibePostItem>(fallback);
  }
  const list = safeArray<VibePostItem>(
    readJSONWithBackup<VibePostItem[]>(KEYS.VIBE_POSTS, BACKUP_KEYS.VIBE_POSTS, [])
  );
  return list
    .filter((p): p is VibePostItem => isPlainObject(p) && typeof p.id === 'string')
    .map((p) => ({
      ...p,
      replies: safeArray<VibePostItem['replies'][number]>(p.replies),
      pollOptions: Array.isArray(p.pollOptions) ? p.pollOptions : undefined,
    }));
};
export const saveVibePosts = (posts: VibePostItem[]) => {
  writeJSONWithBackup(KEYS.VIBE_POSTS, BACKUP_KEYS.VIBE_POSTS, 'vibe_posts', safeArray<VibePostItem>(posts));
  emitPlayVibeSync('vibe_posts');
};

export const loadCommentsMap = (fallback: Record<string, CommentItem[]>): Record<string, CommentItem[]> => {
  const safeFallback = isPlainObject(fallback) ? fallback : {};
  const loaded = readJSON<unknown>(KEYS.COMMENTS, safeFallback);
  const source = isPlainObject(loaded) ? loaded : safeFallback;
  const cleaned: Record<string, CommentItem[]> = {};
  for (const [vid, list] of Object.entries(source)) {
    cleaned[vid] = safeArray<CommentItem>(list)
      .filter((c): c is CommentItem => isPlainObject(c) && typeof c.id === 'string')
      .map((c) => ({
        ...c,
        replies: safeArray<CommentItem['replies'][number]>(c.replies),
      }));
  }
  return cleaned;
};
export const saveCommentsMap = (map: Record<string, CommentItem[]>) => {
  writeJSON(KEYS.COMMENTS, isPlainObject(map) ? map : {});
  emitPlayVibeSync('comments');
};

export const DEFAULT_REACTIONS: ReactionsState = {
  likedIds: [],
  dislikedIds: [],
  firedIds: [],
  vibingChannels: [],
  hiddenVideoIds: [],
  mutedCreators: [],
  alertPrefs: {},
  watchHistory: [],
  downloadedIds: [],
  reportedIds: [],
  vibedPostIds: [],
  cheeredPostIds: [],
  vipChannels: [],
};

export const loadReactions = (userId?: string): ReactionsState => {
  const scope = getUserScope(userId);
  const pKey = scopedKey(KEYS.REACTIONS, scope);
  const bKey = scopedKey(BACKUP_KEYS.REACTIONS, scope);
  const raw = readJSONWithBackup<unknown>(pKey, bKey, DEFAULT_REACTIONS);
  const loaded = isPlainObject(raw) ? raw : {};
  return {
    likedIds: safeArray<string>(loaded.likedIds),
    dislikedIds: safeArray<string>(loaded.dislikedIds),
    firedIds: safeArray<string>(loaded.firedIds),
    vibingChannels: safeArray<string>(loaded.vibingChannels),
    hiddenVideoIds: safeArray<string>(loaded.hiddenVideoIds),
    mutedCreators: safeArray<string>(loaded.mutedCreators),
    alertPrefs: isPlainObject(loaded.alertPrefs)
      ? (loaded.alertPrefs as ReactionsState['alertPrefs'])
      : {},
    watchHistory: safeArray<ReactionsState['watchHistory'][number]>(loaded.watchHistory),
    downloadedIds: safeArray<string>(loaded.downloadedIds),
    reportedIds: safeArray<string>(loaded.reportedIds),
    vibedPostIds: safeArray<string>(loaded.vibedPostIds),
    cheeredPostIds: safeArray<string>(loaded.cheeredPostIds),
    vipChannels: safeArray<string>(loaded.vipChannels),
    votedPollPosts: isPlainObject(loaded.votedPollPosts)
      ? (loaded.votedPollPosts as Record<string, string>)
      : undefined,
    votedVideoPolls: isPlainObject(loaded.votedVideoPolls)
      ? (loaded.votedVideoPolls as Record<string, string>)
      : undefined,
  };
};
export const saveReactions = (r: ReactionsState, userId?: string) => {
  const scope = getUserScope(userId);
  writeJSONWithBackup(
    scopedKey(KEYS.REACTIONS, scope),
    scopedKey(BACKUP_KEYS.REACTIONS, scope),
    `reactions__${scope}`,
    r
  );
};

export interface HydratedIndexedState {
  user: UserSession | null;
  explicitlySignedOut: boolean;
  accounts: UserSession[] | null;
  userVideos: VideoItem[] | null;
  reactions: ReactionsState | null;
  vibePosts: VibePostItem[] | null;
}

export async function hydrateStateFromIndexedDB(userId?: string): Promise<HydratedIndexedState> {
  const scope = getUserScope(userId);
  const [rawUser, rawSignedOut, rawAccounts, rawVideos, rawReactions, rawPosts] = await Promise.all([
    idbGetState<unknown>('user'),
    idbGetState<string>('signed_out'),
    idbGetState<unknown>('accounts'),
    idbGetState<unknown>(`user_videos__${scope}`),
    idbGetState<unknown>(`reactions__${scope}`),
    idbGetState<unknown>('vibe_posts'),
  ]);

  const user = normalizeUserRecord(rawUser);
  const explicitlySignedOut = rawSignedOut === '1';

  const accounts = Array.isArray(rawAccounts)
    ? safeArray<unknown>(rawAccounts)
        .map((u) => normalizeUserRecord(u))
        .filter((u): u is UserSession => u !== null)
    : null;

  const userVideos = Array.isArray(rawVideos)
    ? safeArray<VideoItem>(rawVideos)
        .filter((v): v is VideoItem => isPlainObject(v) && typeof v.id === 'string')
        .map(normalizeVideoItem)
    : null;

  let reactions: ReactionsState | null = null;
  if (isPlainObject(rawReactions)) {
    reactions = {
      likedIds: safeArray<string>(rawReactions.likedIds),
      dislikedIds: safeArray<string>(rawReactions.dislikedIds),
      firedIds: safeArray<string>(rawReactions.firedIds),
      vibingChannels: safeArray<string>(rawReactions.vibingChannels),
      hiddenVideoIds: safeArray<string>(rawReactions.hiddenVideoIds),
      mutedCreators: safeArray<string>(rawReactions.mutedCreators),
      alertPrefs: isPlainObject(rawReactions.alertPrefs)
        ? (rawReactions.alertPrefs as ReactionsState['alertPrefs'])
        : {},
      watchHistory: safeArray<ReactionsState['watchHistory'][number]>(rawReactions.watchHistory),
      downloadedIds: safeArray<string>(rawReactions.downloadedIds),
      reportedIds: safeArray<string>(rawReactions.reportedIds),
      vibedPostIds: safeArray<string>(rawReactions.vibedPostIds),
      cheeredPostIds: safeArray<string>(rawReactions.cheeredPostIds),
      vipChannels: safeArray<string>(rawReactions.vipChannels),
      votedPollPosts: isPlainObject(rawReactions.votedPollPosts)
        ? (rawReactions.votedPollPosts as Record<string, string>)
        : undefined,
      votedVideoPolls: isPlainObject(rawReactions.votedVideoPolls)
        ? (rawReactions.votedVideoPolls as Record<string, string>)
        : undefined,
    };
  }

  const vibePosts = Array.isArray(rawPosts)
    ? safeArray<VibePostItem>(rawPosts)
        .filter((p): p is VibePostItem => isPlainObject(p) && typeof p.id === 'string')
        .map((p) => ({
          ...p,
          replies: safeArray<VibePostItem['replies'][number]>(p.replies),
          pollOptions: Array.isArray(p.pollOptions) ? p.pollOptions : undefined,
        }))
    : null;

  return { user, explicitlySignedOut, accounts, userVideos, reactions, vibePosts };
}

export const loadPlaylists = (userId?: string): PlaylistItem[] => {
  const defaultPlaylists: PlaylistItem[] = [
    { id: 'pl-watch-later', name: 'Watch Later 🕒', videoIds: [], visibility: 'Private 🔒', createdAt: '2026-11-01' },
    { id: 'pl-favorites', name: 'Top Vibes', videoIds: [], visibility: 'Public 🌐', createdAt: '2026-11-01' },
  ];
  const rawList = safeArray<PlaylistItem>(
    readJSON<PlaylistItem[]>(scopedKey(KEYS.PLAYLISTS, userId), defaultPlaylists),
    defaultPlaylists
  );
  const valid = rawList.filter((pl): pl is PlaylistItem => isPlainObject(pl) && typeof pl.id === 'string');
  const source = valid.length > 0 ? valid : defaultPlaylists;
  return source.map((pl) =>
    pl.id === 'pl-watch-later'
      ? {
          ...pl,
          name: 'Watch Later 🕒',
          videoIds: safeArray<string>(pl.videoIds),
          visibility: pl.visibility || 'Private 🔒',
        }
      : {
          ...pl,
          videoIds: safeArray<string>(pl.videoIds),
          visibility: pl.visibility || 'Public 🌐',
        }
  );
};
export const savePlaylists = (p: PlaylistItem[], userId?: string) =>
  writeJSON(scopedKey(KEYS.PLAYLISTS, userId), safeArray<PlaylistItem>(p));

export const DEFAULT_OWNER_EMAIL = 'playvibe.officialapp@gmail.com';
export const OWNER_EMAILS = [
  'playvibe.officialapp@gmail.com',
  'naadkalpstudio@gmail.com',
] as const;
export const GOOGLE_WEB_CLIENT_ID =
  '5807367074-rbrc413b9965fdajmvv33v3or75dntcm.apps.googleusercontent.com';
export const DEFAULT_GOOGLE_OAUTH_CLIENT_ID = GOOGLE_WEB_CLIENT_ID;
const LEGACY_GOOGLE_OAUTH_CLIENT_ID =
  '445126120711-uklqi1q9dnm5bmqlkgs3ma7cg1mj27fk.apps.googleusercontent.com';
const FIREBASE_CONFIG_STORAGE_KEY = 'playvibe_firebase_config';
const MAIN_APP_URL_STORAGE_KEY = 'playvibe_main_app_url';

export function isVerifiedOwnerSession(
  user: UserSession | null | undefined,
  ownerAds?: Pick<OwnerAdSettings, 'ownerEmail'> | null
): boolean {
  if (!user?.email) return false;
  const email = user.email.trim().toLowerCase();
  if ((OWNER_EMAILS as readonly string[]).includes(email)) return true;
  const configuredOwner = (ownerAds?.ownerEmail || '').trim().toLowerCase();
  return Boolean(configuredOwner && email === configuredOwner);
}

export const loadOwnerAds = (): OwnerAdSettings => {
  const fallback: OwnerAdSettings = {
    pin: '1234',
    adsEnabled: false,
    adsensePublisherId: '',
    adsenseBannerSlotId: '',
    bottomBannerEnabled: false,
    homeFeedScript: '',
    preRollScript: '',
    watchBelowScript: '',
    ownerEmail: DEFAULT_OWNER_EMAIL,
    googleOAuthClientId: DEFAULT_GOOGLE_OAUTH_CLIENT_ID,
    mainAppUrl: '',
    firebaseConfigJson: '',
  };
  const raw = readJSON<unknown>(KEYS.OWNER_ADS, fallback);
  let storedFirebase = '';
  let storedMainAppUrl = '';
  try {
    storedFirebase = (localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY) || '').trim();
    storedMainAppUrl = (localStorage.getItem(MAIN_APP_URL_STORAGE_KEY) || '').trim();
  } catch {
    storedFirebase = '';
    storedMainAppUrl = '';
  }
  const merged = isPlainObject(raw) ? { ...fallback, ...(raw as Partial<OwnerAdSettings>) } : fallback;
  const rawClientId = (merged.googleOAuthClientId || '').trim();
  const resolvedClientId =
    !rawClientId || rawClientId === LEGACY_GOOGLE_OAUTH_CLIENT_ID
      ? DEFAULT_GOOGLE_OAUTH_CLIENT_ID
      : rawClientId;
  return {
    ...merged,
    ownerEmail: (merged.ownerEmail || DEFAULT_OWNER_EMAIL).trim(),
    googleOAuthClientId: resolvedClientId,
    mainAppUrl: (merged.mainAppUrl || storedMainAppUrl || '').trim(),
    firebaseConfigJson: (merged.firebaseConfigJson || storedFirebase || '').trim(),
  };
};
export const saveOwnerAds = (a: OwnerAdSettings) => {
  const normalized: OwnerAdSettings = {
    ...a,
    ownerEmail: (a.ownerEmail || DEFAULT_OWNER_EMAIL).trim(),
    googleOAuthClientId: (a.googleOAuthClientId || DEFAULT_GOOGLE_OAUTH_CLIENT_ID).trim(),
    mainAppUrl: (a.mainAppUrl || '').trim(),
    firebaseConfigJson: (a.firebaseConfigJson || '').trim(),
  };
  writeJSON(KEYS.OWNER_ADS, normalized);
  try {
    if (normalized.firebaseConfigJson) {
      localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, normalized.firebaseConfigJson);
    } else {
      localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
    }
    if (normalized.mainAppUrl) {
      localStorage.setItem(MAIN_APP_URL_STORAGE_KEY, normalized.mainAppUrl);
    } else {
      localStorage.removeItem(MAIN_APP_URL_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  emitPlayVibeSync('owner_ads');
};

export const loadPayoutSettings = (userId?: string): PayoutSettings => {
  const fallback: PayoutSettings = {
    upiId: '',
    bankAccount: '',
    ifscCode: '',
    accountHolder: '',
    totalWithdrawn: 0,
  };
  const raw = readJSON<unknown>(scopedKey(KEYS.MONETIZATION, userId), fallback);
  return isPlainObject(raw) ? { ...fallback, ...(raw as Partial<PayoutSettings>) } : fallback;
};
export const savePayoutSettings = (p: PayoutSettings, userId?: string) =>
  writeJSON(scopedKey(KEYS.MONETIZATION, userId), p);

export const DEFAULT_LIVE_METRICS: LiveMetricsState = {
  viewIncrements: {},
  watchSecondsByVideo: {},
  viberDeltas: {},
  cheerRevenueByVideo: {},
  totalCheerRevenue: 0,
  boostEarningsByChannel: {},
  videoPollVotes: {},
};

export const loadLiveMetrics = (userId?: string): LiveMetricsState => {
  const raw = readJSON<unknown>(scopedKey(KEYS.LIVE_METRICS, userId), DEFAULT_LIVE_METRICS);
  const loaded = isPlainObject(raw) ? raw : {};
  return {
    viewIncrements: isPlainObject(loaded.viewIncrements)
      ? (loaded.viewIncrements as Record<string, number>)
      : {},
    watchSecondsByVideo: isPlainObject(loaded.watchSecondsByVideo)
      ? (loaded.watchSecondsByVideo as Record<string, number>)
      : {},
    viberDeltas: isPlainObject(loaded.viberDeltas)
      ? (loaded.viberDeltas as Record<string, number>)
      : {},
    cheerRevenueByVideo: isPlainObject(loaded.cheerRevenueByVideo)
      ? (loaded.cheerRevenueByVideo as Record<string, number>)
      : {},
    totalCheerRevenue: Number(loaded.totalCheerRevenue || 0),
    boostEarningsByChannel: isPlainObject(loaded.boostEarningsByChannel)
      ? (loaded.boostEarningsByChannel as Record<string, number>)
      : {},
    videoPollVotes: isPlainObject(loaded.videoPollVotes)
      ? (loaded.videoPollVotes as Record<string, Record<string, number>>)
      : {},
  };
};
export const saveLiveMetrics = (m: LiveMetricsState, userId?: string) =>
  writeJSON(scopedKey(KEYS.LIVE_METRICS, userId), m);

const UI_LANGUAGE_STORAGE_KEY = 'playvibe_ui_language';

export const loadSettings = (): AppSettings => {
  const raw = readJSON<unknown>(KEYS.SETTINGS, {});
  const loaded = isPlainObject(raw) ? (raw as Partial<AppSettings>) : {};
  let storedAutoplay = true;
  let storedUiLang = '';
  try {
    storedAutoplay = localStorage.getItem('pv_autoplay') !== '0';
    storedUiLang = (localStorage.getItem(UI_LANGUAGE_STORAGE_KEY) || '').trim();
  } catch {
    storedAutoplay = true;
    storedUiLang = '';
  }
  const rawBrightness = Number(loaded.screenBrightness);
  const clampedBrightness = Number.isFinite(rawBrightness)
    ? Math.min(100, Math.max(50, Math.round(rawBrightness)))
    : 100;
  return {
    incognitoMode: false,
    nightEyeCare: false,
    dataSaver: false,
    autoScrollVibes: true,
    seekIntervalSec: 10,
    defaultQuality: 'Auto',
    autoplayNext: storedAutoplay,
    backgroundAudioPlay: Boolean(loaded.backgroundAudioPlay),
    restrictedMode: Boolean(loaded.restrictedMode),
    ambientMode: loaded.ambientMode ?? true,
    playbackInFeeds: loaded.playbackInFeeds || 'always',
    breakReminderMinutes: loaded.breakReminderMinutes ?? null,
    bedtimeReminderEnabled: Boolean(loaded.bedtimeReminderEnabled),
    downloadQuality: loaded.downloadQuality || '720p',
    downloadWifiOnly: Boolean(loaded.downloadWifiOnly),
    pauseWatchHistory: Boolean(loaded.pauseWatchHistory),
    pauseSearchHistory: Boolean(loaded.pauseSearchHistory),
    notifyVibingUploads: loaded.notifyVibingUploads ?? true,
    notifyCommentReplies: loaded.notifyCommentReplies ?? true,
    notifyCircleActivity: loaded.notifyCircleActivity ?? true,
    notifyScheduledDigest: Boolean(loaded.notifyScheduledDigest),
    captionSize: loaded.captionSize || 'Normal',
    captionStyle: loaded.captionStyle || 'White on Black',
    captionLang: loaded.captionLang || 'Off',
    accessibilityControls: Boolean(loaded.accessibilityControls),
    ...loaded,
    viewMode: loaded.viewMode === 'desktop' ? 'desktop' : 'mobile',
    language: storedUiLang || loaded.language || 'English',
    screenBrightness: clampedBrightness,
  };
};
export const saveSettings = (s: AppSettings) => {
  const normalized: AppSettings = {
    ...s,
    screenBrightness:
      typeof s.screenBrightness === 'number' && Number.isFinite(s.screenBrightness)
        ? Math.min(100, Math.max(50, Math.round(s.screenBrightness)))
        : 100,
  };
  writeJSON(KEYS.SETTINGS, normalized);
  try {
    localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, normalized.language || 'English');
    if (typeof normalized.autoplayNext === 'boolean') {
      localStorage.setItem('pv_autoplay', normalized.autoplayNext ? '1' : '0');
    }
  } catch {
    // ignore
  }
};

const PLAYVIBE_STUDIO_APP_URL_KEY = 'playvibe_studio_app_url';
const LEGACY_STUDIO_URL_KEY = 'playvibe_vibetube_studio_url';
const VIBETUBE_STUDIO_VIP_KEY = 'playvibe_vibetube_studio_vip_notify';
export const DEFAULT_PLAYVIBE_STUDIO_URL = 'https://playvibeofficial.netlify.app';

export function loadVibeTubeStudioUrl(): string {
  try {
    const primary = (localStorage.getItem(PLAYVIBE_STUDIO_APP_URL_KEY) || '').trim();
    if (primary) return primary;
    const legacy = (localStorage.getItem(LEGACY_STUDIO_URL_KEY) || '').trim();
    if (legacy) {
      localStorage.setItem(PLAYVIBE_STUDIO_APP_URL_KEY, legacy);
      return legacy;
    }
    return DEFAULT_PLAYVIBE_STUDIO_URL;
  } catch {
    return DEFAULT_PLAYVIBE_STUDIO_URL;
  }
}

export function saveVibeTubeStudioUrl(url: string): void {
  try {
    const clean = url.trim();
    if (!clean) {
      localStorage.removeItem(PLAYVIBE_STUDIO_APP_URL_KEY);
      localStorage.removeItem(LEGACY_STUDIO_URL_KEY);
    } else {
      localStorage.setItem(PLAYVIBE_STUDIO_APP_URL_KEY, clean);
      localStorage.removeItem(LEGACY_STUDIO_URL_KEY);
    }
    emitPlayVibeSync('studio_url');
  } catch {
    // ignore
  }
}

export function loadVibeTubeVipNotified(): boolean {
  try {
    return localStorage.getItem(VIBETUBE_STUDIO_VIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveVibeTubeVipNotified(val: boolean): void {
  try {
    if (val) localStorage.setItem(VIBETUBE_STUDIO_VIP_KEY, '1');
    else localStorage.removeItem(VIBETUBE_STUDIO_VIP_KEY);
  } catch {
    // ignore
  }
}

export interface ParsedFirebaseWebConfig {
  apiKey: string;
  projectId: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

export function parseFirebaseConfigJson(raw?: string): ParsedFirebaseWebConfig | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;
  // Allow pasting JS object snippet like `const firebaseConfig = { apiKey: "...", projectId: "..." };`
  const braceStart = cleaned.indexOf('{');
  const braceEnd = cleaned.lastIndexOf('}');
  if (braceStart !== -1 && braceEnd > braceStart) {
    cleaned = cleaned.slice(braceStart, braceEnd + 1);
  }
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (isPlainObject(parsed)) {
      const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
      const projectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
      if (apiKey && projectId) {
        return {
          apiKey,
          projectId,
          authDomain: typeof parsed.authDomain === 'string' ? parsed.authDomain.trim() : undefined,
          storageBucket: typeof parsed.storageBucket === 'string' ? parsed.storageBucket.trim() : undefined,
          messagingSenderId:
            typeof parsed.messagingSenderId === 'string' ? parsed.messagingSenderId.trim() : undefined,
          appId: typeof parsed.appId === 'string' ? parsed.appId.trim() : undefined,
          firestoreDatabaseId:
            typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId.trim() : undefined,
        };
      }
    }
  } catch {
    // Fallback regex extraction for unquoted JS keys
    const apiMatch = /apiKey\s*:\s*['"]([^'"]+)['"]/.exec(cleaned);
    const projMatch = /projectId\s*:\s*['"]([^'"]+)['"]/.exec(cleaned);
    const authMatch = /authDomain\s*:\s*['"]([^'"]+)['"]/.exec(cleaned);
    const appMatch = /appId\s*:\s*['"]([^'"]+)['"]/.exec(cleaned);
    const dbMatch = /firestoreDatabaseId\s*:\s*['"]([^'"]+)['"]/.exec(cleaned);
    if (apiMatch?.[1] && projMatch?.[1]) {
      return {
        apiKey: apiMatch[1].trim(),
        projectId: projMatch[1].trim(),
        authDomain: authMatch?.[1]?.trim(),
        appId: appMatch?.[1]?.trim(),
        firestoreDatabaseId: dbMatch?.[1]?.trim(),
      };
    }
  }
  return null;
}

function isCloudVideoPublic(v: VideoItem): boolean {
  if (v.isDraft || v.status === 'draft') return false;
  const vis = String(v.visibility || '').trim().toLowerCase();
  if (
    vis === 'private' ||
    vis.startsWith('private') ||
    vis === 'unlisted' ||
    vis.startsWith('unlisted')
  ) {
    return false;
  }
  if ((v.visibility === 'Schedule ⏰' || vis === 'scheduled') && v.scheduledAt) {
    const ms = Date.parse(v.scheduledAt);
    if (!Number.isNaN(ms) && ms > Date.now()) return false;
  }
  return true;
}

const PRIMARY_SDK_PROJECT_ID = 'ai-studio-applet-webapp-c8175';

export async function fetchCloudPublicVideos(
  firebaseConfigJson?: string
): Promise<VideoItem[]> {
  const cfg = parseFirebaseConfigJson(firebaseConfigJson);
  if (!cfg || cfg.projectId === PRIMARY_SDK_PROJECT_ID) return [];
  const dbId = encodeURIComponent(cfg.firestoreDatabaseId || '(default)');
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${dbId}/documents/playvibe_public_videos?pageSize=60&key=${encodeURIComponent(
      cfg.apiKey
    )}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      documents?: Array<{ fields?: { payloadJson?: { stringValue?: string } } }>;
    };
    const items: VideoItem[] = [];
    for (const doc of safeArray<{ fields?: { payloadJson?: { stringValue?: string } } }>(data?.documents)) {
      const rawJson = doc?.fields?.payloadJson?.stringValue;
      if (!rawJson) continue;
      try {
        const parsed = JSON.parse(rawJson) as VideoItem;
        if (isPlainObject(parsed) && typeof parsed.id === 'string' && parsed.videoUrl && isCloudVideoPublic(parsed)) {
          items.push(normalizeVideoItem(parsed));
        }
      } catch {
        // skip malformed document
      }
    }
    return items;
  } catch {
    return [];
  }
}

export async function pushCloudPublicVideo(
  firebaseConfigJson: string | undefined,
  video: VideoItem
): Promise<boolean> {
  const cfg = parseFirebaseConfigJson(firebaseConfigJson);
  if (!cfg || cfg.projectId === PRIMARY_SDK_PROJECT_ID || !isCloudVideoPublic(video)) return false;
  if (!video.videoUrl || video.videoUrl.startsWith('blob:')) return false;
  const dbId = encodeURIComponent(cfg.firestoreDatabaseId || '(default)');
  try {
    const safePayload: VideoItem = {
      ...video,
      hasLocalBlob: false,
      hasLocalThumbBlob: false,
      hasLocalSoundBlob: false,
      ownerEmail: undefined, // Never expose creator private email to public cloud feed
    };
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${dbId}/documents/playvibe_public_videos/${encodeURIComponent(
      video.id
    )}?key=${encodeURIComponent(cfg.apiKey)}`;
    const res = await fetch(docUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          id: { stringValue: video.id },
          type: { stringValue: video.type || (video.isShort ? 'short' : 'long') },
          updatedAtMs: { integerValue: String(Date.now()) },
          payloadJson: { stringValue: JSON.stringify(safePayload) },
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteCloudPublicVideo(
  firebaseConfigJson: string | undefined,
  videoId: string
): Promise<void> {
  const cfg = parseFirebaseConfigJson(firebaseConfigJson);
  if (!cfg || cfg.projectId === PRIMARY_SDK_PROJECT_ID || !videoId) return;
  const dbId = encodeURIComponent(cfg.firestoreDatabaseId || '(default)');
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${dbId}/documents/playvibe_public_videos/${encodeURIComponent(
      videoId
    )}?key=${encodeURIComponent(cfg.apiKey)}`;
    await fetch(docUrl, { method: 'DELETE' });
  } catch {
    // ignore network failure
  }
}

export function clearAppCache(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('playvibe_search_history_') || k.startsWith('pv_cache_'))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export const loadNotifications = (fallback: NotificationItem[]): NotificationItem[] => {
  const safeFallback = safeArray<NotificationItem>(fallback);
  const list = safeArray<NotificationItem>(
    readJSON<NotificationItem[]>(KEYS.NOTIFICATIONS, safeFallback),
    safeFallback
  ).filter((n): n is NotificationItem => isPlainObject(n) && typeof n.id === 'string');
  const legacyPattern = new RegExp(`${atob('amhpbGk=')}|${atob('YWFyYXY=')}`, 'i');
  const cleaned = list.filter(
    (n) => !legacyPattern.test(`${n.title} ${n.body} ${n.channelName} ${n.videoId || ''}`)
  );
  if (cleaned.length !== list.length) {
    const next = cleaned.length > 0 ? cleaned : safeFallback;
    writeJSON(KEYS.NOTIFICATIONS, next);
    return next;
  }
  return list;
};
export const saveNotifications = (n: NotificationItem[]) =>
  writeJSON(KEYS.NOTIFICATIONS, safeArray<NotificationItem>(n));

export const loadSearchHistory = (userKey: string): string[] =>
  safeArray<string>(readJSON<string[]>(`playvibe_search_history_${userKey || 'guest'}`, [])).filter(
    (item): item is string => typeof item === 'string'
  );
export const saveSearchHistory = (userKey: string, list: string[]) =>
  writeJSON(`playvibe_search_history_${userKey || 'guest'}`, safeArray<string>(list).slice(0, 15));

export const clearSearchHistory = (userKey?: string) => {
  try {
    if (userKey) {
      writeJSON(`playvibe_search_history_${userKey}`, []);
    } else {
      const keysToClear: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith('playvibe_search_history_')) {
          keysToClear.push(k);
        }
      }
      keysToClear.forEach((k) => writeJSON(k, []));
    }
    window.dispatchEvent(new Event('pv-search-history-cleared'));
  } catch {
    // ignore
  }
};

export const DEFAULT_CIRCLE_SETTINGS: CircleSettings = {
  moderation: 'Standard',
  whoCanPost: 'Vibers Only',
  blockedWords: [],
  blockLinksAndHashtags: false,
};

export function loadCircleSettings(channelId: string): CircleSettings {
  if (!channelId) return { ...DEFAULT_CIRCLE_SETTINGS };
  const raw = readJSON<unknown>(`playvibe_circle_settings_${channelId}`, DEFAULT_CIRCLE_SETTINGS);
  if (!isPlainObject(raw)) return { ...DEFAULT_CIRCLE_SETTINGS };
  const mod =
    raw.moderation === 'Strict' || raw.moderation === 'Off' || raw.moderation === 'Standard'
      ? raw.moderation
      : 'Standard';
  const who =
    raw.whoCanPost === 'Creator Only' ||
    raw.whoCanPost === 'Vibers Only' ||
    raw.whoCanPost === 'Everyone'
      ? raw.whoCanPost
      : 'Vibers Only';
  return {
    moderation: mod,
    whoCanPost: who,
    blockedWords: safeArray<string>(raw.blockedWords)
      .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
      .map((w) => w.trim()),
    blockLinksAndHashtags: Boolean(raw.blockLinksAndHashtags),
  };
}

export function saveCircleSettings(channelId: string, settings: CircleSettings): void {
  if (!channelId) return;
  writeJSON(`playvibe_circle_settings_${channelId}`, {
    ...settings,
    blockedWords: safeArray<string>(settings.blockedWords)
      .map((w) => w.trim())
      .filter(Boolean),
  });
}

export function checkCirclePostModeration(
  text: string,
  settings: CircleSettings,
  isChannelOwner = false
): { allowed: boolean; reason?: string } {
  if (isChannelOwner) return { allowed: true };
  const trimmed = (text || '').trim();
  if (!trimmed) return { allowed: true };

  if (settings.blockLinksAndHashtags) {
    if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|in|org|net|app|io)\b)/i.test(trimmed)) {
      return {
        allowed: false,
        reason: 'External links are held by this channel’s Vibe Circle settings.',
      };
    }
    if (/#[a-zA-Z0-9_\u0900-\u0D7F]+/.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Hashtags are held by this channel’s Vibe Circle settings.',
      };
    }
  }

  const lower = trimmed.toLowerCase();
  const matchedWord = safeArray<string>(settings.blockedWords).find((w) => {
    const clean = w.trim().toLowerCase();
    return clean.length > 0 && lower.includes(clean);
  });
  if (matchedWord) {
    return {
      allowed: false,
      reason: `Held by creator’s blocked words filter ("${matchedWord}").`,
    };
  }

  if (settings.moderation === 'Strict') {
    if (/\b(spam|scam|free\s*money|click\s*here|whatsapp\s*me\s*now)\b/i.test(lower)) {
      return {
        allowed: false,
        reason: 'Held for review by Strict Vibe Circle moderation.',
      };
    }
  }

  return { allowed: true };
}

export interface HandleValidationResult {
  clean: string;
  valid: boolean;
  status: 'available' | 'taken' | 'invalid';
  message: string;
}

export function validateChannelHandle(
  rawHandle: string,
  existingHandles: string[],
  ownHandle?: string
): HandleValidationResult {
  const clean = rawHandle.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) {
    return {
      clean: '',
      valid: false,
      status: 'invalid',
      message: 'Handle cannot be empty (3–30 chars: a-z, 0-9, _ or .)',
    };
  }
  if (clean.length < 3 || clean.length > 30) {
    return {
      clean,
      valid: false,
      status: 'invalid',
      message: 'Handle must be 3 to 30 characters long',
    };
  }
  if (!/^[a-z0-9](?:[a-z0-9_.]*[a-z0-9])?$/.test(clean) || clean.includes('..')) {
    return {
      clean,
      valid: false,
      status: 'invalid',
      message: 'Use lowercase letters, numbers, _ or . (no spaces or ..)',
    };
  }
  const ownLower = ownHandle?.replace(/^@+/, '').toLowerCase();
  const taken = safeArray<string>(existingHandles).some((h) => {
    const hClean = typeof h === 'string' ? h.replace(/^@+/, '').toLowerCase() : '';
    return hClean === clean && hClean !== ownLower;
  });
  if (taken) {
    return {
      clean,
      valid: false,
      status: 'taken',
      message: `@${clean} is already taken. Try another handle.`,
    };
  }
  return {
    clean,
    valid: true,
    status: 'available',
    message: `@${clean} is available`,
  };
}

export interface OwnerModerationState {
  featuredVideoIds: string[];
  removedVideoIds: string[];
  verifiedChannelIds: string[];
}

export const loadOwnerModeration = (): OwnerModerationState => {
  const fallback: OwnerModerationState = {
    featuredVideoIds: ['vid-studio-movie-01', 'vid-horizon-01'],
    removedVideoIds: [],
    verifiedChannelIds: [
      'ch-horizon-trails',
      'ch-playvibe-studio',
      'ch-melody-beats',
      'ch-magic-zone',
      'ch-tech-hub',
    ],
  };
  const raw = readJSON<unknown>(KEYS.OWNER_MOD, fallback);
  if (!isPlainObject(raw)) return fallback;
  return {
    featuredVideoIds: safeArray<string>(raw.featuredVideoIds, fallback.featuredVideoIds).filter(
      (id): id is string => typeof id === 'string'
    ),
    removedVideoIds: safeArray<string>(raw.removedVideoIds, fallback.removedVideoIds).filter(
      (id): id is string => typeof id === 'string'
    ),
    verifiedChannelIds: safeArray<string>(raw.verifiedChannelIds, fallback.verifiedChannelIds).filter(
      (id): id is string => typeof id === 'string'
    ),
  };
};
export const saveOwnerModeration = (m: OwnerModerationState) => {
  writeJSON(KEYS.OWNER_MOD, m);
  emitPlayVibeSync('owner_mod');
};

export function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

export function formatTimeSec(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDurationHMS(totalSeconds: number): string {
  if (!isFinite(totalSeconds) || totalSeconds <= 0) return '0h 00m 00s';
  const s = Math.floor(totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatFileSize(bytes: number): string {
  if (!isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2).replace(/\.00$/, '')} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatRelativeTime(uploadedAtMs?: number, fallbackLabel?: string): string {
  if (!uploadedAtMs || !Number.isFinite(uploadedAtMs)) {
    return fallbackLabel || 'Recently';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - uploadedAtMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 30) return `${diffWeeks} week${diffWeeks === 1 ? '' : 's'} ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} month${diffMonths === 1 ? '' : 's'} ago`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears} year${diffYears === 1 ? '' : 's'} ago`;
}

export function formatExactUploadDateTime(uploadedAtMs?: number, fallbackLabel?: string): string {
  const dt = uploadedAtMs && Number.isFinite(uploadedAtMs) ? new Date(uploadedAtMs) : null;
  if (!dt || Number.isNaN(dt.getTime())) {
    return fallbackLabel ? `${fallbackLabel} · Uploaded on PlayVibe` : 'Published on PlayVibe';
  }
  try {
    const datePart = dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = dt.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${datePart} at ${timePart}`;
  } catch {
    return fallbackLabel || dt.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function defaultScheduleDateTime(): string {
  const dt = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function splitScheduleDateTime(raw?: string): { date: string; time: string } {
  const fallback = defaultScheduleDateTime();
  const str = (raw || '').trim();
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(str);
  if (match) {
    return { date: match[1], time: match[2] };
  }
  const parsed = str ? new Date(str) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      date: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
      time: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
    };
  }
  const [d, t] = fallback.split('T');
  return { date: d, time: t.slice(0, 5) };
}

export function formatScheduledDateTimeLabel(scheduledAt?: string): string {
  if (!scheduledAt) return 'Scheduled';
  const dt = new Date(scheduledAt);
  if (Number.isNaN(dt.getTime())) return `Scheduled • ${scheduledAt}`;
  try {
    const formatted = dt.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    return `Scheduled • ${formatted}`;
  } catch {
    return `Scheduled • ${scheduledAt.replace('T', ' ')}`;
  }
}

export function formatVisibilityStatusBadge(
  v: Pick<VideoItem, 'visibility' | 'scheduledAt' | 'isDraft'>
): string {
  if (v.isDraft) return 'Draft 📝';
  if (v.visibility === 'Private 🔒') return 'Private';
  if (v.visibility === 'Unlisted 🔗') return 'Unlisted';
  if (v.visibility === 'Schedule ⏰') return formatScheduledDateTimeLabel(v.scheduledAt);
  return 'Public';
}

