import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdSlotContainer } from './components/AdSlotContainer';
import { BottomNav } from './components/BottomNav';
import { LaunchSplash, makeChannelAvatar, PLAYVIBE_COMPANY_LOGO_SVG } from './components/BrandLogo';
import { ChannelCardModal, ChannelPassTarget } from './components/ChannelCardModal';
import { ChannelEditModal } from './components/ChannelEditModal';
import { ChannelProfileView } from './components/ChannelProfileView';
import { CreatorEditor } from './components/CreatorEditor';
import { HomeFeed } from './components/HomeFeed';
import { LiveBroadcastModal } from './components/LiveBroadcastModal';
import { MenuDrawer } from './components/MenuDrawer';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OwnerAdModal } from './components/OwnerAdModal';
import { PlayVibeStudioModal } from './components/PlayVibeStudioModal';
import { PolicyModal, PolicyType } from './components/PolicyModal';
import { SavePlaylistModal } from './components/SavePlaylistModal';
import { ShareSheetModal, triggerNativeShare } from './components/ShareSheetModal';
import { SignInModal } from './components/SignInModal';
import { TopHeader } from './components/TopHeader';
import { TrendingModal } from './components/TrendingModal';
import { CreateStudioMode, UploadModal } from './components/UploadModal';
import { VibePostModal } from './components/VibePostModal';
import { VibesFeed } from './components/VibesFeed';
import { VibingTab } from './components/VibingTab';
import { WatchView } from './components/WatchView';
import { YouSection, YouTab } from './components/YouTab';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { getLanguageLabel, getTranslation } from './data/i18n';
import { SEED_VIBES, SEED_VIDEOS } from './data/seed';
import { resolveHealthyStreamUrl } from './utils/videoHealing';
import {
  AlertLevel,
  AppSettings,
  AppTab,
  CategoryType,
  CommentItem,
  CreatorChannel,
  LiveMetricsState,
  NotificationItem,
  OwnerAdSettings,
  PayoutSettings,
  PlaylistItem,
  ReactionsState,
  SleepTimerSelection,
  UserSession,
  VibePostItem,
  VibePostReply,
  VideoItem,
  VisibilityMode,
} from './types';
import {
  applyTheme,
  cacheVideoOffline,
  clearAppCache,
  clearSearchHistory,
  DEFAULT_GOOGLE_OAUTH_CLIENT_ID,
  deleteAllOfflineDownloads,
  deleteCloudPublicVideo,
  deleteMediaBlob,
  fetchCloudPublicVideos,
  formatScheduledDateTimeLabel,
  getAudioTrackBlobKey,
  getMediaBlob,
  getOfflineVideoBlobUrl,
  getTheme,
  hydrateStateFromIndexedDB,
  isUserTopViber,
  isVerifiedOwnerSession,
  loadCommentsMap,
  loadLiveMetrics,
  loadNotifications,
  loadOfflineDownloads,
  loadOwnerAds,
  loadOwnerModeration,
  loadPayoutSettings,
  loadPlaylists,
  loadReactions,
  loadSavedAccounts,
  loadSettings,
  loadUser,
  loadUserVideos,
  loadVibePosts,
  loadVibeTubeStudioUrl,
  migrateScopedUserData,
  OwnerModerationState,
  pushCloudPublicVideo,
  removeOfflineDownload,
  safeArray,
  saveCommentsMap,
  saveLiveMetrics,
  saveMediaBlob,
  saveNotifications,
  saveOwnerAds,
  saveOwnerModeration,
  savePayoutSettings,
  savePlaylists,
  saveReactions,
  saveSavedAccounts,
  saveSettings,
  saveUser,
  saveUserVideos,
  saveVibePosts,
  saveVibeTubeStudioUrl,
  subscribePlayVibeSync,
  wasExplicitlySignedOut,
} from './utils/db';
import {
  auth,
  CharacterItem,
  CloudPublicUser,
  consumeGoogleRedirectResultDetailed,
  deleteCloudPostSDK,
  deleteCloudVideoSDK,
  ensureFirebaseAuthForPublish,
  ensureGoogleIdentityScript,
  fetchCloudCharactersOnceSDK,
  fetchCloudCommentsOnceSDK,
  fetchCloudPublicPostsOnceSDK,
  fetchCloudUsersOnceSDK,
  fetchPublicVideosOnceSDK,
  getVideoSortTimestamp,
  GOOGLE_WEB_CLIENT_ID,
  isRemoteHostedMediaUrl,
  pushCloudCommentSDK,
  pushCloudPostSDK,
  pushCloudVideoSDK,
  signInWithGoogleAccessToken,
  signInWithGoogleAccountPicker,
  signOutFirebase,
  subscribeCloudPublicVideos,
  subscribeFirebaseAuthState,
  syncUserProfileToCloud,
  testConnection,
  updateCloudCommentFieldsSDK,
  updateCloudPostFieldsSDK,
  uploadMediaBlobToCloudStorage,
} from './utils/firebase';
import { isCloudinaryPresetUnavailable, uploadFileToCloudinary } from './utils/cloudinary';

function isPubliclyVisible(v: VideoItem): boolean {
  if (v.isDraft || v.status === 'draft') return false;
  const vis = String(v.visibility || '').trim().toLowerCase();
  if (vis === 'private' || vis.startsWith('private')) {
    return false;
  }
  return true;
}

const CUSTOM_THUMB_IDS_KEY = 'playvibe_custom_thumb_ids';

function loadCustomThumbIds(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_THUMB_IDS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

const LEGACY_DEMO_HANDLES = new Set([
  'playvibestudio',
  'horizontrails',
  'melodybeats',
  'magiczone',
  'techhub',
]);

const LEGACY_DEMO_CHANNEL_IDS = new Set([
  'ch-playvibe-studio',
  'ch-horizon-trails',
  'ch-melody-beats',
  'ch-magic-zone',
  'ch-tech-hub',
]);

const LEGACY_DEMO_POST_IDS = new Set([
  'post-studio-01',
  'post-trails-01',
  'post-tech-01',
]);

const LEGACY_DEMO_NOTIF_IDS = new Set(['n-01', 'n-02', 'n-03']);

const isDemoOrLegacyAccount = (acc: Partial<UserSession> | null | undefined): boolean => {
  if (!acc || typeof acc.id !== 'string' || typeof acc.handle !== 'string') return true;
  if (LEGACY_DEMO_CHANNEL_IDS.has(acc.id)) return true;
  return !acc.email && LEGACY_DEMO_HANDLES.has(acc.handle.trim().toLowerCase());
};

const isLegacyDemoVideoId = (id?: string): boolean =>
  typeof id === 'string' &&
  (id.startsWith('vid-studio-') ||
    id.startsWith('vid-trails-') ||
    id.startsWith('vid-melody-') ||
    id.startsWith('vid-magic-') ||
    id.startsWith('vid-tech-') ||
    id.startsWith('vibe-'));

const stripLegacyDemoPosts = (list: VibePostItem[]): VibePostItem[] =>
  safeArray<VibePostItem>(list).filter(
    (p) =>
      !LEGACY_DEMO_POST_IDS.has(p.id) &&
      !LEGACY_DEMO_CHANNEL_IDS.has(p.channelId)
  );

const stripLegacyDemoComments = (
  map: Record<string, CommentItem[]>
): Record<string, CommentItem[]> => {
  const cleaned: Record<string, CommentItem[]> = {};
  for (const [vid, rawList] of Object.entries(map && typeof map === 'object' ? map : {})) {
    if (isLegacyDemoVideoId(vid)) continue;
    if (Array.isArray(rawList) && rawList.length > 0) {
      cleaned[vid] = rawList;
    }
  }
  return cleaned;
};

const stripLegacyDemoNotifications = (list: NotificationItem[]): NotificationItem[] =>
  safeArray<NotificationItem>(list).filter(
    (n) =>
      !LEGACY_DEMO_NOTIF_IDS.has(n.id) &&
      (!n.channelId || !LEGACY_DEMO_CHANNEL_IDS.has(n.channelId)) &&
      !isLegacyDemoVideoId(n.videoId)
  );

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getTheme());
  const [showSplash, setShowSplash] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const [user, setUser] = useState<UserSession | null>(() => {
    const u = loadUser();
    if (!u) return null;
    if (isDemoOrLegacyAccount(u)) {
      saveUser(null);
      return null;
    }
    return u;
  });
  const [savedAccounts, setSavedAccounts] = useState<UserSession[]>(() => {
    const raw = safeArray<UserSession>(loadSavedAccounts([]));
    const cleaned = raw.filter((a) => !isDemoOrLegacyAccount(a));
    if (cleaned.length !== raw.length) {
      saveSavedAccounts(cleaned);
    }
    return cleaned;
  });
  const activeUserIdRef = useRef<string | undefined>(user?.id);
  activeUserIdRef.current = user?.id;
  const didInitialIdbBootRef = useRef(false);
  const lastViewIncrementAtRef = useRef<Record<string, number>>({});

  const [userVideos, setUserVideos] = useState<VideoItem[]>(() =>
    safeArray<VideoItem>(loadUserVideos(loadUser()?.id)).filter((v) => !isLegacyDemoVideoId(v.id))
  );
  const [customThumbIds, setCustomThumbIds] = useState<string[]>(() => loadCustomThumbIds());
  const [hydratedUrls, setHydratedUrls] = useState<
    Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }>
  >({});
  const [hydratedAudioTracks, setHydratedAudioTracks] = useState<
    Record<string, Record<string, string>>
  >({});
  const [offlineDownloads, setOfflineDownloads] = useState<VideoItem[]>(() =>
    safeArray<VideoItem>(loadOfflineDownloads(loadUser()?.id))
  );
  const [vibePosts, setVibePosts] = useState<VibePostItem[]>(() => {
    const raw = safeArray<VibePostItem>(loadVibePosts([]));
    const cleaned = stripLegacyDemoPosts(raw);
    if (cleaned.length !== raw.length) {
      saveVibePosts(cleaned);
    }
    return cleaned;
  });
  const [hydratedPostImages, setHydratedPostImages] = useState<Record<string, string>>({});

  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>(() => {
    const loaded = loadCommentsMap({});
    const cleaned = stripLegacyDemoComments(loaded);
    if (Object.keys(cleaned).length !== Object.keys(loaded).length) {
      saveCommentsMap(cleaned);
    }
    return cleaned;
  });
  const [reactions, setReactions] = useState<ReactionsState>(() => loadReactions(loadUser()?.id));
  const [playlists, setPlaylists] = useState<PlaylistItem[]>(() =>
    safeArray<PlaylistItem>(loadPlaylists(loadUser()?.id))
  );
  const [ownerAds, setOwnerAds] = useState<OwnerAdSettings>(() => loadOwnerAds());
  const [ownerModeration, setOwnerModeration] = useState<OwnerModerationState>(() => loadOwnerModeration());
  const [liveMetrics, setLiveMetrics] = useState<LiveMetricsState>(() => loadLiveMetrics(loadUser()?.id));
  const [payoutSettings, setPayoutSettings] = useState<PayoutSettings>(() => loadPayoutSettings(loadUser()?.id));
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    const raw = safeArray<NotificationItem>(loadNotifications([]));
    return stripLegacyDemoNotifications(raw);
  });
  const [cloudVideos, setCloudVideos] = useState<VideoItem[]>([]);
  const [cloudPosts, setCloudPosts] = useState<VibePostItem[]>([]);
  const [cloudCharacters, setCloudCharacters] = useState<CharacterItem[]>([]);
  const [cloudUsers, setCloudUsers] = useState<CloudPublicUser[]>([]);
  const [barsHidden, setBarsHidden] = useState(false);
  const isOnline = useOnlineStatus();
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);

  const isOwnerVerified = useMemo(
    () => isVerifiedOwnerSession(user, ownerAds),
    [user, ownerAds]
  );
  const canAccessOwnerPanel = useMemo(
    () => isOwnerVerified || !user?.email,
    [isOwnerVerified, user?.email]
  );

  const syncCloudVideos = useCallback(
    async (overrideConfigJson?: string): Promise<number> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
      const cfg =
        overrideConfigJson !== undefined ? overrideConfigJson : ownerAds.firebaseConfigJson;
      const sdkFetched = safeArray<VideoItem>(await fetchPublicVideosOnceSDK(cfg));
      if (sdkFetched.length > 0) {
        setCloudVideos(sdkFetched);
        return sdkFetched.length;
      }
      const restFetched = cfg?.trim() ? safeArray<VideoItem>(await fetchCloudPublicVideos(cfg)) : [];
      if (restFetched.length > 0) {
        setCloudVideos(restFetched);
      }
      return restFetched.length;
    },
    [ownerAds.firebaseConfigJson]
  );

  const publishVideoToCloudWithMedia = useCallback(
    async (item: VideoItem) => {
      if (!isPubliclyVisible(item) || item.isDraft) return;
      const fbUid = auth.currentUser?.uid || (await ensureFirebaseAuthForPublish());
      if (!fbUid) {
        if (ownerAds.firebaseConfigJson?.trim()) {
          const ok = await pushCloudPublicVideo(ownerAds.firebaseConfigJson, item);
          if (ok) void syncCloudVideos();
        }
        return;
      }

      let resolvedVideoUrl = item.videoUrl;
      let resolvedPublicId = item.cloudinaryPublicId;
      if (resolvedVideoUrl.startsWith('blob:') || item.hasLocalBlob) {
        try {
          const vidBlob = await getMediaBlob(`video_${item.id}`);
          if (vidBlob) {
            let uploadedToCloudinary = false;
            if (!isCloudinaryPresetUnavailable()) {
              try {
                const uploaded = await uploadFileToCloudinary(vidBlob, {
                  fileName: `${item.id}.mp4`,
                });
                if (uploaded.secureUrl) {
                  resolvedVideoUrl = uploaded.secureUrl;
                  resolvedPublicId = uploaded.publicId || resolvedPublicId;
                  uploadedToCloudinary = true;
                }
              } catch {
                // fall back to backup Firebase Storage if configured
              }
            }
            if (!uploadedToCloudinary) {
              const fbUrl = await uploadMediaBlobToCloudStorage(
                `videos/${item.id}/${item.id}.mp4`,
                vidBlob
              ).catch(() => null);
              if (fbUrl) resolvedVideoUrl = fbUrl;
            }
          }
        } catch {
          // continue cleanly if fallback unavailable
        }
      }

      let resolvedThumbUrl = item.thumbnailUrl;
      if (
        resolvedThumbUrl.startsWith('blob:') ||
        resolvedThumbUrl.startsWith('data:') ||
        item.hasLocalThumbBlob
      ) {
        try {
          let thumbBlob = await getMediaBlob(`thumb_${item.id}`);
          if (!thumbBlob && resolvedThumbUrl.startsWith('data:')) {
            thumbBlob = await fetch(resolvedThumbUrl).then((r) => r.blob());
          }
          if (thumbBlob) {
            let thumbUploaded = false;
            if (!isCloudinaryPresetUnavailable()) {
              try {
                const uploadedThumb = await uploadFileToCloudinary(thumbBlob, {
                  fileName: `${item.id}_thumb.jpg`,
                });
                if (uploadedThumb.secureUrl) {
                  resolvedThumbUrl = uploadedThumb.secureUrl;
                  thumbUploaded = true;
                }
              } catch {
                // fall back to Firebase Storage
              }
            }
            if (!thumbUploaded) {
              const fbThumbUrl = await uploadMediaBlobToCloudStorage(
                `videos/${item.id}/${item.id}_thumb.jpg`,
                thumbBlob
              ).catch(() => null);
              if (fbThumbUrl) resolvedThumbUrl = fbThumbUrl;
            }
          }
        } catch {
          // keep fallback thumb handling inside pushCloudVideoSDK
        }
      }

      const nowMs = item.timestamp || item.uploadedAtMs || Date.now();
      if (!isRemoteHostedMediaUrl(resolvedVideoUrl)) {
        showAppToast('Cloud upload failed · Please retry publishing while online');
        return;
      }
      const safeThumbUrl = isRemoteHostedMediaUrl(resolvedThumbUrl) ? resolvedThumbUrl : '';
      const resolvedUploaderName =
        user?.name || item.uploaderName || item.creatorName || item.channelName;
      const resolvedUploaderPhoto =
        user?.avatar || item.uploaderPhoto || item.creatorAvatar || item.channelAvatar || '';
      const enriched: VideoItem = {
        ...item,
        videoUrl: resolvedVideoUrl,
        thumbnailUrl: safeThumbUrl,
        cloudinaryPublicId: resolvedPublicId,
        visibility: 'public',
        status: 'published',
        ownerId: fbUid,
        creatorUid: fbUid,
        creatorName: resolvedUploaderName,
        creatorHandle: user?.handle || item.creatorHandle || item.channelHandle,
        creatorAvatar: resolvedUploaderPhoto,
        uploaderName: resolvedUploaderName,
        uploaderPhoto: resolvedUploaderPhoto,
        uploadedAtMs: nowMs,
        timestamp: nowMs,
      };

      const ok = await pushCloudVideoSDK(enriched, ownerAds.firebaseConfigJson);
      if (!ok && ownerAds.firebaseConfigJson?.trim()) {
        await pushCloudPublicVideo(ownerAds.firebaseConfigJson, enriched);
      }
      if (
        ok &&
        (resolvedVideoUrl !== item.videoUrl || safeThumbUrl !== item.thumbnailUrl) &&
        isRemoteHostedMediaUrl(resolvedVideoUrl)
      ) {
        setUserVideos((prev) => {
          const current = safeArray(prev);
          if (!current.some((v) => v.id === item.id)) return current;
          const next = current.map((v) =>
            v.id === item.id
              ? {
                  ...v,
                  videoUrl: resolvedVideoUrl,
                  thumbnailUrl: safeThumbUrl || v.thumbnailUrl,
                  hasLocalBlob: false,
                  hasLocalThumbBlob: !safeThumbUrl ? v.hasLocalThumbBlob : false,
                  cloudinaryPublicId: resolvedPublicId,
                  ownerId: fbUid,
                  creatorUid: fbUid,
                  uploaderName: resolvedUploaderName,
                  uploaderPhoto: resolvedUploaderPhoto,
                }
              : v
          );
          saveUserVideos(next, activeUserIdRef.current);
          return next;
        });
      }
      void syncCloudVideos();
    },
    [ownerAds.firebaseConfigJson, syncCloudVideos, user?.avatar, user?.handle, user?.name]
  );

  const publishPostToCloudWithMedia = useCallback(
    async (post: VibePostItem) => {
      if (post.visibility === 'Vibers Only 🔒' || post.status === 'draft') return;
      const fbUid = auth.currentUser?.uid || (await ensureFirebaseAuthForPublish());
      if (!fbUid) return;

      let resolvedImageUrl = post.imageUrl;
      if (
        resolvedImageUrl &&
        (resolvedImageUrl.startsWith('blob:') ||
          resolvedImageUrl.startsWith('data:') ||
          post.hasLocalImageBlob)
      ) {
        try {
          let imgBlob = await getMediaBlob(`vibepost_${post.id}`);
          if (!imgBlob && resolvedImageUrl.startsWith('data:')) {
            imgBlob = await fetch(resolvedImageUrl).then((r) => r.blob());
          }
          if (imgBlob) {
            try {
              const uploadedImg = await uploadFileToCloudinary(imgBlob, {
                fileName: `${post.id}_post.jpg`,
              });
              if (uploadedImg.secureUrl) resolvedImageUrl = uploadedImg.secureUrl;
            } catch {
              const fbPostImg = await uploadMediaBlobToCloudStorage(
                `posts/${post.id}/${post.id}_post.jpg`,
                imgBlob
              ).catch(() => null);
              if (fbPostImg) resolvedImageUrl = fbPostImg;
            }
          }
        } catch {
          // keep post publish flowing without image if upload unavailable
        }
      }

      const enriched: VibePostItem = {
        ...post,
        imageUrl: resolvedImageUrl,
        visibility: 'public',
        status: 'published',
        creatorUid: fbUid,
        creatorName: user?.name || post.creatorName || post.channelName,
        creatorHandle: user?.handle || post.creatorHandle || post.channelHandle,
        creatorAvatar: user?.avatar || post.creatorAvatar || post.channelAvatar,
      };
      await pushCloudPostSDK(enriched, ownerAds.firebaseConfigJson);
    },
    [ownerAds.firebaseConfigJson, user?.avatar, user?.handle, user?.name]
  );

  useEffect(() => {
    if (!isOnline || !firebaseAuthReady) return;
    let cancelled = false;
    let lastRefreshAt = 0;
    let inFlight = false;
    const cfg = ownerAds.firebaseConfigJson;

    const refreshAllCloudData = async (includeProfiles: boolean) => {
      if (cancelled || inFlight) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      inFlight = true;
      try {
        await testConnection(cfg);
        if (cancelled) return;
        lastRefreshAt = Date.now();
        const [vids, posts, cloudMap] = await Promise.all([
          fetchPublicVideosOnceSDK(cfg),
          fetchCloudPublicPostsOnceSDK(cfg),
          fetchCloudCommentsOnceSDK(cfg),
        ]);
        if (cancelled) return;
        const safeVids = safeArray<VideoItem>(vids);
        if (safeVids.length > 0) {
          setCloudVideos(safeVids);
        } else if (cfg?.trim()) {
          await syncCloudVideos(cfg);
        } else {
          setCloudVideos([]);
        }
        setCloudPosts(safeArray<VibePostItem>(posts));
        setCommentsMap((prev) => {
          const next: Record<string, CommentItem[]> = { ...(prev || {}) };
          for (const [vidId, cloudList] of Object.entries(cloudMap || {})) {
            const existing = safeArray<CommentItem>(next[vidId]);
            const byId = new Map<string, CommentItem>();
            existing.forEach((c) => byId.set(c.id, c));
            safeArray<CommentItem>(cloudList).forEach((c) => {
              const prevItem = byId.get(c.id);
              byId.set(c.id, prevItem ? { ...c, likedByMe: prevItem.likedByMe } : c);
            });
            next[vidId] = Array.from(byId.values()).sort(
              (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
            );
          }
          return next;
        });

        if (includeProfiles) {
          const [chars, users] = await Promise.all([
            fetchCloudCharactersOnceSDK(cfg),
            fetchCloudUsersOnceSDK(cfg),
          ]);
          if (cancelled) return;
          setCloudCharacters(safeArray<CharacterItem>(chars));
          setCloudUsers(safeArray<CloudPublicUser>(users));
        }
      } catch {
        // offline or transient failure handled silently
      } finally {
        inFlight = false;
      }
    };

    void refreshAllCloudData(true);

    const onVisibleOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastRefreshAt >= 15_000) {
        void refreshAllCloudData(false);
      }
    };

    window.addEventListener('focus', onVisibleOrFocus);
    window.addEventListener('online', onVisibleOrFocus);
    document.addEventListener('visibilitychange', onVisibleOrFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onVisibleOrFocus);
      window.removeEventListener('online', onVisibleOrFocus);
      document.removeEventListener('visibilitychange', onVisibleOrFocus);
    };
  }, [isOnline, firebaseAuthReady, ownerAds.firebaseConfigJson, syncCloudVideos]);

  useEffect(() => {
    if (!isOnline || !firebaseAuthReady) return;
    const cfg = ownerAds.firebaseConfigJson;
    return subscribeCloudPublicVideos((vids, meta) => {
      if (meta?.fromCache && vids.length === 0) return;
      const safeVids = safeArray<VideoItem>(vids);
      setCloudVideos((prev) => {
        if (safeVids.length === 0 && cfg?.trim() && prev.length > 0) {
          return prev;
        }
        return safeVids;
      });
    }, cfg);
  }, [isOnline, firebaseAuthReady, ownerAds.firebaseConfigJson]);

  const syncedVideoRetryIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!isOnline || !firebaseAuthReady || !auth.currentUser?.uid) return;
    const cloudIds = new Set(safeArray<VideoItem>(cloudVideos).map((v) => v.id));
    safeArray<VideoItem>(userVideos).forEach((v) => {
      if (
        isPubliclyVisible(v) &&
        !v.isDraft &&
        !v.hasLocalBlob &&
        v.videoUrl &&
        !v.videoUrl.startsWith('blob:') &&
        !cloudIds.has(v.id) &&
        !syncedVideoRetryIdsRef.current.has(v.id)
      ) {
        syncedVideoRetryIdsRef.current.add(v.id);
        void publishVideoToCloudWithMedia(v);
      }
    });
  }, [isOnline, firebaseAuthReady, user?.id, userVideos, cloudVideos, publishVideoToCloudWithMedia]);

  const reloadScopedUserState = useCallback((nextUserId?: string) => {
    activeUserIdRef.current = nextUserId;
    setUserVideos(safeArray<VideoItem>(loadUserVideos(nextUserId)));
    setReactions(loadReactions(nextUserId));
    setPlaylists(safeArray<PlaylistItem>(loadPlaylists(nextUserId)));
    setLiveMetrics(loadLiveMetrics(nextUserId));
    setPayoutSettings(loadPayoutSettings(nextUserId));
    setOfflineDownloads(safeArray<VideoItem>(loadOfflineDownloads(nextUserId)));
    setHydratedUrls({});
    setHydratedAudioTracks({});
  }, []);

  // Navigation & Active Views
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [youSection, setYouSection] = useState<YouSection>('menu');
  const [playlistFocus, setPlaylistFocus] = useState<{ id: string | null; nonce: number } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [watchTarget, setWatchTarget] = useState<{
    video: VideoItem;
    startAtSec?: number;
    initialPaused?: boolean;
    openComments?: boolean;
  } | null>(null);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [initialVibeId, setInitialVibeId] = useState<string | null>(null);
  const [vibeResumeTarget, setVibeResumeTarget] = useState<{ id: string; sec: number } | null>(null);
  const activeVibeInfoRef = useRef<{ vibe: VideoItem; getTime: () => number; isPaused: boolean } | null>(null);
  const [channelViewTarget, setChannelViewTarget] = useState<{ channelId: string; handle: string } | null>(null);

  // Modals & Drawers
  const [signInModal, setSignInModal] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [uploadState, setUploadState] = useState<{
    open: boolean;
    mode: CreateStudioMode;
    prefillAudio?: string;
    duetWith?: string;
    duetVideoUrl?: string;
  }>({ open: false, mode: 'short' });
  const [liveBroadcastOpen, setLiveBroadcastOpen] = useState(false);
  const [vibePostModalOpen, setVibePostModalOpen] = useState(false);
  const [trendingOpen, setTrendingOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<PolicyType | null>(null);
  const [ownerAdOpen, setOwnerAdOpen] = useState(false);

  useEffect(() => {
    if (ownerAdOpen && !canAccessOwnerPanel) {
      setOwnerAdOpen(false);
    }
  }, [ownerAdOpen, canAccessOwnerPanel]);

  const [channelEditOpen, setChannelEditOpen] = useState(false);
  const [channelPassTarget, setChannelPassTarget] = useState<ChannelPassTarget | null>(null);
  const [playlistPickerVideoId, setPlaylistPickerVideoId] = useState<string | null>(null);
  const [playVibeStudioOpen, setPlayVibeStudioOpen] = useState(false);
  const [liveStudioUrl, setLiveStudioUrl] = useState<string>(() => loadVibeTubeStudioUrl());
  const [editingVideoTarget, setEditingVideoTarget] = useState<VideoItem | null>(null);
  const [appToast, setAppToast] = useState('');
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
  const [appToastUndo, setAppToastUndo] = useState<{ label?: string; onUndo: () => void } | null>(
    null
  );
  const appToastTimerRef = useRef<number | null>(null);
  const [isWatchFullscreen, setIsWatchFullscreen] = useState(false);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<SleepTimerSelection>(null);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);
  const [externalPauseTick, setExternalPauseTick] = useState(0);
  const [audioOnlyTriggerTick, setAudioOnlyTriggerTick] = useState(0);
  const [homeShareVideo, setHomeShareVideo] = useState<VideoItem | null>(null);
  const [playQueueIds, setPlayQueueIds] = useState<string[]>([]);
  const [queueShuffle, setQueueShuffle] = useState(false);
  const [queueLoop, setQueueLoop] = useState(false);

  const showAppToast = (msg: string, onUndo?: () => void) => {
    if (appToastTimerRef.current) {
      window.clearTimeout(appToastTimerRef.current);
      appToastTimerRef.current = null;
    }
    setAppToast(msg);
    setAppToastUndo(onUndo ? { label: 'Undo', onUndo } : null);
    appToastTimerRef.current = window.setTimeout(
      () => {
        setAppToast('');
        setAppToastUndo(null);
      },
      onUndo ? 4500 : 2300
    );
  };

  useEffect(() => {
    if (!sleepTimerEndsAt) {
      setSleepTimerRemainingSec(null);
      return;
    }
    const updateCountdown = () => {
      const diffSec = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      if (diffSec <= 0) {
        setSleepTimerEndsAt(null);
        setSleepTimerMinutes(null);
        setSleepTimerRemainingSec(null);
        setExternalPauseTick((t) => t + 1);
        document.querySelectorAll('video, audio').forEach((el) => {
          try {
            (el as HTMLMediaElement).pause();
          } catch {
            // ignore
          }
        });
        showAppToast('Sleep Timer finished — playback paused 😴');
      } else {
        setSleepTimerRemainingSec(diffSec);
      }
    };
    updateCountdown();
    const timerId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timerId);
  }, [sleepTimerEndsAt]);

  // Break reminder timer (when enabled in General Settings)
  useEffect(() => {
    const mins = settings.breakReminderMinutes;
    if (!mins || mins <= 0) return;
    const id = window.setInterval(() => {
      showAppToast(`Time for a short break (${mins}m watched) 🌿`);
    }, mins * 60_000);
    return () => window.clearInterval(id);
  }, [settings.breakReminderMinutes]);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setSplashExiting(true), 1140);
    const hideTimer = window.setTimeout(() => setShowSplash(false), 1400);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  // Recover persistent session, subscriptions, uploads, and Vibe Posts from IndexedDB per active Gmail user
  useEffect(() => {
    let cancelled = false;
    const scopeId = user?.id;
    void hydrateStateFromIndexedDB(scopeId).then((idb) => {
      if (cancelled) return;
      if (!didInitialIdbBootRef.current) {
        didInitialIdbBootRef.current = true;
        const lsUser = loadUser();
        const signedOut = wasExplicitlySignedOut() || idb.explicitlySignedOut;
        if (!signedOut && !lsUser && idb.user && !isDemoOrLegacyAccount(idb.user)) {
          setUser(idb.user);
          saveUser(idb.user);
          reloadScopedUserState(idb.user.id);
        }
        const safeIdbAccounts = safeArray<UserSession>(idb.accounts);
        if (safeIdbAccounts.length > 0) {
          setSavedAccounts((prev) => {
            const current = safeArray(prev);
            const byKey = new Map<string, UserSession>();
            [...safeIdbAccounts, ...current].forEach((a) => {
              if (a && typeof a.handle === 'string' && !isDemoOrLegacyAccount(a)) {
                const key = a.email ? a.email.toLowerCase() : `@${a.handle.toLowerCase()}`;
                byKey.set(key, a);
              }
            });
            const merged = Array.from(byKey.values());
            if (merged.length > current.length) {
              saveSavedAccounts(merged);
              return merged;
            }
            return current;
          });
        }
      }
      const safeIdbVideos = safeArray<VideoItem>(idb.userVideos);
      if (safeIdbVideos.length > 0) {
        setUserVideos((prev) => {
          const current = safeArray(prev);
          if (current.length === 0) {
            saveUserVideos(safeIdbVideos, scopeId);
            return safeIdbVideos;
          }
          const existingIds = new Set(current.map((v) => v.id));
          const missing = safeIdbVideos.filter((v) => !existingIds.has(v.id));
          if (missing.length > 0) {
            const merged = [...current, ...missing];
            saveUserVideos(merged, scopeId);
            return merged;
          }
          return current;
        });
      }
      if (idb.reactions) {
        setReactions((prev) => {
          const mergedVibing = Array.from(
            new Set([...safeArray(prev.vibingChannels), ...safeArray(idb.reactions?.vibingChannels)])
          );
          const mergedLiked = Array.from(
            new Set([...safeArray(prev.likedIds), ...safeArray(idb.reactions?.likedIds)])
          );
          const mergedFired = Array.from(
            new Set([...safeArray(prev.firedIds), ...safeArray(idb.reactions?.firedIds)])
          );
          const mergedHistory =
            safeArray(prev.watchHistory).length > 0
              ? safeArray(prev.watchHistory)
              : safeArray(idb.reactions?.watchHistory);
          const hasDiff =
            mergedVibing.length !== safeArray(prev.vibingChannels).length ||
            mergedLiked.length !== safeArray(prev.likedIds).length ||
            mergedFired.length !== safeArray(prev.firedIds).length ||
            mergedHistory.length !== safeArray(prev.watchHistory).length;
          if (hasDiff) {
            const next: ReactionsState = {
              ...prev,
              vibingChannels: mergedVibing,
              likedIds: mergedLiked,
              firedIds: mergedFired,
              watchHistory: mergedHistory,
            };
            saveReactions(next, scopeId);
            return next;
          }
          return prev;
        });
      }
      const safeIdbPosts = safeArray<VibePostItem>(idb.vibePosts);
      if (safeIdbPosts.length > 0) {
        setVibePosts((prev) => {
          const current = safeArray(prev);
          if (current.length === 0) {
            saveVibePosts(safeIdbPosts);
            return safeIdbPosts;
          }
          const existingIds = new Set(current.map((p) => p.id));
          const missing = safeIdbPosts.filter((p) => !existingIds.has(p.id));
          if (missing.length > 0) {
            const merged = [...current, ...missing];
            saveVibePosts(merged);
            return merged;
          }
          return current;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, reloadScopedUserState]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Real-time 2-way live sync across PlayVibe & PlayVibe Studio tabs
  useEffect(() => {
    const unsubscribe = subscribePlayVibeSync((topic) => {
      if (topic === 'user') {
        const nextUser = loadUser();
        if (nextUser && !isDemoOrLegacyAccount(nextUser)) {
          setUser(nextUser);
          reloadScopedUserState(nextUser.id);
        } else if (!nextUser) {
          setUser(null);
          reloadScopedUserState(undefined);
        }
      } else if (topic === 'videos') {
        setUserVideos(
          safeArray<VideoItem>(loadUserVideos(activeUserIdRef.current)).filter(
            (v) => !isLegacyDemoVideoId(v.id)
          )
        );
      } else if (topic === 'vibe_posts') {
        setVibePosts(stripLegacyDemoPosts(safeArray<VibePostItem>(loadVibePosts([]))));
      } else if (topic === 'comments') {
        setCommentsMap(stripLegacyDemoComments(loadCommentsMap({})));
      } else if (topic === 'owner_ads') {
        setOwnerAds(loadOwnerAds());
      } else if (topic === 'owner_mod') {
        setOwnerModeration(loadOwnerModeration());
      } else if (topic === 'studio_url') {
        setLiveStudioUrl(loadVibeTubeStudioUrl());
      }
    });
    return unsubscribe;
  }, [reloadScopedUserState]);

  // Deep-link URL support (?v=<videoId> or ?c=<handle>)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const vParam = params.get('v');
      const cParam = params.get('c');
      const signedUser = loadUser();
      const pool = safeArray(loadUserVideos(signedUser?.id)).filter((v) => !isLegacyDemoVideoId(v.id));
      const canViewItem = (item: VideoItem) =>
        isPubliclyVisible(item) ||
        Boolean(
          signedUser &&
            (item.channelId === signedUser.id ||
              (item.channelHandle || '').toLowerCase() === (signedUser.handle || '').toLowerCase() ||
              (item.ownerEmail &&
                signedUser.email &&
                item.ownerEmail.toLowerCase() === signedUser.email.toLowerCase()))
        );
      if (vParam) {
        const target = pool.find((item) => item.id === vParam && canViewItem(item));
        if (target) {
          if (target.type === 'short' || target.isShort) {
            setInitialVibeId(target.id);
            setActiveTab('vibes');
          } else {
            setWatchTarget({ video: target });
            setIsMiniPlayer(false);
          }
          return;
        }
      }
      if (cParam) {
        const cleanHandle = cParam.replace(/^@/, '').toLowerCase();
        if (signedUser && (signedUser.handle || '').toLowerCase() === cleanHandle) {
          setChannelViewTarget({ channelId: signedUser.id, handle: signedUser.handle });
          return;
        }
        const vidCh = pool.find(
          (item) => (item.channelHandle || '').toLowerCase() === cleanHandle && canViewItem(item)
        );
        if (vidCh) {
          setChannelViewTarget({ channelId: vidCh.channelId, handle: vidCh.channelHandle });
        }
      }
    } catch {
      // ignore invalid URL params
    }
  }, []);

  // Scheduled Video Auto-Publisher (checks every 15s)
  useEffect(() => {
    const checkSchedules = () => {
      const now = Date.now();
      const newlyPublished: VideoItem[] = [];
      let changed = false;
      const updated = safeArray(userVideos).map((v) => {
        if (v.visibility === 'Schedule ⏰' && v.scheduledAt) {
          const schedMs = Date.parse(v.scheduledAt);
          if (!Number.isNaN(schedMs) && now >= schedMs) {
            changed = true;
            const pub = { ...v, visibility: 'Public 🌐' as const, publishedAt: 'Just now' };
            newlyPublished.push(pub);
            return pub;
          }
        }
        return v;
      });
      if (changed) {
        setUserVideos(updated);
        saveUserVideos(updated, activeUserIdRef.current);
        newlyPublished.forEach((pub) => {
          void publishVideoToCloudWithMedia(pub);
        });
      }
    };
    checkSchedules();
    const timer = window.setInterval(checkSchedules, 15000);
    return () => window.clearInterval(timer);
  }, [userVideos, publishVideoToCloudWithMedia]);

  const userVideoHydrationSig = useMemo(
    () =>
      safeArray(userVideos)
        .map(
          (v) =>
            `${v.id}:${v.hasLocalBlob ? 1 : 0}:${v.hasLocalThumbBlob ? 1 : 0}:${
              v.hasLocalSoundBlob ? 1 : 0
            }:${safeArray(v.audioTracks)
              .filter((t) => t.hasLocalBlob)
              .map((t) => t.language)
              .join(',')}`
        )
        .join('|'),
    [userVideos]
  );

  // Hydrate IndexedDB blobs across reloads (videos, thumbnails, sound tracks, & multi-language studio audio tracks)
  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const updates: Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }> = {};
      const audioUpdates: Record<string, Record<string, string>> = {};
      for (const item of safeArray(userVideos)) {
        if (item.hasLocalBlob) {
          const blob = await getMediaBlob(`video_${item.id}`);
          if (blob) updates[item.id] = { ...(updates[item.id] || {}), videoUrl: URL.createObjectURL(blob) };
        }
        if (item.hasLocalThumbBlob) {
          const tBlob = await getMediaBlob(`thumb_${item.id}`);
          if (tBlob) updates[item.id] = { ...(updates[item.id] || {}), thumbUrl: URL.createObjectURL(tBlob) };
        }
        if (item.hasLocalSoundBlob) {
          const sBlob = await getMediaBlob(`sound_${item.id}`);
          if (sBlob) updates[item.id] = { ...(updates[item.id] || {}), soundUrl: URL.createObjectURL(sBlob) };
        }
        if (Array.isArray(item.audioTracks) && item.audioTracks.length > 0) {
          for (const trk of safeArray(item.audioTracks)) {
            if (trk.hasLocalBlob) {
              const aBlob = await getMediaBlob(getAudioTrackBlobKey(item.id, trk.language));
              if (aBlob) {
                if (!audioUpdates[item.id]) audioUpdates[item.id] = {};
                audioUpdates[item.id][trk.language] = URL.createObjectURL(aBlob);
              }
            }
          }
        }
      }
      for (const tid of safeArray(customThumbIds)) {
        if (!updates[tid]?.thumbUrl) {
          const tBlob = await getMediaBlob(`thumb_${tid}`);
          if (tBlob) updates[tid] = { ...(updates[tid] || {}), thumbUrl: URL.createObjectURL(tBlob) };
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedUrls((prev) => ({ ...prev, ...updates }));
      }
      if (!cancelled && Object.keys(audioUpdates).length > 0) {
        setHydratedAudioTracks((prev) => {
          const merged = { ...prev };
          for (const [vidId, map] of Object.entries(audioUpdates)) {
            merged[vidId] = { ...(merged[vidId] || {}), ...map };
          }
          return merged;
        });
      }
    };
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [userVideoHydrationSig, safeArray(customThumbIds).length]);

  const resolvedUserVideos = useMemo(
    () =>
      safeArray(userVideos).map((v) => {
        const safeUrl = resolveHealthyStreamUrl(String(hydratedUrls[v.id]?.videoUrl || v.videoUrl || ''));
        const hydratedTrackMap = hydratedAudioTracks[v.id];
        return {
          ...v,
          type: v.type || (v.isShort ? 'short' : 'long'),
          isShort: v.type ? v.type === 'short' : Boolean(v.isShort),
          videoUrl: safeUrl,
          thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
          shortSoundUrl: resolveHealthyStreamUrl(String(hydratedUrls[v.id]?.soundUrl || v.shortSoundUrl || '')) || undefined,
          audioTracks: Array.isArray(v.audioTracks)
            ? v.audioTracks.map((trk) => ({
                ...trk,
                audioUrl: hydratedTrackMap?.[trk.language] || trk.audioUrl,
              }))
            : v.audioTracks,
        };
      }),
    [userVideos, hydratedUrls, hydratedAudioTracks]
  );

  // Hydrate Vibe Post photo blobs from IndexedDB across reloads
  useEffect(() => {
    let cancelled = false;
    const hydratePostImages = async () => {
      const updates: Record<string, string> = {};
      for (const post of safeArray(vibePosts)) {
        if (post.hasLocalImageBlob && !hydratedPostImages[post.id]) {
          const blob = await getMediaBlob(`vibepost_${post.id}`);
          if (blob) {
            updates[post.id] = URL.createObjectURL(blob);
          }
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedPostImages((prev) => ({ ...prev, ...updates }));
      }
    };
    void hydratePostImages();
    return () => {
      cancelled = true;
    };
  }, [safeArray(vibePosts).length]);

  const resolvedVibePosts = useMemo(() => {
    const byId = new Map<string, VibePostItem>();
    [...safeArray(vibePosts), ...safeArray(cloudPosts)].forEach((p) => {
      if (!byId.has(p.id)) {
        byId.set(p.id, {
          ...p,
          imageUrl: hydratedPostImages[p.id] || p.imageUrl,
        });
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) => (b.timestampMs || 0) - (a.timestampMs || 0)
    );
  }, [vibePosts, cloudPosts, hydratedPostImages]);

  // Hydrate offline downloaded video blobs per signed-in user
  useEffect(() => {
    let cancelled = false;
    const items = safeArray<VideoItem>(loadOfflineDownloads(user?.id));
    setOfflineDownloads(items);
    (async () => {
      const updates: Record<string, { videoUrl?: string }> = {};
      for (const item of items) {
        const blobUrl = await getOfflineVideoBlobUrl(user?.id, item.id);
        if (blobUrl) {
          updates[item.id] = { videoUrl: blobUrl };
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedUrls((prev) => {
          const merged = { ...prev };
          for (const [id, u] of Object.entries(updates)) {
            merged[id] = { ...(merged[id] || {}), ...u };
          }
          return merged;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Merge user uploads + cloud public videos newest-first, with starter HD showcase videos placed cleanly below
  const allVideosAllVis = useMemo(() => {
    const removedIds = safeArray(ownerModeration.removedVideoIds);
    const featuredIds = safeArray(ownerModeration.featuredVideoIds);
    const verifiedIds = safeArray(ownerModeration.verifiedChannelIds);

    const decorateLong = (v: VideoItem): VideoItem => ({
      ...v,
      type: 'long' as const,
      isShort: false,
      views: v.views + (liveMetrics.viewIncrements[v.id] || 0),
      videoUrl: resolveHealthyStreamUrl(hydratedUrls[v.id]?.videoUrl || v.videoUrl),
      thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
      isFeatured: featuredIds.includes(v.id) || v.isFeatured,
      channelVerified: verifiedIds.includes(v.channelId) || v.channelVerified,
    });

    const uploadedById = new Map<string, VideoItem>();
    [
      ...safeArray(cloudVideos).filter((v) => v.type !== 'short' && !v.isShort),
      ...safeArray(resolvedUserVideos).filter((v) => v.type !== 'short' && !v.isShort),
    ].forEach((v) => {
      if (removedIds.includes(v.id)) return;
      const existing = uploadedById.get(v.id);
      if (!existing) {
        uploadedById.set(v.id, decorateLong(v));
        return;
      }
      // Prefer non-blob HTTPS video URL when merging local & cloud versions
      if (existing.videoUrl.startsWith('blob:') && !v.videoUrl.startsWith('blob:')) {
        uploadedById.set(v.id, decorateLong(v));
      }
    });

    const uploadedSorted = Array.from(uploadedById.values()).sort(
      (a, b) => getVideoSortTimestamp(b) - getVideoSortTimestamp(a)
    );

    const starterShowcase = safeArray(SEED_VIDEOS)
      .filter((v) => !uploadedById.has(v.id) && !removedIds.includes(v.id))
      .map(decorateLong);

    return [...uploadedSorted, ...starterShowcase];
  }, [resolvedUserVideos, cloudVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const allVibesAllVis = useMemo(() => {
    const removedIds = safeArray(ownerModeration.removedVideoIds);
    const verifiedIds = safeArray(ownerModeration.verifiedChannelIds);

    const decorateShort = (v: VideoItem): VideoItem => ({
      ...v,
      type: 'short' as const,
      isShort: true,
      views: v.views + (liveMetrics.viewIncrements[v.id] || 0),
      videoUrl: resolveHealthyStreamUrl(hydratedUrls[v.id]?.videoUrl || v.videoUrl),
      thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
      channelVerified: verifiedIds.includes(v.channelId) || v.channelVerified,
    });

    const uploadedById = new Map<string, VideoItem>();
    [
      ...safeArray(cloudVideos).filter((v) => v.type === 'short' || Boolean(v.isShort)),
      ...safeArray(resolvedUserVideos).filter((v) => v.type === 'short' || Boolean(v.isShort)),
    ].forEach((v) => {
      if (removedIds.includes(v.id)) return;
      const existing = uploadedById.get(v.id);
      if (!existing) {
        uploadedById.set(v.id, decorateShort(v));
        return;
      }
      if (existing.videoUrl.startsWith('blob:') && !v.videoUrl.startsWith('blob:')) {
        uploadedById.set(v.id, decorateShort(v));
      }
    });

    const uploadedSorted = Array.from(uploadedById.values()).sort(
      (a, b) => getVideoSortTimestamp(b) - getVideoSortTimestamp(a)
    );

    const starterShorts = safeArray(SEED_VIBES)
      .filter((v) => !uploadedById.has(v.id) && !removedIds.includes(v.id))
      .map(decorateShort);

    return [...uploadedSorted, ...starterShorts];
  }, [resolvedUserVideos, cloudVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const isAllowedBySafeMode = useCallback(
    (v: VideoItem) => {
      if (safeArray(reactions.reportedIds).includes(v.id)) return false;
      if (!settings.restrictedMode) return true;
      if (v.isAgeRestricted) return false;
      const text = `${v.title} ${v.description} ${safeArray(v.hashtags).join(' ')} ${safeArray(v.tags).join(' ')}`.toLowerCase();
      return !/\b(18\+|nsfw|explicit|gore|scam|gambling)\b/.test(text);
    },
    [settings.restrictedMode, reactions.reportedIds]
  );

  const publicVideos = useMemo(
    () => allVideosAllVis.filter((v) => isPubliclyVisible(v) && isAllowedBySafeMode(v)),
    [allVideosAllVis, isAllowedBySafeMode]
  );
  const publicVibes = useMemo(
    () => allVibesAllVis.filter((v) => isPubliclyVisible(v) && isAllowedBySafeMode(v)),
    [allVibesAllVis, isAllowedBySafeMode]
  );

  const creatorsList = useMemo<CreatorChannel[]>(() => {
    const verifiedIds = safeArray<string>(ownerModeration.verifiedChannelIds);
    const base: CreatorChannel[] = [];

    if (user) {
      base.push({
        id: user.id,
        ownerUid: user.id,
        email: user.email,
        name: user.name,
        handle: user.handle,
        businessEmail: user.businessEmail,
        avatar: user.avatar,
        bannerUrl: user.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg',
        bio: user.channelBio || 'Creating on PlayVibe.',
        links: safeArray(user.channelLinks),
        country: user.country || 'India',
        joinedAt: user.signedInAt,
        vibeCircleOpen: user.vibeCircleOpen ?? true,
        vibingListPrivate: user.vibingListPrivate ?? false,
        phoneVerified: user.phoneVerified ?? user.verified,
        verified: verifiedIds.includes(user.id) || user.verified,
        followers: (user.vibeCount || 0) + (liveMetrics.viberDeltas[user.id] || 0),
      });
    }
    safeArray<CharacterItem>(cloudCharacters).forEach((char) => {
      const charHandle = (char.handle || char.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || char.id).replace(/^@+/, '');
      if (base.some((c) => c.id === char.id || (c.handle || '').toLowerCase() === charHandle.toLowerCase())) return;
      base.push({
        id: char.id,
        ownerUid: char.ownerId || char.id,
        name: char.name,
        handle: charHandle,
        avatar: char.avatar || makeChannelAvatar(char.name, '#00D2FF', '#8B5CF6'),
        bannerUrl: '/src/assets/images/thumb_cinema_film_1795574920551.jpg',
        bio: char.description || 'PlayVibe Creator Channel',
        links: [],
        country: 'India',
        joinedAt: new Date().toISOString().slice(0, 10),
        vibeCircleOpen: true,
        phoneVerified: true,
        verified: verifiedIds.includes(char.id),
        followers: liveMetrics.viberDeltas[char.id] || 0,
      });
    });
    safeArray<CloudPublicUser>(cloudUsers).forEach((cu) => {
      const cuHandle = (cu.handle || cu.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || cu.id).replace(/^@+/, '');
      if (base.some((c) => c.id === cu.id || (c.handle || '').toLowerCase() === cuHandle.toLowerCase())) return;
      base.push({
        id: cu.id,
        ownerUid: cu.id,
        name: cu.name,
        handle: cuHandle,
        avatar: cu.avatar || makeChannelAvatar(cu.name, '#00D2FF', '#8B5CF6'),
        bannerUrl: cu.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg',
        bio: cu.channelBio || `Official PlayVibe channel for ${cu.name}.`,
        links: [],
        country: cu.country || 'India',
        joinedAt: new Date().toISOString().slice(0, 10),
        vibeCircleOpen: true,
        phoneVerified: Boolean(cu.verified),
        verified: verifiedIds.includes(cu.id) || Boolean(cu.verified),
        followers: (cu.vibeCount || 0) + (liveMetrics.viberDeltas[cu.id] || 0),
      });
    });
    [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].forEach((vid) => {
      if (!vid.channelId || !vid.channelHandle) return;
      if (LEGACY_DEMO_CHANNEL_IDS.has(vid.channelId)) return;
      const vidHandleLow = vid.channelHandle.toLowerCase();
      if (base.some((c) => c.id === vid.channelId || (c.handle || '').toLowerCase() === vidHandleLow)) return;
      const creatorName = vid.creatorName || vid.channelName || vid.channelHandle;
      base.push({
        id: vid.channelId,
        ownerUid: vid.creatorUid || vid.ownerId || vid.channelId,
        email: vid.ownerEmail,
        name: creatorName,
        handle: vid.channelHandle,
        avatar: vid.creatorAvatar || vid.channelAvatar || makeChannelAvatar(creatorName, '#00D2FF', '#8B5CF6'),
        bannerUrl: '/src/assets/images/thumb_cinema_film_1795574920551.jpg',
        bio: `Official PlayVibe channel for @${vid.channelHandle}.`,
        links: [],
        country: 'India',
        joinedAt: new Date().toISOString().slice(0, 10),
        vibeCircleOpen: true,
        phoneVerified: Boolean(vid.channelVerified),
        verified: verifiedIds.includes(vid.channelId) || Boolean(vid.channelVerified),
        followers: liveMetrics.viberDeltas[vid.channelId] || 0,
      });
    });
    return base;
  }, [user, ownerModeration.verifiedChannelIds, liveMetrics.viberDeltas, cloudCharacters, cloudUsers, allVideosAllVis, allVibesAllVis]);

  const resolvedChannelProfile = useMemo<CreatorChannel | null>(() => {
    if (!channelViewTarget) return null;
    const found = creatorsList.find(
      (c) =>
        c.id === channelViewTarget.channelId ||
        (c.handle || '').toLowerCase() === (channelViewTarget.handle || '').toLowerCase()
    );
    if (found) return found;
    const vidMatch = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
      (v) =>
        v.channelId === channelViewTarget.channelId ||
        (v.channelHandle || '').toLowerCase() === (channelViewTarget.handle || '').toLowerCase()
    );
    return {
      id: channelViewTarget.channelId,
      ownerUid: vidMatch?.creatorUid || vidMatch?.ownerId || channelViewTarget.channelId,
      email: vidMatch?.ownerEmail,
      name: vidMatch?.creatorName || vidMatch?.channelName || channelViewTarget.handle,
      handle: channelViewTarget.handle,
      avatar:
        vidMatch?.creatorAvatar ||
        vidMatch?.channelAvatar ||
        makeChannelAvatar(channelViewTarget.handle, '#00D2FF', '#8B5CF6'),
      bannerUrl: '/src/assets/images/thumb_cinema_film_1795574920551.jpg',
      bio: `Official PlayVibe channel for @${channelViewTarget.handle}.`,
      links: [],
      verified: Boolean(vidMatch?.channelVerified),
      followers: liveMetrics.viberDeltas[channelViewTarget.channelId] || 0,
    };
  }, [channelViewTarget, creatorsList, allVideosAllVis, allVibesAllVis, liveMetrics.viberDeltas]);

  const tr = useMemo(() => getTranslation(settings.language), [settings.language]);

  const requireSignIn = (reason: string): boolean => {
    if (user) return true;
    setSignInModal({ open: true, reason });
    return false;
  };

  const updateReactions = (updater: (prev: ReactionsState) => ReactionsState) => {
    setReactions((prev) => {
      const next = updater(prev);
      saveReactions(next, activeUserIdRef.current);
      return next;
    });
  };

  const handleToggleLike = (videoId: string) => {
    if (!requireSignIn('like videos')) return;
    updateReactions((prev) => {
      const likedIds = safeArray(prev.likedIds);
      const dislikedIds = safeArray(prev.dislikedIds);
      const liked = likedIds.includes(videoId);
      return {
        ...prev,
        likedIds: liked ? likedIds.filter((id) => id !== videoId) : [...likedIds, videoId],
        dislikedIds: dislikedIds.filter((id) => id !== videoId),
      };
    });
  };

  const handleToggleDislike = (videoId: string) => {
    updateReactions((prev) => {
      const dislikedIds = safeArray(prev.dislikedIds);
      const likedIds = safeArray(prev.likedIds);
      const disliked = dislikedIds.includes(videoId);
      return {
        ...prev,
        dislikedIds: disliked ? dislikedIds.filter((id) => id !== videoId) : [...dislikedIds, videoId],
        likedIds: likedIds.filter((id) => id !== videoId),
      };
    });
  };

  const handleToggleFire = (videoId: string) => {
    updateReactions((prev) => {
      const firedIds = safeArray(prev.firedIds);
      const fired = firedIds.includes(videoId);
      return {
        ...prev,
        firedIds: fired ? firedIds.filter((id) => id !== videoId) : [...firedIds, videoId],
      };
    });
  };

  const handleToggleVibe = (channelId: string) => {
    if (!requireSignIn('subscribe to channels')) return;
    updateReactions((prev) => {
      const vibingChannels = safeArray(prev.vibingChannels);
      const active = vibingChannels.includes(channelId);
      const nextPrefs = { ...(prev.alertPrefs || {}) };
      if (!active && !nextPrefs[channelId]) {
        nextPrefs[channelId] = 'Top Picks';
      }
      return {
        ...prev,
        vibingChannels: active
          ? vibingChannels.filter((id) => id !== channelId)
          : [...vibingChannels, channelId],
        alertPrefs: nextPrefs,
      };
    });
  };

  const handleChangeAlert = (channelId: string, level: AlertLevel) => {
    updateReactions((prev) => ({
      ...prev,
      alertPrefs: { ...(prev.alertPrefs || {}), [channelId]: level },
    }));
  };

  const handleToggleVipChannel = (channelId: string, channelName?: string) => {
    if (!requireSignIn('join creator VIP membership')) return;
    const currentlyVip = safeArray<string>(reactions.vipChannels).includes(channelId);
    updateReactions((prev) => {
      const list = safeArray<string>(prev.vipChannels);
      return {
        ...prev,
        vipChannels: currentlyVip ? list.filter((id) => id !== channelId) : [...list, channelId],
      };
    });
    showAppToast(
      currentlyVip
        ? `Left ${channelName || 'Creator'} VIP`
        : `Joined ${channelName || 'Creator'} VIP 👑 · Ad-Free Mode Active`
    );
  };

  const handleHideVideoWithUndo = (videoId: string) => {
    updateReactions((prev) => {
      const hidden = safeArray(prev.hiddenVideoIds);
      return {
        ...prev,
        hiddenVideoIds: hidden.includes(videoId) ? hidden : [...hidden, videoId],
      };
    });
    showAppToast('Video hidden from feed', () => {
      updateReactions((prev) => ({
        ...prev,
        hiddenVideoIds: safeArray(prev.hiddenVideoIds).filter((id) => id !== videoId),
      }));
      showAppToast('Video restored to feed ✓');
    });
  };

  const handleDontRecommendChannelWithUndo = (video: VideoItem) => {
    updateReactions((prev) => {
      const muted = safeArray(prev.mutedCreators);
      return {
        ...prev,
        mutedCreators: muted.includes(video.channelId) ? muted : [...muted, video.channelId],
      };
    });
    showAppToast(`Won't recommend @${video.channelHandle}`, () => {
      updateReactions((prev) => ({
        ...prev,
        mutedCreators: safeArray(prev.mutedCreators).filter((id) => id !== video.channelId),
      }));
      showAppToast(`Restored @${video.channelHandle} ✓`);
    });
  };

  const handleToggleWatchLater = (video: VideoItem) => {
    if (!requireSignIn('save to Watch Later')) return;
    const wl = safeArray(playlists).find((p) => p.id === 'pl-watch-later');
    const alreadySaved = Boolean(wl && safeArray(wl.videoIds).includes(video.id));
    handleToggleSaveToPlaylist('pl-watch-later', video.id);
    showAppToast(alreadySaved ? 'Removed from Watch Later' : 'Saved to Watch Later 🕒 ✓');
  };

  const handleToggleDownload = (videoId: string) => {
    const exists = safeArray(reactions.downloadedIds).includes(videoId);
    if (exists) {
      handleRemoveOfflineDownload(videoId);
      return;
    }
    const target = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find((v) => v.id === videoId);
    if (target) {
      void handleDownloadVideo(target, () => {});
    } else {
      updateReactions((prev) => ({
        ...prev,
        downloadedIds: [...safeArray(prev.downloadedIds), videoId],
      }));
    }
  };

  const handleDownloadVideo = async (
    video: VideoItem,
    onProgress: (pct: number) => void
  ): Promise<void> => {
    const updated = await cacheVideoOffline(user?.id, video, onProgress);
    setOfflineDownloads(safeArray(updated));
    const blobUrl = await getOfflineVideoBlobUrl(user?.id, video.id);
    if (blobUrl) {
      setHydratedUrls((prev) => ({
        ...prev,
        [video.id]: { ...(prev[video.id] || {}), videoUrl: blobUrl },
      }));
    }
    updateReactions((prev) => {
      const downloadedIds = safeArray(prev.downloadedIds);
      return {
        ...prev,
        downloadedIds: downloadedIds.includes(video.id)
          ? downloadedIds
          : [...downloadedIds, video.id],
      };
    });
  };

  const handleRemoveOfflineDownload = async (videoId: string) => {
    const updated = await removeOfflineDownload(user?.id, videoId);
    setOfflineDownloads(safeArray(updated));
    updateReactions((prev) => ({
      ...prev,
      downloadedIds: safeArray(prev.downloadedIds).filter((id) => id !== videoId),
    }));
  };

  const handleSaveProgress = (videoId: string, progressSec: number, durationSec: number) => {
    if (settings.incognitoMode || settings.pauseWatchHistory) return;
    updateReactions((prev) => {
      const filtered = safeArray(prev.watchHistory).filter((h) => h.videoId !== videoId);
      return {
        ...prev,
        watchHistory: [{ videoId, progressSec, durationSec, updatedAt: Date.now() }, ...filtered].slice(0, 30),
      };
    });
  };

  const handleRemoveHistoryItem = (videoId: string) => {
    updateReactions((prev) => ({
      ...prev,
      watchHistory: safeArray(prev.watchHistory).filter((h) => h.videoId !== videoId),
    }));
  };

  const handleClearHistory = () => {
    updateReactions((prev) => ({
      ...prev,
      watchHistory: [],
    }));
    showAppToast('Watch history cleared 🕒');
  };

  const handleAddComment = (videoId: string, text: string, isSuperVibe = false) => {
    if (!user) return;
    const allItems = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)];
    const targetVideo = allItems.find((v) => v.id === videoId);
    const isTopFan = Boolean(
      targetVideo && safeArray(reactions.vibingChannels).includes(targetVideo.channelId)
    );
    const newComment: CommentItem = {
      id: `c-${Date.now()}`,
      videoId,
      authorName: user.name,
      authorHandle: user.handle,
      authorAvatar: user.avatar,
      text,
      createdAt: 'Just now',
      createdAtMs: Date.now(),
      likes: 0,
      replies: [],
      ...(isSuperVibe ? { isSuperVibe: true } : {}),
      ...(isTopFan ? { isTopFan: true } : {}),
    };
    setCommentsMap((prev) => {
      const next = { ...prev, [videoId]: [newComment, ...safeArray(prev[videoId])] };
      saveCommentsMap(next);
      return next;
    });
    void pushCloudCommentSDK(newComment, ownerAds.firebaseConfigJson).catch(() => {});
  };

  const handleSendVibeBoost = (payload: {
    video: VideoItem;
    amount: number;
    tierId: 'spark' | 'super' | 'mega' | 'legend';
    tierName: string;
    message: string;
    paymentMethod: 'UPI' | 'Card' | 'Wallet';
  }) => {
    if (!user) return;
    const { video, amount, tierId, tierName, message, paymentMethod } = payload;
    const isTopFan = safeArray(reactions.vibingChannels).includes(video.channelId);
    const boostComment: CommentItem = {
      id: `boost-${Date.now()}`,
      videoId: video.id,
      authorName: user.name,
      authorHandle: user.handle,
      authorAvatar: user.avatar,
      text: message,
      createdAt: 'Just now',
      createdAtMs: Date.now(),
      likes: 0,
      pinned: true,
      isSuperVibe: true,
      cheerAmount: amount,
      boostTierId: tierId,
      boostTierName: tierName,
      boostPaymentMethod: paymentMethod,
      ...(isTopFan ? { isTopFan: true } : {}),
      replies: [],
    };
    setCommentsMap((prev) => {
      const next = { ...prev, [video.id]: [boostComment, ...safeArray(prev[video.id])] };
      saveCommentsMap(next);
      return next;
    });
    void pushCloudCommentSDK(boostComment, ownerAds.firebaseConfigJson).catch(() => {});
    setLiveMetrics((prev) => {
      const prevByChannel = prev.boostEarningsByChannel || {};
      const next: LiveMetricsState = {
        ...prev,
        cheerRevenueByVideo: {
          ...prev.cheerRevenueByVideo,
          [video.id]: (prev.cheerRevenueByVideo[video.id] || 0) + amount,
        },
        boostEarningsByChannel: {
          ...prevByChannel,
          [video.channelId]: (prevByChannel[video.channelId] || 0) + amount,
        },
        totalCheerRevenue: (prev.totalCheerRevenue || 0) + amount,
      };
      saveLiveMetrics(next, activeUserIdRef.current);
      return next;
    });
  };

  const handleSaveUpiId = (upiId: string) => {
    const clean = upiId.trim();
    setPayoutSettings((prev) => {
      const next: PayoutSettings = { ...prev, upiId: clean };
      savePayoutSettings(next, activeUserIdRef.current);
      return next;
    });
    if (user) {
      const updatedUser: UserSession = { ...user, upiId: clean || undefined };
      saveUser(updatedUser);
      setUser(updatedUser);
      setSavedAccounts((prev) => {
        const next = safeArray(prev).map((acc) =>
          acc.id === updatedUser.id ? { ...acc, upiId: clean || undefined } : acc
        );
        saveSavedAccounts(next);
        return next;
      });
    }
    showAppToast(clean ? 'Creator Payout UPI ID saved ✓' : 'Payout UPI ID cleared');
  };

  const handleVoteVideoPoll = (videoId: string, optionId: string) => {
    const prevChoice = reactions.votedVideoPolls?.[videoId];
    if (prevChoice === optionId) return;
    updateReactions((prev) => ({
      ...prev,
      votedVideoPolls: {
        ...(prev.votedVideoPolls || {}),
        [videoId]: optionId,
      },
    }));
    setLiveMetrics((prev) => {
      const currentPollVotes = { ...(prev.videoPollVotes?.[videoId] || {}) };
      if (prevChoice && (currentPollVotes[prevChoice] || 0) > 0) {
        currentPollVotes[prevChoice] = Math.max(0, (currentPollVotes[prevChoice] || 0) - 1);
      }
      currentPollVotes[optionId] = (currentPollVotes[optionId] || 0) + 1;
      const next: LiveMetricsState = {
        ...prev,
        videoPollVotes: {
          ...(prev.videoPollVotes || {}),
          [videoId]: currentPollVotes,
        },
      };
      saveLiveMetrics(next, activeUserIdRef.current);
      return next;
    });
    showAppToast('Vote recorded 📊 ✓');
  };

  const handleRecordView = useCallback((videoId: string) => {
    const now = Date.now();
    const prevAt = lastViewIncrementAtRef.current[videoId] || 0;
    if (now - prevAt < 6000) return;
    lastViewIncrementAtRef.current[videoId] = now;

    setLiveMetrics((prev) => {
      const next: LiveMetricsState = {
        ...prev,
        viewIncrements: {
          ...prev.viewIncrements,
          [videoId]: (prev.viewIncrements[videoId] || 0) + 1,
        },
      };
      saveLiveMetrics(next, activeUserIdRef.current);
      return next;
    });
    if (!settings.incognitoMode && !settings.pauseWatchHistory) {
      updateReactions((prev) => {
        const history = safeArray(prev.watchHistory);
        const existing = history.find((h) => h.videoId === videoId);
        const filtered = history.filter((h) => h.videoId !== videoId);
        return {
          ...prev,
          watchHistory: [
            {
              videoId,
              progressSec: existing?.progressSec || 0,
              durationSec: existing?.durationSec || 18,
              updatedAt: Date.now(),
            },
            ...filtered,
          ].slice(0, 30),
        };
      });
    }
  }, [settings.incognitoMode, settings.pauseWatchHistory]);

  const handleWatchSecond = useCallback((videoId: string, deltaSec: number) => {
    if (deltaSec <= 0) return;
    setLiveMetrics((prev) => {
      const next: LiveMetricsState = {
        ...prev,
        watchSecondsByVideo: {
          ...prev.watchSecondsByVideo,
          [videoId]: (prev.watchSecondsByVideo[videoId] || 0) + deltaSec,
        },
      };
      saveLiveMetrics(next, activeUserIdRef.current);
      return next;
    });
  }, []);

  const handleLikeComment = (videoId: string, commentId: string) => {
    const existingTarget = safeArray(commentsMap[videoId]).find((c) => c.id === commentId);
    const updatedLikes = existingTarget
      ? existingTarget.likedByMe
        ? Math.max(0, existingTarget.likes - 1)
        : existingTarget.likes + 1
      : null;

    setCommentsMap((prev) => {
      const list = safeArray(prev[videoId]).map((c) => {
        if (c.id !== commentId) return c;
        const likes = c.likedByMe ? Math.max(0, c.likes - 1) : c.likes + 1;
        return { ...c, likedByMe: !c.likedByMe, likes };
      });
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
    if (updatedLikes !== null) {
      void updateCloudCommentFieldsSDK(commentId, { likes: updatedLikes }, ownerAds.firebaseConfigJson);
    }
  };

  const handleReplyComment = (videoId: string, commentId: string, text: string) => {
    if (!user) return;
    const newReply = {
      id: `r-${Date.now()}`,
      authorName: user.name,
      authorHandle: user.handle,
      authorAvatar: user.avatar,
      text,
      createdAt: 'Just now',
      likes: 0,
    };
    const existingTarget = safeArray(commentsMap[videoId]).find((c) => c.id === commentId);
    const updatedReplies = existingTarget
      ? [...safeArray(existingTarget.replies), newReply]
      : null;

    setCommentsMap((prev) => {
      const list = safeArray(prev[videoId]).map((c) => {
        if (c.id !== commentId) return c;
        return { ...c, replies: [...safeArray(c.replies), newReply] };
      });
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
    if (updatedReplies) {
      void updateCloudCommentFieldsSDK(commentId, { replies: updatedReplies }, ownerAds.firebaseConfigJson);
    }
  };

  const handleToggleHeartComment = (videoId: string, commentId: string) => {
    const existingTarget = safeArray(commentsMap[videoId]).find((c) => c.id === commentId);
    const nextHeart = existingTarget ? !existingTarget.creatorHeart : null;

    setCommentsMap((prev) => {
      const list = safeArray(prev[videoId]).map((c) => {
        if (c.id !== commentId) return c;
        return { ...c, creatorHeart: !c.creatorHeart };
      });
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
    if (nextHeart !== null) {
      void updateCloudCommentFieldsSDK(commentId, { creatorHeart: nextHeart }, ownerAds.firebaseConfigJson);
    }
  };

  const handleTogglePinComment = (videoId: string, commentId: string) => {
    const existingTarget = safeArray(commentsMap[videoId]).find((c) => c.id === commentId);
    const nextPin = existingTarget ? !existingTarget.pinned : null;

    setCommentsMap((prev) => {
      const list = safeArray(prev[videoId]).map((c) => {
        if (c.id === commentId) {
          return { ...c, pinned: !c.pinned };
        }
        return { ...c, pinned: false };
      });
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
    if (nextPin !== null) {
      void updateCloudCommentFieldsSDK(commentId, { pinned: nextPin }, ownerAds.firebaseConfigJson);
    }
  };

  const handleToggleSaveToPlaylist = (playlistId: string, videoId: string) => {
    setPlaylists((prev) => {
      const next = safeArray(prev).map((pl) => {
        if (pl.id !== playlistId) return pl;
        const videoIds = safeArray(pl.videoIds);
        const exists = videoIds.includes(videoId);
        return {
          ...pl,
          videoIds: exists ? videoIds.filter((id) => id !== videoId) : [...videoIds, videoId],
        };
      });
      savePlaylists(next, activeUserIdRef.current);
      return next;
    });
  };

  const handleCreatePlaylist = (
    name: string,
    initialVideoId?: string,
    visibility: 'Public 🌐' | 'Private 🔒' = 'Public 🌐'
  ) => {
    setPlaylists((prev) => {
      const next: PlaylistItem[] = [
        {
          id: `pl-${Date.now()}`,
          name,
          visibility,
          videoIds: initialVideoId ? [initialVideoId] : [],
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...safeArray(prev),
      ];
      savePlaylists(next, activeUserIdRef.current);
      return next;
    });
  };

  const handlePublishVideo = (newItem: VideoItem) => {
    setUserVideos((prev) => {
      const existing = safeArray(prev);
      const next = existing.some((v) => v.id === newItem.id)
        ? existing.map((v) => (v.id === newItem.id ? newItem : v))
        : [newItem, ...existing];
      saveUserVideos(next, activeUserIdRef.current);
      return next;
    });

    if (newItem.thumbnailUrl) {
      setHydratedUrls((prev) => ({
        ...prev,
        [newItem.id]: {
          ...(prev[newItem.id] || {}),
          thumbUrl: newItem.thumbnailUrl,
        },
      }));
    }

    if (newItem.isDraft) {
      setUploadState({ open: false, mode: 'short' });
      setChannelViewTarget(null);
      if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
      setYouSection(newItem.isShort ? 'your-shorts' : 'your-videos');
      setActiveTab('you');
      showAppToast('Saved to Drafts 📝');
      return;
    }

    if (isPubliclyVisible(newItem)) {
      const alreadySyncedToCloud =
        !newItem.hasLocalBlob &&
        isRemoteHostedMediaUrl(newItem.videoUrl) &&
        Boolean(newItem.ownerId || newItem.creatorUid) &&
        Boolean(auth.currentUser?.uid);
      if (alreadySyncedToCloud) {
        void syncCloudVideos();
      } else {
        void publishVideoToCloudWithMedia(newItem);
      }
    }

    // Real-time notification bell trigger for Public uploads when Bell is All or Personalized (not None)
    const isSelfOrFollowed =
      newItem.isUserUpload ||
      safeArray(reactions.vibingChannels).includes(newItem.channelId);
    const bellPref: AlertLevel = reactions?.alertPrefs?.[newItem.channelId] || 'Top Picks';
    if (
      isSelfOrFollowed &&
      (!newItem.visibility || newItem.visibility === 'Public 🌐' || newItem.visibility === 'public') &&
      bellPref !== 'Off'
    ) {
      const isShortUpload = Boolean(newItem.isShort || newItem.type === 'short');
      const notif: NotificationItem = {
        id: `n-pub-${Date.now()}`,
        title: `${newItem.channelName} uploaded a new ${
          isShortUpload ? 'Vibe Short 🔥' : newItem.isFullMovie ? 'Full Movie 🍿' : 'Video 🎬'
        }`,
        body: newItem.title,
        channelId: newItem.channelId,
        channelName: newItem.channelName,
        channelAvatar: newItem.channelAvatar,
        thumbnailUrl: newItem.thumbnailUrl,
        isShort: isShortUpload,
        videoId: newItem.id,
        createdAt: 'Just now',
        read: false,
      };
      setNotifications((prev) => {
        const next = [notif, ...safeArray(prev)].slice(0, 30);
        saveNotifications(next);
        return next;
      });
    }

    setChannelViewTarget(null);
    if (newItem.visibility === 'Private 🔒' || newItem.visibility === 'Schedule ⏰') {
      if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
      setYouSection(newItem.isShort ? 'your-shorts' : 'your-videos');
      setActiveTab('you');
      return;
    }
    if (newItem.isShort) {
      if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
      setActiveTab('vibes');
      setInitialVibeId(newItem.id);
    } else {
      setActiveTab('home');
      setWatchTarget({ video: newItem });
      setIsMiniPlayer(false);
    }
  };

  const handleSaveEditedVideo = (updatedItem: VideoItem, isDraft: boolean) => {
    const finalItem: VideoItem = { ...updatedItem, isDraft };
    setUserVideos((prev) => {
      const current = safeArray(prev);
      const exists = current.some((v) => v.id === finalItem.id);
      const next = exists
        ? current.map((v) => (v.id === finalItem.id ? finalItem : v))
        : [finalItem, ...current];
      saveUserVideos(next, activeUserIdRef.current);
      return next;
    });
    if (finalItem.thumbnailUrl) {
      setHydratedUrls((prev) => ({
        ...prev,
        [finalItem.id]: {
          ...(prev[finalItem.id] || {}),
          thumbUrl: finalItem.thumbnailUrl,
        },
      }));
    }
    setWatchTarget((prev) =>
      prev && prev.video.id === finalItem.id ? { ...prev, video: finalItem } : prev
    );
    setEditingVideoTarget(null);
    if (!isDraft && isPubliclyVisible(finalItem)) {
      void publishVideoToCloudWithMedia(finalItem);
    } else {
      void Promise.allSettled([
        deleteCloudVideoSDK(finalItem.id, ownerAds.firebaseConfigJson),
        deleteCloudPublicVideo(ownerAds.firebaseConfigJson, finalItem.id),
      ]).then(() => {
        void syncCloudVideos();
      });
    }
    showAppToast(isDraft ? 'Draft saved 📝' : 'Changes saved & published ✓');
  };

  const handleQuickUpdateVisibility = (
    videoId: string,
    visibility: VisibilityMode,
    scheduledAt?: string
  ) => {
    const resolvedScheduledAt = visibility === 'Schedule ⏰' ? scheduledAt : undefined;
    const existingTarget = safeArray(userVideos).find((v) => v.id === videoId);
    const updatedTarget: VideoItem | null = existingTarget
      ? {
          ...existingTarget,
          visibility,
          scheduledAt: resolvedScheduledAt,
          isDraft: false,
          publishedAt:
            visibility === 'Schedule ⏰'
              ? formatScheduledDateTimeLabel(resolvedScheduledAt)
              : existingTarget.publishedAt === 'Draft' ||
                (existingTarget.publishedAt || '').startsWith('Scheduled')
              ? 'Just now'
              : existingTarget.publishedAt,
        }
      : null;

    setUserVideos((prev) => {
      const current = safeArray(prev);
      const next = current.map((v) => {
        if (v.id !== videoId) return v;
        if (updatedTarget) return updatedTarget;
        const nextPublishedAt =
          visibility === 'Schedule ⏰'
            ? formatScheduledDateTimeLabel(resolvedScheduledAt)
            : v.publishedAt === 'Draft' || (v.publishedAt || '').startsWith('Scheduled')
            ? 'Just now'
            : v.publishedAt;
        return {
          ...v,
          visibility,
          scheduledAt: resolvedScheduledAt,
          isDraft: false,
          publishedAt: nextPublishedAt,
        };
      });
      saveUserVideos(next, activeUserIdRef.current);
      return next;
    });
    if (updatedTarget) {
      if (isPubliclyVisible(updatedTarget)) {
        void publishVideoToCloudWithMedia(updatedTarget);
      } else {
        void Promise.allSettled([
          deleteCloudVideoSDK(videoId, ownerAds.firebaseConfigJson),
          deleteCloudPublicVideo(ownerAds.firebaseConfigJson, videoId),
        ]).then(() => {
          void syncCloudVideos();
        });
      }
    }
    setWatchTarget((prev) =>
      prev && prev.video.id === videoId
        ? {
            ...prev,
            video: {
              ...prev.video,
              visibility,
              scheduledAt: resolvedScheduledAt,
              isDraft: false,
            },
          }
        : prev
    );
    showAppToast(
      visibility === 'Schedule ⏰' && resolvedScheduledAt
        ? formatScheduledDateTimeLabel(resolvedScheduledAt)
        : `Visibility set to ${visibility}`
    );
  };

  const handlePublishLiveVideo = (
    newItem: VideoItem,
    options?: { stayInSummary?: boolean }
  ) => {
    setUserVideos((prev) => {
      const filtered = safeArray(prev).filter((v) => v.id !== newItem.id);
      const next = [newItem, ...filtered];
      saveUserVideos(next, activeUserIdRef.current);
      return next;
    });
    if (isPubliclyVisible(newItem)) {
      void publishVideoToCloudWithMedia(newItem);
    }

    if (newItem.thumbnailUrl || (newItem.hasLocalBlob && newItem.videoUrl)) {
      setHydratedUrls((prev) => ({
        ...prev,
        [newItem.id]: {
          ...(prev[newItem.id] || {}),
          ...(newItem.thumbnailUrl ? { thumbUrl: newItem.thumbnailUrl } : {}),
          ...(newItem.hasLocalBlob && newItem.videoUrl ? { videoUrl: newItem.videoUrl } : {}),
        },
      }));
    }

    const isSelfOrFollowed =
      newItem.isUserUpload ||
      safeArray(reactions.vibingChannels).includes(newItem.channelId);
    const bellPref: AlertLevel = reactions?.alertPrefs?.[newItem.channelId] || 'Top Picks';
    if (isSelfOrFollowed && bellPref !== 'Off') {
      const notif: NotificationItem = {
        id: `n-live-${Date.now()}`,
        title: newItem.isLive
          ? `${newItem.channelName} is Live now 🔴`
          : `${newItem.channelName} shared a Live Replay`,
        body: newItem.title,
        channelId: newItem.channelId,
        channelName: newItem.channelName,
        channelAvatar: newItem.channelAvatar,
        thumbnailUrl: newItem.thumbnailUrl,
        isShort: Boolean(newItem.isShort || newItem.type === 'short'),
        videoId: newItem.id,
        createdAt: 'Just now',
        read: false,
      };
      setNotifications((prev) => {
        const next = [notif, ...safeArray(prev)].slice(0, 30);
        saveNotifications(next);
        return next;
      });
    }

    if (options?.stayInSummary) {
      return;
    }

    setLiveBroadcastOpen(false);
    setUploadState({ open: false, mode: 'short' });
    setChannelViewTarget(null);
    if (newItem.type === 'short' || newItem.isShort) {
      if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
      setInitialVibeId(newItem.id);
      setActiveTab('vibes');
    } else {
      setActiveTab('home');
      setWatchTarget({ video: newItem });
      setIsMiniPlayer(false);
    }
  };

  const handleUpdateThumbnail = async (videoId: string, file: File) => {
    await saveMediaBlob(`thumb_${videoId}`, file);
    const objUrl = URL.createObjectURL(file);
    setHydratedUrls((prev) => ({
      ...prev,
      [videoId]: { ...(prev[videoId] || {}), thumbUrl: objUrl },
    }));
    setCustomThumbIds((prev) => {
      const current = safeArray(prev);
      const next = current.includes(videoId) ? current : [...current, videoId];
      try {
        localStorage.setItem(CUSTOM_THUMB_IDS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    const applyThumbUpdate = (finalUrl: string, isLocalBlob: boolean) => {
      let updatedVideo: VideoItem | null = null;
      setUserVideos((prev) => {
        const current = safeArray(prev);
        if (!current.some((v) => v.id === videoId)) return current;
        const next = current.map((v) => {
          if (v.id !== videoId) return v;
          updatedVideo = { ...v, hasLocalThumbBlob: isLocalBlob, thumbnailUrl: finalUrl };
          return updatedVideo;
        });
        saveUserVideos(next, activeUserIdRef.current);
        return next;
      });
      setWatchTarget((prev) =>
        prev && prev.video.id === videoId
          ? { ...prev, video: { ...prev.video, thumbnailUrl: finalUrl, hasLocalThumbBlob: isLocalBlob } }
          : prev
      );
      return updatedVideo;
    };

    applyThumbUpdate(objUrl, true);
    showAppToast('Updating thumbnail...');

    let cloudThumbUrl: string | null = null;
    if (!isCloudinaryPresetUnavailable()) {
      try {
        const uploaded = await uploadFileToCloudinary(file, {
          fileName: `${videoId}_thumb.jpg`,
        });
        if (uploaded.secureUrl) cloudThumbUrl = uploaded.secureUrl;
      } catch {
        // fall back to Firebase Storage
      }
    }
    if (!cloudThumbUrl) {
      cloudThumbUrl = await uploadMediaBlobToCloudStorage(
        `videos/${videoId}/${videoId}_thumb.jpg`,
        file
      ).catch(() => null);
    }

    if (cloudThumbUrl) {
      setHydratedUrls((prev) => ({
        ...prev,
        [videoId]: { ...(prev[videoId] || {}), thumbUrl: cloudThumbUrl! },
      }));
      const updated = applyThumbUpdate(cloudThumbUrl, false);
      const targetForCloud =
        updated ||
        [...safeArray(userVideos), ...safeArray(cloudVideos)].find((v) => v.id === videoId) ||
        null;
      if (targetForCloud && isPubliclyVisible(targetForCloud) && !targetForCloud.isDraft) {
        void publishVideoToCloudWithMedia({
          ...targetForCloud,
          thumbnailUrl: cloudThumbUrl,
          hasLocalThumbBlob: false,
        });
      }
      showAppToast('Thumbnail updated & synced ✓');
    } else {
      showAppToast('Thumbnail saved locally ✓');
    }
  };

  const handleDeleteUserVideo = async (videoId: string) => {
    const target = safeArray(userVideos).find((v) => v.id === videoId);
    await deleteMediaBlob(`video_${videoId}`);
    await deleteMediaBlob(`thumb_${videoId}`);
    await deleteMediaBlob(`sound_${videoId}`);
    if (Array.isArray(target?.audioTracks)) {
      for (const trk of safeArray(target.audioTracks)) {
        await deleteMediaBlob(getAudioTrackBlobKey(videoId, trk.language));
      }
    }
    setUserVideos((prev) => {
      const next = safeArray(prev).filter((v) => v.id !== videoId);
      saveUserVideos(next, activeUserIdRef.current);
      return next;
    });
    void Promise.allSettled([
      deleteCloudVideoSDK(videoId, ownerAds.firebaseConfigJson),
      deleteCloudPublicVideo(ownerAds.firebaseConfigJson, videoId),
    ]).then(() => {
      void syncCloudVideos();
    });
  };

  const handlePublishVibePost = (newPost: VibePostItem, stayOnChannel = false) => {
    if (newPost.hasLocalImageBlob && newPost.imageUrl) {
      setHydratedPostImages((prev) => ({ ...prev, [newPost.id]: newPost.imageUrl! }));
    }
    setVibePosts((prev) => {
      const next = [newPost, ...safeArray(prev)];
      saveVibePosts(next);
      return next;
    });
    void publishPostToCloudWithMedia(newPost);
    setVibePostModalOpen(false);
    setUploadState({ open: false, mode: 'short' });
    if (!stayOnChannel) {
      setChannelViewTarget(null);
      if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
      setActiveTab('home');
      setSelectedCategory('All');
    }
    showAppToast('Vibe Post published ✨');
  };

  const handleToggleVibePostFire = (postId: string) => {
    if (!requireSignIn('react to Vibe Posts')) return;
    const alreadyVibed = safeArray(reactions.vibedPostIds).includes(postId);
    updateReactions((prev) => {
      const current = safeArray(prev.vibedPostIds);
      return {
        ...prev,
        vibedPostIds: alreadyVibed
          ? current.filter((id) => id !== postId)
          : [...current, postId],
      };
    });
    const basePost = resolvedVibePosts.find((p) => p.id === postId);
    const nextVibes = basePost
      ? alreadyVibed
        ? Math.max(0, basePost.vibesCount - 1)
        : basePost.vibesCount + 1
      : undefined;
    setVibePosts((prev) => {
      const next = safeArray(prev).map((p) =>
        p.id === postId
          ? { ...p, vibesCount: alreadyVibed ? Math.max(0, p.vibesCount - 1) : p.vibesCount + 1 }
          : p
      );
      saveVibePosts(next);
      return next;
    });
    if (typeof nextVibes === 'number') {
      void updateCloudPostFieldsSDK(postId, { vibesCount: nextVibes }, ownerAds.firebaseConfigJson);
    }
  };

  const handleToggleVibePostCheer = (postId: string) => {
    if (!requireSignIn('cheer Vibe Posts')) return;
    const alreadyCheered = safeArray(reactions.cheeredPostIds).includes(postId);
    updateReactions((prev) => {
      const current = safeArray(prev.cheeredPostIds);
      return {
        ...prev,
        cheeredPostIds: alreadyCheered
          ? current.filter((id) => id !== postId)
          : [...current, postId],
      };
    });
    const basePost = resolvedVibePosts.find((p) => p.id === postId);
    const nextCheers = basePost
      ? alreadyCheered
        ? Math.max(0, basePost.cheersCount - 1)
        : basePost.cheersCount + 1
      : undefined;
    setVibePosts((prev) => {
      const next = safeArray(prev).map((p) =>
        p.id === postId
          ? { ...p, cheersCount: alreadyCheered ? Math.max(0, p.cheersCount - 1) : p.cheersCount + 1 }
          : p
      );
      saveVibePosts(next);
      return next;
    });
    if (typeof nextCheers === 'number') {
      void updateCloudPostFieldsSDK(postId, { cheersCount: nextCheers }, ownerAds.firebaseConfigJson);
    }
  };

  const handleVoteVibePostPoll = (postId: string, optionId: string) => {
    const prevChoice = reactions.votedPollPosts?.[postId];
    if (prevChoice === optionId) return;

    updateReactions((prev) => ({
      ...prev,
      votedPollPosts: {
        ...(prev.votedPollPosts || {}),
        [postId]: optionId,
      },
    }));

    const computeNextPollOptions = (opts?: VibePostItem['pollOptions']) =>
      Array.isArray(opts)
        ? opts.map((opt) => {
            const base = Math.max(0, Number(opt.votes) || 0);
            if (opt.id === optionId) return { ...opt, votes: base + 1 };
            if (prevChoice && opt.id === prevChoice) return { ...opt, votes: Math.max(0, base - 1) };
            return opt;
          })
        : opts;

    const basePost = resolvedVibePosts.find((p) => p.id === postId);
    const nextCloudPollOptions = basePost ? computeNextPollOptions(basePost.pollOptions) : undefined;

    setVibePosts((prev) => {
      const current = safeArray(prev);
      const existsLocally = current.some((p) => p.id === postId);
      const next = existsLocally
        ? current.map((p) =>
            p.id === postId ? { ...p, pollOptions: computeNextPollOptions(p.pollOptions) } : p
          )
        : basePost
        ? [{ ...basePost, pollOptions: nextCloudPollOptions }, ...current]
        : current;
      saveVibePosts(next);
      return next;
    });

    setCloudPosts((prev) =>
      safeArray(prev).map((p) =>
        p.id === postId ? { ...p, pollOptions: computeNextPollOptions(p.pollOptions) } : p
      )
    );

    if (Array.isArray(nextCloudPollOptions) && nextCloudPollOptions.length > 0) {
      void updateCloudPostFieldsSDK(
        postId,
        { pollOptions: nextCloudPollOptions },
        ownerAds.firebaseConfigJson
      );
    }
    showAppToast('Poll vote recorded 📊 ✓');
  };

  const handleReplyVibePost = (postId: string, text: string) => {
    if (!requireSignIn('reply to Vibe Posts') || !user) return;
    const reply: VibePostReply = {
      id: `vpr-${Date.now()}`,
      authorName: user.name,
      authorHandle: user.handle,
      authorAvatar: user.avatar,
      text,
      createdAt: 'Just now',
    };
    const basePost = resolvedVibePosts.find((p) => p.id === postId);
    const updatedReplies = [...safeArray(basePost?.replies), reply];
    setVibePosts((prev) => {
      const next = safeArray(prev).map((p) =>
        p.id === postId ? { ...p, replies: [...safeArray(p.replies), reply] } : p
      );
      saveVibePosts(next);
      return next;
    });
    void updateCloudPostFieldsSDK(postId, { replies: updatedReplies }, ownerAds.firebaseConfigJson);
  };

  const handleShareVibePost = async (post: VibePostItem) => {
    const shareUrl = post.linkUrl || window.location.href;
    const shareText = post.text || post.linkTitle || `Check out @${post.channelHandle}'s Vibe Post on PlayVibe`;
    await triggerNativeShare({
      title: `${post.channelName} · Vibe Post ✨`,
      text: shareText,
      url: shareUrl,
      onToast: showAppToast,
    });
  };

  const handleDeleteVibePost = async (postId: string) => {
    await deleteMediaBlob(`vibepost_${postId}`);
    setVibePosts((prev) => {
      const next = safeArray(prev).filter((p) => p.id !== postId);
      saveVibePosts(next);
      return next;
    });
    void deleteCloudPostSDK(postId, ownerAds.firebaseConfigJson);
    showAppToast('Vibe Post deleted');
  };

  const openVideoWatch = (video: VideoItem, startAtSec?: number, openComments = false) => {
    setChannelViewTarget(null);
    handleSaveProgress(video.id, startAtSec || 0, video.durationSec || 18);
    handleRecordView(video.id);
    if (video.type === 'short' || video.isShort) {
      setWatchTarget(null);
      setIsMiniPlayer(false);
      setVibeResumeTarget(null);
      setInitialVibeId(video.id);
      setActiveTab('vibes');
      return;
    }
    if (!hydratedUrls[video.id]?.videoUrl) {
      getOfflineVideoBlobUrl(user?.id, video.id).then((blobUrl) => {
        if (blobUrl) {
          setHydratedUrls((prev) => ({
            ...prev,
            [video.id]: { ...(prev[video.id] || {}), videoUrl: blobUrl },
          }));
        }
      });
    }
    setAudioOnlyTriggerTick(0);
    setWatchTarget({ video, startAtSec, openComments });
    setIsMiniPlayer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const ensureVideoHydrated = (videoId: string) => {
    if (!hydratedUrls[videoId]?.videoUrl) {
      getOfflineVideoBlobUrl(user?.id, videoId).then((blobUrl) => {
        if (blobUrl) {
          setHydratedUrls((prev) => ({
            ...prev,
            [videoId]: { ...(prev[videoId] || {}), videoUrl: blobUrl },
          }));
        }
      });
    }
  };

  const minimizeActiveVibeToMini = (vibe: VideoItem, currentTimeSec: number, isPaused = false) => {
    ensureVideoHydrated(vibe.id);
    setAudioOnlyTriggerTick(0);
    setWatchTarget({
      video: vibe,
      startAtSec: isFinite(currentTimeSec) && currentTimeSec > 0 ? currentTimeSec : 0,
      initialPaused: isPaused,
      openComments: false,
    });
    setIsMiniPlayer(true);
    showAppToast('Minimized to Mini Player 📺');
  };

  const handlePlayNextInQueue = (video: VideoItem) => {
    if (video.type === 'short' || video.isShort) {
      setPlayQueueIds((prev) => [video.id, ...safeArray(prev).filter((id) => id !== video.id)]);
      showAppToast(`Queued "${video.title}" next ▶️`);
      return;
    }
    if (!watchTarget) {
      openVideoWatch(video);
      showAppToast(`Playing "${video.title}" ▶️`);
      return;
    }
    setPlayQueueIds((prev) => [video.id, ...safeArray(prev).filter((id) => id !== video.id && id !== watchTarget.video.id)]);
    showAppToast(`Playing next: ${video.title} ⏭️`);
  };

  const handleStartPlaylistPlayback = (
    videoIds: string[],
    opts?: { shuffle?: boolean; loop?: boolean }
  ) => {
    const pool: VideoItem[] = [
      ...safeArray<VideoItem>(allVideosAllVis),
      ...safeArray<VideoItem>(allVibesAllVis),
    ];
    const safeIds = safeArray<string>(videoIds);
    const longMatches = safeIds
      .map((id) => pool.find((v) => v.id === id))
      .filter((v): v is VideoItem => Boolean(v && v.type === 'long' && !v.isShort));
    const anyMatches = safeIds
      .map((id) => pool.find((v) => v.id === id))
      .filter((v): v is VideoItem => Boolean(v));
    const list = longMatches.length > 0 ? longMatches : anyMatches;
    if (list.length === 0) {
      showAppToast('No playable videos in this playlist yet');
      return;
    }
    const ordered = opts?.shuffle
      ? [...list].sort(() => Math.random() - 0.5)
      : list;
    const [first, ...rest] = ordered;
    setQueueShuffle(Boolean(opts?.shuffle));
    if (typeof opts?.loop === 'boolean') {
      setQueueLoop(opts.loop);
    }
    setPlayQueueIds(rest.map((v) => v.id));
    openVideoWatch(first);
    showAppToast(
      opts?.shuffle
        ? `Shuffling ${ordered.length} videos 🔀`
        : opts?.loop
        ? `Playing ${ordered.length} videos on Loop 🔁`
        : `Playing playlist (${ordered.length} videos) ▶️`
    );
  };

  const openCreatorChannel = (channelId: string, channelHandle: string) => {
    if (watchTarget && !isMiniPlayer) {
      setIsMiniPlayer(true);
    }
    setChannelViewTarget({ channelId, handle: channelHandle });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChannelPass = (customTarget?: ChannelPassTarget) => {
    if (customTarget) {
      setChannelPassTarget(customTarget);
      return;
    }
    if (user) {
      setChannelPassTarget({
        name: user.name,
        handle: user.handle,
        avatar: user.avatar,
        verified: user.verified,
        followers: user.vibeCount,
      });
    } else {
      requireSignIn('view your channel pass');
    }
  };

  const handleSelectAccount = (acc: UserSession) => {
    saveUser(acc);
    setUser(acc);
    reloadScopedUserState(acc.id);
    showAppToast(`Signed in as ${acc.name} ✓`);
  };

  const handleAddAccount = (newAcc: UserSession) => {
    const matchingPriorAccount = safeArray(savedAccounts).find(
      (a) =>
        a.id !== newAcc.id &&
        ((newAcc.email && a.email && a.email.toLowerCase() === newAcc.email.toLowerCase()) ||
          (a.handle && newAcc.handle && a.handle.toLowerCase() === newAcc.handle.toLowerCase()))
    );
    const activePrior = userRef.current;
    if (
      activePrior &&
      activePrior.id !== newAcc.id &&
      newAcc.email &&
      activePrior.email &&
      activePrior.email.toLowerCase() === newAcc.email.toLowerCase()
    ) {
      migrateScopedUserData(activePrior.id, newAcc.id);
    } else if (matchingPriorAccount) {
      migrateScopedUserData(matchingPriorAccount.id, newAcc.id);
    }

    setSavedAccounts((prev) => {
      const next = [
        newAcc,
        ...safeArray(prev).filter((a) => {
          if (newAcc.email && a.email) {
            return a.email.toLowerCase() !== newAcc.email.toLowerCase();
          }
          return a.id !== newAcc.id && (a.handle || '').toLowerCase() !== (newAcc.handle || '').toLowerCase();
        }),
      ];
      saveSavedAccounts(next);
      return next;
    });
    saveUser(newAcc);
    setUser(newAcc);
    reloadScopedUserState(newAcc.id);
    showAppToast(`Signed in as ${newAcc.name} ✓`);
  };

  const handleSaveEditedUser = (updated: UserSession) => {
    saveUser(updated);
    setUser(updated);
    setSavedAccounts((prev) => {
      const next = safeArray(prev).map((a) => (a.id === updated.id ? updated : a));
      saveSavedAccounts(next);
      return next;
    });
    setUserVideos((prev) => {
      let changed = false;
      const current = safeArray(prev);
      const next = current.map((v) => {
        if (v.channelId === updated.id) {
          changed = true;
          return {
            ...v,
            channelName: updated.name,
            channelHandle: updated.handle,
            channelAvatar: updated.avatar,
          };
        }
        return v;
      });
      if (changed) saveUserVideos(next, updated.id);
      return changed ? next : current;
    });
    setVibePosts((prev) => {
      let changed = false;
      const current = safeArray(prev);
      const next = current.map((p) => {
        if (p.channelId === updated.id || p.authorId === updated.id) {
          changed = true;
          return {
            ...p,
            channelName: updated.name,
            channelHandle: updated.handle,
            channelAvatar: updated.avatar,
          };
        }
        return p;
      });
      if (changed) saveVibePosts(next);
      return changed ? next : current;
    });
    void syncUserProfileToCloud(updated).catch(() => {});
    showAppToast('Channel customization saved ✓');
  };

  const existingHandles = useMemo(() => {
    const set = new Set<string>();
    safeArray(savedAccounts).forEach((a) => {
      if (a?.handle) set.add(a.handle.toLowerCase());
    });
    safeArray(allVideosAllVis).forEach((v) => {
      if (v?.channelHandle) set.add(v.channelHandle.toLowerCase());
    });
    safeArray(allVibesAllVis).forEach((v) => {
      if (v?.channelHandle) set.add(v.channelHandle.toLowerCase());
    });
    return Array.from(set);
  }, [savedAccounts, allVideosAllVis, allVibesAllVis]);

  const resolvedWatchVideo = watchTarget
    ? [...safeArray<VideoItem>(allVideosAllVis), ...safeArray<VideoItem>(allVibesAllVis)].find(
        (v) => v.id === watchTarget.video.id
      ) || watchTarget.video
    : null;
  const showFullWatch = Boolean(resolvedWatchVideo && !isMiniPlayer);
  const showChannelView = Boolean(resolvedChannelProfile && !showFullWatch && activeTab !== 'vibes');

  // Firebase Google Auth persistence + redirect result recovery
  const handleAddAccountRef = useRef(handleAddAccount);
  handleAddAccountRef.current = handleAddAccount;
  const savedAccountsRef = useRef(savedAccounts);
  savedAccountsRef.current = savedAccounts;
  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    let active = true;
    const syncFbUser = (
      fbUser: { uid: string; email: string | null; displayName: string | null; photoURL: string | null } | null,
      showWelcomeToast: boolean,
      forceRedirectLogin = false
    ) => {
      if (!fbUser) return;
      if (!forceRedirectLogin && wasExplicitlySignedOut()) return;
      const cleanEmail = fbUser.email ? fbUser.email.trim().toLowerCase() : undefined;
      const cur = userRef.current;
      if (
        !forceRedirectLogin &&
        cur &&
        (cur.id === fbUser.uid || (cleanEmail && cur.email?.toLowerCase() === cleanEmail))
      ) {
        const nextSession: UserSession = {
          ...cur,
          id: fbUser.uid,
          email: cleanEmail || cur.email,
          name: fbUser.displayName || cur.name,
          avatar: fbUser.photoURL || cur.avatar,
        };
        if (nextSession.id !== cur.id) {
          migrateScopedUserData(cur.id, fbUser.uid);
          saveUser(nextSession);
          setUser(nextSession);
          reloadScopedUserState(fbUser.uid);
        } else if (nextSession.avatar !== cur.avatar || nextSession.name !== cur.name) {
          saveUser(nextSession);
          setUser(nextSession);
        }
        void syncUserProfileToCloud(nextSession).catch(() => {});
        return;
      }
      const existing = safeArray(savedAccountsRef.current).find(
        (a) => a.id === fbUser.uid || (cleanEmail && a.email?.toLowerCase() === cleanEmail)
      );
      if (existing && existing.id !== fbUser.uid) {
        migrateScopedUserData(existing.id, fbUser.uid);
      }
      const cleanName =
        fbUser.displayName?.trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
      const fallbackHandle =
        cleanName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const session: UserSession = existing
        ? {
            ...existing,
            id: fbUser.uid,
            email: cleanEmail || existing.email,
            name: cleanName || existing.name,
            avatar: fbUser.photoURL || existing.avatar,
            signedInAt: new Date().toISOString(),
          }
        : {
            id: fbUser.uid,
            name: cleanName,
            handle: fallbackHandle.length >= 3 ? fallbackHandle : `${fallbackHandle}pv`,
            email: cleanEmail,
            avatar: fbUser.photoURL || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
            channelBio: `Official PlayVibe channel for ${cleanName}.`,
            verified: false,
            vibeCount: 0,
            signedInAt: new Date().toISOString(),
          };
      void syncUserProfileToCloud(session).catch(() => {});
      if (showWelcomeToast || forceRedirectLogin) {
        try {
          localStorage.setItem('playvibe_user', JSON.stringify(session));
        } catch {
          // ignore
        }
        saveUser(session);
        setUser(session);
        handleAddAccountRef.current(session);
      } else {
        try {
          localStorage.setItem('playvibe_user', JSON.stringify(session));
        } catch {
          // ignore
        }
        saveUser(session);
        setUser(session);
        reloadScopedUserState(session.id);
      }
    };

    let unsub: (() => void) | null = null;

    const initAuth = async () => {
      try {
        const { user: redirectUser, errorMessage } = await consumeGoogleRedirectResultDetailed();
        if (!active) return;
        if (errorMessage) {
          setGoogleAuthError(errorMessage);
          showAppToast(`Google Sign-In failed: ${errorMessage}`);
        } else if (redirectUser && !redirectUser.isAnonymous) {
          setGoogleAuthError(null);
          syncFbUser(redirectUser, true, true);
        }
      } catch {
        // continue to attach auth state listener cleanly
      }
      if (!active) return;
      unsub = subscribeFirebaseAuthState((fbUser) => {
        if (!active) return;
        setFirebaseAuthReady(true);
        if (fbUser && !fbUser.isAnonymous) {
          setGoogleAuthError(null);
          syncFbUser(fbUser, false, false);
        }
      });
    };

    void initAuth();

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [reloadScopedUserState]);

  // YouTube-style Scroll Auto-Hide for TopHeader, Category Strip, and BottomNav
  const hasBlockingOverlay =
    showFullWatch ||
    showChannelView ||
    activeTab === 'vibes' ||
    menuOpen ||
    notifOpen ||
    signInModal.open ||
    uploadState.open ||
    liveBroadcastOpen ||
    vibePostModalOpen ||
    trendingOpen ||
    ownerAdOpen ||
    channelEditOpen ||
    playVibeStudioOpen ||
    Boolean(playlistPickerVideoId) ||
    Boolean(channelPassTarget) ||
    Boolean(policyModal) ||
    Boolean(editingVideoTarget);

  const lastScrollYRef = useRef(0);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    setBarsHidden(false);
    lastScrollYRef.current = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
  }, [activeTab, hasBlockingOverlay]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = window.requestAnimationFrame(() => {
        scrollRafRef.current = null;
        if (hasBlockingOverlay) {
          setBarsHidden(false);
          lastScrollYRef.current = window.scrollY || 0;
          return;
        }
        const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
        if (y <= 20) {
          setBarsHidden(false);
          lastScrollYRef.current = y;
          return;
        }
        const delta = y - lastScrollYRef.current;
        if (Math.abs(delta) < 12) return;
        if (delta > 0 && y > 60) {
          setBarsHidden(true);
        } else if (delta < 0) {
          setBarsHidden(false);
        }
        lastScrollYRef.current = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [hasBlockingOverlay]);

  useEffect(() => {
    const lockScroll = Boolean(showFullWatch && isWatchFullscreen);
    document.body.style.overflow = lockScroll ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showFullWatch, isWatchFullscreen]);

  const openPlayVibeStudioLauncher = () => {
    const cleanUrl = liveStudioUrl.trim();
    const targetUrl =
      cleanUrl && /^https?:\/\/\S+/i.test(cleanUrl)
        ? cleanUrl
        : 'https://playvibeofficial.netlify.app';
    const link = document.createElement('a');
    link.href = targetUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showAppToast('Opening PlayVibe Studio 🚀');
  };

  const watchChannelFollowers = useMemo(() => {
    if (!resolvedWatchVideo) return undefined;
    const ch = creatorsList.find(
      (c) =>
        c.id === resolvedWatchVideo.channelId ||
        (c.handle || '').toLowerCase() === (resolvedWatchVideo.channelHandle || '').toLowerCase()
    );
    return ch?.followers;
  }, [resolvedWatchVideo, creatorsList]);

  const watchCreatorUpiId = useMemo(() => {
    if (!resolvedWatchVideo) return undefined;
    const isCurrentUsersVideo = Boolean(
      user &&
        (resolvedWatchVideo.channelId === user.id ||
          (resolvedWatchVideo.channelHandle || '').toLowerCase() === (user.handle || '').toLowerCase())
    );
    if (isCurrentUsersVideo) {
      return user?.upiId || payoutSettings.upiId || undefined;
    }
    const matchedSaved = safeArray(savedAccounts).find(
      (acc) =>
        acc.id === resolvedWatchVideo.channelId ||
        (acc.handle || '').toLowerCase() === (resolvedWatchVideo.channelHandle || '').toLowerCase()
    );
    if (matchedSaved?.upiId) return matchedSaved.upiId;
    const ch = creatorsList.find(
      (c) =>
        c.id === resolvedWatchVideo.channelId ||
        (c.handle || '').toLowerCase() === (resolvedWatchVideo.channelHandle || '').toLowerCase()
    );
    return ch?.upiId;
  }, [resolvedWatchVideo, user, payoutSettings.upiId, savedAccounts, creatorsList]);

  // Smart mobile/browser Back button navigation (never alters user login session)
  const navLayerCount = [
    Boolean(editingVideoTarget),
    uploadState.open,
    liveBroadcastOpen,
    vibePostModalOpen,
    trendingOpen,
    signInModal.open,
    channelEditOpen,
    ownerAdOpen,
    playVibeStudioOpen,
    Boolean(playlistPickerVideoId),
    Boolean(channelPassTarget),
    Boolean(policyModal),
    notifOpen,
    menuOpen,
    showFullWatch,
    Boolean(channelViewTarget),
    activeTab === 'you' && youSection !== 'menu',
    activeTab !== 'home',
  ].filter(Boolean).length;

  const prevNavDepthRef = useRef(navLayerCount);
  const skipNextHistoryPushRef = useRef(false);
  const backActionRef = useRef<() => void>(() => {});

  backActionRef.current = () => {
    skipNextHistoryPushRef.current = true;
    if (editingVideoTarget) {
      setEditingVideoTarget(null);
    } else if (uploadState.open) {
      setUploadState({ open: false, mode: 'short' });
    } else if (liveBroadcastOpen) {
      setLiveBroadcastOpen(false);
    } else if (vibePostModalOpen) {
      setVibePostModalOpen(false);
    } else if (trendingOpen) {
      setTrendingOpen(false);
    } else if (signInModal.open) {
      setSignInModal({ open: false });
    } else if (channelEditOpen) {
      setChannelEditOpen(false);
    } else if (ownerAdOpen) {
      setOwnerAdOpen(false);
    } else if (playVibeStudioOpen) {
      setPlayVibeStudioOpen(false);
    } else if (playlistPickerVideoId) {
      setPlaylistPickerVideoId(null);
    } else if (channelPassTarget) {
      setChannelPassTarget(null);
    } else if (policyModal) {
      setPolicyModal(null);
    } else if (notifOpen) {
      setNotifOpen(false);
    } else if (menuOpen) {
      setMenuOpen(false);
    } else if (showFullWatch) {
      setIsMiniPlayer(true);
    } else if (channelViewTarget) {
      setChannelViewTarget(null);
    } else if (activeTab === 'you' && youSection !== 'menu') {
      setYouSection('menu');
    } else if (activeTab !== 'home') {
      if (activeTab === 'vibes' && activeVibeInfoRef.current?.vibe) {
        const info = activeVibeInfoRef.current;
        minimizeActiveVibeToMini(info.vibe, info.getTime(), info.isPaused);
      }
      setActiveTab('home');
    }
  };

  useEffect(() => {
    if (skipNextHistoryPushRef.current) {
      skipNextHistoryPushRef.current = false;
      prevNavDepthRef.current = navLayerCount;
      return;
    }
    if (navLayerCount > prevNavDepthRef.current) {
      try {
        window.history.pushState({ pvNav: navLayerCount }, '');
      } catch {
        // ignore sandboxed history restrictions
      }
    }
    prevNavDepthRef.current = navLayerCount;
  }, [navLayerCount]);

  useEffect(() => {
    const onPopState = () => {
      backActionRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const edgeSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleGoogleSignIn = async () => {
    const clientId = (
      ownerAds.googleOAuthClientId ||
      GOOGLE_WEB_CLIENT_ID ||
      DEFAULT_GOOGLE_OAUTH_CLIENT_ID
    ).trim();

    const completeProfile = (profile: {
      uid?: string;
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
    }): UserSession => {
      const cleanEmail = profile.email ? profile.email.trim().toLowerCase() : undefined;
      const cleanName =
        profile.name?.trim() ||
        (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
      const stableId = profile.uid || (profile.sub ? `google-${profile.sub}` : `google-${Date.now()}`);
      const existing = safeArray(savedAccounts).find(
        (a) =>
          a.id === stableId ||
          (cleanEmail && a.email && a.email.toLowerCase() === cleanEmail)
      );
      const baseHandle =
        cleanName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const session: UserSession = existing
        ? {
            ...existing,
            id: stableId || existing.id,
            email: cleanEmail || existing.email,
            name: cleanName || existing.name,
            avatar: profile.picture || existing.avatar,
            signedInAt: new Date().toISOString(),
          }
        : {
            id: stableId,
            name: cleanName,
            handle: baseHandle.length >= 3 ? baseHandle : `${baseHandle}pv`,
            email: cleanEmail,
            avatar: profile.picture || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
            channelBio: `Official PlayVibe channel for ${cleanName}.`,
            verified: false,
            vibeCount: 0,
            signedInAt: new Date().toISOString(),
          };
      void syncUserProfileToCloud(session).catch(() => {});
      handleAddAccount(session);
      setMenuOpen(false);
      return session;
    };

    const runPopupSignIn = async () => {
      try {
        const fbUser = await signInWithGoogleAccountPicker();
        if (fbUser) {
          completeProfile({
            uid: fbUser.uid,
            email: fbUser.email || undefined,
            name: fbUser.displayName || undefined,
            picture: fbUser.photoURL || undefined,
          });
        }
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        const isPopupMobileErr =
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/cancelled-popup-request' ||
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment';

        if (code === 'auth/network-request-failed') {
          showAppToast('Google Sign-In error (auth/network-request-failed). Check connection.');
          return;
        }
        if (isPopupMobileErr) {
          showAppToast(
            code === 'auth/popup-blocked'
              ? 'Popup blocked (auth/popup-blocked) — trying redirect sign-in.'
              : `Google Sign-In interrupted (${code || 'auth/popup-error'}). Tap Continue with Google again.`
          );
        } else {
          showAppToast(`Google Sign-In failed (${code || 'auth/unknown'}).`);
        }
        const oauthWin = window as unknown as {
          google?: {
            accounts?: {
              oauth2?: {
                initTokenClient: (cfg: {
                  client_id: string;
                  scope: string;
                  callback: (res: { access_token?: string; error?: string }) => void;
                  error_callback?: () => void;
                }) => { requestAccessToken: (override?: { prompt?: string }) => void };
              };
            };
          };
        };
        if (clientId && !oauthWin.google?.accounts?.oauth2) {
          await ensureGoogleIdentityScript(2500);
        }
        if (clientId && oauthWin.google?.accounts?.oauth2) {
          try {
            const tokenClient = oauthWin.google.accounts.oauth2.initTokenClient({
              client_id: clientId,
              scope: 'openid email profile',
              callback: (tokenResp) => {
                if (!tokenResp.access_token || tokenResp.error) {
                  setMenuOpen(false);
                  setSignInModal({ open: true });
                  return;
                }
                const accessToken = tokenResp.access_token;
                void Promise.all([
                  signInWithGoogleAccessToken(accessToken),
                  fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${accessToken}` },
                  }).then((res) => (res.ok ? res.json() : {})),
                ])
                  .then(
                    ([fbUser, info]: [
                      Awaited<ReturnType<typeof signInWithGoogleAccessToken>>,
                      { sub?: string; email?: string; name?: string; picture?: string }
                    ]) => {
                      const cleanEmail = (fbUser?.email || info.email || '').toLowerCase() || undefined;
                      const cleanName =
                        fbUser?.displayName ||
                        info.name ||
                        (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
                      completeProfile({
                        uid: fbUser?.uid,
                        sub: info.sub,
                        email: cleanEmail,
                        name: cleanName,
                        picture: fbUser?.photoURL || info.picture,
                      });
                    }
                  )
                  .catch(() => {
                    setMenuOpen(false);
                    setSignInModal({ open: true });
                  });
              },
              error_callback: () => {
                setMenuOpen(false);
                setSignInModal({ open: true });
              },
            });
            tokenClient.requestAccessToken({ prompt: 'select_account' });
            return;
          } catch {
            // fall through to sign-in modal
          }
        }
        setMenuOpen(false);
        setSignInModal({ open: true });
      }
    };

    await runPopupSignIn();
  };

  return (
    <div
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        const fromRightEdge = typeof window !== 'undefined' && window.innerWidth - t.clientX <= 28;
        if (fromRightEdge && !menuOpen && !uploadState.open && !liveBroadcastOpen && !editingVideoTarget) {
          edgeSwipeStartRef.current = { x: t.clientX, y: t.clientY };
        } else {
          edgeSwipeStartRef.current = null;
        }
      }}
      onTouchEnd={(e) => {
        const start = edgeSwipeStartRef.current;
        edgeSwipeStartRef.current = null;
        const t = e.changedTouches[0];
        if (!start || !t) return;
        const dx = start.x - t.clientX;
        const dy = Math.abs(t.clientY - start.y);
        if (dx > 52 && dy < 48) {
          setMenuOpen(true);
        }
      }}
      className="min-h-screen overflow-x-clip bg-[#F8FAFC] dark:bg-[#0B0C10] text-[#0F0F0F] dark:text-[#FFFFFF]"
    >
      {/* Non-blocking Eye Care Warm Shield & Brightness Comfort Overlays (never break position:fixed) */}
      {settings.nightEyeCare && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[99998]"
          style={{ backgroundColor: 'rgba(255, 166, 48, 0.16)', mixBlendMode: 'multiply' }}
        />
      )}
      {(settings.screenBrightness ?? 100) < 100 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[99999]"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${((100 - (settings.screenBrightness ?? 100)) / 100) * 0.72})`,
          }}
        />
      )}

      <LaunchSplash visible={showSplash} exiting={splashExiting} />
      {appToast && (
        <div
          className={`fixed top-14 left-1/2 -translate-x-1/2 z-[10000] px-4 py-2 rounded-full border text-xs font-bold text-white shadow-xl flex items-center gap-2.5 max-w-[92vw] ${
            /registration successful/i.test(appToast)
              ? 'bg-emerald-600 border-emerald-300/70'
              : 'bg-[#0F0F0F] dark:bg-[#12131A] border-white/15 dark:border-[#00D2FF]/50'
          }`}
        >
          <span className="truncate">{appToast}</span>
          {appToastUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = appToastUndo.onUndo;
                setAppToast('');
                setAppToastUndo(null);
                fn();
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#00D2FF] text-[#0B0C10] font-extrabold text-[11px] shrink-0 hover:opacity-90"
            >
              {appToastUndo.label || 'Undo'}
            </button>
          )}
        </div>
      )}
      {/* Top Header (hidden during Vibes full-screen, Watch full-screen, and Channel page) */}
      {activeTab !== 'vibes' && !showFullWatch && !showChannelView && (
        <TopHeader
          hidden={barsHidden}
          user={user}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (activeTab !== 'home') setActiveTab('home');
          }}
          onOpenMenu={() => setMenuOpen(true)}
          unreadNotifications={safeArray(notifications).filter((n) => {
            if (n.read) return false;
            if (!n.videoId) return true;
            const matched = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
              (v) => v.id === n.videoId
            );
            if (!matched) return true;
            if (isPubliclyVisible(matched)) return true;
            return Boolean(
              user &&
                (matched.channelId === user.id ||
                  (matched.channelHandle || '').toLowerCase() === (user.handle || '').toLowerCase() ||
                  (matched.ownerEmail && user.email && matched.ownerEmail.toLowerCase() === user.email.toLowerCase()))
            );
          }).length}
          onOpenNotifications={() => setNotifOpen(true)}
          onLogoClick={() => {
            if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
            setChannelViewTarget(null);
            setActiveTab('home');
            setSelectedCategory('All');
            setSearchQuery('');
          }}
          onFiveTapLogo={() => {
            if (canAccessOwnerPanel) setOwnerAdOpen(true);
          }}
          searchPlaceholder={tr.searchPlaceholder}
          voiceLanguage={settings.language}
          incognitoMode={Boolean(settings.incognitoMode)}
          pauseSearchHistory={Boolean(settings.pauseSearchHistory)}
          tr={tr}
          onToast={showAppToast}
        />
      )}

      {/* Sleek Non-Blocking Incognito Status Banner */}
      {settings.incognitoMode && !(showFullWatch && isWatchFullscreen) && (
        <div className="bg-[#0F172A] dark:bg-[#12131A] border-b border-purple-500/35 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-white">
          <span className="font-semibold truncate flex items-center gap-1.5">
            <span>🕵️</span>
            <span className="truncate">You&apos;re incognito · Watch &amp; search history paused</span>
          </span>
          <button
            type="button"
            onClick={() => {
              const next = { ...settings, incognitoMode: false };
              setSettings(next);
              saveSettings(next);
              showAppToast('Incognito Mode OFF');
            }}
            className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold text-[#00D2FF] shrink-0"
          >
            Turn off
          </button>
        </div>
      )}

      {/* Main Content */}
      <main>
        {/* Keep WatchView mounted seamlessly across Full Watch Mode and Mini-Player Mode so <video> NEVER pauses or reloads */}
        {resolvedWatchVideo && watchTarget && (
          <WatchView
            video={resolvedWatchVideo}
            startAtSec={watchTarget.startAtSec}
            initialPaused={watchTarget.initialPaused}
            initialCommentsOpen={watchTarget.openComments}
            isMiniMode={isMiniPlayer}
            bottomNavHidden={barsHidden && !(showFullWatch && isWatchFullscreen)}
            onExpandFromMini={(resumeSec) => {
              if (resolvedWatchVideo && (resolvedWatchVideo.isShort || resolvedWatchVideo.type === 'short')) {
                setInitialVibeId(resolvedWatchVideo.id);
                setVibeResumeTarget({
                  id: resolvedWatchVideo.id,
                  sec: typeof resumeSec === 'number' && isFinite(resumeSec) ? resumeSec : 0,
                });
                setWatchTarget(null);
                setIsMiniPlayer(false);
                setChannelViewTarget(null);
                setActiveTab('vibes');
              } else {
                setIsMiniPlayer(false);
              }
            }}
            allVideos={publicVideos}
            allVibes={publicVibes}
            user={user}
            reactions={reactions}
            comments={safeArray(commentsMap?.[watchTarget.video.id])}
            playlists={playlists}
            ownerAds={ownerAds}
            seekIntervalSec={settings.seekIntervalSec || 10}
            defaultQuality={settings.defaultQuality || 'Auto'}
            onChangeQuality={(q) => {
              const next: AppSettings = {
                ...settings,
                defaultQuality: q,
                dataSaver: q === 'Data Saver' || q === '144p' ? true : q === '2160p' || q === '1440p' || q === '1080p' || q === '720p' ? false : settings.dataSaver,
              };
              setSettings(next);
              saveSettings(next);
            }}
            defaultAutoplay={settings.autoplayNext ?? true}
            onToggleAutoplay={(val) => {
              const next: AppSettings = { ...settings, autoplayNext: val };
              setSettings(next);
              saveSettings(next);
            }}
            sleepTimerMinutes={sleepTimerMinutes}
            sleepTimerRemainingSec={sleepTimerRemainingSec}
            audioOnlyTriggerTick={audioOnlyTriggerTick}
            onSelectSleepTimer={(mins) => {
              if (!mins) {
                setSleepTimerMinutes(null);
                setSleepTimerEndsAt(null);
                setSleepTimerRemainingSec(null);
                showAppToast('Sleep Timer turned off');
              } else if (mins === 'end') {
                setSleepTimerMinutes('end');
                setSleepTimerEndsAt(null);
                setSleepTimerRemainingSec(null);
                showAppToast('Sleep Timer: Pause at end of video ⏱️');
              } else {
                setSleepTimerMinutes(mins);
                setSleepTimerEndsAt(Date.now() + mins * 60_000);
                showAppToast(`Sleep Timer set for ${mins} min ⏱️`);
              }
            }}
            onCloseToMini={(currentTimeSec) => {
              setWatchTarget((prev) => (prev ? { ...prev, startAtSec: currentTimeSec, openComments: false } : null));
              setIsMiniPlayer(true);
            }}
            onCloseWatch={() => {
              setWatchTarget(null);
              setIsMiniPlayer(false);
            }}
            onSelectVideo={(v, keepMini) => {
              if (keepMini) {
                ensureVideoHydrated(v.id);
                setWatchTarget({ video: v, startAtSec: 0, initialPaused: false, openComments: false });
                setIsMiniPlayer(true);
                handleRecordView(v.id);
              } else {
                openVideoWatch(v);
              }
            }}
            onOpenChannel={openCreatorChannel}
            onRequireSignIn={requireSignIn}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleFire={handleToggleFire}
            onToggleVibe={handleToggleVibe}
            onChangeAlert={handleChangeAlert}
            onAddComment={handleAddComment}
            onLikeComment={handleLikeComment}
            onReplyComment={handleReplyComment}
            onToggleHeartComment={handleToggleHeartComment}
            onTogglePinComment={handleTogglePinComment}
            onDownloadVideo={handleDownloadVideo}
            onRemoveDownload={handleRemoveOfflineDownload}
            isDownloadedOffline={
              safeArray(offlineDownloads).some((d) => d.id === resolvedWatchVideo.id) ||
              safeArray(reactions.downloadedIds).includes(resolvedWatchVideo.id)
            }
            onToggleSaveToPlaylist={handleToggleSaveToPlaylist}
            onCreatePlaylist={handleCreatePlaylist}
            onReportVideo={(vid) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...safeArray(prev.reportedIds), vid],
              }));
            }}
            onSaveProgress={handleSaveProgress}
            onSearchHashtag={(tag) => {
              setIsMiniPlayer(true);
              setActiveTab('home');
              setSearchQuery(tag);
            }}
            onOpenChannelQR={(ch) => openChannelPass(ch)}
            onUpdateThumbnail={handleUpdateThumbnail}
            onEditVideo={(vid) => setEditingVideoTarget(vid)}
            onRemixVideo={(prefillAudio, duetWith, duetVideoUrl) => {
              setIsMiniPlayer(true);
              setUploadState({ open: true, mode: 'short', prefillAudio, duetWith, duetVideoUrl });
            }}
            onFullscreenChange={setIsWatchFullscreen}
            channelFollowers={watchChannelFollowers}
            backgroundAudioPlay={Boolean(settings.backgroundAudioPlay)}
            dataSaver={Boolean(settings.dataSaver)}
            onToggleDataSaver={(enabled) => {
              const next: AppSettings = {
                ...settings,
                dataSaver: enabled,
                defaultQuality: enabled
                  ? 'Data Saver'
                  : settings.defaultQuality === 'Data Saver'
                  ? 'Auto'
                  : settings.defaultQuality || 'Auto',
              };
              setSettings(next);
              saveSettings(next);
              showAppToast(enabled ? 'Smart Data-Saver Lock ON (360p) 📶' : 'Data-Saver Lock OFF');
            }}
            isViewerTopViber={Boolean(
              user &&
                isUserTopViber({
                  channelId: resolvedWatchVideo.channelId,
                  reactions,
                  allVideos: [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)],
                  commentsMap,
                  userHandle: user.handle,
                })
            )}
            externalPauseTick={externalPauseTick}
            ambientMode={settings.ambientMode ?? true}
            onToggleAmbientMode={(val) => {
              const next = { ...settings, ambientMode: val };
              setSettings(next);
              saveSettings(next);
            }}
            preferredLanguage={settings.language}
            tr={tr}
            captionSize={settings.captionSize || 'Normal'}
            captionStyle={settings.captionStyle || 'White on Black'}
            captionLang={settings.captionLang || 'Off'}
            onChangeCaptionLang={(captionLang) => {
              const next: AppSettings = { ...settings, captionLang };
              setSettings(next);
              saveSettings(next);
            }}
            accessibilityControls={Boolean(settings.accessibilityControls)}
            creatorUpiId={watchCreatorUpiId}
            votedVideoPollOptionId={reactions.votedVideoPolls?.[resolvedWatchVideo.id]}
            liveVideoPollVotes={liveMetrics.videoPollVotes?.[resolvedWatchVideo.id]}
            onVoteVideoPoll={handleVoteVideoPoll}
            onRecordView={handleRecordView}
            onWatchSecond={handleWatchSecond}
            onSendVibeBoost={handleSendVibeBoost}
            playQueueIds={playQueueIds}
            queueShuffle={queueShuffle}
            queueLoop={queueLoop}
            onConsumeQueueItem={(vidId) =>
              setPlayQueueIds((prev) => safeArray(prev).filter((id) => id !== vidId))
            }
            onToggleQueueShuffle={() => {
              setQueueShuffle((s) => {
                const next = !s;
                showAppToast(next ? 'Shuffle ON 🔀' : 'Shuffle OFF');
                return next;
              });
            }}
            onToggleQueueLoop={() => {
              setQueueLoop((l) => {
                const next = !l;
                showAppToast(next ? 'Loop ON 🔁' : 'Loop OFF');
                return next;
              });
            }}
            onToggleVipChannel={handleToggleVipChannel}
            onPlayNextInQueue={handlePlayNextInQueue}
            onToggleWatchLater={handleToggleWatchLater}
            onToggleDownload={handleToggleDownload}
            onHideVideo={handleHideVideoWithUndo}
            onDontRecommendChannel={handleDontRecommendChannelWithUndo}
            onOpenPlaylistPicker={(vidId) => setPlaylistPickerVideoId(vidId)}
          />
        )}

        {!showFullWatch && (showChannelView && resolvedChannelProfile ? (() => {
          const channelOwnerUid = resolvedChannelProfile.ownerUid || resolvedChannelProfile.id;
          const isOwnViewedChannel = Boolean(
            user &&
              (user.id === channelOwnerUid ||
                (resolvedChannelProfile.email &&
                  user.email &&
                  user.email.toLowerCase() === resolvedChannelProfile.email.toLowerCase()))
          );
          return (
          <ChannelProfileView
            channel={resolvedChannelProfile}
            currentUser={user}
            allVideos={isOwnViewedChannel ? allVideosAllVis : publicVideos}
            allVibes={isOwnViewedChannel ? allVibesAllVis : publicVibes}
            playlists={playlists}
            reactions={reactions}
            vibePosts={resolvedVibePosts}
            isViewerTopViber={Boolean(
              user &&
                isUserTopViber({
                  channelId: resolvedChannelProfile.id,
                  reactions,
                  allVideos: [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)],
                  commentsMap,
                  userHandle: user.handle,
                })
            )}
            onBack={() => setChannelViewTarget(null)}
            onRequireSignIn={requireSignIn}
            onToggleVibe={handleToggleVibe}
            onChangeAlert={handleChangeAlert}
            onOpenVideo={(v) => openVideoWatch(v)}
            onOpenVibe={(vibeId) => {
              setChannelViewTarget(null);
              setInitialVibeId(vibeId);
              setActiveTab('vibes');
            }}
            onEditChannel={() => setChannelEditOpen(true)}
            onOpenStudio={() => {
              setChannelViewTarget(null);
              setYouSection('studio');
              setActiveTab('you');
            }}
            onPlayPlaylist={(ids, opts) => handleStartPlaylistPlayback(ids, opts)}
            queueLoop={queueLoop}
            onToggleQueueLoop={() => {
              setQueueLoop((l) => {
                const next = !l;
                showAppToast(next ? 'Playlist Loop ON 🔁' : 'Playlist Loop OFF');
                return next;
              });
            }}
            onUpdateBanner={(bannerDataUrl) => {
              if (!user) return;
              handleSaveEditedUser({ ...user, bannerUrl: bannerDataUrl });
              showAppToast('Channel banner updated 🖼️');
            }}
            onUpdateAvatar={(avatarDataUrl) => {
              if (!user) return;
              handleSaveEditedUser({ ...user, avatar: avatarDataUrl });
              showAppToast('Channel avatar updated ✓');
            }}
            onOpenChannelQR={(ch) => openChannelPass(ch)}
            onUpdateThumbnail={handleUpdateThumbnail}
            onEditVideo={(vid) => setEditingVideoTarget(vid)}
            onPublishVibePost={(post) => handlePublishVibePost(post, true)}
            onToggleVibePostFire={handleToggleVibePostFire}
            onToggleVibePostCheer={handleToggleVibePostCheer}
            onVoteVibePostPoll={handleVoteVibePostPoll}
            onReplyVibePost={handleReplyVibePost}
            onShareVibePost={handleShareVibePost}
            onDeleteVibePost={handleDeleteVibePost}
            onToggleVipChannel={handleToggleVipChannel}
            onPlayNextInQueue={handlePlayNextInQueue}
            onToggleWatchLater={handleToggleWatchLater}
            onOpenPlaylistPicker={(vidId) => setPlaylistPickerVideoId(vidId)}
            onToggleDownload={handleToggleDownload}
            onHideVideo={handleHideVideoWithUndo}
            onDontRecommendChannel={handleDontRecommendChannelWithUndo}
            onReportVideo={(vidId) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...safeArray(prev.reportedIds), vidId],
              }));
            }}
            viewMode={settings.viewMode || 'mobile'}
            tr={tr}
          />
          );
        })() : activeTab === 'home' ? (
          <HomeFeed
            headerHidden={barsHidden}
            hideFeedBadges={false}
            videos={publicVideos}
            vibes={publicVibes}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            selectedLanguage={settings.language}
            onSelectLanguage={(lang) => {
              const next = { ...settings, language: lang };
              setSettings(next);
              saveSettings(next);
            }}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            reactions={reactions}
            playlists={playlists}
            settings={settings}
            ownerAds={ownerAds}
            onRequireSignIn={requireSignIn}
            onOpenVideo={openVideoWatch}
            onOpenVibe={(vibeId) => {
              setInitialVibeId(vibeId);
              setActiveTab('vibes');
            }}
            onOpenChannel={openCreatorChannel}
            onToggleLike={handleToggleLike}
            onOpenPlaylistPicker={(vidId) => setPlaylistPickerVideoId(vidId)}
            onOpenShare={(vid) => {
              setHomeShareVideo(vid);
            }}
            onToggleDownload={handleToggleDownload}
            onHideVideo={handleHideVideoWithUndo}
            onDontRecommendChannel={handleDontRecommendChannelWithUndo}
            onToggleWatchLater={handleToggleWatchLater}
            onReportVideo={(vidId) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...safeArray(prev.reportedIds), vidId],
              }));
            }}
            onPlayNextInQueue={handlePlayNextInQueue}
            onJoinVipChannel={(chId) => {
              const ch = creatorsList.find((c) => c.id === chId);
              if (ch) openCreatorChannel(ch.id, ch.handle);
            }}
            onOpenTrending={() => setTrendingOpen(true)}
            currentUserId={user?.id}
            currentUserEmail={user?.email}
            onEditVideo={(vid) => setEditingVideoTarget(vid)}
            creators={creatorsList}
            onToggleVibe={handleToggleVibe}
            onChangeAlert={handleChangeAlert}
            tr={tr}
            labels={{
              continueWatching: tr.continueWatching,
              vibesShelf: tr.vibesShelf,
            }}
          />
        ) : activeTab === 'vibes' ? (
          <VibesFeed
            vibes={publicVibes}
            initialVibeId={initialVibeId}
            resumeAt={vibeResumeTarget}
            user={user}
            reactions={reactions}
            commentsMap={commentsMap}
            autoScroll={settings.autoScrollVibes}
            downloadedIds={reactions.downloadedIds}
            captionLang={settings.captionLang || 'Off'}
            captionSize={settings.captionSize || 'Normal'}
            captionStyle={settings.captionStyle || 'White on Black'}
            onChangeCaptionLang={(captionLang) => {
              const next: AppSettings = { ...settings, captionLang };
              setSettings(next);
              saveSettings(next);
            }}
            onToggleAutoScroll={() => {
              const next = { ...settings, autoScrollVibes: !settings.autoScrollVibes };
              setSettings(next);
              saveSettings(next);
            }}
            onRequireSignIn={requireSignIn}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleVibe={handleToggleVibe}
            onChangeAlert={handleChangeAlert}
            onAddComment={handleAddComment}
            onLikeComment={handleLikeComment}
            onReplyComment={handleReplyComment}
            onToggleHeartComment={handleToggleHeartComment}
            onTogglePinComment={handleTogglePinComment}
            onOpenSave={(vid) => setPlaylistPickerVideoId(vid)}
            onDownloadVibe={handleDownloadVideo}
            onRemoveDownload={handleRemoveOfflineDownload}
            onMuteCreator={(channelId) => {
              updateReactions((prev) => {
                const muted = safeArray(prev.mutedCreators);
                return {
                  ...prev,
                  mutedCreators: muted.includes(channelId) ? muted : [...muted, channelId],
                };
              });
            }}
            onReportVibe={(vid) => {
              updateReactions((prev) => {
                const reported = safeArray(prev.reportedIds);
                const hidden = safeArray(prev.hiddenVideoIds);
                return {
                  ...prev,
                  reportedIds: [...reported, vid],
                  hiddenVideoIds: hidden.includes(vid) ? hidden : [...hidden, vid],
                };
              });
            }}
            onCreateShort={(prefillAudio, duetWith, duetVideoUrl) =>
              setUploadState({ open: true, mode: 'short', prefillAudio, duetWith, duetVideoUrl })
            }
            onOpenChannel={openCreatorChannel}
            onOpenChannelQR={(ch) => openChannelPass(ch)}
            onEditVibe={(vid) => setEditingVideoTarget(vid)}
            onRecordView={handleRecordView}
            onWatchSecond={handleWatchSecond}
            onMinimizeVibe={(vibe, currentSec, isPaused) => {
              minimizeActiveVibeToMini(vibe, currentSec, isPaused);
              setActiveTab('home');
            }}
            onStartAudioMode={(vibe, currentSec) => {
              ensureVideoHydrated(vibe.id);
              setWatchTarget({
                video: vibe,
                startAtSec: isFinite(currentSec) && currentSec > 0 ? currentSec : 0,
                initialPaused: false,
                openComments: false,
              });
              setIsMiniPlayer(false);
              setAudioOnlyTriggerTick((t) => (t <= 0 ? 1 : t + 1));
              showAppToast('Audio Mode ON (Background Play) 🎧');
            }}
            onActiveVibeChange={(info) => {
              activeVibeInfoRef.current = info;
            }}
            tr={tr}
          />
        ) : activeTab === 'vibing' ? (
          <VibingTab
            creators={creatorsList}
            allVideos={publicVideos}
            allVibes={publicVibes}
            reactions={reactions}
            vibePosts={resolvedVibePosts}
            currentUserId={user?.id}
            currentUserEmail={user?.email}
            onRequireSignIn={requireSignIn}
            onToggleVibe={handleToggleVibe}
            onChangeAlert={handleChangeAlert}
            onOpenChannel={openCreatorChannel}
            onOpenVideo={(v) => openVideoWatch(v)}
            onOpenVibe={(vibeId) => {
              setInitialVibeId(vibeId);
              setActiveTab('vibes');
            }}
            onOpenGoLive={() => {
              if (!requireSignIn('go live on PlayVibe')) return;
              setLiveBroadcastOpen(true);
            }}
            onOpenCreatePost={() => {
              if (!requireSignIn('share a Community Post or Poll')) return;
              setVibePostModalOpen(true);
            }}
            onToggleVibePostFire={handleToggleVibePostFire}
            onToggleVibePostCheer={handleToggleVibePostCheer}
            onVoteVibePostPoll={handleVoteVibePostPoll}
            onReplyVibePost={handleReplyVibePost}
            onShareVibePost={handleShareVibePost}
            onDeleteVibePost={handleDeleteVibePost}
            tr={tr}
          />
        ) : (
          <YouTab
            user={user}
            allVideos={allVideosAllVis}
            allVibes={allVibesAllVis}
            reactions={reactions}
            playlists={playlists}
            offlineVideos={offlineDownloads}
            liveMetrics={liveMetrics}
            payoutSettings={payoutSettings}
            onSaveUpiId={handleSaveUpiId}
            ownerPin={ownerAds.pin || '1234'}
            liveStudioUrl={liveStudioUrl}
            canManageOwnerConfig={isOwnerVerified}
            onSaveLiveStudioUrl={(url) => {
              saveVibeTubeStudioUrl(url);
              setLiveStudioUrl(url);
            }}
            onOpenPlayVibeStudio={openPlayVibeStudioLauncher}
            onUploadLongVideo={() => {
              if (!requireSignIn('upload a video')) return;
              setUploadState({ open: true, mode: 'video' });
            }}
            onCreateShortVideo={() => {
              if (!requireSignIn('create a Vibe Short')) return;
              setUploadState({ open: true, mode: 'short' });
            }}
            activeSection={youSection}
            playlistFocus={playlistFocus}
            onSelectSection={setYouSection}
            onOpenMenu={() => setMenuOpen(true)}
            onEditChannel={() => {
              if (!requireSignIn('edit your channel')) return;
              setChannelEditOpen(true);
            }}
            onOpenMyChannel={() => {
              if (!user) return;
              openCreatorChannel(user.id, user.handle);
            }}
            onOpenVideo={(v, sec) => openVideoWatch(v, sec)}
            onOpenVibe={(vibeId) => {
              setInitialVibeId(vibeId);
              setActiveTab('vibes');
            }}
            onCreatePlaylist={handleCreatePlaylist}
            onDeleteUserVideo={handleDeleteUserVideo}
            onUpdateThumbnail={handleUpdateThumbnail}
            onUpdateVideoVisibility={handleQuickUpdateVisibility}
            onEditVideo={(vid) => setEditingVideoTarget(vid)}
            onPlayPlaylist={(ids, opts) => handleStartPlaylistPlayback(ids, opts)}
            queueLoop={queueLoop}
            onToggleQueueLoop={() => {
              setQueueLoop((l) => {
                const next = !l;
                showAppToast(next ? 'Playlist Loop ON 🔁' : 'Playlist Loop OFF');
                return next;
              });
            }}
            onRemoveOfflineDownload={handleRemoveOfflineDownload}
            onRemoveHistoryItem={handleRemoveHistoryItem}
            onClearHistory={handleClearHistory}
            onOpenPolicy={(p) => setPolicyModal(p)}
            vibePosts={resolvedVibePosts}
            onOpenShareVibePost={() => {
              if (!requireSignIn('share a Vibe Post')) return;
              setVibePostModalOpen(true);
            }}
            onToggleVibePostFire={handleToggleVibePostFire}
            onToggleVibePostCheer={handleToggleVibePostCheer}
            onVoteVibePostPoll={handleVoteVibePostPoll}
            onReplyVibePost={handleReplyVibePost}
            onShareVibePost={handleShareVibePost}
            onDeleteVibePost={handleDeleteVibePost}
            onSignIn={() => setSignInModal({ open: true })}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={() => {
              void signOutFirebase();
              saveUser(null);
              setUser(null);
              reloadScopedUserState(undefined);
            }}
            onToast={showAppToast}
            viewMode={settings.viewMode || 'mobile'}
            tr={tr}
          />
        ))}
        {ownerAds.bottomBannerEnabled && activeTab !== 'vibes' && !showFullWatch && (
          <div className={`${settings.viewMode === 'desktop' ? 'max-w-5xl' : 'max-w-[540px]'} mx-auto px-3 pb-24 pt-1`}>
            <AdSlotContainer
              slotId="ad-slot-bottom-banner"
              ownerAds={ownerAds}
              isAdFree={safeArray<string>(reactions.vipChannels).length > 0}
            />
          </div>
        )}
      </main>

      {!isOnline && (
        <div
          className={`fixed ${
            showFullWatch ? 'bottom-3' : 'bottom-[62px]'
          } left-3 z-[9990] flex items-center gap-2 rounded-full bg-amber-500/95 px-3 py-1.5 text-[11px] font-bold text-[#0B0C10] shadow-lg`}
        >
          <span className="h-2 w-2 rounded-full bg-[#0B0C10] animate-pulse" />
          <span>Offline Mode · Saved Downloads ready</span>
        </div>
      )}

      {/* Fixed 58px 5-Button Bottom Navigation (completely hidden whenever Video Watch view is open) */}
      {!showFullWatch && (
        <BottomNav
          hidden={barsHidden}
          activeTab={activeTab}
          isLiveActive={liveBroadcastOpen}
          isSignedIn={Boolean(user)}
          userAvatar={user?.avatar}
          onSelectTab={(tab) => {
            if (activeTab === 'vibes' && tab !== 'vibes' && activeVibeInfoRef.current?.vibe) {
              const info = activeVibeInfoRef.current;
              minimizeActiveVibeToMini(info.vibe, info.getTime(), info.isPaused);
            } else if (tab === 'vibes' && watchTarget) {
              if (watchTarget.video.isShort || watchTarget.video.type === 'short') {
                setInitialVibeId(watchTarget.video.id);
                setWatchTarget(null);
                setIsMiniPlayer(false);
              } else if (!isMiniPlayer) {
                setIsMiniPlayer(true);
              }
            } else if (watchTarget && !isMiniPlayer) {
              setIsMiniPlayer(true);
            }
            setChannelViewTarget(null);
            setActiveTab(tab);
          }}
          onCreateShort={() => {
            if (!requireSignIn('create a Vibe Short')) return;
            setUploadState({ open: true, mode: 'short' });
          }}
          onCreateVideo={() => {
            if (!requireSignIn('upload a Long Video')) return;
            setUploadState({ open: true, mode: 'video' });
          }}
          onCreateLive={() => {
            if (!requireSignIn('start a Live Stream')) return;
            setLiveBroadcastOpen(true);
          }}
          onCreatePost={() => {
            if (!requireSignIn('share a Community Post')) return;
            setVibePostModalOpen(true);
          }}
          onOpenLive={() => {
            if (!requireSignIn('start a Live Stream')) return;
            setLiveBroadcastOpen(true);
          }}
          labels={{
            home: tr.home,
            shorts: 'Vibe Shorts',
            upload: 'Create',
            live: 'Live',
            you: tr.you,
          }}
        />
      )}

      {/* Shared Save Video To... Modal (Used by Home Bookmark/More ••• and Vibes Save) */}
      <SavePlaylistModal
        open={Boolean(playlistPickerVideoId)}
        video={
          playlistPickerVideoId
            ? [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
                (v) => v.id === playlistPickerVideoId
              ) || null
            : null
        }
        playlists={playlists}
        isLiked={Boolean(playlistPickerVideoId && safeArray(reactions.likedIds).includes(playlistPickerVideoId))}
        onToggleLike={handleToggleLike}
        onToggleSaveToPlaylist={handleToggleSaveToPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
        onClose={() => setPlaylistPickerVideoId(null)}
        onToast={showAppToast}
      />

      {/* Modals & Drawers */}
      <SignInModal
        open={signInModal.open}
        reason={signInModal.reason}
        currentUser={user}
        savedAccounts={savedAccounts}
        existingHandles={existingHandles}
        googleOAuthClientId={ownerAds.googleOAuthClientId || DEFAULT_GOOGLE_OAUTH_CLIENT_ID}
        onClose={() => setSignInModal({ open: false })}
        onSelectAccount={handleSelectAccount}
        onAddAccount={handleAddAccount}
        onSignOut={() => {
          void signOutFirebase();
          saveUser(null);
          setUser(null);
          reloadScopedUserState(undefined);
        }}
        onToast={showAppToast}
      />

      <UploadModal
        open={uploadState.open}
        mode={uploadState.mode}
        user={user}
        allVibes={allVibesAllVis}
        prefillAudio={uploadState.prefillAudio}
        duetWith={uploadState.duetWith}
        duetVideoUrl={uploadState.duetVideoUrl}
        tr={tr}
        onSelectMode={(m) => setUploadState((prev) => ({ ...prev, mode: m }))}
        onClose={() => setUploadState({ open: false, mode: 'short' })}
        onPublish={handlePublishVideo}
        onPublishLive={handlePublishLiveVideo}
        onPublishPost={handlePublishVibePost}
        onAuthSuccess={(session) => {
          setGoogleAuthError(null);
          saveUser(session);
          setUser(session);
          setSavedAccounts((prev) => {
            const list = safeArray(prev).filter(
              (a) =>
                a.id !== session.id &&
                !(session.email && a.email && a.email.toLowerCase() === session.email.toLowerCase())
            );
            const next = [session, ...list].slice(0, 8);
            saveSavedAccounts(next);
            return next;
          });
          reloadScopedUserState(session.id);
        }}
        onToast={showAppToast}
      />

      <TrendingModal
        open={trendingOpen}
        videos={publicVideos}
        onSelect={(v) => openVideoWatch(v)}
        onClose={() => setTrendingOpen(false)}
      />

      <VibePostModal
        open={vibePostModalOpen}
        user={user}
        onClose={() => setVibePostModalOpen(false)}
        onPublishPost={handlePublishVibePost}
      />

      <LiveBroadcastModal
        open={liveBroadcastOpen}
        user={user}
        onClose={() => setLiveBroadcastOpen(false)}
        onPublishLive={handlePublishLiveVideo}
        onToast={showAppToast}
      />

      <MenuDrawer
        open={menuOpen}
        user={user}
        canAccessOwnerPanel={canAccessOwnerPanel}
        theme={theme}
        settings={settings}
        tr={tr}
        historyCount={safeArray(reactions.watchHistory).length}
        watchLaterCount={
          safeArray(safeArray(playlists).find((p) => p.id === 'pl-watch-later')?.videoIds).length
        }
        likedCount={safeArray(reactions.likedIds).length}
        playlistsCount={safeArray(playlists).length}
        downloadsCount={Math.max(
          safeArray(offlineDownloads).length,
          safeArray(reactions.downloadedIds).length
        )}
        isMiniPlayerActive={Boolean(watchTarget && isMiniPlayer)}
        sleepTimerMinutes={sleepTimerMinutes}
        sleepTimerRemainingSec={sleepTimerRemainingSec}
        onSetTheme={(t) => setTheme(t)}
        onUpdateSettings={(patch) => {
          const next = { ...settings, ...patch };
          setSettings(next);
          saveSettings(next);
        }}
        onToggleSmartDataSaver={() => {
          const nextSaver = !settings.dataSaver;
          const nextQuality = nextSaver
            ? '480p'
            : settings.defaultQuality === '480p'
            ? 'Auto'
            : settings.defaultQuality || 'Auto';
          const next: AppSettings = {
            ...settings,
            dataSaver: nextSaver,
            defaultQuality: nextQuality,
          };
          setSettings(next);
          saveSettings(next);
          showAppToast(
            nextSaver
              ? 'Smart Data Saver ON (480p cap · previews off) 📶'
              : 'Smart Data Saver OFF'
          );
        }}
        onSelectSleepTimer={(mins) => {
          if (!mins) {
            setSleepTimerMinutes(null);
            setSleepTimerEndsAt(null);
            setSleepTimerRemainingSec(null);
            showAppToast('Sleep Timer turned off');
          } else if (mins === 'end') {
            setSleepTimerMinutes('end');
            setSleepTimerEndsAt(null);
            setSleepTimerRemainingSec(null);
            showAppToast('Sleep Timer: Pause at end of video ⏱️');
          } else {
            setSleepTimerMinutes(mins);
            setSleepTimerEndsAt(Date.now() + mins * 60_000);
            showAppToast(`Sleep Timer set for ${mins} min ⏱️`);
          }
        }}
        onSwitchToAudioOnly={() => {
          if (watchTarget) {
            setIsMiniPlayer(false);
            setAudioOnlyTriggerTick((t) => t + 1);
            showAppToast('Switched to 🎧 Audio-Only Mode');
          } else {
            const first = publicVideos[0];
            if (first) {
              openVideoWatch(first);
              setAudioOnlyTriggerTick((t) => t + 1);
              showAppToast('Playing in 🎧 Audio-Only Mode');
            } else {
              showAppToast('Open any video to switch to Audio-Only Mode 🎧');
            }
          }
        }}
        onToggleFloatingPip={() => {
          if (watchTarget) {
            const nextMini = !isMiniPlayer;
            setIsMiniPlayer(nextMini);
            setMenuOpen(false);
            showAppToast(nextMini ? 'Floating PiP Mini-Player ON 📺' : 'Expanded to Watch Player');
          } else {
            const fallbackVideo = publicVideos[0];
            if (fallbackVideo) {
              setWatchTarget({ video: fallbackVideo, startAtSec: 0, openComments: false });
              setIsMiniPlayer(true);
              setMenuOpen(false);
              showAppToast('Floating PiP Mini-Player launched 📺');
            } else {
              showAppToast('Select a video to start Floating PiP Mini-Player');
            }
          }
        }}
        onSelectLanguage={(lang) => {
          const next = { ...settings, language: lang };
          setSettings(next);
          saveSettings(next);
          const nextTr = getTranslation(lang);
          showAppToast(`${nextTr.language}: ${lang === 'All' ? nextTr.allLanguages : getLanguageLabel(lang)}`);
        }}
        onOpenTrending={() => {
          setTrendingOpen(true);
        }}
        onOpenHistory={() => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setYouSection('history');
          setActiveTab('you');
        }}
        onNavigateHome={() => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setActiveTab('home');
        }}
        onNavigateShorts={() => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setActiveTab('vibes');
        }}
        onNavigateYou={() => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setActiveTab('you');
        }}
        onOpenMyChannel={() => {
          if (!requireSignIn('view your channel')) return;
          if (user) openCreatorChannel(user.id, user.handle);
        }}
        onClose={() => setMenuOpen(false)}
        onSignIn={() => setSignInModal({ open: true })}
        onGoogleSignIn={handleGoogleSignIn}
        externalAuthError={googleAuthError}
        onClearExternalAuthError={() => setGoogleAuthError(null)}
        onAuthSuccess={(session) => {
          setGoogleAuthError(null);
          saveUser(session);
          setUser(session);
          setSavedAccounts((prev) => {
            const list = safeArray(prev).filter(
              (a) =>
                a.id !== session.id &&
                !(session.email && a.email && a.email.toLowerCase() === session.email.toLowerCase())
            );
            const next = [session, ...list].slice(0, 8);
            saveSavedAccounts(next);
            return next;
          });
          reloadScopedUserState(session.id);
        }}
        onOpenAccountSwitcher={() => setSignInModal({ open: true })}
        onSignOut={() => {
          void signOutFirebase();
          saveUser(null);
          setUser(null);
          reloadScopedUserState(undefined);
        }}
        onOpenChannelEdit={() => {
          if (!requireSignIn('create or edit your channel')) return;
          setChannelEditOpen(true);
        }}
        onOpenChannelQR={() => openChannelPass()}
        onOpenWatchLater={() => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setYouSection('playlists');
          setPlaylistFocus({ id: 'pl-watch-later', nonce: Date.now() });
          setActiveTab('you');
        }}
        onOpenYouSection={(sec) => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setYouSection(sec);
          if (sec === 'playlists') {
            setPlaylistFocus({ id: null, nonce: Date.now() });
          }
          setActiveTab('you');
        }}
        onClearWatchHistory={handleClearHistory}
        onClearSearchHistory={() => {
          clearSearchHistory(user?.id || 'guest');
          showAppToast('Search history cleared 🔍');
        }}
        onDeleteAllDownloads={() => {
          void deleteAllOfflineDownloads(user?.id).then((updated) => {
            setOfflineDownloads(updated);
            updateReactions((prev) => ({ ...prev, downloadedIds: [] }));
            showAppToast('All offline downloads deleted 🗑️');
          });
        }}
        onClearAppCacheOnly={() => {
          clearAppCache();
          showAppToast('Temporary app cache cleared safely ✓');
        }}
        onOpenPolicy={(p) => setPolicyModal(p)}
        onOpenOwnerPanel={() => {
          if (canAccessOwnerPanel) setOwnerAdOpen(true);
        }}
        liveStudioUrl={liveStudioUrl}
        onToast={showAppToast}
      />

      <NotificationsDrawer
        open={notifOpen}
        notifications={safeArray(notifications)
          .filter((n) => {
            if (!n.videoId) return true;
            const matched = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
              (v) => v.id === n.videoId
            );
            if (!matched) return true;
            if (isPubliclyVisible(matched)) return true;
            return Boolean(
              user &&
                (matched.channelId === user.id ||
                  (matched.channelHandle || '').toLowerCase() === (user.handle || '').toLowerCase() ||
                  (matched.ownerEmail && user.email && matched.ownerEmail.toLowerCase() === user.email.toLowerCase()))
            );
          })
          .map((n) => {
            const matchedVid = n.videoId
              ? [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
                  (v) => v.id === n.videoId
                )
              : undefined;
            return {
              ...n,
              thumbnailUrl:
                (n.videoId ? hydratedUrls[n.videoId]?.thumbUrl : undefined) ||
                matchedVid?.thumbnailUrl ||
                n.thumbnailUrl,
              channelAvatar: matchedVid?.channelAvatar || n.channelAvatar,
            };
          })}
        onMarkAllRead={() => {
          const next = safeArray(notifications).map((n) => ({ ...n, read: true }));
          setNotifications(next);
          saveNotifications(next);
        }}
        onSelectNotification={(n) => {
          const next = safeArray(notifications).map((item) => (item.id === n.id ? { ...item, read: true } : item));
          setNotifications(next);
          saveNotifications(next);
          setNotifOpen(false);
          if (n.videoId) {
            const target = [...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)].find(
              (v) => v.id === n.videoId
            );
            const canOpenTarget =
              target &&
              (isPubliclyVisible(target) ||
                Boolean(
                  user &&
                    (target.channelId === user.id ||
                      (target.channelHandle || '').toLowerCase() === (user.handle || '').toLowerCase() ||
                      (target.ownerEmail && user.email && target.ownerEmail.toLowerCase() === user.email.toLowerCase()))
                ));
            if (target && canOpenTarget) {
              if (target.isShort || target.type === 'short') {
                if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
                setChannelViewTarget(null);
                setInitialVibeId(target.id);
                setActiveTab('vibes');
              } else {
                openVideoWatch(target);
              }
            }
          }
        }}
        onClose={() => setNotifOpen(false)}
      />

      <ChannelCardModal
        open={Boolean(channelPassTarget)}
        channel={channelPassTarget}
        onClose={() => setChannelPassTarget(null)}
      />

      {homeShareVideo && (
        <ShareSheetModal
          open={Boolean(homeShareVideo)}
          heading={homeShareVideo.isShort ? 'Share Vibe' : 'Share Video'}
          title={homeShareVideo.title}
          shareUrl={
            typeof window !== 'undefined'
              ? `${window.location.origin}/?v=${encodeURIComponent(homeShareVideo.id)}`
              : `https://playvibe.app/?v=${encodeURIComponent(homeShareVideo.id)}`
          }
          shareText={`Watch "${homeShareVideo.title}" by ${homeShareVideo.channelName} on PlayVibe:`}
          channelTarget={{
            name: homeShareVideo.channelName,
            handle: homeShareVideo.channelHandle,
            avatar: homeShareVideo.channelAvatar,
            verified: Boolean(homeShareVideo.channelVerified),
            followers:
              creatorsList.find((c) => c.id === homeShareVideo.channelId)?.followers ?? 0,
          }}
          qrTarget={{
            kind: homeShareVideo.isShort ? 'short' : 'video',
            title: homeShareVideo.title,
            metaLabel: homeShareVideo.durationLabel || 'HD Video',
            channelName: homeShareVideo.channelName,
            handle: homeShareVideo.channelHandle,
            imageUrl:
              hydratedUrls[homeShareVideo.id]?.thumbUrl || homeShareVideo.thumbnailUrl,
            avatarUrl: homeShareVideo.channelAvatar,
            verified: homeShareVideo.channelVerified,
            shareUrl:
              typeof window !== 'undefined'
                ? `${window.location.origin}/?v=${encodeURIComponent(homeShareVideo.id)}`
                : `https://playvibe.app/?v=${encodeURIComponent(homeShareVideo.id)}`,
          }}
          onOpenQRCard={(target) => {
            setHomeShareVideo(null);
            setChannelPassTarget(target);
          }}
          onClose={() => setHomeShareVideo(null)}
          onToast={showAppToast}
        />
      )}

      <ChannelEditModal
        open={channelEditOpen}
        user={user}
        existingHandles={existingHandles}
        onSave={handleSaveEditedUser}
        onOpenChannelQR={() => openChannelPass()}
        onClose={() => setChannelEditOpen(false)}
      />

      <PolicyModal
        policy={policyModal}
        onSelectTab={(tab) => setPolicyModal(tab)}
        onSubmitCopyrightReport={() => {
          showAppToast('Copyright / Content Report submitted 🚩');
        }}
        onClose={() => setPolicyModal(null)}
      />

      <OwnerAdModal
        open={ownerAdOpen}
        isOwnerVerified={isOwnerVerified}
        allowPinUnlock={canAccessOwnerPanel}
        ownerAds={ownerAds}
        liveStudioUrl={liveStudioUrl}
        allVideos={[...safeArray(allVideosAllVis), ...safeArray(allVibesAllVis)]}
        creators={creatorsList}
        moderation={ownerModeration}
        cloudSyncCount={cloudVideos.length}
        onSyncCloudNow={syncCloudVideos}
        onSaveAds={(next) => {
          saveOwnerAds(next);
          setOwnerAds(next);
        }}
        onSaveLiveStudioUrl={(url) => {
          saveVibeTubeStudioUrl(url);
          setLiveStudioUrl(url);
        }}
        onUpdateModeration={(next) => {
          saveOwnerModeration(next);
          setOwnerModeration(next);
        }}
        onClose={() => setOwnerAdOpen(false)}
      />

      <PlayVibeStudioModal
        open={playVibeStudioOpen}
        ownerPin={ownerAds.pin || '1234'}
        liveStudioUrl={liveStudioUrl}
        canManageOwnerConfig={isOwnerVerified}
        onSaveLiveStudioUrl={(url) => {
          saveVibeTubeStudioUrl(url);
          setLiveStudioUrl(url);
        }}
        onClose={() => setPlayVibeStudioOpen(false)}
        onToast={showAppToast}
      />

      {editingVideoTarget && (
        <div className="fixed inset-0 z-[9995] bg-[#FFFFFF] dark:bg-[#0D1021]">
          <CreatorEditor
            mode="edit"
            isShort={Boolean(editingVideoTarget.isShort)}
            initialVideo={editingVideoTarget}
            user={user}
            allowMediaSelection={false}
            backLabel="Cancel"
            tr={tr}
            onBack={() => setEditingVideoTarget(null)}
            onClose={() => setEditingVideoTarget(null)}
            onAuthSuccess={(session) => {
              setGoogleAuthError(null);
              saveUser(session);
              setUser(session);
              setSavedAccounts((prev) => {
                const list = safeArray(prev).filter(
                  (a) =>
                    a.id !== session.id &&
                    !(session.email && a.email && a.email.toLowerCase() === session.email.toLowerCase())
                );
                const next = [session, ...list].slice(0, 8);
                saveSavedAccounts(next);
                return next;
              });
              reloadScopedUserState(session.id);
            }}
            onToast={showAppToast}
            onComplete={handleSaveEditedVideo}
          />
        </div>
      )}
    </div>
  );
}
