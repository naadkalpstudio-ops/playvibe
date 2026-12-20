import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  BarChart3,
  Bookmark,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  ExternalLink,
  Film,
  Flame,
  Globe,
  History,
  ImagePlus,
  Lock,
  LogOut,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Repeat,
  Scale,
  Search,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  ThumbsUp,
  Trash2,
  UserCog,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import {
  LiveMetricsState,
  PayoutSettings,
  PlaylistItem,
  ReactionsState,
  UserSession,
  VibePostItem,
  VideoItem,
  VisibilityMode,
} from '../types';
import {
  defaultScheduleDateTime,
  formatCompactCount,
  formatVisibilityStatusBadge,
  maskEmail,
  MONETIZATION_TARGETS,
  splitScheduleDateTime,
} from '../utils/db';
import { DurationPill } from './DurationPill';
import { PlayVibeStudioLauncherCard } from './PlayVibeStudioModal';
import { PolicyType } from './PolicyModal';
import { SmartImage } from './SmartImage';
import { VibePostCard } from './VibePostCard';

export type YouSection =
  | 'menu'
  | 'downloads'
  | 'liked'
  | 'your-videos'
  | 'your-shorts'
  | 'vibe-posts'
  | 'history'
  | 'playlists'
  | 'studio';

interface YouTabProps {
  user: UserSession | null;
  allVideos: VideoItem[];
  allVibes: VideoItem[];
  reactions: ReactionsState;
  playlists: PlaylistItem[];
  offlineVideos: VideoItem[];
  liveMetrics?: LiveMetricsState;
  payoutSettings?: PayoutSettings;
  onSaveUpiId?: (upiId: string) => void;
  ownerPin: string;
  liveStudioUrl: string;
  canManageOwnerConfig?: boolean;
  onSaveLiveStudioUrl: (url: string) => void;
  onOpenPlayVibeStudio?: () => void;
  onUploadLongVideo?: () => void;
  onCreateShortVideo?: () => void;
  activeSection: YouSection;
  playlistFocus?: { id: string | null; nonce: number } | null;
  onSelectSection: (section: YouSection) => void;
  onOpenMenu: () => void;
  onEditChannel: () => void;
  onOpenMyChannel: () => void;
  onOpenVideo: (video: VideoItem, startAtSec?: number) => void;
  onOpenVibe: (vibeId: string) => void;
  onCreatePlaylist: (name: string, initialVideoId?: string, visibility?: 'Public 🌐' | 'Private 🔒') => void;
  onDeleteUserVideo: (videoId: string) => void;
  onEditVideo?: (video: VideoItem) => void;
  onUpdateThumbnail: (videoId: string, file: File) => void;
  onUpdateVideoVisibility?: (
    videoId: string,
    visibility: VisibilityMode,
    scheduledAt?: string
  ) => void;
  onPlayPlaylist?: (videoIds: string[], opts?: { shuffle?: boolean; loop?: boolean }) => void;
  queueLoop?: boolean;
  onToggleQueueLoop?: () => void;
  onRemoveOfflineDownload: (videoId: string) => void;
  onRemoveHistoryItem: (videoId: string) => void;
  onClearHistory: () => void;
  onOpenPolicy: (p: PolicyType) => void;
  vibePosts?: VibePostItem[];
  onOpenShareVibePost?: () => void;
  onToggleVibePostFire?: (postId: string) => void;
  onToggleVibePostCheer?: (postId: string) => void;
  onVoteVibePostPoll?: (postId: string, optionId: string) => void;
  onReplyVibePost?: (postId: string, text: string) => void;
  onShareVibePost?: (post: VibePostItem) => void;
  onDeleteVibePost?: (postId: string) => void;
  onSignIn?: () => void;
  onGoogleSignIn?: () => Promise<void> | void;
  onSignOut?: () => void;
  onToast?: (msg: string) => void;
  viewMode?: 'mobile' | 'desktop';
  tr?: TranslationMap;
}

type VideoSubFilter = 'all' | 'videos' | 'movies' | 'private' | 'drafts';

function isPublicStudioItem(v: VideoItem): boolean {
  if (v.isDraft) return false;
  if (v.visibility === 'Private 🔒' || v.visibility === 'Unlisted 🔗') return false;
  if (v.visibility === 'Schedule ⏰' && v.scheduledAt) {
    const ms = Date.parse(v.scheduledAt);
    if (!Number.isNaN(ms) && ms > Date.now()) return false;
  }
  return true;
}

export const YouTab: React.FC<YouTabProps> = ({
  user,
  allVideos,
  allVibes,
  reactions,
  playlists,
  offlineVideos,
  liveMetrics,
  payoutSettings,
  onSaveUpiId,
  ownerPin,
  liveStudioUrl,
  canManageOwnerConfig = false,
  onSaveLiveStudioUrl,
  onUploadLongVideo,
  onCreateShortVideo,
  activeSection,
  playlistFocus,
  onSelectSection,
  onOpenMenu,
  onEditChannel,
  onOpenMyChannel,
  onOpenVideo,
  onOpenVibe,
  onCreatePlaylist,
  onDeleteUserVideo,
  onEditVideo,
  onUpdateThumbnail,
  onUpdateVideoVisibility,
  onPlayPlaylist,
  queueLoop = false,
  onToggleQueueLoop,
  onRemoveOfflineDownload,
  onRemoveHistoryItem,
  onClearHistory,
  onOpenPolicy,
  vibePosts = [],
  onOpenShareVibePost,
  onToggleVibePostFire,
  onToggleVibePostCheer,
  onVoteVibePostPoll,
  onReplyVibePost,
  onShareVibePost,
  onDeleteVibePost,
  onSignIn,
  onGoogleSignIn,
  onSignOut,
  onToast,
  viewMode = 'mobile',
  tr = DEFAULT_TR,
}) => {
  const isDesktopMode = viewMode === 'desktop';
  const thumbFileInputRef = useRef<HTMLInputElement>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [newPl, setNewPl] = useState('');
  const [newPlVisibility, setNewPlVisibility] = useState<'Public 🌐' | 'Private 🔒'>('Public 🌐');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>('pl-watch-later');

  useEffect(() => {
    if (playlistFocus) {
      setSelectedPlaylistId(playlistFocus.id);
    }
  }, [playlistFocus]);
  const [videoSubFilter, setVideoSubFilter] = useState<VideoSubFilter>('all');
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [historyMenuVideo, setHistoryMenuVideo] = useState<{
    video: VideoItem;
    progressSec: number;
  } | null>(null);
  const [upiInput, setUpiInput] = useState(payoutSettings?.upiId || '');
  const [upiSavedMsg, setUpiSavedMsg] = useState('');
  useEffect(() => {
    setUpiInput(payoutSettings?.upiId || '');
  }, [payoutSettings?.upiId]);
  const [scheduleEditorTarget, setScheduleEditorTarget] = useState<{
    videoId: string;
    scheduledAt: string;
  } | null>(null);

  const combined = useMemo(
    () => [
      ...(Array.isArray(allVideos) ? allVideos : []),
      ...(Array.isArray(allVibes) ? allVibes : []),
    ],
    [allVideos, allVibes]
  );

  const historyItems = useMemo(
    () =>
      (Array.isArray(reactions.watchHistory) ? reactions.watchHistory : [])
        .slice()
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((h) => {
          const v = combined.find((item) => item.id === h.videoId);
          return v ? { video: v, progressSec: h.progressSec } : null;
        })
        .filter((x): x is { video: VideoItem; progressSec: number } => Boolean(x)),
    [reactions.watchHistory, combined]
  );

  const downloadedVideos = useMemo(() => {
    const map = new Map<string, VideoItem>();
    const safeOffline = Array.isArray(offlineVideos) ? offlineVideos : [];
    const safeDownloadedIds = Array.isArray(reactions?.downloadedIds) ? reactions.downloadedIds : [];
    safeOffline.forEach((v) => map.set(v.id, combined.find((c) => c.id === v.id) || v));
    combined
      .filter((v) => safeDownloadedIds.includes(v.id))
      .forEach((v) => {
        if (!map.has(v.id)) map.set(v.id, v);
      });
    return Array.from(map.values());
  }, [offlineVideos, combined, reactions?.downloadedIds]);

  const likedVideos = useMemo(
    () => combined.filter((v) => (Array.isArray(reactions?.likedIds) ? reactions.likedIds : []).includes(v.id)),
    [combined, reactions?.likedIds]
  );

  // Strict Creator isolation for user's own uploads (matches by id/@handle without requiring email)
  const myUploads = useMemo(() => {
    if (!user) return [];
    return combined.filter((v) => {
      if (v.ownerEmail && user.email) {
        return v.ownerEmail.toLowerCase() === user.email.toLowerCase();
      }
      return (
        v.channelId === user.id ||
        v.creatorUid === user.id ||
        v.ownerId === user.id ||
        Boolean(user.handle && v.channelHandle && v.channelHandle.toLowerCase() === user.handle.toLowerCase())
      );
    });
  }, [combined, user]);

  const myVibePosts = useMemo(() => {
    if (!user) return [];
    return (Array.isArray(vibePosts) ? vibePosts : []).filter((p) => {
      if (p.ownerEmail && user.email) {
        return p.ownerEmail.toLowerCase() === user.email.toLowerCase();
      }
      return (
        p.channelId === user.id ||
        p.creatorUid === user.id ||
        Boolean(user.handle && p.channelHandle && p.channelHandle.toLowerCase() === user.handle.toLowerCase())
      );
    });
  }, [vibePosts, user]);

  const folderCounts = useMemo(() => {
    const videos = myUploads.filter(
      (v) =>
        isPublicStudioItem(v) &&
        v.type === 'long' &&
        !v.isShort &&
        !(v.isFullMovie || v.category === 'Full Movie' || v.durationSec >= 900)
    );
    const shorts = myUploads.filter((v) => v.type === 'short' || v.isShort);
    const fullMovies = myUploads.filter(
      (v) =>
        isPublicStudioItem(v) &&
        v.type === 'long' &&
        !v.isShort &&
        (v.isFullMovie || v.category === 'Full Movie' || v.durationSec >= 900)
    );
    const privSched = myUploads.filter((v) => !v.isShort && !v.isDraft && !isPublicStudioItem(v));
    const drafts = myUploads.filter((v) => !v.isShort && Boolean(v.isDraft));
    const allLongs = myUploads.filter((v) => v.type === 'long' && !v.isShort);
    return { videos, shorts, fullMovies, privSched, drafts, allLongs };
  }, [myUploads]);

  const filteredLongVideos = useMemo(() => {
    if (videoSubFilter === 'videos') return folderCounts.videos;
    if (videoSubFilter === 'movies') return folderCounts.fullMovies;
    if (videoSubFilter === 'private') return folderCounts.privSched;
    if (videoSubFilter === 'drafts') return folderCounts.drafts;
    return folderCounts.allLongs;
  }, [folderCounts, videoSubFilter]);

  const openItem = (v: VideoItem, sec?: number) => {
    if (v.isShort || v.type === 'short') onOpenVibe(v.id);
    else onOpenVideo(v, sec);
  };

  const studioAnalytics = useMemo(() => {
    const totalViews = myUploads.reduce(
      (sum, v) => sum + Number(v.views || 0) + Number(liveMetrics?.viewIncrements?.[v.id] || 0),
      0
    );
    const totalLikes = myUploads.reduce((sum, v) => sum + Number(v.likes || 0), 0);
    const subscribers =
      (user?.vibeCount || 0) + (user ? Number(liveMetrics?.viberDeltas?.[user.id] || 0) : 0);
    const publicLongWatchHours = Math.round(
      myUploads
        .filter((v) => !v.isShort && v.type !== 'short' && isPublicStudioItem(v))
        .reduce((sum, v) => {
          const views = Number(v.views || 0) + Number(liveMetrics?.viewIncrements?.[v.id] || 0);
          const avgRetentionSec = Math.max(30, Math.min(Number(v.durationSec || 120), 240));
          const liveWatchedSec = Number(liveMetrics?.watchSecondsByVideo?.[v.id] || 0);
          return sum + (views * avgRetentionSec + liveWatchedSec) / 3600;
        }, 0)
    );
    const publicVibesViews = myUploads
      .filter((v) => (v.isShort || v.type === 'short') && isPublicStudioItem(v))
      .reduce(
        (sum, v) => sum + Number(v.views || 0) + Number(liveMetrics?.viewIncrements?.[v.id] || 0),
        0
      );
    const ownUploadBoostRevenue = myUploads.reduce(
      (sum, v) => sum + Number(liveMetrics?.cheerRevenueByVideo?.[v.id] || 0),
      0
    );
    const channelBoostRevenue = user
      ? Number(liveMetrics?.boostEarningsByChannel?.[user.id] || 0)
      : 0;
    const totalTrackedBoostRevenue = Number(liveMetrics?.totalCheerRevenue || 0);
    const creatorBoostBalance = Math.max(
      ownUploadBoostRevenue,
      channelBoostRevenue,
      totalTrackedBoostRevenue
    );
    const topVideo =
      myUploads.length > 0
        ? myUploads
            .slice()
            .sort(
              (a, b) =>
                Number(b.views || 0) +
                Number(liveMetrics?.viewIncrements?.[b.id] || 0) -
                (Number(a.views || 0) + Number(liveMetrics?.viewIncrements?.[a.id] || 0))
            )[0]
        : null;
    return {
      totalViews,
      totalLikes,
      subscribers,
      publicLongWatchHours,
      publicVibesViews,
      creatorBoostBalance,
      ownUploadBoostRevenue,
      totalTrackedBoostRevenue,
      topVideo,
    };
  }, [myUploads, liveMetrics, user]);

  const quickActionItems: {
    id: Exclude<YouSection, 'menu'>;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'your-videos', label: `${tr.yourVideos} 🎬`, icon: <Film className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'your-shorts', label: `${tr.yourShorts} 🔥`, icon: <Flame className="w-4 h-4 text-pink-500" /> },
    { id: 'vibe-posts', label: 'Vibe Posts ✨', icon: <Sparkles className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'liked', label: `${tr.likedVideos} 👍`, icon: <ThumbsUp className="w-4 h-4 text-pink-500" /> },
    { id: 'downloads', label: `${tr.downloads} 📥`, icon: <Download className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'history', label: `${tr.history} 🕒`, icon: <History className="w-4 h-4 text-purple-600" /> },
    { id: 'playlists', label: `${tr.playlists} 🔖`, icon: <Bookmark className="w-4 h-4 text-emerald-600" /> },
    { id: 'studio', label: `${tr.playVibeStudio} 📊`, icon: <BarChart3 className="w-4 h-4 text-[#0284C7]" /> },
  ];

  const handleQuickAction = (id: Exclude<YouSection, 'menu'>) => {
    onSelectSection(id);
  };

  return (
    <div className={`${isDesktopMode ? 'max-w-5xl' : 'max-w-[540px]'} mx-auto px-3 pt-4 pb-24 space-y-4`}>
      <input
        ref={thumbFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && editingVideoId) {
            onUpdateThumbnail(editingVideoId, f);
          }
          e.target.value = '';
          setEditingVideoId(null);
        }}
      />

      {/* Channel Summary & Account Drawer Card */}
      <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-5 text-[#0F172A] dark:text-white shadow-sm">
        {user ? (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={onOpenMyChannel}
              className="flex items-center gap-3 min-w-0 text-left group w-full"
            >
              <SmartImage
                src={user.avatar}
                alt={user.name}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-[#00D2FF] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h1 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#00D2FF] flex items-center gap-1.5 truncate">
                  <span className="truncate">{user.name}</span>
                  {user.verified && <BadgeCheck className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />}
                </h1>
                <p className="text-xs font-mono-tabular text-[#475569] dark:text-slate-300 truncate">@{user.handle}</p>
                {user.email && (
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                    <span className="truncate">{maskEmail(user.email)}</span>
                  </p>
                )}
                {user.mobile && (
                  <p className="text-[11px] font-mono-tabular text-[#64748B] dark:text-slate-400 truncate">
                    {user.mobile}
                  </p>
                )}
              </div>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onOpenMyChannel}
                className="h-9 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/15 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-white flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                <span className="truncate">{tr.yourChannel}</span>
              </button>
              <button
                type="button"
                onClick={onEditChannel}
                className="h-9 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/15 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-white flex items-center justify-center gap-1.5"
              >
                <UserCog className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="truncate">{tr.edit}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSignOut?.();
                  onToast?.('Signed out cleanly');
                }}
                className="h-9 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="min-w-0 space-y-3">
            <div>
              <h1 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                {tr.yourLibrary} &amp; {tr.yourChannel}
              </h1>
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                Sign in with your Google / Gmail account to manage your channel, upload videos, and access PlayVibe Studio.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onGoogleSignIn) {
                    void onGoogleSignIn();
                  } else if (onSignIn) {
                    onSignIn();
                  } else {
                    onOpenMenu();
                  }
                }}
                className="h-10 px-4 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0B0C10] text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-90 transition-opacity shadow-sm"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                onClick={() => (onSignIn ? onSignIn() : onOpenMenu())}
                className="h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 border border-[#E2E8F0] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-slate-200 hover:border-[#00D2FF]"
              >
                Other Sign-In Options
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Clean Quick-Action Pills (Single row when viewing sub-pages, clean grid on You main screen) */}
      {activeSection === 'menu' ? (
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {quickActionItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleQuickAction(item.id)}
              className="flex items-center gap-2.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] px-3.5 py-3 text-left text-xs font-extrabold text-[#0F172A] dark:text-white shadow-xs transition-colors"
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => onSelectSection('menu')}
              className="px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 bg-[#0F172A] dark:bg-white/15 text-white inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{tr.back}</span>
            </button>
            {quickActionItems.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleQuickAction(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                  activeSection === t.id
                    ? 'bg-[#00D2FF] border-[#0284C7] text-[#0B0C10]'
                    : 'bg-[#FFFFFF] dark:bg-[#12131A] border-[#E2E8F0] dark:border-white/10 text-[#0F172A] dark:text-slate-200 hover:border-[#00D2FF]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* 1. Downloads 📥 */}
          {activeSection === 'downloads' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#00D2FF]" />
                  <span>{tr.downloads} 📥</span>
                </h2>
                {downloadedVideos.length > 0 && (
                  <span className="text-[11px] font-bold text-[#0284C7]">Ready Offline ✓</span>
                )}
              </div>

              {downloadedVideos.length === 0 ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  Tap Download ⬇️ on any Video or Vibes Short to save it offline here.
                </p>
              ) : (
                <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5'}>
                  {downloadedVideos.map((v) => {
                    const isShortItem = Boolean(v.isShort || v.type === 'short');
                    return (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-2.5 text-[#0F172A] dark:text-white"
                      >
                        <button
                          type="button"
                          onClick={() => openItem(v)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1"
                        >
                          <div
                            className={`relative rounded-xl overflow-hidden bg-slate-100 dark:bg-black/40 shrink-0 ${
                              isShortItem ? 'w-14 aspect-[9/16]' : 'w-24 aspect-video'
                            }`}
                          >
                            <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-[#00D2FF]">
                              {isShortItem ? 'Short 🔥' : 'Video 🎬'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] dark:text-white line-clamp-2">{v.title}</p>
                            <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5 truncate">
                              {v.channelName} · Offline ✓
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveOfflineDownload(v.id)}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0"
                          aria-label="Remove offline download"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 2. Your Long Videos 🎬 */}
          {activeSection === 'your-videos' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#00D2FF]" />
                  <span>{tr.yourVideos} 🎬 ({folderCounts.allLongs.length})</span>
                </h2>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {([
                    { id: 'all' as VideoSubFilter, label: `All (${folderCounts.allLongs.length})` },
                    { id: 'videos' as VideoSubFilter, label: `${tr.publicLabel} (${folderCounts.videos.length})` },
                    { id: 'movies' as VideoSubFilter, label: `Full Movies 🍿 (${folderCounts.fullMovies.length})` },
                    { id: 'private' as VideoSubFilter, label: `${tr.privateLabel} 🔒 (${folderCounts.privSched.length})` },
                    { id: 'drafts' as VideoSubFilter, label: `Drafts (${folderCounts.drafts.length})` },
                  ]).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVideoSubFilter(f.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border ${
                        videoSubFilter === f.id
                          ? 'bg-[#00D2FF] border-[#0284C7] text-[#0B0C10]'
                          : 'bg-[#FFFFFF] dark:bg-[#12131A] border-[#E2E8F0] dark:border-white/10 text-[#0F172A] dark:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {!user ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  Sign in to view and manage your uploaded 16:9 videos.
                </p>
              ) : filteredLongVideos.length === 0 ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  No 16:9 Long Videos uploaded here yet. Tap the + button in the bottom bar to upload!
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredLongVideos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-2.5 text-[#0F172A] dark:text-white"
                    >
                      <button
                        type="button"
                        onClick={() => openItem(v)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <div className="relative w-24 aspect-video rounded-xl overflow-hidden shrink-0 bg-slate-900">
                          <SmartImage
                            src={v.thumbnailUrl}
                            alt={v.title}
                            className="w-full h-full object-cover"
                          />
                          <DurationPill
                            durationSec={v.durationSec}
                            label={v.durationLabel}
                            isLive={v.isLive}
                            className="absolute bottom-1 right-1"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">{v.title}</p>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#475569] dark:text-slate-400 mt-0.5">
                            <span>{v.isFullMovie ? 'Full Movie 🍿' : 'Video 🎬'}</span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                v.isDraft
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  : v.visibility === 'Schedule ⏰'
                                  ? 'bg-cyan-50 text-[#0284C7] dark:bg-cyan-500/20 dark:text-[#00D2FF]'
                                  : v.visibility === 'Private 🔒'
                                  ? 'bg-slate-200 text-[#0F172A] dark:bg-white/15 dark:text-slate-200'
                                  : v.visibility === 'Unlisted 🔗'
                                  ? 'bg-purple-50 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300'
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              }`}
                            >
                              {v.visibility === 'Private 🔒' && !v.isDraft && <Lock className="w-2.5 h-2.5" />}
                              {v.visibility === 'Schedule ⏰' && !v.isDraft && <Clock className="w-2.5 h-2.5" />}
                              {(!v.visibility || v.visibility === 'Public 🌐' || v.visibility === 'public') && !v.isDraft && (
                                <Globe className="w-2.5 h-2.5" />
                              )}
                              <span>{formatVisibilityStatusBadge(v)}</span>
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {onEditVideo && (
                          <button
                            type="button"
                            onClick={() => onEditVideo(v)}
                            className="px-2.5 h-8 rounded-lg bg-[#0F0F0F] dark:bg-white/15 text-white text-[11px] font-bold flex items-center gap-1 hover:opacity-90"
                            title="Edit Video Details"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{tr.edit}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVideoId(v.id);
                            thumbFileInputRef.current?.click();
                          }}
                          className="px-2.5 h-8 rounded-lg bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/15 hover:border-[#00D2FF] text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1"
                          title="Edit Thumbnail"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Thumbnail</span>
                        </button>

                        {(v.isUserUpload || (user && (v.creatorUid === user.id || v.ownerId === user.id))) && (
                          <button
                            type="button"
                            onClick={() => onDeleteUserVideo(v.id)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0"
                            aria-label="Delete upload"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Your Short Videos 🔥 */}
          {activeSection === 'your-shorts' && (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-pink-500" />
                <span>{tr.yourShorts} 🔥 ({folderCounts.shorts.length})</span>
              </h2>

              {!user ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  Sign in to view and manage your uploaded 9:16 vertical Shorts.
                </p>
              ) : folderCounts.shorts.length === 0 ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  No 9:16 Shorts uploaded yet. Tap the + button in the bottom bar to upload a Vibe Short!
                </p>
              ) : (
                <div
                  className={
                    isDesktopMode
                      ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5'
                      : 'grid grid-cols-2 gap-2.5'
                  }
                >
                  {folderCounts.shorts.map((v) => (
                    <div
                      key={v.id}
                      className="pv-3d-short-card rounded-2xl bg-[#FFFFFF]/92 dark:bg-[#12131A]/90 backdrop-blur-md border border-[#E2E8F0] dark:border-white/10 overflow-hidden flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => openItem(v)}
                        className="relative aspect-[9/16] bg-slate-100 dark:bg-black/40 w-full text-left overflow-hidden"
                      >
                        <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <span className="absolute top-2 left-2 max-w-[calc(100%-16px)] truncate px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-[#00D2FF]">
                          {formatVisibilityStatusBadge(v)}
                        </span>
                        <div className="absolute bottom-2 left-2 right-2">
                          <p className="text-xs font-bold text-white line-clamp-2">{v.title}</p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 border-t border-[#E2E8F0] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12131A]">
                        <div className="flex items-center gap-2">
                          {onEditVideo && (
                            <button
                              type="button"
                              onClick={() => onEditVideo(v)}
                              className="text-[11px] font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1 hover:text-[#0284C7] dark:hover:text-[#00D2FF]"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{tr.edit}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVideoId(v.id);
                              thumbFileInputRef.current?.click();
                            }}
                            className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>Cover</span>
                          </button>
                        </div>
                        {(v.isUserUpload || (user && (v.creatorUid === user.id || v.ownerId === user.id))) && (
                          <button
                            type="button"
                            onClick={() => onDeleteUserVideo(v.id)}
                            className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                            aria-label="Delete Short"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3b. Vibe Posts ✨ */}
          {activeSection === 'vibe-posts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#00E5FF]" />
                  <span>Vibe Posts ✨ ({myVibePosts.length})</span>
                </h2>
                {onOpenShareVibePost && (
                  <button
                    type="button"
                    onClick={onOpenShareVibePost}
                    className="px-3 h-8 rounded-full bg-[#090D16] border border-[#00E5FF] text-[11px] font-extrabold text-[#00E5FF] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Share Vibe Post</span>
                  </button>
                )}
              </div>

              {!user ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  Sign in to share and manage your Vibe Posts ✨.
                </p>
              ) : myVibePosts.length === 0 ? (
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-6 text-center space-y-2.5">
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    No Vibe Posts shared yet. Post photos 🖼️, updates ✍️, or clickable PlayVibe links 🔗!
                  </p>
                  {onOpenShareVibePost && (
                    <button
                      type="button"
                      onClick={onOpenShareVibePost}
                      className="px-4 h-9 rounded-xl bg-[#0B0C10] border border-[#00E5FF] text-[#00E5FF] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Share a Vibe Post ✨</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {myVibePosts.map((post) => (
                    <VibePostCard
                      key={post.id}
                      post={post}
                      isVibed={Boolean(reactions.vibedPostIds?.includes(post.id))}
                      isCheered={Boolean(reactions.cheeredPostIds?.includes(post.id))}
                      votedOptionId={reactions.votedPollPosts?.[post.id] || null}
                      canDelete
                      onToggleVibe={(id) => onToggleVibePostFire?.(id)}
                      onToggleCheer={(id) => onToggleVibePostCheer?.(id)}
                      onVotePoll={(id, oid) => onVoteVibePostPoll?.(id, oid)}
                      onReply={(id, txt) => onReplyVibePost?.(id, txt)}
                      onShare={(p) => onShareVibePost?.(p)}
                      onDelete={onDeleteVibePost}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. Watch History 🕒 */}
          {activeSection === 'history' && (() => {
            const hq = historySearchQuery.trim().toLowerCase();
            const filteredHistory = hq
              ? historyItems.filter(
                  ({ video }) =>
                    (video.title || '').toLowerCase().includes(hq) ||
                    (video.channelName || '').toLowerCase().includes(hq) ||
                    (video.channelHandle || '').toLowerCase().includes(hq)
                )
              : historyItems;

            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-purple-500" />
                    <span>{tr.history} 🕒</span>
                  </h2>
                  {historyItems.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="px-3 h-8 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-500/25"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>

                {/* Search Watch History Input Bar */}
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={historySearchQuery}
                    onChange={(e) => setHistorySearchQuery(e.target.value)}
                    placeholder="Search watch history..."
                    aria-label="Search watch history"
                    className="w-full h-10 pl-10 pr-9 rounded-full bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 text-xs text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                  />
                  {historySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setHistorySearchQuery('')}
                      className="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400"
                      aria-label="Clear history search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {filteredHistory.length === 0 ? (
                  <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                    {hq
                      ? `No watch history matching "${historySearchQuery}".`
                      : 'Videos you watch will appear here automatically.'}
                  </p>
                ) : (
                  <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5'}>
                    {filteredHistory.map(({ video, progressSec }) => (
                      <div
                        key={video.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-2.5 text-[#0F172A] dark:text-white"
                      >
                        <button
                          type="button"
                          onClick={() => openItem(video, progressSec)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1"
                        >
                          <div className="relative w-24 aspect-video rounded-xl overflow-hidden shrink-0 bg-slate-900">
                            <SmartImage
                              src={video.thumbnailUrl}
                              alt={video.title}
                              className="w-full h-full object-cover"
                            />
                            {progressSec > 0 && video.durationSec > 0 && (
                              <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/30">
                                <div
                                  className="h-full bg-[#00D2FF]"
                                  style={{
                                    width: `${Math.min(100, Math.round((progressSec / video.durationSec) * 100))}%`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] dark:text-white line-clamp-2">{video.title}</p>
                            <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate mt-0.5">{video.channelName}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryMenuVideo({ video, progressSec })}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
                          aria-label={`History options for ${video.title}`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {historyMenuVideo && (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm"
                    onClick={() => setHistoryMenuVideo(null)}
                  >
                    <div
                      className="w-full max-w-lg rounded-t-3xl bg-[#FFFFFF] dark:bg-[#12131A] border-t border-[#E2E8F0] dark:border-white/10 p-5 text-[#0F172A] dark:text-white space-y-2 shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-white/10">
                        <p className="text-sm font-bold line-clamp-1 pr-4">
                          {historyMenuVideo.video.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => setHistoryMenuVideo(null)}
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                          aria-label="Close history item menu"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const target = historyMenuVideo;
                          setHistoryMenuVideo(null);
                          openItem(target.video, target.progressSec);
                        }}
                        className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
                      >
                        <Play className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        <span>Resume watching</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const id = historyMenuVideo.video.id;
                          setHistoryMenuVideo(null);
                          onRemoveHistoryItem(id);
                          onToast?.('Removed from watch history');
                        }}
                        className="w-full h-11 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 flex items-center gap-3 text-sm font-bold text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove from watch history</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 5. Watch Later 🔖 & Playlists */}
          {activeSection === 'playlists' && (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#00D2FF]" />
                <span>{tr.playlists} 🔖</span>
              </h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPl.trim()) return;
                  onCreatePlaylist(newPl.trim(), undefined, newPlVisibility);
                  setNewPl('');
                }}
                className="flex items-center gap-2 flex-wrap sm:flex-nowrap"
              >
                <input
                  type="text"
                  value={newPl}
                  onChange={(e) => setNewPl(e.target.value)}
                  placeholder="+ New playlist name..."
                  className="flex-1 min-w-[160px] h-10 rounded-xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 px-3 text-xs text-[#0F172A] dark:text-white placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    setNewPlVisibility((v) => (v === 'Public 🌐' ? 'Private 🔒' : 'Public 🌐'))
                  }
                  className="px-3 h-10 rounded-xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] whitespace-nowrap flex items-center gap-1"
                >
                  {newPlVisibility === 'Private 🔒' ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>{newPlVisibility}</span>
                </button>
                <button
                  type="submit"
                  className="px-4 h-10 rounded-xl bg-[#00D2FF] text-[#0B0C10] text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </form>

              <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5'}>
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-3.5 space-y-2 text-[#0F172A] dark:text-white">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPlaylistId(selectedPlaylistId === 'pl-liked-videos' ? null : 'pl-liked-videos')
                    }
                    className="w-full flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                        <ThumbsUp className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{tr.likedVideos} 👍</p>
                        <p className="text-xs text-[#475569] dark:text-slate-400">
                          {likedVideos.length} videos · Private 🔒
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0284C7] dark:text-[#00D2FF]">
                      {selectedPlaylistId === 'pl-liked-videos' ? 'Hide' : 'Open'}
                    </span>
                  </button>
                  {selectedPlaylistId === 'pl-liked-videos' && (
                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
                      {likedVideos.length > 0 && onPlayPlaylist && (
                        <div className="flex items-center gap-1.5 flex-wrap pb-1">
                          <button
                            type="button"
                            onClick={() => onPlayPlaylist(likedVideos.map((v) => v.id))}
                            className="h-8 px-3 rounded-full pv-gradient-bg text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm"
                          >
                            <Play className="w-3 h-3 fill-white" />
                            <span>Play All</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPlayPlaylist(likedVideos.map((v) => v.id), { shuffle: true })}
                            className="h-8 px-3 rounded-full bg-[#F8FAFC] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-[11px] font-bold text-[#0F172A] dark:text-white inline-flex items-center gap-1"
                          >
                            <Shuffle className="w-3 h-3 text-[#0284C7] dark:text-[#00D2FF]" />
                            <span>Shuffle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (onToggleQueueLoop) {
                                onToggleQueueLoop();
                              } else {
                                onPlayPlaylist(likedVideos.map((v) => v.id), { loop: true });
                              }
                            }}
                            className={`h-8 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                              queueLoop
                                ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                                : 'bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/10 text-[#0F172A] dark:text-white'
                            }`}
                          >
                            <Repeat className="w-3 h-3" />
                            <span>Loop</span>
                          </button>
                        </div>
                      )}
                      {likedVideos.length === 0 ? (
                        <p className="text-xs text-[#475569] dark:text-slate-400">Videos and Shorts you like will appear here.</p>
                      ) : (
                        likedVideos.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => openItem(v)}
                            className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 p-1.5 rounded-lg"
                          >
                            <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 aspect-video rounded object-cover shrink-0" />
                            <span className="text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-1">{v.title}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {(Array.isArray(playlists) ? playlists : []).map((pl) => {
                  const expanded = selectedPlaylistId === pl.id;
                  const plIds = Array.isArray(pl?.videoIds) ? pl.videoIds : [];
                  const plVideos = combined.filter((v) => plIds.includes(v.id));
                  const isWatchLater = pl.id === 'pl-watch-later';
                  return (
                    <div
                      key={pl.id}
                      className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-3.5 space-y-2 text-[#0F172A] dark:text-white"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlaylistId(expanded ? null : pl.id)}
                        className="w-full flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isWatchLater && (
                            <span className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-[#0284C7] dark:text-[#00D2FF] flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                              {isWatchLater ? `${tr.watchLater} 🕒` : pl.name}
                            </p>
                            <p className="text-xs text-[#475569] dark:text-slate-400">
                              {plVideos.length} videos · {pl.visibility || 'Public 🌐'}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] shrink-0">
                          {expanded ? 'Hide' : 'Open'}
                        </span>
                      </button>
                      {expanded && (
                        <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
                          {plVideos.length > 0 && onPlayPlaylist && (
                            <div className="flex items-center gap-1.5 flex-wrap pb-1">
                              <button
                                type="button"
                                onClick={() => onPlayPlaylist(plVideos.map((v) => v.id))}
                                className="h-8 px-3 rounded-full pv-gradient-bg text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm"
                              >
                                <Play className="w-3 h-3 fill-white" />
                                <span>Play All</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onPlayPlaylist(plVideos.map((v) => v.id), { shuffle: true })}
                                className="h-8 px-3 rounded-full bg-[#F8FAFC] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-[11px] font-bold text-[#0F172A] dark:text-white inline-flex items-center gap-1"
                              >
                                <Shuffle className="w-3 h-3 text-[#0284C7] dark:text-[#00D2FF]" />
                                <span>Shuffle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (onToggleQueueLoop) {
                                    onToggleQueueLoop();
                                  } else {
                                    onPlayPlaylist(plVideos.map((v) => v.id), { loop: true });
                                  }
                                }}
                                className={`h-8 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                                  queueLoop
                                    ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                                    : 'bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/10 text-[#0F172A] dark:text-white'
                                }`}
                              >
                                <Repeat className="w-3 h-3" />
                                <span>Loop</span>
                              </button>
                            </div>
                          )}
                          {plVideos.length === 0 ? (
                            <p className="text-xs text-[#475569] dark:text-slate-400">No videos saved in this playlist yet.</p>
                          ) : (
                            plVideos.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => openItem(v)}
                                className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 p-1.5 rounded-lg"
                              >
                                <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 aspect-video rounded object-cover shrink-0" />
                                <span className="text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-1">{v.title}</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5b. Liked Videos 👍 */}
          {activeSection === 'liked' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <ThumbsUp className="w-4 h-4 text-pink-500" />
                  <span>{tr.likedVideos} 👍 ({likedVideos.length})</span>
                </h2>
              </div>

              {likedVideos.length === 0 ? (
                <p className="text-xs text-[#475569] dark:text-slate-400 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-5 text-center">
                  Tap Like 👍 on any Video or Vibe Short to save it here.
                </p>
              ) : (
                <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5'}>
                  {likedVideos.map((v) => {
                    const isShortItem = Boolean(v.isShort || v.type === 'short');
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => openItem(v)}
                        className="flex items-center gap-3 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] p-2.5 text-left text-[#0F172A] dark:text-white transition-colors"
                      >
                        <div
                          className={`relative rounded-xl overflow-hidden bg-slate-100 dark:bg-black/40 shrink-0 ${
                            isShortItem ? 'w-14 aspect-[9/16]' : 'w-24 aspect-video'
                          }`}
                        >
                          <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                          {isShortItem ? (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-white">
                              Vibe
                            </span>
                          ) : (
                            <DurationPill
                              durationSec={v.durationSec}
                              label={v.durationLabel}
                              isLive={v.isLive}
                              className="absolute bottom-1 right-1"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-white line-clamp-2">{v.title}</p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5 truncate">
                            {v.channelName} · {formatCompactCount(v.views)} views
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. Creator Dashboard, Analytics & PlayVibe Studio */}
          {activeSection === 'studio' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                      <span>Creator Dashboard &amp; Analytics</span>
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Track channel growth, top content, and manage your uploads
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {onUploadLongVideo && (
                      <button
                        type="button"
                        onClick={onUploadLongVideo}
                        className="h-8 px-3 rounded-xl bg-[#00D2FF] hover:bg-[#00BAE5] text-[#090D16] text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Upload Video</span>
                      </button>
                    )}
                    {onCreateShortVideo && (
                      <button
                        type="button"
                        onClick={onCreateShortVideo}
                        className="h-8 px-3 rounded-xl bg-[#0F172A] dark:bg-white/10 text-white text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <Flame className="w-3.5 h-3.5 text-pink-400" />
                        <span>Create Vibe</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Analytics Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-3">
                    <p className="text-[11px] font-bold text-[#475569] dark:text-slate-400">Total Views</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-[#0F172A] dark:text-white mt-0.5">
                      {formatCompactCount(studioAnalytics.totalViews)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-3">
                    <p className="text-[11px] font-bold text-[#475569] dark:text-slate-400">Watch Time Hours</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-[#0284C7] dark:text-[#00D2FF] mt-0.5">
                      {studioAnalytics.publicLongWatchHours.toLocaleString()} hrs
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-3">
                    <p className="text-[11px] font-bold text-[#475569] dark:text-slate-400">Total Vibers</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-purple-600 dark:text-purple-400 mt-0.5">
                      {formatCompactCount(studioAnalytics.subscribers)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-3">
                    <p className="text-[11px] font-bold text-[#475569] dark:text-slate-400">Vibe Boost ⚡ Earnings</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-emerald-600 dark:text-emerald-400 mt-0.5">
                      ₹{studioAnalytics.creatorBoostBalance.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Top Performing Video / Vibe */}
                {studioAnalytics.topVideo ? (
                  <div className="rounded-xl bg-cyan-50/70 dark:bg-[#00D2FF]/10 border border-cyan-200 dark:border-[#00D2FF]/30 p-3 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#00D2FF]">
                      Top Performing {studioAnalytics.topVideo.isShort ? 'Vibe Short 🔥' : 'Video 🎬'}
                    </p>
                    <button
                      type="button"
                      onClick={() => openItem(studioAnalytics.topVideo!)}
                      className="w-full flex items-center gap-3 text-left"
                    >
                      <SmartImage
                        src={studioAnalytics.topVideo.thumbnailUrl}
                        alt={studioAnalytics.topVideo.title}
                        className="w-20 aspect-video rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-[#0F172A] dark:text-white line-clamp-1">
                          {studioAnalytics.topVideo.title}
                        </p>
                        <p className="text-[11px] text-[#475569] dark:text-slate-300 font-mono-tabular mt-0.5">
                          {formatCompactCount(studioAnalytics.topVideo.views)} views ·{' '}
                          {formatCompactCount(studioAnalytics.topVideo.likes)} likes
                        </p>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-4 text-center text-xs text-[#475569] dark:text-slate-400">
                    {user
                      ? 'Upload your first Long Video or Vibe Short to see live performance analytics here.'
                      : 'Sign in with Google and upload a Video or Vibe Short to view your Creator Analytics.'}
                  </div>
                )}

                {/* Content Manager List (Edit Title, Thumbnail, Description, Lyrics, Visibility or Delete) */}
                {myUploads.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                        Content Manager ({myUploads.length})
                      </p>
                      <span className="text-[10px] text-slate-400">
                        Title · Thumbnail · Lyrics · Visibility
                      </span>
                    </div>
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                      {myUploads.map((v) => {
                        const isEditingSchedule = scheduleEditorTarget?.videoId === v.id;
                        const effectiveSchedStr =
                          isEditingSchedule
                            ? scheduleEditorTarget.scheduledAt
                            : v.scheduledAt || defaultScheduleDateTime();
                        const { date: schedDate, time: schedTime } = splitScheduleDateTime(effectiveSchedStr);
                        const nowDt = new Date();
                        const pad = (n: number) => String(n).padStart(2, '0');
                        const todayDate = `${nowDt.getFullYear()}-${pad(nowDt.getMonth() + 1)}-${pad(nowDt.getDate())}`;

                        return (
                          <div
                            key={v.id}
                            className="flex flex-col gap-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-2.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openItem(v)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                              >
                                <SmartImage
                                  src={v.thumbnailUrl}
                                  alt={v.title}
                                  className="w-16 aspect-video rounded-lg object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                                    {v.title}
                                  </p>
                                  <p className="text-[10px] text-[#475569] dark:text-slate-400 truncate">
                                    {v.isShort ? 'Vibe Short' : 'Long Video'} ·{' '}
                                    {formatCompactCount(v.views)} views ·{' '}
                                    <span className="font-bold text-[#0284C7] dark:text-[#00D2FF]">
                                      {formatVisibilityStatusBadge(v)}
                                    </span>
                                    {Array.isArray(v.lyrics) && v.lyrics.length > 0 ? ' · Lyrics 🎵' : ''}
                                  </p>
                                </div>
                              </button>
                              <div className="flex items-center gap-1.5 flex-wrap shrink-0 justify-end">
                                {onUpdateVideoVisibility && (
                                  <select
                                    aria-label={`Visibility for ${v.title}`}
                                    value={
                                      isEditingSchedule
                                        ? 'Schedule ⏰'
                                        : v.visibility === 'Unlisted 🔗' ||
                                          v.visibility === 'Private 🔒' ||
                                          v.visibility === 'Schedule ⏰'
                                        ? v.visibility
                                        : 'Public 🌐'
                                    }
                                    onChange={(e) => {
                                      const nextVis = e.target.value as VisibilityMode;
                                      if (nextVis === 'Schedule ⏰') {
                                        setScheduleEditorTarget({
                                          videoId: v.id,
                                          scheduledAt: v.scheduledAt || defaultScheduleDateTime(),
                                        });
                                      } else {
                                        if (isEditingSchedule) setScheduleEditorTarget(null);
                                        onUpdateVideoVisibility(v.id, nextVis);
                                      }
                                    }}
                                    className="h-7 px-2 rounded-lg bg-[#FFFFFF] dark:bg-[#151932] border border-[#CBD5E1] dark:border-white/15 text-[10px] font-bold text-[#0F172A] dark:text-white"
                                  >
                                    <option value="Public 🌐">Public 🌐</option>
                                    <option value="Unlisted 🔗">Unlisted 🔗</option>
                                    <option value="Private 🔒">Private 🔒</option>
                                    <option value="Schedule ⏰">Schedule ⏰</option>
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingVideoId(v.id);
                                    thumbFileInputRef.current?.click();
                                  }}
                                  className="h-7 px-2 rounded-lg bg-[#FFFFFF] dark:bg-white/10 border border-[#E2E8F0] dark:border-white/15 text-[#0284C7] dark:text-[#00D2FF] text-[10px] font-bold inline-flex items-center gap-1"
                                  title="Change Thumbnail"
                                >
                                  <ImagePlus className="w-3 h-3" />
                                  <span>Thumb</span>
                                </button>
                                {onEditVideo && (
                                  <button
                                    type="button"
                                    onClick={() => onEditVideo(v)}
                                    className="h-7 px-2.5 rounded-lg bg-[#0F172A] dark:bg-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>{tr.edit}</span>
                                  </button>
                                )}
                                {(v.isUserUpload || (user && (v.creatorUid === user.id || v.ownerId === user.id))) && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteUserVideo(v.id)}
                                    className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center"
                                    aria-label={`Delete ${v.title}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {isEditingSchedule && onUpdateVideoVisibility && (
                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/10">
                                <input
                                  type="date"
                                  min={todayDate}
                                  value={schedDate}
                                  onChange={(e) =>
                                    setScheduleEditorTarget({
                                      videoId: v.id,
                                      scheduledAt: `${e.target.value || todayDate}T${schedTime}`,
                                    })
                                  }
                                  className="h-8 px-2 rounded-lg bg-[#FFFFFF] dark:bg-[#151932] border border-[#CBD5E1] dark:border-white/15 text-[11px] font-semibold text-[#0F172A] dark:text-white"
                                />
                                <input
                                  type="time"
                                  value={schedTime}
                                  onChange={(e) =>
                                    setScheduleEditorTarget({
                                      videoId: v.id,
                                      scheduledAt: `${schedDate}T${e.target.value || schedTime}`,
                                    })
                                  }
                                  className="h-8 px-2 rounded-lg bg-[#FFFFFF] dark:bg-[#151932] border border-[#CBD5E1] dark:border-white/15 text-[11px] font-semibold text-[#0F172A] dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const ms = Date.parse(effectiveSchedStr);
                                    if (Number.isNaN(ms) || ms <= Date.now()) {
                                      onToast?.('Please pick a future Date & Time');
                                      return;
                                    }
                                    onUpdateVideoVisibility(v.id, 'Schedule ⏰', effectiveSchedStr);
                                    setScheduleEditorTarget(null);
                                  }}
                                  className="h-8 px-3 rounded-lg bg-[#00D2FF] text-[#090D16] text-[11px] font-extrabold"
                                >
                                  Set Schedule
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setScheduleEditorTarget(null)}
                                  className="h-8 px-2.5 rounded-lg bg-slate-200 dark:bg-white/10 text-[11px] font-bold text-[#0F172A] dark:text-white"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {/* Creator Studio Earnings & UPI Payout Card */}
                <div className="rounded-xl bg-gradient-to-br from-cyan-50/90 via-purple-50/80 to-amber-50/80 dark:from-[#0D1322] dark:via-[#15132B] dark:to-[#1B141A] border border-purple-300/60 dark:border-purple-500/35 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl pv-prism-badge flex items-center justify-center shadow-sm shrink-0">
                        <Zap className="w-4 h-4 text-white fill-white" />
                      </span>
                      <div>
                        <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
                          Creator Studio Earnings
                        </h3>
                        <p className="text-[11px] text-[#475569] dark:text-slate-300">
                          Vibe Boost ⚡ fan support balance &amp; UPI payouts
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-extrabold font-mono-tabular text-[#0F172A] dark:text-white">
                        ₹{studioAnalytics.creatorBoostBalance.toLocaleString()}
                      </p>
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        Vibe Boost Balance
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanUpi = upiInput.trim();
                      if (cleanUpi && !cleanUpi.includes('@')) {
                        setUpiSavedMsg('Enter a valid UPI ID (e.g. name@okaxis)');
                        return;
                      }
                      onSaveUpiId?.(cleanUpi);
                      setUpiSavedMsg(cleanUpi ? `Saved payout UPI: ${cleanUpi} ✓` : 'UPI ID cleared');
                      window.setTimeout(() => setUpiSavedMsg(''), 2600);
                    }}
                    className="pt-2 border-t border-purple-200/70 dark:border-white/10 space-y-2"
                  >
                    <label className="text-[11px] font-bold text-[#0F172A] dark:text-slate-200 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                      <span>UPI ID for Creator Payouts</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={upiInput}
                        onChange={(e) => setUpiInput(e.target.value)}
                        placeholder="yourname@okaxis / 9876543210@ybl"
                        className="flex-1 h-9 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#0B0C10] border border-[#CBD5E1] dark:border-white/15 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                      />
                      <button
                        type="submit"
                        className="h-9 px-3.5 rounded-xl bg-[#090D16] dark:bg-[#00D2FF] text-white dark:text-[#090D16] text-xs font-extrabold shrink-0 inline-flex items-center gap-1"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Save UPI</span>
                      </button>
                    </div>
                    {(upiSavedMsg || payoutSettings?.upiId) && (
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {upiSavedMsg || `Active Payout UPI: ${payoutSettings?.upiId} ✓`}
                      </p>
                    )}
                  </form>
                </div>

                {/* Partner Monetization Eligibility Tracker (Tier 1: 100 Vibers -> Tier 2: 500 Vibers + 1,000 Watch Hours or 50K Vibes Views) */}
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B0C10] border border-[#E2E8F0] dark:border-white/10 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
                        PlayVibe Partner Program — Monetization Criteria
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenPolicy('monetization')}
                      className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                    >
                      Read Full Rules →
                    </button>
                  </div>

                  {/* Milestone Tier 1: 100 Vibers (Vibe Boost Fan Support) */}
                  <div className="space-y-1 rounded-lg bg-purple-50/70 dark:bg-purple-500/10 border border-purple-200/70 dark:border-purple-500/25 p-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#0F172A] dark:text-white flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-purple-600 dark:text-[#00D2FF]" />
                        <span>Tier 1: Vibe Boost ⚡ Fan Support</span>
                      </span>
                      <span className="font-mono-tabular text-purple-700 dark:text-[#00D2FF]">
                        {formatCompactCount(studioAnalytics.subscribers)} / {MONETIZATION_TARGETS.VIBE_BOOST_VIBERS} Vibers
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full pv-prism-card"
                        style={{
                          width: `${Math.min(100, Math.round((studioAnalytics.subscribers / MONETIZATION_TARGETS.VIBE_BOOST_VIBERS) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Milestone Tier 2: 500 Vibers Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#0F172A] dark:text-slate-200">
                        Tier 2: Partner Monetization — Vibers (Subscribers)
                      </span>
                      <span className="font-mono-tabular text-[#0284C7] dark:text-[#00D2FF]">
                        {formatCompactCount(studioAnalytics.subscribers)} / {MONETIZATION_TARGETS.VIBERS.toLocaleString()} Vibers
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#00D2FF]"
                        style={{
                          width: `${Math.min(100, Math.round((studioAnalytics.subscribers / MONETIZATION_TARGETS.VIBERS) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* 1,000 Watch Hours Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#0F172A] dark:text-slate-200">
                        Valid Public Watch Hours (Last 12 Months)
                      </span>
                      <span className="font-mono-tabular text-[#0284C7] dark:text-[#00D2FF]">
                        {studioAnalytics.publicLongWatchHours.toLocaleString()} / {MONETIZATION_TARGETS.WATCH_HOURS.toLocaleString()} hrs
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.min(100, Math.round((studioAnalytics.publicLongWatchHours / MONETIZATION_TARGETS.WATCH_HOURS) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* OR 50K Vibes Views Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#0F172A] dark:text-slate-200">
                        OR Valid Public Vibes (Shorts) Views (Last 90 Days)
                      </span>
                      <span className="font-mono-tabular text-pink-600 dark:text-pink-400">
                        {formatCompactCount(studioAnalytics.publicVibesViews)} / 50K
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-pink-500"
                        style={{
                          width: `${Math.min(100, Math.round((studioAnalytics.publicVibesViews / MONETIZATION_TARGETS.SHORTS_VIEWS) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Standing & Security Checklist */}
                  <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>0 Active Community / Copyright Strikes</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>2-Step Verification &amp; Original Content</span>
                    </div>
                  </div>

                  {/* Policy Links inside Creator Studio */}
                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenPolicy('dmca')}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 text-[11px] font-bold text-[#0F172A] dark:text-slate-200 hover:border-[#00D2FF]"
                    >
                      Copyright Policy
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPolicy('prohibited')}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:border-rose-400 inline-flex items-center gap-1"
                    >
                      <Ban className="w-3 h-3" />
                      <span>Prohibited Content Rules</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPolicy('disclaimer')}
                      className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 text-[11px] font-bold text-[#0F172A] dark:text-slate-200 hover:border-[#00D2FF]"
                    >
                      Legal Disclaimer
                    </button>
                  </div>
                </div>
              </div>

              <PlayVibeStudioLauncherCard
                ownerPin={ownerPin}
                liveStudioUrl={liveStudioUrl}
                canManageOwnerConfig={canManageOwnerConfig}
                onSaveLiveStudioUrl={onSaveLiveStudioUrl}
                onToast={onToast}
              />
            </div>
          )}
        </section>
      )}

      {/* Clean Bottom Footer with Monetization, Copyright, Prohibited Rules, Disclaimer & Owner Credit */}
      <footer className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E2E8F0] dark:border-white/10 p-4 space-y-3 text-[#0F172A] dark:text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-white">
              Legal &amp; Policies
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenPolicy('monetization')}
            className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] hover:underline flex items-center gap-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Legal Center</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenPolicy('monetization')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            Monetization Criteria
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('dmca')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            {tr.copyright}
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('prohibited')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            Prohibited Content
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('disclaimer')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            Disclaimer
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('terms')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            {tr.terms}
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('privacy')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] dark:text-slate-200 transition-colors"
          >
            {tr.privacy}
          </button>
        </div>

        <p className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 text-center text-xs font-bold text-[#475569] dark:text-slate-400">
          Owner: Sharat Kumar • PlayVibe{' '}
          <span className="ml-1 font-mono-tabular text-[11px] font-semibold text-[#64748B] dark:text-slate-500">
            v3.0
          </span>
        </p>
      </footer>
    </div>
  );
};
