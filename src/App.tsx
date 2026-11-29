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
} from './utils/db';

function isPubliclyVisible(v: VideoItem): boolean {
  if (v.visibility === 'Private 🔒' || v.visibility === 'Unlisted 🔗') return false;
  if (v.visibility === 'Schedule ⏰' && v.scheduledAt) {
    const ms = Date.parse(v.scheduledAt);
    if (!Number.isNaN(ms) && ms > Date.now()) return false;
  }
  return true;
}

const CUSTOM_THUMB_IDS_KEY = 'playvibe_custom_thumb_ids';
const PV_ACTIVE_BACKUP_KEY = 'playvibe_active_user_v2';
const PV_ACCOUNTS_BACKUP_KEY = 'playvibe_saved_accounts_v2';

function loadCustomThumbIds(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_THUMB_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function readInitialUser(): UserSession | null {
  const primary = loadUser();
  if (primary && primary.email) return primary;
  try {
    const raw = localStorage.getItem(PV_ACTIVE_BACKUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserSession;
      if (parsed?.email) {
        saveUser(parsed);
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function readInitialSavedAccounts(): UserSession[] {
  const primary = loadSavedAccounts();
  let backup: UserSession[] = [];
  try {
    const raw = localStorage.getItem(PV_ACCOUNTS_BACKUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) backup = parsed;
    }
  } catch {
    // ignore
  }
  const map = new Map<string, UserSession>();
  [...backup, ...primary].forEach((acc) => {
    if (acc?.email) map.set(acc.email.toLowerCase(), acc);
  });
  const merged = Array.from(map.values());
  if (merged.length > 0) saveSavedAccounts(merged);
  return merged;
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getTheme());
  const [user, setUser] = useState<UserSession | null>(() => readInitialUser());
  const [savedAccounts, setSavedAccounts] = useState<UserSession[]>(() => readInitialSavedAccounts());
  const [userVideos, setUserVideos] = useState<VideoItem[]>(() => loadUserVideos());
  const [customThumbIds, setCustomThumbIds] = useState<string[]>(() => loadCustomThumbIds());
  const [hydratedUrls, setHydratedUrls] = useState<
    Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }>
  >({});
  const [offlineDownloads, setOfflineDownloads] = useState<VideoItem[]>(() =>
    loadOfflineDownloads(readInitialUser()?.id)
  );
  const [vibePosts, setVibePosts] = useState<VibePostItem[]>(() => loadVibePosts());
  const [hydratedPostImages, setHydratedPostImages] = useState<Record<string, string>>({});

  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>(() =>
    loadCommentsMap(SEED_COMMENTS)
  );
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

  const showAppToast = useCallback((msg: string) => {
    setAppToast(msg);
    window.setTimeout(() => setAppToast(''), 2500);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Persist user & savedAccounts automatically whenever changed
  useEffect(() => {
    saveUser(user);
    try {
      if (user) {
        localStorage.setItem(PV_ACTIVE_BACKUP_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(PV_ACTIVE_BACKUP_KEY);
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    saveSavedAccounts(savedAccounts);
    try {
      localStorage.setItem(PV_ACCOUNTS_BACKUP_KEY, JSON.stringify(savedAccounts));
    } catch {
      // ignore
    }
  }, [savedAccounts]);

  // Scheduled Video Auto-Publisher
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

  // Hydrate IndexedDB blobs across reloads (videos, offline 15s-30s clips, thumbnails, sounds)
  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const updates: Record<string, { videoUrl?: string; thumbUrl?: string; soundUrl?: string }> = {};
      for (const item of userVideos) {
        const blob =
          (item.hasLocalBlob ? await getMediaBlob(`video_${item.id}`) : null) ||
          (await getMediaBlob(`offline_clip_${item.id}`));
        if (blob) {
          updates[item.id] = { ...(updates[item.id] || {}), videoUrl: URL.createObjectURL(blob) };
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
    void hydrate();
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
        const resolvedThumb = hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail || '';
        return {
          ...v,
          type: v.type || (v.isShort ? 'short' : 'long'),
          isShort: v.type ? v.type === 'short' : Boolean(v.isShort),
          visibility: v.visibility || ('Public 🌐' as const),
          videoUrl: safeUrl,
          thumbnail: resolvedThumb,
          thumbnailUrl: resolvedThumb,
          shortSoundUrl: hydratedUrls[v.id]?.soundUrl || v.shortSoundUrl,
        };
      }),
    [userVideos, hydratedUrls]
  );

  // Hydrate Vibe Post photo blobs
  useEffect(() => {
    let cancelled = false;
    const hydratePostImages = async () => {
      const updates: Record<string, string> = {};
      for (const post of vibePosts) {
        if (post.hasLocalImageBlob && !hydratedPostImages[post.id]) {
          const blob = await getMediaBlob(`vibepost_${post.id}`);
          if (blob) updates[post.id] = URL.createObjectURL(blob);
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
        if (blobUrl) updates[item.id] = { videoUrl: blobUrl };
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

  // Merge user uploads + seed videos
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
        thumbnail: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail,
        thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail,
        isFeatured: ownerModeration.featuredVideoIds.includes(v.id),
        channelVerified: ownerModeration.verifiedChannelIds.includes(v.channelId) || v.channelVerified,
      }))
      .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
  }, [resolvedUserVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const allVibesAllVis = useMemo(() => {
    const raw = [
      ...resolvedUserVideos.filter((v) => v.type === 'short' || v.isShort),
      ...SEED_VIBES.filter((v) => v.type === 'short' || v.isShort),
    ];
    return raw
      .filter((v) => !ownerModeration.removedVideoIds.includes(v.id))
      .map((v) => ({
        ...v,
        type: 'short' as const,
        isShort: true,
        views: v.views + (liveMetrics.viewIncrements[v.id] || 0),
        videoUrl: hydratedUrls[v.id]?.videoUrl || v.videoUrl,
        thumbnail: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail,
        thumbnailUrl: hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail,
        channelVerified: ownerModeration.verifiedChannelIds.includes(v.channelId) || v.channelVerified,
      }));
  }, [resolvedUserVideos, ownerModeration, hydratedUrls, liveMetrics.viewIncrements]);

  const publicVideos = useMemo(() => allVideosAllVis.filter(isPubliclyVisible), [allVideosAllVis]);
  const publicVibes = useMemo(() => allVibesAllVis.filter(isPubliclyVisible), [allVibesAllVis]);

  const creatorsList = useMemo<CreatorChannel[]>(() => {
    const base = Object.values(CREATOR_CHANNELS).map((ch) => {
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

    for (const acc of savedAccounts) {
      if (!base.some((c) => c.id === acc.id || c.handle.toLowerCase() === acc.handle.toLowerCase())) {
        base.unshift({
          id: acc.id,
          name: acc.name,
          handle: acc.handle,
          avatar: acc.avatar,
          bannerUrl: acc.bannerUrl || DEFAULT_COMPANY_ACCOUNT.bannerUrl || '',
          bio: acc.channelBio || 'Creating on PlayVibe.',
          links: acc.channelLinks || [],
          verified: ownerModeration.verifiedChannelIds.includes(acc.id) || acc.verified,
          followers: (acc.vibeCount || 0) + (liveMetrics.viberDeltas[acc.id] || 0),
        });
      }
    }

    if (
      user &&
      !base.some((c) => c.id === user.id || c.handle.toLowerCase() === user.handle.toLowerCase())
    ) {
      base.unshift({
        id: user.id,
        name: user.name,
        handle: user.handle,
        avatar: user.avatar,
        bannerUrl: user.bannerUrl || DEFAULT_COMPANY_ACCOUNT.bannerUrl || '',
        bio: user.channelBio || 'Creating on PlayVibe.',
        links: user.channelLinks || [],
        verified: ownerModeration.verifiedChannelIds.includes(user.id) || user.verified,
        followers: (user.vibeCount || 0) + (liveMetrics.viberDeltas[user.id] || 0),
      });
    }
    return base;
  }, [user, savedAccounts, ownerModeration.verifiedChannelIds, liveMetrics.viberDeltas]);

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
      bannerUrl: DEFAULT_COMPANY_ACCOUNT.bannerUrl || '',
      bio: 'PlayVibe Creator Channel.',
      verified: false,
      followers: 1,
    };
  }, [channelViewTarget, creatorsList, allVideosAllVis, allVibesAllVis]);

  const handleSelectAccount = useCallback((selected: UserSession) => {
    setUser(selected);
    setSavedAccounts((prev) => {
      const map = new Map<string, UserSession>();
      [...prev, selected].forEach((a) => {
        if (a?.email) map.set(a.email.toLowerCase(), a);
      });
      return Array.from(map.values());
    });
  }, []);

  const handleAddAccount = useCallback((added: Use
