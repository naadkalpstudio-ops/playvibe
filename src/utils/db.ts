import {
  AppSettings,
  CommentItem,
  LiveMetricsState,
  NotificationItem,
  OwnerAdSettings,
  PayoutSettings,
  PlaylistItem,
  ReactionsState,
  UserSession,
  VibePostItem,
  VideoItem,
} from '../types';

const DB_NAME = 'playvibe_media_db';
const DB_VERSION = 1;
const STORE_BLOBS = 'media_blobs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('IndexedDB save failed:', e);
  }
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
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

export function loadOfflineDownloads(userId?: string): VideoItem[] {
  return readJSON<VideoItem[]>(getOfflineListKey(userId), []);
}

export function saveOfflineDownloads(userId: string | undefined, items: VideoItem[]): void {
  writeJSON(getOfflineListKey(userId), items);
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
  const existing = loadOfflineDownloads(userId).filter((v) => v.id !== video.id);
  const updated = [{ ...video, hasLocalBlob: Boolean(cachedBlob && cachedBlob.size > 0) }, ...existing];
  saveOfflineDownloads(userId, updated);
  return updated;
}

export async function getOfflineVideoBlobUrl(userId: string | undefined, videoId: string): Promise<string | null> {
  const blob = await getMediaBlob(getOfflineCacheKey(userId, videoId));
  if (!blob || !blob.type.startsWith('video/')) return null;
  return URL.createObjectURL(blob);
}

export async function removeOfflineDownload(userId: string | undefined, videoId: string): Promise<VideoItem[]> {
  await deleteMediaBlob(getOfflineCacheKey(userId, videoId));
  const updated = loadOfflineDownloads(userId).filter((v) => v.id !== videoId);
  saveOfflineDownloads(userId, updated);
  return updated;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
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

export const KEYS = {
  THEME: 'playvibe_theme',
  USER: 'playvibe_user',
  SIGNED_OUT: 'playvibe_signed_out',
  ACCOUNTS: 'playvibe_accounts',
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

export const MONETIZATION_TARGETS = {
  VIBERS: 1000,
  WATCH_HOURS: 2000,
  SHORTS_VIEWS: 30000,
} as const;

export function getTheme(): 'dark' | 'light' {
  const val = localStorage.getItem(KEYS.THEME);
  if (val === 'light') return 'light';
  if (!val) localStorage.setItem(KEYS.THEME, 'dark');
  return 'dark';
}

export function applyTheme(theme: 'dark' | 'light'): void {
  localStorage.setItem(KEYS.THEME, theme);
  const root = document.documentElement;
  if (theme === 'light') {
    root.classList.remove('dark');
    root.style.backgroundColor = '#F8FAFC';
    root.style.color = '#0F172A';
    document.body.style.backgroundColor = '#F8FAFC';
    document.body.style.color = '#0F172A';
  } else {
    root.classList.add('dark');
    root.style.backgroundColor = '#0D1021';
    root.style.color = '#F8FAFC';
    document.body.style.backgroundColor = '#0D1021';
    document.body.style.color = '#F8FAFC';
  }
}

export const loadUser = (): UserSession | null => readJSON<UserSession | null>(KEYS.USER, null);
export const saveUser = (u: UserSession | null) => {
  if (!u) {
    localStorage.removeItem(KEYS.USER);
    localStorage.setItem(KEYS.SIGNED_OUT, '1');
  } else {
    localStorage.removeItem(KEYS.SIGNED_OUT);
    writeJSON(KEYS.USER, u);
  }
};
export const wasExplicitlySignedOut = (): boolean => localStorage.getItem(KEYS.SIGNED_OUT) === '1';

export const loadSavedAccounts = (fallback: UserSession[]): UserSession[] =>
  readJSON<UserSession[]>(KEYS.ACCOUNTS, fallback);
export const saveSavedAccounts = (accounts: UserSession[]) => writeJSON(KEYS.ACCOUNTS, accounts);

export const loadUserVideos = (): VideoItem[] => readJSON<VideoItem[]>(KEYS.USER_VIDEOS, []);
export const saveUserVideos = (videos: VideoItem[]) => writeJSON(KEYS.USER_VIDEOS, videos);

export const loadVibePosts = (): VibePostItem[] => readJSON<VibePostItem[]>(KEYS.VIBE_POSTS, []);
export const saveVibePosts = (posts: VibePostItem[]) => writeJSON(KEYS.VIBE_POSTS, posts);

export const loadCommentsMap = (fallback: Record<string, CommentItem[]>): Record<string, CommentItem[]> =>
  readJSON<Record<string, CommentItem[]>>(KEYS.COMMENTS, fallback);
export const saveCommentsMap = (map: Record<string, CommentItem[]>) => writeJSON(KEYS.COMMENTS, map);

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
};

export const loadReactions = (): ReactionsState => {
  const loaded = readJSON<Partial<ReactionsState>>(KEYS.REACTIONS, DEFAULT_REACTIONS);
  return { ...DEFAULT_REACTIONS, ...loaded };
};
export const saveReactions = (r: ReactionsState) => writeJSON(KEYS.REACTIONS, r);

export const loadPlaylists = (): PlaylistItem[] => {
  const list = readJSON<PlaylistItem[]>(KEYS.PLAYLISTS, [
    { id: 'pl-watch-later', name: 'Watch Later 🕒', videoIds: [], visibility: 'Private 🔒', createdAt: '2026-11-01' },
    { id: 'pl-favorites', name: 'Top Vibes', videoIds: [], visibility: 'Public 🌐', createdAt: '2026-11-01' },
  ]);
  return list.map((pl) =>
    pl.id === 'pl-watch-later'
      ? { ...pl, name: 'Watch Later 🕒', visibility: pl.visibility || 'Private 🔒' }
      : { ...pl, visibility: pl.visibility || 'Public 🌐' }
  );
};
export const savePlaylists = (p: PlaylistItem[]) => writeJSON(KEYS.PLAYLISTS, p);

export const loadOwnerAds = (): OwnerAdSettings =>
  readJSON<OwnerAdSettings>(KEYS.OWNER_ADS, {
    pin: '1234',
    adsEnabled: false,
    homeFeedScript: '',
    preRollScript: '',
    watchBelowScript: '',
  });
export const saveOwnerAds = (a: OwnerAdSettings) => writeJSON(KEYS.OWNER_ADS, a);

export const loadPayoutSettings = (): PayoutSettings =>
  readJSON<PayoutSettings>(KEYS.MONETIZATION, {
    upiId: '',
    bankAccount: '',
    ifscCode: '',
    accountHolder: '',
    totalWithdrawn: 0,
  });
export const savePayoutSettings = (p: PayoutSettings) => writeJSON(KEYS.MONETIZATION, p);

export const DEFAULT_LIVE_METRICS: LiveMetricsState = {
  viewIncrements: {},
  watchSecondsByVideo: {},
  viberDeltas: {},
  cheerRevenueByVideo: {},
  totalCheerRevenue: 0,
};

export const loadLiveMetrics = (): LiveMetricsState => {
  const loaded = readJSON<Partial<LiveMetricsState>>(KEYS.LIVE_METRICS, DEFAULT_LIVE_METRICS);
  return {
    viewIncrements: loaded.viewIncrements || {},
    watchSecondsByVideo: loaded.watchSecondsByVideo || {},
    viberDeltas: loaded.viberDeltas || {},
    cheerRevenueByVideo: loaded.cheerRevenueByVideo || {},
    totalCheerRevenue: Number(loaded.totalCheerRevenue || 0),
  };
};
export const saveLiveMetrics = (m: LiveMetricsState) => writeJSON(KEYS.LIVE_METRICS, m);

export const loadSettings = (): AppSettings => {
  const loaded = readJSON<Partial<AppSettings>>(KEYS.SETTINGS, {});
  let storedAutoplay = true;
  try {
    storedAutoplay = localStorage.getItem('pv_autoplay') !== '0';
  } catch {
    storedAutoplay = true;
  }
  return {
    language: 'All',
    incognitoMode: false,
    nightEyeCare: false,
    dataSaver: false,
    autoScrollVibes: true,
    seekIntervalSec: 10,
    defaultQuality: 'Auto',
    autoplayNext: storedAutoplay,
    ...loaded,
  };
};
export const saveSettings = (s: AppSettings) => {
  writeJSON(KEYS.SETTINGS, s);
  if (typeof s.autoplayNext === 'boolean') {
    try {
      localStorage.setItem('pv_autoplay', s.autoplayNext ? '1' : '0');
    } catch {
      // ignore
    }
  }
};

const VIBETUBE_STUDIO_URL_KEY = 'playvibe_vibetube_studio_url';
const VIBETUBE_STUDIO_VIP_KEY = 'playvibe_vibetube_studio_vip_notify';

export function loadVibeTubeStudioUrl(): string {
  try {
    return (localStorage.getItem(VIBETUBE_STUDIO_URL_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveVibeTubeStudioUrl(url: string): void {
  try {
    const clean = url.trim();
    if (!clean) {
      localStorage.removeItem(VIBETUBE_STUDIO_URL_KEY);
    } else {
      localStorage.setItem(VIBETUBE_STUDIO_URL_KEY, clean);
    }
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
  const list = readJSON<NotificationItem[]>(KEYS.NOTIFICATIONS, fallback);
  const legacyPattern = new RegExp(`${atob('amhpbGk=')}|${atob('YWFyYXY=')}`, 'i');
  const cleaned = list.filter(
    (n) => !legacyPattern.test(`${n.title} ${n.body} ${n.channelName} ${n.videoId || ''}`)
  );
  if (cleaned.length !== list.length) {
    const next = cleaned.length > 0 ? cleaned : fallback;
    writeJSON(KEYS.NOTIFICATIONS, next);
    return next;
  }
  return list;
};
export const saveNotifications = (n: NotificationItem[]) => writeJSON(KEYS.NOTIFICATIONS, n);

export const loadSearchHistory = (userKey: string): string[] =>
  readJSON<string[]>(`playvibe_search_history_${userKey || 'guest'}`, []);
export const saveSearchHistory = (userKey: string, list: string[]) =>
  writeJSON(`playvibe_search_history_${userKey || 'guest'}`, list.slice(0, 15));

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
  const taken = existingHandles.some((h) => {
    const hClean = h.replace(/^@+/, '').toLowerCase();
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

export const loadOwnerModeration = (): OwnerModerationState =>
  readJSON<OwnerModerationState>(KEYS.OWNER_MOD, {
    featuredVideoIds: ['vid-studio-movie-01', 'vid-horizon-01'],
    removedVideoIds: [],
    verifiedChannelIds: [
      'ch-horizon-trails',
      'ch-playvibe-studio',
      'ch-melody-beats',
      'ch-magic-zone',
      'ch-tech-hub',
    ],
  });
export const saveOwnerModeration = (m: OwnerModerationState) => writeJSON(KEYS.OWNER_MOD, m);

export function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

export function formatTimeSec(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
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
