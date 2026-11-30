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
  saveNotifications,
  saveOwnerAds,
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

const PV_ACTIVE_BACKUP_KEY = 'playvibe_active_user_v2';
const PV_ACCOUNTS_BACKUP_KEY = 'playvibe_saved_accounts_v2';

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
  const [ownerModeration] = useState<OwnerModerationState>(() => loadOwnerModeration());
  const [liveMetrics] = useState<LiveMetricsState>(() => loadLiveMetrics());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadNotifications(SEED_NOTIFICATIONS)
  );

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

  const [signInModal, setSignInModal] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [uploadState, setUploadState] = useState<{
    open: boolean;
    mode: CreateStudioMode;
    prefillAudio?: string;
    duetWith?: string;
  }>({ open: false, mode: 'short' });
  const [liveModalOpen, setLiveModalOpen] = useState(false);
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
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedUrls((prev) => ({ ...prev, ...updates }));
      }
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [userVideos]);

  const resolvedUserVideos = useMemo(
    () =>
      userVideos.map((v) => {
        const rawUrl = hydratedUrls[v.id]?.videoUrl || v.videoUrl;
        const resolvedThumb = hydratedUrls[v.id]?.thumbUrl || v.thumbnailUrl || v.thumbnail || '';
        return {
          ...v,
          type: v.type || (v.isShort ? 'short' : 'long'),
          isShort: v.type ? v.type === 'short' : Boolean(v.isShort),
          visibility: v.visibility || ('Public 🌐' as const),
          videoUrl: rawUrl,
          thumbnail: resolvedThumb,
          thumbnailUrl: resolvedThumb,
          shortSoundUrl: hydratedUrls[v.id]?.soundUrl || v.shortSoundUrl,
        };
      }),
    [userVideos, hydratedUrls]
  );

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
  }, [vibePosts, hydratedPostImages]);

  const resolvedVibePosts = useMemo(
    () =>
      vibePosts.map((p) => ({
        ...p,
        imageUrl: hydratedPostImages[p.id] || p.imageUrl,
      })),
    [vibePosts, hydratedPostImages]
  );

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
  
