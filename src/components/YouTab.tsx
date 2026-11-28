import React, { useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Bookmark,
  Clock,
  Download,
  ExternalLink,
  Film,
  Flame,
  Globe,
  History,
  ImagePlus,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { PlaylistItem, ReactionsState, UserSession, VibePostItem, VideoItem } from '../types';
import { PlayVibeStudioLauncherCard } from './PlayVibeStudioModal';
import { PolicyType } from './PolicyModal';
import { SmartImage } from './SmartImage';
import { VibePostCard } from './VibePostCard';

export type YouSection =
  | 'menu'
  | 'downloads'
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
  ownerPin: string;
  liveStudioUrl: string;
  onSaveLiveStudioUrl: (url: string) => void;
  onOpenPlayVibeStudio: () => void;
  activeSection: YouSection;
  onSelectSection: (section: YouSection) => void;
  onSignIn: () => void;
  onOpenAccountSwitcher: () => void;
  onEditChannel: () => void;
  onOpenMyChannel: () => void;
  onOpenChannelPass: () => void;
  onOpenVideo: (video: VideoItem, startAtSec?: number) => void;
  onOpenVibe: (vibeId: string) => void;
  onCreatePlaylist: (name: string, initialVideoId?: string, visibility?: 'Public 🌐' | 'Private 🔒') => void;
  onDeleteUserVideo: (videoId: string) => void;
  onUpdateThumbnail: (videoId: string, file: File) => void;
  onRemoveOfflineDownload: (videoId: string) => void;
  onRemoveHistoryItem: (videoId: string) => void;
  onClearHistory: () => void;
  onOpenPolicy: (p: PolicyType) => void;
  vibePosts?: VibePostItem[];
  onOpenShareVibePost?: () => void;
  onToggleVibePostFire?: (postId: string) => void;
  onToggleVibePostCheer?: (postId: string) => void;
  onReplyVibePost?: (postId: string, text: string) => void;
  onShareVibePost?: (post: VibePostItem) => void;
  onDeleteVibePost?: (postId: string) => void;
  onToast?: (msg: string) => void;
}

type VideoSubFilter = 'all' | 'videos' | 'movies' | 'private';

function isPublicStudioItem(v: VideoItem): boolean {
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
  ownerPin,
  liveStudioUrl,
  onSaveLiveStudioUrl,
  onOpenPlayVibeStudio,
  activeSection,
  onSelectSection,
  onSignIn,
  onOpenAccountSwitcher,
  onEditChannel,
  onOpenMyChannel,
  onOpenChannelPass,
  onOpenVideo,
  onOpenVibe,
  onCreatePlaylist,
  onDeleteUserVideo,
  onUpdateThumbnail,
  onRemoveOfflineDownload,
  onRemoveHistoryItem,
  onClearHistory,
  onOpenPolicy,
  vibePosts = [],
  onOpenShareVibePost,
  onToggleVibePostFire,
  onToggleVibePostCheer,
  onReplyVibePost,
  onShareVibePost,
  onDeleteVibePost,
  onToast,
}) => {
  const thumbFileInputRef = useRef<HTMLInputElement>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [newPl, setNewPl] = useState('');
  const [newPlVisibility, setNewPlVisibility] = useState<'Public 🌐' | 'Private 🔒'>('Public 🌐');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>('pl-watch-later');
  const [videoSubFilter, setVideoSubFilter] = useState<VideoSubFilter>('all');

  const combined = useMemo(() => [...allVideos, ...allVibes], [allVideos, allVibes]);

  const historyItems = useMemo(
    () =>
      reactions.watchHistory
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
    offlineVideos.forEach((v) => map.set(v.id, combined.find((c) => c.id === v.id) || v));
    combined
      .filter((v) => reactions.downloadedIds.includes(v.id))
      .forEach((v) => {
        if (!map.has(v.id)) map.set(v.id, v);
      });
    return Array.from(map.values());
  }, [offlineVideos, combined, reactions.downloadedIds]);

  const likedVideos = useMemo(
    () => combined.filter((v) => reactions.likedIds.includes(v.id)),
    [combined, reactions.likedIds]
  );

  // Strict Gmail & Creator isolation for user's own uploads
  const myUploads = useMemo(() => {
    if (!user) return [];
    return combined.filter((v) => {
      if (v.ownerEmail) {
        return v.ownerEmail.toLowerCase() === user.email.toLowerCase();
      }
      return v.channelId === user.id || v.channelHandle.toLowerCase() === user.handle.toLowerCase();
    });
  }, [combined, user]);

  const myVibePosts = useMemo(() => {
    if (!user) return [];
    return vibePosts.filter((p) => {
      if (p.ownerEmail) {
        return p.ownerEmail.toLowerCase() === user.email.toLowerCase();
      }
      return p.channelId === user.id || p.channelHandle.toLowerCase() === user.handle.toLowerCase();
    });
  }, [vibePosts, user]);

  const folderCounts = useMemo(() => {
    const videos = myUploads.filter(
      (v) =>
        isPublicStudioItem(v) &&
        v.type === 'long' &&
        !v.isShort &&
        !(v.isFullMovie || v.category === 'Full Movies 🎬' || v.durationSec >= 900)
    );
    const shorts = myUploads.filter((v) => v.type === 'short' || v.isShort);
    const fullMovies = myUploads.filter(
      (v) =>
        isPublicStudioItem(v) &&
        v.type === 'long' &&
        !v.isShort &&
        (v.isFullMovie || v.category === 'Full Movies 🎬' || v.durationSec >= 900)
    );
    const privSched = myUploads.filter((v) => !v.isShort && !isPublicStudioItem(v));
    const allLongs = myUploads.filter((v) => v.type === 'long' && !v.isShort);
    return { videos, shorts, fullMovies, privSched, allLongs };
  }, [myUploads]);

  const filteredLongVideos = useMemo(() => {
    if (videoSubFilter === 'videos') return folderCounts.videos;
    if (videoSubFilter === 'movies') return folderCounts.fullMovies;
    if (videoSubFilter === 'private') return folderCounts.privSched;
    return folderCounts.allLongs;
  }, [folderCounts, videoSubFilter]);

  const openItem = (v: VideoItem, sec?: number) => {
    if (v.isShort || v.type === 'short') onOpenVibe(v.id);
    else onOpenVideo(v, sec);
  };

  const quickActionItems: {
    id: Exclude<YouSection, 'menu'>;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'your-videos', label: 'Your Long Videos 🎬', icon: <Film className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'your-shorts', label: 'Your Short Videos 🔥', icon: <Flame className="w-4 h-4 text-pink-500" /> },
    { id: 'vibe-posts', label: 'Vibe Posts ✨', icon: <Sparkles className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'downloads', label: 'Downloads 📥', icon: <Download className="w-4 h-4 text-[#0284C7]" /> },
    { id: 'history', label: 'Watch History 🕒', icon: <History className="w-4 h-4 text-purple-600" /> },
    { id: 'playlists', label: 'Watch Later 🔖', icon: <Bookmark className="w-4 h-4 text-emerald-600" /> },
    { id: 'studio', label: 'Open PlayVibe Studio 📊', icon: <BarChart3 className="w-4 h-4 text-[#0284C7]" /> },
  ];

  const handleQuickAction = (id: Exclude<YouSection, 'menu'>) => {
    if (id === 'studio' && liveStudioUrl.trim() && /^https?:\/\/\S+/i.test(liveStudioUrl.trim())) {
      onOpenPlayVibeStudio();
      return;
    }
    onSelectSection(id);
  };

  return (
    <div className="max-w-5xl mx-auto px-3 pt-4 pb-24 space-y-4">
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

      {/* Simple Channel Profile Card */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 sm:p-5 text-[#0F172A] shadow-sm">
        {user ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={onOpenMyChannel}
                className="flex items-center gap-3 min-w-0 text-left group"
              >
                <SmartImage
                  src={user.avatar}
                  alt={user.name}
                  className="w-14 h-14 rounded-full object-cover ring-2 ring-[#00D2FF] shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg font-extrabold text-[#0F172A] group-hover:text-[#0284C7] flex items-center gap-1.5 truncate">
                    <span className="truncate">{user.name}</span>
                    {user.verified && <BadgeCheck className="w-4 h-4 text-[#0284C7] shrink-0" />}
                  </h1>
                  <p className="text-xs font-mono-tabular text-[#475569] truncate">@{user.handle}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenAccountSwitcher}
                className="px-3 h-9 rounded-full bg-cyan-50 border border-cyan-200 text-[#0284C7] text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 hover:bg-cyan-100"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Switch</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onOpenMyChannel}
                className="h-9 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Channel</span>
              </button>
              <button
                type="button"
                onClick={onOpenChannelPass}
                className="h-9 rounded-xl bg-[#00D2FF] text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR Pass 🪪</span>
              </button>
              <button
                type="button"
                onClick={onEditChannel}
                className="h-9 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1"
              >
                <UserCog className="w-3.5 h-3.5 text-purple-600" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-base font-extrabold text-[#0F172A]">Sign in to Your PlayVibe</h1>
              <p className="text-xs text-[#475569] mt-1">
                Switch Gmail accounts in 1 tap and access your Videos, Shorts, Downloads &amp; Watch History.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenChannelPass}
                className="h-10 px-3.5 rounded-full bg-[#FFFFFF] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
              >
                <QrCode className="w-4 h-4 text-[#0284C7]" />
                <span>QR Pass 🪪</span>
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="h-10 px-5 rounded-full bg-[#00D2FF] text-[#0F172A] text-xs font-extrabold"
              >
                Sign In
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
              className="flex items-center gap-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] px-3.5 py-3 text-left text-xs font-extrabold text-[#0F172A] shadow-xs transition-colors"
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </section>
      ) : (
        <section className="space-y-4">
          {/* Quick-Switch Pills only (Single ← Back lives cleanly in TopHeader) */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {quickActionItems.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleQuickAction(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                  activeSection === t.id
                    ? 'bg-[#00D2FF] border-[#0284C7] text-[#0F172A]'
                    : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0F172A] hover:border-[#00D2FF]'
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
                  <span>Downloads 📥</span>
                </h2>
                {downloadedVideos.length > 0 && (
                  <span className="text-[11px] font-bold text-[#0284C7]">Ready Offline ✓</span>
                )}
              </div>

              {downloadedVideos.length === 0 ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  Tap Download ⬇️ on any Video or Vibes Short to save it offline here.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {downloadedVideos.map((v) => {
                    const isShortItem = Boolean(v.isShort || v.type === 'short');
                    return (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-[#0F172A]"
                      >
                        <button
                          type="button"
                          onClick={() => openItem(v)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1"
                        >
                          <div
                            className={`relative rounded-xl overflow-hidden bg-slate-100 shrink-0 ${
                              isShortItem ? 'w-14 aspect-[9/16]' : 'w-24 aspect-video'
                            }`}
                          >
                            <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-[#00D2FF]">
                              {isShortItem ? 'Short 🔥' : 'Video 🎬'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] line-clamp-2">{v.title}</p>
                            <p className="text-[11px] text-[#475569] mt-0.5 truncate">
                              {v.channelName} · Offline ✓
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveOfflineDownload(v.id)}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 shrink-0"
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
                  <span>Your Long Videos 🎬 ({folderCounts.allLongs.length})</span>
                </h2>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {([
                    { id: 'all' as VideoSubFilter, label: `All (${folderCounts.allLongs.length})` },
                    { id: 'videos' as VideoSubFilter, label: `Public (${folderCounts.videos.length})` },
                    { id: 'movies' as VideoSubFilter, label: `Full Movies 🍿 (${folderCounts.fullMovies.length})` },
                    { id: 'private' as VideoSubFilter, label: `Private 🔒 (${folderCounts.privSched.length})` },
                  ]).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVideoSubFilter(f.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border ${
                        videoSubFilter === f.id
                          ? 'bg-[#00D2FF] border-[#0284C7] text-[#0F172A]'
                          : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0F172A]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {!user ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  Sign in to view and manage your uploaded 16:9 videos.
                </p>
              ) : filteredLongVideos.length === 0 ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  No 16:9 Long Videos uploaded here yet. Tap the + button in the bottom bar to upload!
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredLongVideos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-[#0F172A]"
                    >
                      <button
                        type="button"
                        onClick={() => openItem(v)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <SmartImage
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-24 aspect-video rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] truncate">{v.title}</p>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#475569] mt-0.5">
                            <span>{v.isFullMovie ? 'Full Movie 🍿' : 'Video 🎬'}</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-[#0F172A]">
                              {v.visibility === 'Private 🔒' && <Lock className="w-2.5 h-2.5" />}
                              {v.visibility === 'Schedule ⏰' && <Clock className="w-2.5 h-2.5" />}
                              {(!v.visibility || v.visibility === 'Public 🌐') && <Globe className="w-2.5 h-2.5" />}
                              <span>{v.visibility || 'Public 🌐'}</span>
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVideoId(v.id);
                            thumbFileInputRef.current?.click();
                          }}
                          className="px-2.5 h-8 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[11px] font-bold text-[#0284C7] flex items-center gap-1"
                          title="Edit Thumbnail"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Thumbnail</span>
                        </button>

                        {v.isUserUpload && (
                          <button
                            type="button"
                            onClick={() => onDeleteUserVideo(v.id)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-50 shrink-0"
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
                <span>Your Short Videos 🔥 ({folderCounts.shorts.length})</span>
              </h2>

              {!user ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  Sign in to view and manage your uploaded 9:16 vertical Shorts.
                </p>
              ) : folderCounts.shorts.length === 0 ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  No 9:16 Shorts uploaded yet. Tap the + button in the bottom bar to upload a Vibe Short!
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {folderCounts.shorts.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] overflow-hidden flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => openItem(v)}
                        className="relative aspect-[9/16] bg-slate-100 w-full text-left overflow-hidden"
                      >
                        <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-[#00D2FF]">
                          {v.visibility || 'Public 🌐'}
                        </span>
                        <div className="absolute bottom-2 left-2 right-2">
                          <p className="text-xs font-bold text-white line-clamp-2">{v.title}</p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between px-2 py-1.5 border-t border-[#E2E8F0] bg-[#FFFFFF]">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVideoId(v.id);
                            thumbFileInputRef.current?.click();
                          }}
                          className="text-[11px] font-bold text-[#0284C7] flex items-center gap-1"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Cover</span>
                        </button>
                        {v.isUserUpload && (
                          <button
                            type="button"
                            onClick={() => onDeleteUserVideo(v.id)}
                            className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50"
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
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  Sign in to share and manage your Vibe Posts ✨.
                </p>
              ) : myVibePosts.length === 0 ? (
                <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-6 text-center space-y-2.5">
                  <p className="text-xs text-[#475569]">
                    No Vibe Posts shared yet. Post photos 🖼️, updates ✍️, or clickable PlayVibe links 🔗!
                  </p>
                  {onOpenShareVibePost && (
                    <button
                      type="button"
                      onClick={onOpenShareVibePost}
                      className="px-4 h-9 rounded-xl bg-[#090D16] border border-[#00E5FF] text-[#00E5FF] text-xs font-extrabold inline-flex items-center gap-1.5"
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
                      canDelete
                      onToggleVibe={(id) => onToggleVibePostFire?.(id)}
                      onToggleCheer={(id) => onToggleVibePostCheer?.(id)}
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
          {activeSection === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-purple-500" />
                  <span>Watch History 🕒</span>
                </h2>
                {historyItems.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="px-3 h-8 rounded-full bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600 flex items-center gap-1.5 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear History</span>
                  </button>
                )}
              </div>

              {historyItems.length === 0 ? (
                <p className="text-xs text-[#475569] rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-center">
                  Videos you watch will appear here automatically.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {historyItems.map(({ video, progressSec }) => (
                    <div
                      key={video.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-[#0F172A]"
                    >
                      <button
                        type="button"
                        onClick={() => openItem(video, progressSec)}
                        className="flex items-center gap-3 text-left min-w-0 flex-1"
                      >
                        <SmartImage
                          src={video.thumbnailUrl}
                          alt={video.title}
                          className="w-24 aspect-video rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] line-clamp-2">{video.title}</p>
                          <p className="text-[11px] text-[#475569] truncate mt-0.5">{video.channelName}</p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveHistoryItem(video.id)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                        aria-label={`Remove ${video.title} from Watch History`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. Watch Later 🔖 & Playlists */}
          {activeSection === 'playlists' && (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#00D2FF]" />
                <span>Watch Later 🔖</span>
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
                  className="flex-1 min-w-[160px] h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setNewPlVisibility((v) => (v === 'Public 🌐' ? 'Private 🔒' : 'Public 🌐'))
                  }
                  className="px-3 h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs font-bold text-[#0284C7] whitespace-nowrap flex items-center gap-1"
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
                  className="px-4 h-10 rounded-xl bg-[#00D2FF] text-[#0F172A] text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 space-y-2 text-[#0F172A]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPlaylistId(selectedPlaylistId === 'pl-liked-videos' ? null : 'pl-liked-videos')
                    }
                    className="w-full flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                        <ThumbsUp className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] truncate">Liked Videos 👍</p>
                        <p className="text-xs text-[#475569]">
                          {likedVideos.length} videos · Private 🔒
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0284C7]">
                      {selectedPlaylistId === 'pl-liked-videos' ? 'Hide' : 'Open'}
                    </span>
                  </button>
                  {selectedPlaylistId === 'pl-liked-videos' && (
                    <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                      {likedVideos.length === 0 ? (
                        <p className="text-xs text-[#475569]">Videos and Shorts you like will appear here.</p>
                      ) : (
                        likedVideos.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => openItem(v)}
                            className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 p-1.5 rounded-lg"
                          >
                            <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 aspect-video rounded object-cover shrink-0" />
                            <span className="text-xs font-semibold text-[#0F172A] line-clamp-1">{v.title}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {playlists.map((pl) => {
                  const expanded = selectedPlaylistId === pl.id;
                  const plVideos = combined.filter((v) => pl.videoIds.includes(v.id));
                  const isWatchLater = pl.id === 'pl-watch-later';
                  return (
                    <div
                      key={pl.id}
                      className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 space-y-2 text-[#0F172A]"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlaylistId(expanded ? null : pl.id)}
                        className="w-full flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isWatchLater && (
                            <span className="w-9 h-9 rounded-xl bg-cyan-50 text-[#0284C7] flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0F172A] truncate">{pl.name}</p>
                            <p className="text-xs text-[#475569]">
                              {plVideos.length} videos · {pl.visibility || 'Public 🌐'}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#0284C7] shrink-0">
                          {expanded ? 'Hide' : 'Open'}
                        </span>
                      </button>
                      {expanded && (
                        <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                          {plVideos.length === 0 ? (
                            <p className="text-xs text-[#475569]">No videos saved in this playlist yet.</p>
                          ) : (
                            plVideos.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => openItem(v)}
                                className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 p-1.5 rounded-lg"
                              >
                                <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 aspect-video rounded object-cover shrink-0" />
                                <span className="text-xs font-semibold text-[#0F172A] line-clamp-1">{v.title}</span>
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

          {/* 6. PlayVibe Studio Launcher Card */}
          {activeSection === 'studio' && (
            <PlayVibeStudioLauncherCard
              ownerPin={ownerPin}
              liveStudioUrl={liveStudioUrl}
              onSaveLiveStudioUrl={onSaveLiveStudioUrl}
              onToast={onToast}
            />
          )}
        </section>
      )}

      {/* Clean Bottom Footer with Terms, Privacy Policy, Copyright Policy & Owner Credit */}
      <footer className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 text-[#0F172A] shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#0284C7]" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
              Legal &amp; Policies 📜
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenPolicy('privacy')}
            className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Legal Center</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenPolicy('terms')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] transition-colors"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('privacy')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] transition-colors"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenPolicy('dmca')}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] transition-colors"
          >
            Copyright Policy
          </button>
        </div>

        <p className="pt-2 border-t border-[#E2E8F0] text-center text-xs font-bold text-[#475569]">
          Owner: Sharat Kumar • PlayVibe
        </p>
      </footer>
    </div>
  );
};
