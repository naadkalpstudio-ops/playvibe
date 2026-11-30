import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { makeChannelAvatar, PLAYVIBE_COMPANY_LOGO_SVG } from './components/BrandLogo';
import { ChannelCardModal, ChannelPassTarget } from './components/ChannelCardModal';
import { ChannelEditModal } from './components/ChannelEditModal';
import { ChannelProfileView } from './components/ChannelProfileView';
import { HomeFeed } from './components/HomeFeed';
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

  const [showSplash, setShowSplash] = useState(true);
  const [fadeSplash, setFadeSplash] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadeSplash(true), 2500);
    const hideTimer = setTimeout(() => setShowSplash(false), 3000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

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

  const handleAddAccount = useCallback((added: UserSession) => {
    setSavedAccounts((prev) => {
      const map = new Map<string, UserSession>();
      [...prev, added].forEach((a) => {
        if (a?.email) map.set(a.email.toLowerCase(), a);
      });
      return Array.from(map.values());
    });
  }, []);

  const handleSignOut = useCallback(() => {
    setUser(null);
    showAppToast('Signed out');
  }, [showAppToast]);

  const handlePublishVideo = useCallback(
    (incoming: VideoItem) => {
      const publishedItem: VideoItem = {
        ...incoming,
        channelId: user?.id || incoming.channelId || 'ch-creator',
        channelName: user?.name || incoming.channelName || 'PlayVibe Creator',
        channelHandle: user?.handle || incoming.channelHandle || 'playvibecreator',
        channelAvatar: user?.avatar || incoming.channelAvatar || PLAYVIBE_COMPANY_LOGO_SVG,
        ownerEmail: user?.email || incoming.ownerEmail,
        visibility: 'Public 🌐',
        type: incoming.isShort ? 'short' : 'long',
        isShort: Boolean(incoming.isShort),
        thumbnail: incoming.thumbnail || incoming.thumbnailUrl || '',
        thumbnailUrl: incoming.thumbnailUrl || incoming.thumbnail || '',
      };

      setUserVideos((prev) => {
        const next = [publishedItem, ...prev.filter((v) => v.id !== publishedItem.id)];
        saveUserVideos(next);
        return next;
      });

      if (publishedItem.isShort) {
        setInitialVibeId(publishedItem.id);
        setActiveTab('vibes');
      } else {
        setActiveTab('home');
      }
      showAppToast('Published Publicly on PlayVibe! 🚀');
    },
    [user, showAppToast]
  );

  const t = getTranslation(settings.language);
  const existingHandles = useMemo(() => creatorsList.map((c) => c.handle), [creatorsList]);

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col relative overflow-hidden">
      {showSplash && (
        <div
          className={`fixed inset-0 z-[11000] flex flex-col items-center justify-center bg-[#090D16] transition-all duration-500 ease-out ${
            fadeSplash ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
          }`}
        >
          <div className="relative flex items-center justify-center w-40 h-40 animate-pulse">
            <div className="absolute inset-0 bg-gradient-to-tr from-[#00D2FF] via-[#8B5CF6] to-[#EC4899] opacity-30 blur-2xl rounded-full" />
            <img
              src="/1000118350.png"
              alt="PlayVibe Logo"
              className="relative z-10 w-32 h-32 rounded-[2.5rem] object-cover border-2 border-[#8b5cf630] shadow-[0_0_50px_rgba(139,92,246,0.5)]"
              onError={(e) => {
                e.currentTarget.src = PLAYVIBE_COMPANY_LOGO_SVG;
              }}
            />
          </div>

          <div className="mt-8 text-center px-4">
            <h1 className="text-4xl font-extrabold tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-[#00D2FF] via-[#8B5CF6] to-[#EC4899] drop-shadow-[0_2px_15px_rgba(139,92,246,0.4)]">
              PLAYVIBE
            </h1>
            <p className="mt-2 text-sm font-medium tracking-widest uppercase text-slate-400 opacity-90 animate-pulse">
              Watch, Vibe & Create
            </p>
          </div>

          <div className="absolute bottom-10 flex flex-col items-center">
            <div className="w-8 h-[2px] bg-gradient-to-r from-[#00D2FF] to-[#EC4899] rounded-full animate-bounce mb-2" />
            <span className="text-[10px] tracking-widest text-slate-500 uppercase font-semibold">
              Loading App...
            </span>
          </div>
        </div>
      )}

      {!isWatchFullscreen && (
        <TopHeader
          user={user}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSignIn={() => setSignInModal({ open: true })}
          onOpenNotifications={() => setNotifOpen(true)}
          unreadCount={notifications.filter((n) => !n.read).length}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenTrending={() => setTrendingOpen(true)}
          isOnline={isOnline}
        />
      )}

      <main className="flex-1 pb-20">
        {activeSubPage === 'settings' ? (
          <SettingsView
            settings={settings}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            onUpdateSettings={(next) => {
              setSettings(next);
              saveSettings(next);
            }}
            onClearCache={async () => {
              await clearAppCache();
              showAppToast('Cache cleared');
            }}
            onBack={() => setActiveSubPage(null)}
          />
        ) : channelViewTarget && resolvedChannelProfile ? (
          <ChannelProfileView
            channel={resolvedChannelProfile}
            videos={[...publicVideos, ...publicVibes].filter(
              (v) =>
                v.channelId === resolvedChannelProfile.id ||
                v.channelHandle.toLowerCase() === resolvedChannelProfile.handle.toLowerCase()
            )}
            vibePosts={resolvedVibePosts.filter(
              (p) => p.channelHandle.toLowerCase() === resolvedChannelProfile.handle.toLowerCase()
            )}
            currentUser={user}
            isVibing={reactions.vibedChannels.includes(resolvedChannelProfile.id)}
            onToggleVibe={() => {
              if (!user) {
                setSignInModal({ open: true, reason: 'subscribe to this channel' });
                return;
              }
              setReactions((prev) => {
                const exists = prev.vibedChannels.includes(resolvedChannelProfile.id);
                const next = {
                  ...prev,
                  vibedChannels: exists
                    ? prev.vibedChannels.filter((id) => id !== resolvedChannelProfile.id)
                    : [...prev.vibedChannels, resolvedChannelProfile.id],
                };
                saveReactions(next);
                return next;
              });
            }}
            onEditChannel={() => setChannelEditOpen(true)}
            onSelectVideo={(vid) => {
              if (vid.isShort) {
                setInitialVibeId(vid.id);
                setChannelViewTarget(null);
                setActiveTab('vibes');
              } else {
                setWatchTarget({ video: vid });
                setIsMiniPlayer(false);
              }
            }}
            onBack={() => setChannelViewTarget(null)}
          />
        ) : activeTab === 'home' ? (
          <HomeFeed
            videos={publicVideos}
            vibes={publicVibes}
            vibePosts={resolvedVibePosts}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            ownerAds={ownerAds}
            onSelectVideo={(vid) => {
              setWatchTarget({ video: vid });
              setIsMiniPlayer(false);
            }}
            onSelectVibe={(vibe) => {
              setInitialVibeId(vibe.id);
              setActiveTab('vibes');
            }}
            onOpenChannel={(channelId, handle) => setChannelViewTarget({ channelId, handle })}
            onShareVideo={(vid) => setShareVideoTarget(vid)}
            onSaveToPlaylist={(vidId) => setPlaylistPickerVideoId(vidId)}
            onDownloadOffline={async (vid) => {
              await cacheVideoOffline(user?.id, vid);
              setOfflineDownloads(loadOfflineDownloads(user?.id));
              showAppToast('Saved for Offline 15s–30s & Full Playback!');
            }}
          />
        ) : activeTab === 'vibes' ? (
          <VibesFeed
            vibes={publicVibes}
            initialVibeId={initialVibeId}
            user={user}
            reactions={reactions}
            commentsMap={commentsMap}
            onRequireSignIn={(reason) => setSignInModal({ open: true, reason })}
            onToggleLike={(id) => {
              setReactions((prev) => {
                const exists = prev.likedVideos.includes(id);
                const next = {
                  ...prev,
                  likedVideos: exists ? prev.likedVideos.filter((x) => x !== id) : [...prev.likedVideos, id],
                };
                saveReactions(next);
                return next;
              });
            }}
            onToggleVibeChannel={(chId) => {
              setReactions((prev) => {
                const exists = prev.vibedChannels.includes(chId);
                const next = {
                  ...prev,
                  vibedChannels: exists ? prev.vibedChannels.filter((x) => x !== chId) : [...prev.vibedChannels, chId],
                };
                saveReactions(next);
                return next;
              });
            }}
            onAddComment={(vidId, text) => {
              const item: CommentItem = {
                id: `c-${Date.now()}`,
                authorName: user?.name || 'Guest Viewer',
                authorHandle: user?.handle || 'viewer',
                authorAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
                text,
                createdAt: 'Just now',
                likes: 0,
              };
              setCommentsMap((prev) => {
                const next = { ...prev, [vidId]: [item, ...(prev[vidId] || [])] };
                saveCommentsMap(next);
                return next;
              });
            }}
            onOpenCreateWithAudio={(audioTitle) =>
              setUploadState({ open: true, mode: 'short', prefillAudio: audioTitle })
            }
            onOpenDuet={(handle) => setUploadState({ open: true, mode: 'short', duetWith: handle })}
            onOpenChannel={(channelId, handle) => setChannelViewTarget({ channelId, handle })}
            onShareVideo={(vid) => setShareVideoTarget(vid)}
          />
        ) : activeTab === 'vibing' ? (
          <VibingTab
            creators={creatorsList}
            vibedChannelIds={reactions.vibedChannels}
            videos={[...publicVideos, ...publicVibes]}
            onOpenChannel={(channelId, handle) => setChannelViewTarget({ channelId, handle })}
            onSelectVideo={(vid) => {
              if (vid.isShort) {
                setInitialVibeId(vid.id);
                setActiveTab('vibes');
              } else {
                setWatchTarget({ video: vid });
                setIsMiniPlayer(false);
              }
            }}
          />
        ) : (
          <YouTab
            user={user}
            section={youSection}
            onChangeSection={setYouSection}
            userVideos={resolvedUserVideos}
            offlineDownloads={offlineDownloads}
            playlists={playlists}
            likedVideos={[...publicVideos, ...publicVibes].filter((v) => reactions.likedVideos.includes(v.id))}
            onOpenSignIn={() => setSignInModal({ open: true })}
            onOpenChannel={() => {
              if (user) setChannelViewTarget({ channelId: user.id, handle: user.handle });
            }}
            onOpenEditChannel={() => setChannelEditOpen(true)}
            onOpenStudio={() => setPlayVibeStudioOpen(true)}
            onOpenUpload={(m) => setUploadState({ open: true, mode: m })}
            onSelectVideo={(vid) => {
              if (vid.isShort) {
                setInitialVibeId(vid.id);
                setActiveTab('vibes');
              } else {
                setWatchTarget({ video: vid });
                setIsMiniPlayer(false);
              }
            }}
            onRemoveOffline={async (vidId) => {
              await removeOfflineDownload(user?.id, vidId);
              setOfflineDownloads(loadOfflineDownloads(user?.id));
              showAppToast('Removed from offline storage');
            }}
            onOpenSettings={() => setActiveSubPage('settings')}
          />
        )}
      </main>
          {watchTarget && (
        <WatchView
          video={watchTarget.video}
          relatedVideos={publicVideos.filter((v) => v.id !== watchTarget.video.id)}
          user={user}
          isMini={isMiniPlayer}
          startAtSec={watchTarget.startAtSec}
          initialOpenComments={watchTarget.openComments}
          reactions={reactions}
          comments={commentsMap[watchTarget.video.id] || []}
          ownerAds={ownerAds}
          onMinimize={() => setIsMiniPlayer(true)}
          onExpand={() => setIsMiniPlayer(false)}
          onClose={() => {
            setWatchTarget(null);
            setIsMiniPlayer(false);
            setIsWatchFullscreen(false);
          }}
          onFullscreenChange={setIsWatchFullscreen}
          onSelectRelated={(vid) => setWatchTarget({ video: vid })}
          onToggleLike={() => {
            const id = watchTarget.video.id;
            setReactions((prev) => {
              const exists = prev.likedVideos.includes(id);
              const next = {
                ...prev,
                likedVideos: exists ? prev.likedVideos.filter((x) => x !== id) : [...prev.likedVideos, id],
              };
              saveReactions(next);
              return next;
            });
          }}
          onToggleVibeChannel={() => {
            const chId = watchTarget.video.channelId;
            setReactions((prev) => {
              const exists = prev.vibedChannels.includes(chId);
              const next = {
                ...prev,
                vibedChannels: exists ? prev.vibedChannels.filter((x) => x !== chId) : [...prev.vibedChannels, chId],
              };
              saveReactions(next);
              return next;
            });
          }}
          onAddComment={(text) => {
            const vidId = watchTarget.video.id;
            const item: CommentItem = {
              id: `c-${Date.now()}`,
              authorName: user?.name || 'Guest Viewer',
              authorHandle: user?.handle || 'viewer',
              authorAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
              text,
              createdAt: 'Just now',
              likes: 0,
            };
            setCommentsMap((prev) => {
              const next = { ...prev, [vidId]: [item, ...(prev[vidId] || [])] };
              saveCommentsMap(next);
              return next;
            });
          }}
          onOpenChannel={(channelId, handle) => {
            setIsMiniPlayer(true);
            setChannelViewTarget({ channelId, handle });
          }}
          onShare={() => setShareVideoTarget(watchTarget.video)}
          onSavePlaylist={() => setPlaylistPickerVideoId(watchTarget.video.id)}
          onDownloadOffline={async () => {
            await cacheVideoOffline(user?.id, watchTarget.video);
            setOfflineDownloads(loadOfflineDownloads(user?.id));
            showAppToast('Saved for Offline Playback!');
          }}
        />
      )}

      {!isWatchFullscreen && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveSubPage(null);
            setChannelViewTarget(null);
            setActiveTab(tab);
          }}
          onOpenCreate={() => {
            if (!user) {
              setSignInModal({ open: true, reason: 'create and publish videos' });
              return;
            }
            setUploadState({ open: true, mode: 'short' });
          }}
          labels={{
            home: t.home,
            vibes: t.vibes,
            create: t.create,
            vibing: t.vibing,
            you: t.you,
          }}
        />
      )}

      <SignInModal
        open={signInModal.open}
        reason={signInModal.reason}
        currentUser={user}
        savedAccounts={savedAccounts}
        existingHandles={existingHandles}
        onClose={() => setSignInModal({ open: false })}
        onSelectAccount={handleSelectAccount}
        onAddAccount={handleAddAccount}
        onSignOut={handleSignOut}
      />

      <UploadModal
        open={uploadState.open}
        mode={uploadState.mode}
        user={user}
        allVibes={publicVibes}
        prefillAudio={uploadState.prefillAudio}
        duetWith={uploadState.duetWith}
        onSelectMode={(m) => setUploadState((prev) => ({ ...prev, mode: m }))}
        onClose={() => setUploadState((prev) => ({ ...prev, open: false }))}
        onPublish={handlePublishVideo}
        onPublishLive={handlePublishVideo}
        onPublishPost={(post) => {
          setVibePosts((prev) => {
            const next = [post, ...prev];
            saveVibePosts(next);
            return next;
          });
          showAppToast('Vibe Post Published!');
        }}
        onToast={showAppToast}
      />

      <ChannelEditModal
        open={channelEditOpen}
        user={user}
        existingHandles={existingHandles}
        onClose={() => setChannelEditOpen(false)}
        onSave={(updated) => {
          handleSelectAccount(updated);
          showAppToast('Channel updated & saved!');
        }}
      />

      <PlayVibeStudioModal
        open={playVibeStudioOpen}
        user={user}
        videos={resolvedUserVideos}
        liveStudioUrl={liveStudioUrl}
        onSaveLiveStudioUrl={(url) => {
          setLiveStudioUrl(url);
          saveVibeTubeStudioUrl(url);
        }}
        onClose={() => setPlayVibeStudioOpen(false)}
        onDeleteVideo={async (vidId) => {
          await deleteMediaBlob(`video_${vidId}`);
          await deleteMediaBlob(`thumb_${vidId}`);
          setUserVideos((prev) => {
            const next = prev.filter((v) => v.id !== vidId);
            saveUserVideos(next);
            return next;
          });
          showAppToast('Video deleted');
        }}
        onUpdateVideo={(updatedVid) => {
          setUserVideos((prev) => {
            const next = prev.map((v) => (v.id === updatedVid.id ? updatedVid : v));
            saveUserVideos(next);
            return next;
          });
          showAppToast('Video updated!');
        }}
      />

      <MenuDrawer
        open={menuOpen}
        user={user}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onClose={() => setMenuOpen(false)}
        onOpenSignIn={() => {
          setMenuOpen(false);
          setSignInModal({ open: true });
        }}
        onOpenChannel={() => {
          setMenuOpen(false);
          if (user) setChannelViewTarget({ channelId: user.id, handle: user.handle });
        }}
        onOpenStudio={() => {
          setMenuOpen(false);
          setPlayVibeStudioOpen(true);
        }}
        onOpenSettings={() => {
          setMenuOpen(false);
          setActiveSubPage('settings');
        }}
        onOpenOwnerAds={() => {
          setMenuOpen(false);
          setOwnerAdOpen(true);
        }}
        onOpenPolicy={(p) => {
          setMenuOpen(false);
          setPolicyModal(p);
        }}
        onShareApp={() => {
          setMenuOpen(false);
          setShareAppOpen(true);
        }}
      />

      <NotificationsDrawer
        open={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={() => {
          const next = notifications.map((n) => ({ ...n, read: true }));
          setNotifications(next);
          saveNotifications(next);
        }}
      />

      <TrendingModal
        open={trendingOpen}
        videos={[...publicVideos, ...publicVibes]}
        onClose={() => setTrendingOpen(false)}
        onSelectVideo={(vid) => {
          setTrendingOpen(false);
          if (vid.isShort) {
            setInitialVibeId(vid.id);
            setActiveTab('vibes');
          } else {
            setWatchTarget({ video: vid });
            setIsMiniPlayer(false);
          }
        }}
      />

      <OwnerAdModal
        open={ownerAdOpen}
        settings={ownerAds}
        onClose={() => setOwnerAdOpen(false)}
        onSave={(next) => {
          setOwnerAds(next);
          saveOwnerAds(next);
          showAppToast('Ad settings saved!');
        }}
      />

      <PolicyModal type={policyModal} onClose={() => setPolicyModal(null)} />

      {shareVideoTarget && (
        <ShareSheetModal
          open={true}
          title={shareVideoTarget.title}
          url={`${window.location.origin}/?v=${shareVideoTarget.id}`}
          onClose={() => setShareVideoTarget(null)}
        />
      )}

      {shareAppOpen && (
        <ShareSheetModal
          open={true}
          title="PlayVibe — Watch, Vibe & Create"
          url={window.location.origin}
          onClose={() => setShareAppOpen(false)}
        />
      )}

      {playlistPickerVideoId && (
        <SavePlaylistModal
          open={true}
          playlists={playlists}
          videoId={playlistPickerVideoId}
          onClose={() => setPlaylistPickerVideoId(null)}
          onTogglePlaylist={(plId) => {
            const next = playlists.map((p) => {
              if (p.id !== plId) return p;
              const has = p.videoIds.includes(playlistPickerVideoId);
              return {
                ...p,
                videoIds: has
                  ? p.videoIds.filter((id) => id !== playlistPickerVideoId)
                  : [...p.videoIds, playlistPickerVideoId],
              };
            });
            setPlaylists(next);
            savePlaylists(next);
          }}
          onCreatePlaylist={(name) => {
            const newPl: PlaylistItem = {
              id: `pl-${Date.now()}`,
              name,
              videoIds: [playlistPickerVideoId],
            };
            const next = [...playlists, newPl];
            setPlaylists(next);
            savePlaylists(next);
          }}
        />
      )}

      {channelPassTarget && (
        <ChannelCardModal target={channelPassTarget} onClose={() => setChannelPassTarget(null)} />
      )}

      {appToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-gradient-to-r from-[#00D2FF] via-[#8B5CF6] to-[#EC4899] text-white text-xs font-extrabold shadow-2xl">
          {appToast}
        </div>
      )}
    </div>
  );
          }
