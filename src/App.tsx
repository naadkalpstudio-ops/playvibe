import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { makeChannelAvatar, PLAYVIBE_COMPANY_LOGO_SVG } from './components/BrandLogo';
import { ChannelCardModal, ChannelPassTarget } from './components/ChannelCardModal';
import { ChannelEditModal } from './components/ChannelEditModal';
import { ChannelProfileView } from './components/ChannelProfileView';
import { HomeFeed } from './components/HomeFeed';
import { LiveBroadcastModal } from './components/LiveBroadcastModal';
import { MenuDrawer } from './components/MenuDrawer';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OwnerAdModal } from './components/OwnerAdModal';
import { PlayVibeStudioModal } from './components/PlayVibeStudioModal';
import { PolicyModal, PolicyType } from './components/PolicyModal';
import { SavePlaylistModal } from './components/SavePlaylistModal';
import { SettingsView } from './components/SettingsView';
import { ShareSheetModal } from './components/ShareSheetModal';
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
import { getTranslation } from './data/i18n';
import {
  CREATOR_CHANNELS,
  DEFAULT_COMPANY_ACCOUNT,
  SEED_COMMENTS,
  SEED_NOTIFICATIONS,
  SEED_VIBES,
  SEED_VIDEOS,
} from './data/seed';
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
  PlaylistItem,
  ReactionsState,
  UserSession,
  VibePostItem,
  VibePostReply,
  VideoItem,
} from './types';
import {
  applyTheme,
  cacheVideoOffline,
  clearAppCache,
  deleteMediaBlob,
  getMediaBlob,
  getOfflineVideoBlobUrl,
  getTheme,
  loadCommentsMap,
  loadLiveMetrics,
  loadNotifications,
  loadOfflineDownloads,
  loadOwnerAds,
  loadOwnerModeration,
  loadPlaylists,
  loadReactions,
  loadSavedAccounts,
  loadSettings,
  loadUser,
  loadUserVideos,
  loadVibePosts,
  loadVibeTubeStudioUrl,
  OwnerModerationState,
  removeOfflineDownload,
  saveCommentsMap,
  saveLiveMetrics,
  saveMediaBlob,
  saveNotifications,
  saveOwnerAds,
  saveOwnerModeration,
  savePlaylists,
  saveReactions,
  saveSavedAccounts,
  saveSettings,
  saveUser,
  saveUserVideos,
  saveVibePosts,
  saveVibeTubeStudioUrl,
  wasExplicitlySignedOut,
} from './utils/db';

function isPubliclyVisible(v: VideoItem): boolean {
  if (v.visibility === 'Private 🔒' || v.visibility === 'Unlisted 🔗') return false;
  if (v.visibility === 'Schedule ⏰' && v.scheduledAt) {
    const ms = Date.parse(v.scheduledAt);
    if (!Number.isNaN(ms) && ms > Date.now()) return false;
  }
  return true;
}

const LEGACY_DEMO_EMAILS = ['amhpbGlob21ldmxvZ3NAZ21haWwuY29t', 'YWFyYXYucGxheXZpYmVAZ21haWwuY29t'].map(
  (x) => atob(x)
);
const LEGACY_NAME_RE = new RegExp(`${atob('amhpbGk=')}|${atob('YWFyYXY=')}`, 'i');
const CUSTOM_THUMB_IDS_KEY = 'playvibe_custom_thumb_ids';

function loadCustomThumbIds(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_THUMB_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

const normalizeCompanyAvatar = (acc: UserSession): UserSession =>
  acc.id === 'ch-playvibe-studio' && acc.avatar.includes('pvLogoGrad')
    ? { ...acc, avatar: DEFAULT_COMPANY_ACCOUNT.avatar }
    : acc;

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getTheme());
  const [user, setUser] = useState<UserSession | null>(() => {
    const u = loadUser();
    if (u && (LEGACY_DEMO_EMAILS.includes(u.email.toLowerCase()) || LEGACY_NAME_RE.test(`${u.name} ${u.handle}`))) {
      saveUser(DEFAULT_COMPANY_ACCOUNT);
      return DEFAULT_COMPANY_ACCOUNT;
    }
    if (!u && !wasExplicitlySignedOut()) {
      saveUser(DEFAULT_COMPANY_ACCOUNT);
      return DEFAULT_COMPANY_ACCOUNT;
    }
    if (u) {
      const normalized = normalizeCompanyAvatar(u);
      if (normalized !== u) saveUser(normalized);
      return normalized;
    }
    return u;
  });
  const [savedAccounts, setSavedAccounts] = useState<UserSession[]>(() => {
    const raw = loadSavedAccounts([DEFAULT_COMPANY_ACCOUNT]);
    const cleaned = raw
      .filter(
        (a) =>
          !LEGACY_DEMO_EMAILS.includes(a.email.toLowerCase()) &&
          !LEGACY_NAME_RE.test(`${a.name} ${a.handle}`)
      )
      .map(normalizeCompanyAvatar);
    const hasCompany = cleaned.some(
      (a) => a.email.toLowerCase() === DEFAULT_COMPANY_ACCOUNT.email.toLowerCase()
    );
    const merged = hasCompany ? cleaned : [DEFAULT_COMPANY_ACCOUNT, ...cleaned];
    if (merged.length !== raw.length || merged.some((a, idx) => a !== raw[idx])) {
      saveSavedAccounts(merged);
    }
    return merged;
  });
  const [userVideos, setUserVideos] = useState<VideoItem[]>(() => {
    const raw = loadUserVideos();
    const cleaned = raw.filter(
      (v) => !LEGACY_NAME_RE.test(`${v.channelName} ${v.channelHandle} ${v.title} ${v.ownerEmail || ''}`)
    );
    if (cleaned.length !== raw.length) saveUserVideos(cleaned);
    return cleaned;
  });
  const [customThumbIds, setCustomThumbIds] = useState<string[]>(() => loadCustomThumbIds());
  const [hydratedUrls, setHydratedUrls] = useState<
    Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }>
  >({});
  const [offlineDownloads, setOfflineDownloads] = useState<VideoItem[]>(() =>
    loadOfflineDownloads(loadUser()?.id)
  );
  const [vibePosts, setVibePosts] = useState<VibePostItem[]>(() => loadVibePosts());
  const [hydratedPostImages, setHydratedPostImages] = useState<Record<string, string>>({});

  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>(() => {
    const loaded = loadCommentsMap(SEED_COMMENTS);
    const cleaned: Record<string, CommentItem[]> = {};
    let changed = false;
    for (const [vid, list] of Object.entries(loaded)) {
      if (LEGACY_NAME_RE.test(vid)) {
        changed = true;
        continue;
      }
      const filtered = list.filter((c) => !LEGACY_NAME_RE.test(`${c.authorName} ${c.authorHandle} ${c.text}`));
      if (filtered.length !== list.length) changed = true;
      cleaned[vid] = filtered;
    }
    if (changed) saveCommentsMap(cleaned);
    return cleaned;
  });
  const [reactions, setReactions] = useState<ReactionsState>(() => loadReactions());
  const [playlists, setPlaylists] = useState<PlaylistItem[]>(() => loadPlaylists());
  const [ownerAds, setOwnerAds] = useState<OwnerAdSettings>(() => loadOwnerAds());
  const [ownerModeration, setOwnerModeration] = useState<OwnerModerationState>(() => loadOwnerModeration());
  const [liveMetrics, setLiveMetrics] = useState<LiveMetricsState>(() => loadLiveMetrics());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadNotifications(SEED_NOTIFICATIONS)
  );

  // Navigation & Active Views
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [youSection, setYouSection] = useState<YouSection>('menu');
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [watchTarget, setWatchTarget] = useState<{
    video: VideoItem;
    startAtSec?: number;
    openComments?: boolean;
  } | null>(null);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [initialVibeId, setInitialVibeId] = useState<string | null>(null);
  const [channelViewTarget, setChannelViewTarget] = useState<{ channelId: string; handle: string } | null>(null);

  // Modals & Drawers
  const [signInModal, setSignInModal] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [uploadState, setUploadState] = useState<{
    open: boolean;
    mode: CreateStudioMode;
    prefillAudio?: string;
    duetWith?: string;
  }>({ open: false, mode: 'short' });
  const [liveBroadcastOpen, setLiveBroadcastOpen] = useState(false);
  const [vibePostModalOpen, setVibePostModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSubPage, setActiveSubPage] = useState<'settings' | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<PolicyType | null>(null);
  const [ownerAdOpen, setOwnerAdOpen] = useState(false);
  const [channelEditOpen, setChannelEditOpen] = useState(false);
  const [trendingOpen, setTrendingOpen] = useState(false);
  const [channelPassTarget, setChannelPassTarget] = useState<ChannelPassTarget | null>(null);
  const [playlistPickerVideoId, setPlaylistPickerVideoId] = useState<string | null>(null);
  const [shareVideoTarget, setShareVideoTarget] = useState<VideoItem | null>(null);
  const [shareAppOpen, setShareAppOpen] = useState(false);
  const [playVibeStudioOpen, setPlayVibeStudioOpen] = useState(false);
  const [liveStudioUrl, setLiveStudioUrl] = useState<string>(() => loadVibeTubeStudioUrl());
  const [appToast, setAppToast] = useState('');
  const [isWatchFullscreen, setIsWatchFullscreen] = useState(false);
  const isOnline = useOnlineStatus();

  const showAppToast = (msg: string) => {
    setAppToast(msg);
    window.setTimeout(() => setAppToast(''), 2300);
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Deep-link URL support (?v=<videoId> or ?c=<handle>)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const vParam = params.get('v');
      const cParam = params.get('c');
      const pool = [...loadUserVideos(), ...SEED_VIDEOS, ...SEED_VIBES];
      if (vParam) {
        const target = pool.find((item) => item.id === vParam);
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
        const ch = Object.values(CREATOR_CHANNELS).find(
          (c) => c.handle.toLowerCase() === cleanHandle
        );
        if (ch) {
          setChannelViewTarget({ channelId: ch.id, handle: ch.handle });
          return;
        }
        const vidCh = pool.find((item) => item.channelHandle.toLowerCase() === cleanHandle);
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
      let changed = false;
      const updated = userVideos.map((v) => {
        if (v.visibility === 'Schedule ⏰' && v.scheduledAt) {
          const schedMs = Date.parse(v.scheduledAt);
          if (!Number.isNaN(schedMs) && now >= schedMs) {
            changed = true;
            return { ...v, visibility: 'Public 🌐' as const, publishedAt: 'Just now' };
          }
        }
        return v;
      });
      if (changed) {
        setUserVideos(updated);
        saveUserVideos(updated);
      }
    };
    checkSchedules();
    const timer = window.setInterval(checkSchedules, 15000);
    return () => window.clearInterval(timer);
  }, [userVideos]);

  // Hydrate IndexedDB blobs across reloads (videos, custom thumbnails, & local sound tracks)
  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const updates: Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }> = {};
      for (const item of userVideos) {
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
      }
      for (const tid of customThumbIds) {
        if (!updates[tid]?.thumbUrl) {
          const tBlob = await getMediaBlob(`thumb_${tid}`);
          if (tBlob) updates[tid] = { ...(updates[tid] || {}), thumbUrl: URL.createObjectURL(tBlob) };
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedUrls((prev) => ({ ...prev, ...updates }));
      }
    };
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [userVideos.length, customThumbIds.length]);

  const resolvedUserVideos = useMemo(
    () =>
      userVideos.map((v) => {
        const rawUrl = hydratedUrls[v.id]?.videoUrl || v.videoUrl;
        const safeUrl = rawUrl.includes('commondatastorage.googleapis.com/gtv-videos-bucket/sample/')
          ? 'https://media.w3.org/2010/05/sintel/trailer.mp4'
          : rawUrl;
        return {
          ...v,
          type: v.type || (v.isShort ? 'short' : 'long'),
          isShort: v.type ? v.type === 'short' : Boolean(v.isShort),
          videoUrl: safeUrl,
          thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
          shortSoundUrl: hydratedUrls[v.id]?.soundUrl || v.shortSoundUrl,
        };
      }),
    [userVideos, hydratedUrls]
  );

  // Hydrate Vibe Post photo blobs from IndexedDB across reloads
  useEffect(() => {
    let cancelled = false;
    const hydratePostImages = async () => {
      const updates: Record<string, string> = {};
      for (const post of vibePosts) {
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
  }, [vibePosts.length]);

  const resolvedVibePosts = useMemo(
    () =>
      vibePosts.map((p) => ({
        ...p,
        imageUrl: hydratedPostImages[p.id] || p.imageUrl,
      })),
    [vibePosts, hydratedPostImages]
  );

  // Hydrate offline downloaded video blobs per signed-in user
  useEffect(() => {
    let cancelled = false;
    const items = loadOfflineDownloads(user?.id);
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

  // Merge user uploads + seed videos with strict type separation ('long' vs 'short')
  const allVideosAllVis = useMemo(() => {
    const raw = [
      ...resolvedUserVideos.filter((v) => v.type === 'long' && !v.isShort),
      ...SEED_VIDEOS.filter((v) => v.type === 'long' && !v.isShort),
    ];
    return raw
      .filter((v) => !ownerModeration.removedVideoIds.includes(v.id))
      .map((v) => ({
        ...v,
        type: 'long' as const,
        isShort: false,
        views: v.views + (liveMetrics.viewIncrements[v.id] || 0),
        videoUrl: hydratedUrls[v.id]?.videoUrl || v.videoUrl,
        thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
        isFeatured: ownerModeration.featuredVideoIds.includes(v.id),
        channelVerified: ownerModeration.verifiedChannelIds.includes(v.channelId) || v.channelVerified,
      }))
      .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
  }, [resolvedUserVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const allVibesAllVis = useMemo(() => {
    const raw = [
      ...resolvedUserVideos.filter((v) => v.type === 'short' && v.isShort),
      ...SEED_VIBES.filter((v) => v.type === 'short' && v.isShort),
    ];
    return raw
      .filter((v) => !ownerModeration.removedVideoIds.includes(v.id))
      .map((v) => ({
        ...v,
        type: 'short' as const,
        isShort: true,
        views: v.views + (liveMetrics.viewIncrements[v.id] || 0),
        videoUrl: hydratedUrls[v.id]?.videoUrl || v.videoUrl,
        thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl,
        channelVerified: ownerModeration.verifiedChannelIds.includes(v.channelId) || v.channelVerified,
      }));
  }, [resolvedUserVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const publicVideos = useMemo(() => allVideosAllVis.filter(isPubliclyVisible), [allVideosAllVis]);
  const publicVibes = useMemo(() => allVibesAllVis.filter(isPubliclyVisible), [allVibesAllVis]);

  const creatorsList = useMemo<CreatorChannel[]>(() => {
    const base = Object.values(CREATOR_CHANNELS).map((ch) => {
      // Sync live updates if user is signed in as this channel
      if (user && (user.id === ch.id || user.handle.toLowerCase() === ch.handle.toLowerCase())) {
        return {
          ...ch,
          name: user.name,
          handle: user.handle,
          avatar: user.avatar,
          bannerUrl: user.bannerUrl || ch.bannerUrl,
          bio: user.channelBio || ch.bio,
          links: user.channelLinks || ch.links,
          followers: ch.followers + (liveMetrics.viberDeltas[ch.id] || 0),
          verified: ownerModeration.verifiedChannelIds.includes(ch.id) || user.verified,
        };
      }
      return {
        ...ch,
        followers: ch.followers + (liveMetrics.viberDeltas[ch.id] || 0),
        verified: ownerModeration.verifiedChannelIds.includes(ch.id) || ch.verified,
      };
    });

    if (
      user &&
      !base.some(
        (c) => c.id === user.id || c.handle.toLowerCase() === user.handle.toLowerCase()
      )
    ) {
      base.unshift({
        id: user.id,
        name: user.name,
        handle: user.handle,
        avatar: user.avatar,
        bannerUrl: user.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg',
        bio: user.channelBio || 'Creating on PlayVibe.',
        links: user.channelLinks || [],
        verified: ownerModeration.verifiedChannelIds.includes(user.id) || user.verified,
        followers: (user.vibeCount || 0) + (liveMetrics.viberDeltas[user.id] || 0),
      });
    }
    return base;
  }, [user, ownerModeration.verifiedChannelIds, liveMetrics.viberDeltas]);

  const resolvedChannelProfile = useMemo<CreatorChannel | null>(() => {
    if (!channelViewTarget) return null;
    const found = creatorsList.find(
      (c) =>
        c.id === channelViewTarget.channelId ||
        c.handle.toLowerCase() === channelViewTarget.handle.toLowerCase()
    );
    if (found) return found;
    const vidMatch = [...allVideosAllVis, ...allVibesAllVis].find(
      (v) =>
        v.channelId === channelViewTarget.channelId ||
        v.channelHandle.toLowerCase() === channelViewTarget.handle.toLowerCase()
    );
    return {
      id: channelViewTarget.channelId,
      name: vidMatch?.channelName || channelViewTarget.handle,
      handle: channelViewTarget.handle,
      avatar: vidMatch?.channelAvatar || makeChannelAvatar(channelViewTarget.handle, '#00D2FF', '#8B5CF6'),
      bannerUrl: '/src/assets/images/thumb_cinema_film_1795574920551.jpg',
      bio: `Official PlayVibe channel for @${channelViewTarget.handle}.`,
      links: [],
      verified: Boolean(vidMatch?.channelVerified),
      followers: 250000,
    };
  }, [channelViewTarget, creatorsList, allVideosAllVis, allVibesAllVis]);

  const tr = useMemo(() => getTranslation(settings.language), [settings.language]);

  const requireSignIn = (reason: string): boolean => {
    if (user) return true;
    setSignInModal({ open: true, reason });
    return false;
  };

  const updateReactions = (updater: (prev: ReactionsState) => ReactionsState) => {
    setReactions((prev) => {
      const next = updater(prev);
      saveReactions(next);
      return next;
    });
  };

  const handleToggleLike = (videoId: string) => {
    updateReactions((prev) => {
      const liked = prev.likedIds.includes(videoId);
      return {
        ...prev,
        likedIds: liked ? prev.likedIds.filter((id) => id !== videoId) : [...prev.likedIds, videoId],
        dislikedIds: prev.dislikedIds.filter((id) => id !== videoId),
      };
    });
  };

  const handleToggleDislike = (videoId: string) => {
    updateReactions((prev) => {
      const disliked = prev.dislikedIds.includes(videoId);
      return {
        ...prev,
        dislikedIds: disliked ? prev.dislikedIds.filter((id) => id !== videoId) : [...prev.dislikedIds, videoId],
        likedIds: prev.likedIds.filter((id) => id !== videoId),
      };
    });
  };

  const handleToggleFire = (videoId: string) => {
    updateReactions((prev) => {
      const fired = prev.firedIds.includes(videoId);
      return {
        ...prev,
        firedIds: fired ? prev.firedIds.filter((id) => id !== videoId) : [...prev.firedIds, videoId],
      };
    });
  };

  const handleToggleVibe = (channelId: string) => {
    updateReactions((prev) => {
      const active = prev.vibingChannels.includes(channelId);
      return {
        ...prev,
        vibingChannels: active
          ? prev.vibingChannels.filter((id) => id !== channelId)
          : [...prev.vibingChannels, channelId],
      };
    });
  };

  const handleChangeAlert = (channelId: string, level: AlertLevel) => {
    updateReactions((prev) => ({
      ...prev,
      alertPrefs: { ...prev.alertPrefs, [channelId]: level },
    }));
  };

  const handleToggleDownload = (videoId: string) => {
    const exists = reactions.downloadedIds.includes(videoId);
    if (exists) {
      handleRemoveOfflineDownload(videoId);
      return;
    }
    const target = [...allVideosAllVis, ...allVibesAllVis].find((v) => v.id === videoId);
    if (target) {
      void handleDownloadVideo(target, () => {});
    } else {
      updateReactions((prev) => ({
        ...prev,
        downloadedIds: [...prev.downloadedIds, videoId],
      }));
    }
  };

  const handleDownloadVideo = async (
    video: VideoItem,
    onProgress: (pct: number) => void
  ): Promise<void> => {
    const updated = await cacheVideoOffline(user?.id, video, onProgress);
    setOfflineDownloads(updated);
    const blobUrl = await getOfflineVideoBlobUrl(user?.id, video.id);
    if (blobUrl) {
      setHydratedUrls((prev) => ({
        ...prev,
        [video.id]: { ...(prev[video.id] || {}), videoUrl: blobUrl },
      }));
    }
    updateReactions((prev) => ({
      ...prev,
      downloadedIds: prev.downloadedIds.includes(video.id)
        ? prev.downloadedIds
        : [...prev.downloadedIds, video.id],
    }));
  };

  const handleRemoveOfflineDownload = async (videoId: string) => {
    const updated = await removeOfflineDownload(user?.id, videoId);
    setOfflineDownloads(updated);
    updateReactions((prev) => ({
      ...prev,
      downloadedIds: prev.downloadedIds.filter((id) => id !== videoId),
    }));
  };

  const handleSaveProgress = (videoId: string, progressSec: number, durationSec: number) => {
    if (settings.incognitoMode) return;
    updateReactions((prev) => {
      const filtered = prev.watchHistory.filter((h) => h.videoId !== videoId);
      return {
        ...prev,
        watchHistory: [{ videoId, progressSec, durationSec, updatedAt: Date.now() }, ...filtered].slice(0, 30),
      };
    });
  };

  const handleRemoveHistoryItem = (videoId: string) => {
    updateReactions((prev) => ({
      ...prev,
      watchHistory: prev.watchHistory.filter((h) => h.videoId !== videoId),
    }));
  };

  const handleClearHistory = () => {
    updateReactions((prev) => ({
      ...prev,
      watchHistory: [],
    }));
    showAppToast('Watch history cleared 🕒');
  };

  const handleAddComment = (videoId: string, text: string) => {
    if (!user) return;
    const newComment: CommentItem = {
      id: `c-${Date.now()}`,
      videoId,
      authorName: user.name,
      authorHandle: user.handle,
      authorAvatar: user.avatar,
      text,
      createdAt: 'Just now',
      likes: 0,
      replies: [],
    };
    setCommentsMap((prev) => {
      const next = { ...prev, [videoId]: [newComment, ...(prev[videoId] || [])] };
      saveCommentsMap(next);
      return next;
    });
  };

  const handleRecordView = useCallback((videoId: string) => {
    setLiveMetrics((prev) => {
      const next: LiveMetricsState = {
        ...prev,
        viewIncrements: {
          ...prev.viewIncrements,
          [videoId]: (prev.viewIncrements[videoId] || 0) + 1,
        },
      };
      saveLiveMetrics(next);
      return next;
    });
    if (!settings.incognitoMode) {
      updateReactions((prev) => {
        const existing = prev.watchHistory.find((h) => h.videoId === videoId);
        const filtered = prev.watchHistory.filter((h) => h.videoId !== videoId);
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
  }, [settings.incognitoMode]);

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
      saveLiveMetrics(next);
      return next;
    });
  }, []);

  const handleLikeComment = (videoId: string, commentId: string) => {
    setCommentsMap((prev) => {
      const list = (prev[videoId] || []).map((c) =>
        c.id === commentId
          ? { ...c, likedByMe: !c.likedByMe, likes: c.likedByMe ? Math.max(0, c.likes - 1) : c.likes + 1 }
          : c
      );
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
  };

  const handleReplyComment = (videoId: string, commentId: string, text: string) => {
    if (!user) return;
    setCommentsMap((prev) => {
      const list = (prev[videoId] || []).map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: [
                ...c.replies,
                {
                  id: `r-${Date.now()}`,
                  authorName: user.name,
                  authorHandle: user.handle,
                  authorAvatar: user.avatar,
                  text,
                  createdAt: 'Just now',
                  likes: 0,
                },
              ],
            }
          : c
      );
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
  };

  const handleToggleHeartComment = (videoId: string, commentId: string) => {
    setCommentsMap((prev) => {
      const list = (prev[videoId] || []).map((c) =>
        c.id === commentId ? { ...c, creatorHeart: !c.creatorHeart } : c
      );
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
  };

  const handleTogglePinComment = (videoId: string, commentId: string) => {
    setCommentsMap((prev) => {
      const list = (prev[videoId] || []).map((c) =>
        c.id === commentId ? { ...c, pinned: !c.pinned } : c
      );
      const next = { ...prev, [videoId]: list };
      saveCommentsMap(next);
      return next;
    });
  };

  const handleToggleSaveToPlaylist = (playlistId: string, videoId: string) => {
    setPlaylists((prev) => {
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.videoIds.includes(videoId);
        return {
          ...pl,
          videoIds: exists ? pl.videoIds.filter((id) => id !== videoId) : [...pl.videoIds, videoId],
        };
      });
      savePlaylists(next);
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
        ...prev,
      ];
      savePlaylists(next);
      return next;
    });
  };

  const handlePublishVideo = (newItem: VideoItem) => {
    setUserVideos((prev) => {
      const next = [newItem, ...prev];
      saveUserVideos(next);
      return next;
    });

    // Real-time notification bell trigger for Public uploads
    const bellPref = reactions.alertPrefs[newItem.channelId] || 'All Alerts';
    if ((!newItem.visibility || newItem.visibility === 'Public 🌐') && bellPref !== 'Off') {
      const notif: NotificationItem = {
        id: `n-pub-${Date.now()}`,
        title: `${newItem.channelName} uploaded a new ${newItem.isShort ? 'Short Vibe 🔥' : newItem.isFullMovie ? 'Full Movie 🍿' : 'Video 🎬'}`,
        body: newItem.title,
        channelName: newItem.channelName,
        videoId: newItem.id,
        createdAt: 'Just now',
        read: false,
      };
      setNotifications((prev) => {
        const next = [notif, ...prev].slice(0, 30);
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

  const handlePublishLiveVideo = (newItem: VideoItem) => {
    setUserVideos((prev) => {
      const next = [newItem, ...prev];
      saveUserVideos(next);
      return next;
    });

    const bellPref = reactions.alertPrefs[newItem.channelId] || 'All Alerts';
    if (bellPref !== 'Off') {
      const notif: NotificationItem = {
        id: `n-live-${Date.now()}`,
        title: `${newItem.channelName} posted a Live Replay 🔴`,
        body: newItem.title,
        channelName: newItem.channelName,
        videoId: newItem.id,
        createdAt: 'Just now',
        read: false,
      };
      setNotifications((prev) => {
        const next = [notif, ...prev].slice(0, 30);
        saveNotifications(next);
        return next;
      });
    }

    setLiveBroadcastOpen(false);
    setUploadState({ open: false, mode: 'short' });
    setChannelViewTarget(null);
    if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
    setActiveTab('vibing');
  };

  const handleUpdateThumbnail = async (videoId: string, file: File) => {
    await saveMediaBlob(`thumb_${videoId}`, file);
    const objUrl = URL.createObjectURL(file);
    setHydratedUrls((prev) => ({
      ...prev,
      [videoId]: { ...(prev[videoId] || {}), thumbUrl: objUrl },
    }));
    setCustomThumbIds((prev) => {
      const next = prev.includes(videoId) ? prev : [...prev, videoId];
      try {
        localStorage.setItem(CUSTOM_THUMB_IDS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setUserVideos((prev) => {
      if (!prev.some((v) => v.id === videoId)) return prev;
      const next = prev.map((v) =>
        v.id === videoId ? { ...v, hasLocalThumbBlob: true, thumbnailUrl: objUrl } : v
      );
      saveUserVideos(next);
      return next;
    });
    setWatchTarget((prev) =>
      prev && prev.video.id === videoId
        ? { ...prev, video: { ...prev.video, thumbnailUrl: objUrl, hasLocalThumbBlob: true } }
        : prev
    );
  };

  const handleDeleteUserVideo = async (videoId: string) => {
    await deleteMediaBlob(`video_${videoId}`);
    await deleteMediaBlob(`thumb_${videoId}`);
    await deleteMediaBlob(`sound_${videoId}`);
    setUserVideos((prev) => {
      const next = prev.filter((v) => v.id !== videoId);
      saveUserVideos(next);
      return next;
    });
  };

  const handlePublishVibePost = (newPost: VibePostItem) => {
    if (newPost.hasLocalImageBlob && newPost.imageUrl) {
      setHydratedPostImages((prev) => ({ ...prev, [newPost.id]: newPost.imageUrl! }));
    }
    setVibePosts((prev) => {
      const next = [newPost, ...prev];
      saveVibePosts(next);
      return next;
    });
    setVibePostModalOpen(false);
    setUploadState({ open: false, mode: 'short' });
    setChannelViewTarget(null);
    if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
    setActiveTab('home');
    setSelectedCategory('All');
    showAppToast('Vibe Post published ✨');
  };

  const handleToggleVibePostFire = (postId: string) => {
    if (!requireSignIn('react to Vibe Posts')) return;
    const alreadyVibed = (reactions.vibedPostIds || []).includes(postId);
    updateReactions((prev) => {
      const current = prev.vibedPostIds || [];
      return {
        ...prev,
        vibedPostIds: alreadyVibed
          ? current.filter((id) => id !== postId)
          : [...current, postId],
      };
    });
    setVibePosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId
          ? { ...p, vibesCount: alreadyVibed ? Math.max(0, p.vibesCount - 1) : p.vibesCount + 1 }
          : p
      );
      saveVibePosts(next);
      return next;
    });
  };

  const handleToggleVibePostCheer = (postId: string) => {
    if (!requireSignIn('cheer Vibe Posts')) return;
    const alreadyCheered = (reactions.cheeredPostIds || []).includes(postId);
    updateReactions((prev) => {
      const current = prev.cheeredPostIds || [];
      return {
        ...prev,
        cheeredPostIds: alreadyCheered
          ? current.filter((id) => id !== postId)
          : [...current, postId],
      };
    });
    setVibePosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId
          ? { ...p, cheersCount: alreadyCheered ? Math.max(0, p.cheersCount - 1) : p.cheersCount + 1 }
          : p
      );
      saveVibePosts(next);
      return next;
    });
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
    setVibePosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId ? { ...p, replies: [...p.replies, reply] } : p
      );
      saveVibePosts(next);
      return next;
    });
  };

  const handleShareVibePost = async (post: VibePostItem) => {
    const shareUrl = post.linkUrl || window.location.href;
    const shareText = post.text || post.linkTitle || `Check out @${post.channelHandle}'s Vibe Post on PlayVibe`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${post.channelName} · Vibe Post ✨`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // fallback to clipboard
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`.trim());
    } catch {
      // ignore clipboard errors
    }
    showAppToast('Vibe Post link copied 📲');
  };

  const handleDeleteVibePost = async (postId: string) => {
    await deleteMediaBlob(`vibepost_${postId}`);
    setVibePosts((prev) => {
      const next = prev.filter((p) => p.id !== postId);
      saveVibePosts(next);
      return next;
    });
    showAppToast('Vibe Post deleted');
  };

  const openVideoWatch = (video: VideoItem, startAtSec?: number, openComments = false) => {
    setActiveSubPage(null);
    setChannelViewTarget(null);
    handleSaveProgress(video.id, startAtSec || 0, video.durationSec || 18);
    if (video.type === 'short' || video.isShort) {
      setWatchTarget(null);
      setIsMiniPlayer(false);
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
    setWatchTarget({ video, startAtSec, openComments });
    setIsMiniPlayer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      setChannelPassTarget({
        name: 'PlayVibe Studio',
        handle: 'playvibestudio',
        avatar: PLAYVIBE_COMPANY_LOGO_SVG,
        verified: true,
        followers: 482000,
      });
    }
  };

  const handleSelectAccount = (acc: UserSession) => {
    saveUser(acc);
    setUser(acc);
  };

  const handleAddAccount = (newAcc: UserSession) => {
    setSavedAccounts((prev) => {
      const next = [newAcc, ...prev.filter((a) => a.email !== newAcc.email)];
      saveSavedAccounts(next);
      return next;
    });
    saveUser(newAcc);
    setUser(newAcc);
  };

  const handleSaveEditedUser = (updated: UserSession) => {
    saveUser(updated);
    setUser(updated);
    setSavedAccounts((prev) => {
      const next = prev.map((a) => (a.id === updated.id ? updated : a));
      saveSavedAccounts(next);
      return next;
    });
  };

  const existingHandles = useMemo(() => {
    const set = new Set<string>();
    Object.values(CREATOR_CHANNELS).forEach((c) => set.add(c.handle.toLowerCase()));
    savedAccounts.forEach((a) => set.add(a.handle.toLowerCase()));
    allVideosAllVis.forEach((v) => set.add(v.channelHandle.toLowerCase()));
    allVibesAllVis.forEach((v) => set.add(v.channelHandle.toLowerCase()));
    return Array.from(set);
  }, [savedAccounts, allVideosAllVis, allVibesAllVis]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const resolvedWatchVideo = watchTarget
    ? allVideosAllVis.find((v) => v.id === watchTarget.video.id) || watchTarget.video
    : null;
  const showFullWatch = Boolean(resolvedWatchVideo && !isMiniPlayer);
  const showChannelView = Boolean(resolvedChannelProfile && !showFullWatch && activeTab !== 'vibes');

  useEffect(() => {
    const lockScroll = Boolean(showFullWatch && isWatchFullscreen);
    document.body.style.overflow = lockScroll ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showFullWatch, isWatchFullscreen]);

  const openPlayVibeStudioLauncher = () => {
    const cleanUrl = liveStudioUrl.trim();
    if (cleanUrl && /^https?:\/\/\S+/i.test(cleanUrl)) {
      const link = document.createElement('a');
      link.href = cleanUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showAppToast('Opening PlayVibe Studio 🚀');
    } else {
      setPlayVibeStudioOpen(true);
    }
  };

  const watchChannelFollowers = useMemo(() => {
    if (!resolvedWatchVideo) return undefined;
    const ch = creatorsList.find(
      (c) =>
        c.id === resolvedWatchVideo.channelId ||
        c.handle.toLowerCase() === resolvedWatchVideo.channelHandle.toLowerCase()
    );
    return ch?.followers;
  }, [resolvedWatchVideo, creatorsList]);

  const canGoBack =
    (activeTab === 'you' && youSection !== 'menu') ||
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All';

  const handleGlobalBack = () => {
    if (activeTab === 'you' && youSection !== 'menu') {
      setYouSection('menu');
      return;
    }
    if (activeTab !== 'home') {
      setActiveTab('home');
      return;
    }
    if (searchQuery.trim()) {
      setSearchQuery('');
      return;
    }
    if (selectedCategory !== 'All') {
      setSelectedCategory('All');
    }
  };

  return (
    <div
      className={`min-h-screen bg-[#0D1021] dark:bg-[#0D1021] bg-slate-50 text-slate-900 dark:text-[#F8FAFC] ${
        settings.nightEyeCare ? 'eye-care-active' : ''
      }`}
    >
      {appToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[10000] px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/50 text-xs font-bold text-white shadow-xl">
          {appToast}
        </div>
      )}
      {/* Top Header (hidden during Vibes full-screen, Watch full-screen, and Channel page) */}
      {activeTab !== 'vibes' && !showFullWatch && !showChannelView && (
        <TopHeader
          user={user}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (activeTab !== 'home') setActiveTab('home');
          }}
          unreadNotifications={unreadCount}
          onOpenNotifications={() => setNotifOpen(true)}
          onOpenMenu={() => setMenuOpen(true)}
          onLogoClick={() => {
            if (watchTarget && !isMiniPlayer) setIsMiniPlayer(true);
            setChannelViewTarget(null);
            setActiveTab('home');
            setSelectedCategory('All');
            setSearchQuery('');
          }}
          onFiveTapLogo={() => setOwnerAdOpen(true)}
          searchPlaceholder={tr.searchPlaceholder}
          canGoBack={canGoBack}
          onBack={handleGlobalBack}
        />
      )}

      {/* Main Content */}
      <main>
        {/* Keep WatchView mounted seamlessly across Full Watch Mode and Mini-Player Mode so <video> NEVER pauses or reloads */}
        {resolvedWatchVideo && watchTarget && (
          <WatchView
            video={resolvedWatchVideo}
            startAtSec={watchTarget.startAtSec}
            initialCommentsOpen={watchTarget.openComments}
            isMiniMode={isMiniPlayer}
            onExpandFromMini={() => setIsMiniPlayer(false)}
            allVideos={publicVideos}
            user={user}
            reactions={reactions}
            comments={commentsMap[watchTarget.video.id] || []}
            playlists={playlists}
            ownerAds={ownerAds}
            seekIntervalSec={settings.seekIntervalSec || 10}
            defaultQuality={settings.defaultQuality || 'Auto'}
            defaultAutoplay={settings.autoplayNext ?? true}
            onChangeAutoplay={(val) => {
              const next = { ...settings, autoplayNext: val };
              setSettings(next);
              saveSettings(next);
            }}
            onChangeSeekInterval={(sec) => {
              const next = { ...settings, seekIntervalSec: sec };
              setSettings(next);
              saveSettings(next);
            }}
            onCloseToMini={(currentTimeSec) => {
              setWatchTarget((prev) => (prev ? { ...prev, startAtSec: currentTimeSec, openComments: false } : null));
              setIsMiniPlayer(true);
            }}
            onCloseWatch={() => {
              setWatchTarget(null);
              setIsMiniPlayer(false);
            }}
            onSelectVideo={(v) => openVideoWatch(v)}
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
              offlineDownloads.some((d) => d.id === resolvedWatchVideo.id) ||
              reactions.downloadedIds.includes(resolvedWatchVideo.id)
            }
            onToggleSaveToPlaylist={handleToggleSaveToPlaylist}
            onCreatePlaylist={handleCreatePlaylist}
            onReportVideo={(vid) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...prev.reportedIds, vid],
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
            onFullscreenChange={setIsWatchFullscreen}
            channelFollowers={watchChannelFollowers}
            onRecordView={handleRecordView}
            onWatchSecond={handleWatchSecond}
          />
        )}

        {!showFullWatch && (showChannelView && resolvedChannelProfile ? (
          <ChannelProfileView
            channel={resolvedChannelProfile}
            currentUser={user}
            allVideos={allVideosAllVis}
            allVibes={allVibesAllVis}
            playlists={playlists}
            reactions={reactions}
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
          />
        ) : activeTab === 'home' ? (
          <HomeFeed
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
            onOpenShare={(vid) => setShareVideoTarget(vid)}
            onToggleDownload={handleToggleDownload}
            onHideVideo={(vidId) => {
              updateReactions((prev) => ({
                ...prev,
                hiddenVideoIds: [...prev.hiddenVideoIds, vidId],
              }));
            }}
            onReportVideo={(vidId) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...prev.reportedIds, vidId],
              }));
            }}
            vibePosts={resolvedVibePosts}
            currentUserEmail={user?.email}
            onToggleVibePostFire={handleToggleVibePostFire}
            onToggleVibePostCheer={handleToggleVibePostCheer}
            onReplyVibePost={handleReplyVibePost}
            onShareVibePost={handleShareVibePost}
            onDeleteVibePost={handleDeleteVibePost}
            labels={{
              continueWatching: tr.continueWatching,
              vibesShelf: tr.vibesShelf,
            }}
          />
        ) : activeTab === 'vibes' ? (
          <VibesFeed
            vibes={publicVibes}
            initialVibeId={initialVibeId}
            user={user}
            reactions={reactions}
            commentsMap={commentsMap}
            autoScroll={settings.autoScrollVibes}
            downloadedIds={reactions.downloadedIds}
            onToggleAutoScroll={() => {
              const next = { ...settings, autoScrollVibes: !settings.autoScrollVibes };
              setSettings(next);
              saveSettings(next);
            }}
            onRequireSignIn={requireSignIn}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleVibe={handleToggleVibe}
            onAddComment={handleAddComment}
            onLikeComment={handleLikeComment}
            onReplyComment={handleReplyComment}
            onToggleHeartComment={handleToggleHeartComment}
            onTogglePinComment={handleTogglePinComment}
            onOpenSave={(vid) => setPlaylistPickerVideoId(vid)}
            onDownloadVibe={handleDownloadVideo}
            onRemoveDownload={handleRemoveOfflineDownload}
            onMuteCreator={(channelId) => {
              updateReactions((prev) => ({
                ...prev,
                mutedCreators: prev.mutedCreators.includes(channelId)
                  ? prev.mutedCreators
                  : [...prev.mutedCreators, channelId],
              }));
            }}
            onReportVibe={(vid) => {
              updateReactions((prev) => ({
                ...prev,
                reportedIds: [...prev.reportedIds, vid],
                hiddenVideoIds: prev.hiddenVideoIds.includes(vid)
                  ? prev.hiddenVideoIds
                  : [...prev.hiddenVideoIds, vid],
              }));
            }}
            onCreateShort={(prefillAudio, duetWith) =>
              setUploadState({ open: true, mode: 'short', prefillAudio, duetWith })
            }
            onOpenChannel={openCreatorChannel}
            onOpenChannelQR={(ch) => openChannelPass(ch)}
            onRecordView={handleRecordView}
            onWatchSecond={handleWatchSecond}
          />
        ) : activeTab === 'vibing' ? (
          <VibingTab
            creators={creatorsList}
            allVideos={publicVideos}
            allVibes={publicVibes}
            reactions={reactions}
            onRequireSignIn={requireSignIn}
            onToggleVibe={handleToggleVibe}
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
          />
        ) : (
          <YouTab
            user={user}
            allVideos={allVideosAllVis}
            allVibes={allVibesAllVis}
            reactions={reactions}
            playlists={playlists}
            offlineVideos={offlineDownloads}
            ownerPin={ownerAds.pin || '1234'}
            liveStudioUrl={liveStudioUrl}
            onSaveLiveStudioUrl={(url) => {
              saveVibeTubeStudioUrl(url);
              setLiveStudioUrl(url);
            }}
            onOpenPlayVibeStudio={openPlayVibeStudioLauncher}
            activeSection={youSection}
            onSelectSection={setYouSection}
            onSignIn={() => setSignInModal({ open: true })}
            onOpenAccountSwitcher={() => setSignInModal({ open: true })}
            onEditChannel={() => {
              if (!requireSignIn('edit your channel')) return;
              setChannelEditOpen(true);
            }}
            onOpenMyChannel={() => {
              if (!user) return;
              openCreatorChannel(user.id, user.handle);
            }}
            onOpenChannelPass={() => openChannelPass()}
            onOpenVideo={(v, sec) => openVideoWatch(v, sec)}
            onOpenVibe={(vibeId) => {
              setInitialVibeId(vibeId);
              setActiveTab('vibes');
            }}
            onCreatePlaylist={handleCreatePlaylist}
            onDeleteUserVideo={handleDeleteUserVideo}
            onUpdateThumbnail={handleUpdateThumbnail}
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
            onReplyVibePost={handleReplyVibePost}
            onShareVibePost={handleShareVibePost}
            onDeleteVibePost={handleDeleteVibePost}
            onToast={showAppToast}
          />
        ))}
      </main>

      {!isOnline && (
        <div className="fixed bottom-[62px] left-3 z-[9990] flex items-center gap-2 rounded-full bg-amber-500/95 px-3 py-1.5 text-[11px] font-bold text-[#0D1021] shadow-lg">
          <span className="h-2 w-2 rounded-full bg-[#0D1021] animate-pulse" />
          <span>Offline Mode · Saved Downloads ready</span>
        </div>
      )}

      {/* Fixed 54px Bottom Navigation (hidden in Watch fullscreen) */}
      {!(showFullWatch && isWatchFullscreen) && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (watchTarget && !isMiniPlayer) {
              setIsMiniPlayer(true);
            }
            setChannelViewTarget(null);
            setActiveTab(tab);
          }}
          onOpenCreate={() => {
            if (!requireSignIn('upload a video or Vibe Short')) return;
            setUploadState({ open: true, mode: 'short' });
          }}
          labels={{
            home: tr.home,
            vibes: tr.vibes,
            vibing: tr.vibing,
            you: tr.you,
          }}
        />
      )}

      {/* Shared Save Video To... Modal (Used by Home Bookmark/More ••• and Vibes Save) */}
      <SavePlaylistModal
        open={Boolean(playlistPickerVideoId)}
        video={
          playlistPickerVideoId
            ? [...allVideosAllVis, ...allVibesAllVis].find((v) => v.id === playlistPickerVideoId) || null
            : null
        }
        playlists={playlists}
        isLiked={Boolean(playlistPickerVideoId && reactions.likedIds.includes(playlistPickerVideoId))}
        onToggleLike={handleToggleLike}
        onToggleSaveToPlaylist={handleToggleSaveToPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
        onClose={() => setPlaylistPickerVideoId(null)}
        onToast={showAppToast}
      />

      {/* Shared Home Feed Video Share Sheet */}
      <ShareSheetModal
        open={Boolean(shareVideoTarget)}
        heading="Share Video 📲"
        title={shareVideoTarget?.title || ''}
        shareUrl={shareVideoTarget ? `${window.location.origin}/?v=${shareVideoTarget.id}` : ''}
        shareText={shareVideoTarget ? `Watch "${shareVideoTarget.title}" on PlayVibe:` : ''}
        channelTarget={
          shareVideoTarget
            ? {
                name: shareVideoTarget.channelName,
                handle: shareVideoTarget.channelHandle,
                avatar: shareVideoTarget.channelAvatar,
                verified: shareVideoTarget.channelVerified,
                followers: 250000,
              }
            : {
                name: 'PlayVibe Studio',
                handle: 'playvibestudio',
                avatar: PLAYVIBE_COMPANY_LOGO_SVG,
                verified: true,
                followers: 482000,
              }
        }
        onOpenQRCard={(ch) => openChannelPass(ch)}
        onClose={() => setShareVideoTarget(null)}
        onToast={showAppToast}
      />

      {/* Modals & Drawers */}
      <SignInModal
        open={signInModal.open}
        reason={signInModal.reason}
        currentUser={user}
        savedAccounts={savedAccounts}
        existingHandles={existingHandles}
        onClose={() => setSignInModal({ open: false })}
        onSelectAccount={handleSelectAccount}
        onAddAccount={handleAddAccount}
        onSignOut={() => {
          saveUser(null);
          setUser(null);
        }}
      />

      <UploadModal
        open={uploadState.open}
        mode={uploadState.mode}
        user={user}
        allVibes={allVibesAllVis}
        prefillAudio={uploadState.prefillAudio}
        duetWith={uploadState.duetWith}
        onSelectMode={(m) => setUploadState((prev) => ({ ...prev, mode: m }))}
        onClose={() => setUploadState({ open: false, mode: 'short' })}
        onPublish={handlePublishVideo}
        onPublishLive={handlePublishLiveVideo}
        onPublishPost={handlePublishVibePost}
        onToast={showAppToast}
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
        onClose={() => setMenuOpen(false)}
        onSignIn={() => setSignInModal({ open: true })}
        onOpenAccountSwitcher={() => setSignInModal({ open: true })}
        onSignOut={() => {
          saveUser(null);
          setUser(null);
        }}
        onOpenChannelEdit={() => {
          if (!requireSignIn('create or edit your channel')) return;
          setChannelEditOpen(true);
        }}
        onOpenYouSection={(sec) => {
          if (watchTarget && !isMiniPlayer) {
            setIsMiniPlayer(true);
          }
          setChannelViewTarget(null);
          setYouSection(sec);
          setActiveTab('you');
        }}
        onOpenPlayVibeStudio={openPlayVibeStudioLauncher}
        onOpenShareApp={() => setShareAppOpen(true)}
        onOpenPolicy={(p) => setPolicyModal(p)}
        onOpenSettings={() => {
          setMenuOpen(false);
          setActiveSubPage('settings');
        }}
        onOpenOwnerPanel={() => setOwnerAdOpen(true)}
      />

      <SettingsView
        open={activeSubPage === 'settings'}
        theme={theme}
        settings={settings}
        onBack={() => setActiveSubPage(null)}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onUpdateSettings={(patch) => {
          const next = { ...settings, ...patch };
          setSettings(next);
          saveSettings(next);
        }}
        onClearHistoryAndCache={() => {
          updateReactions((prev) => ({
            ...prev,
            watchHistory: [],
          }));
          clearAppCache();
          showAppToast('Watch history & temporary cache cleared ✓');
        }}
        onOpenChannelPass={() => openChannelPass()}
        onOpenTrending={() => setTrendingOpen(true)}
        onOpenPlayVibeStudio={openPlayVibeStudioLauncher}
      />

      <NotificationsDrawer
        open={notifOpen}
        notifications={notifications}
        onMarkAllRead={() => {
          const next = notifications.map((n) => ({ ...n, read: true }));
          setNotifications(next);
          saveNotifications(next);
        }}
        onSelectNotification={(n) => {
          const next = notifications.map((item) => (item.id === n.id ? { ...item, read: true } : item));
          setNotifications(next);
          saveNotifications(next);
          setNotifOpen(false);
          if (n.videoId) {
            const target = [...publicVideos, ...publicVibes].find((v) => v.id === n.videoId);
            if (target) openVideoWatch(target);
          }
        }}
        onClose={() => setNotifOpen(false)}
      />

      <ChannelCardModal
        open={Boolean(channelPassTarget)}
        channel={channelPassTarget}
        onClose={() => setChannelPassTarget(null)}
      />

      <ChannelEditModal
        open={channelEditOpen}
        user={user}
        existingHandles={existingHandles}
        onSave={handleSaveEditedUser}
        onClose={() => setChannelEditOpen(false)}
      />

      <TrendingModal
        open={trendingOpen}
        videos={[...publicVideos, ...publicVibes]}
        onSelect={(item) => openVideoWatch(item)}
        onClose={() => setTrendingOpen(false)}
      />

      <ShareSheetModal
        open={shareAppOpen}
        heading="Share PlayVibe App 📲"
        title="PlayVibe — Videos & Vibes Shorts"
        shareUrl={typeof window !== 'undefined' ? window.location.origin : ''}
        shareText="Watch Videos & Vibes Shorts on PlayVibe:"
        channelTarget={
          user
            ? {
                name: user.name,
                handle: user.handle,
                avatar: user.avatar,
                verified: user.verified,
                followers: user.vibeCount,
              }
            : {
                name: 'PlayVibe Studio',
                handle: 'playvibestudio',
                avatar: PLAYVIBE_COMPANY_LOGO_SVG,
                verified: true,
                followers: 482000,
              }
        }
        onOpenQRCard={(ch) => openChannelPass(ch)}
        onClose={() => setShareAppOpen(false)}
        onToast={showAppToast}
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
        ownerAds={ownerAds}
        allVideos={[...allVideosAllVis, ...allVibesAllVis]}
        creators={creatorsList}
        moderation={ownerModeration}
        onSaveAds={(next) => {
          saveOwnerAds(next);
          setOwnerAds(next);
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
        onSaveLiveStudioUrl={(url) => {
          saveVibeTubeStudioUrl(url);
          setLiveStudioUrl(url);
        }}
        onClose={() => setPlayVibeStudioOpen(false)}
        onToast={showAppToast}
      />
    </div>
  );
}
