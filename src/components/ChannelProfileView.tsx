import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  Info,
  Lock,
  Pencil,
  QrCode,
  Radio,
  Share2,
  Users,
  X,
} from 'lucide-react';
import {
  AlertLevel,
  CreatorChannel,
  PlaylistItem,
  ReactionsState,
  UserSession,
  VideoItem,
} from '../types';
import { ChannelPassTarget } from './ChannelCardModal';
import { ShareSheetModal } from './ShareSheetModal';
import { SmartImage } from './SmartImage';

interface ChannelProfileViewProps {
  channel: CreatorChannel;
  currentUser: UserSession | null;
  allVideos: VideoItem[];
  allVibes: VideoItem[];
  playlists: PlaylistItem[];
  reactions: ReactionsState;
  onBack: () => void;
  onRequireSignIn: (reason: string) => boolean;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onOpenVideo: (video: VideoItem) => void;
  onOpenVibe: (vibeId: string) => void;
  onEditChannel: () => void;
  onUpdateBanner?: (bannerDataUrl: string) => void;
  onUpdateAvatar?: (avatarDataUrl: string) => void;
  onOpenChannelQR: (target: ChannelPassTarget) => void;
  onUpdateThumbnail: (videoId: string, file: File) => void;
}

type ChannelFolderTab = 'Videos 🎬' | 'Shorts 🔥' | 'Full Movies 🍿' | 'Private 🔒';

function isItemFutureScheduled(v: VideoItem): boolean {
  if (v.visibility !== 'Schedule ⏰' || !v.scheduledAt) return false;
  const schedMs = Date.parse(v.scheduledAt);
  return !Number.isNaN(schedMs) && schedMs > Date.now();
}

function isItemPublic(v: VideoItem): boolean {
  if (v.visibility === 'Private 🔒' || v.visibility === 'Unlisted 🔗') return false;
  if (isItemFutureScheduled(v)) return false;
  return true;
}

export const ChannelProfileView: React.FC<ChannelProfileViewProps> = ({
  channel,
  currentUser,
  allVideos,
  allVibes,
  reactions,
  onBack,
  onRequireSignIn,
  onToggleVibe,
  onChangeAlert,
  onOpenVideo,
  onOpenVibe,
  onEditChannel,
  onUpdateBanner,
  onUpdateAvatar,
  onOpenChannelQR,
  onUpdateThumbnail,
}) => {
  const thumbEditInputRef = useRef<HTMLInputElement>(null);
  const bannerUploadInputRef = useRef<HTMLInputElement>(null);
  const avatarUploadInputRef = useRef<HTMLInputElement>(null);
  const [editingThumbVideoId, setEditingThumbVideoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ChannelFolderTab>('Videos 🎬');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [alertMenuOpen, setAlertMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [communityPost, setCommunityPost] = useState('');
  const [posts, setPosts] = useState<string[]>([
    `Welcome to ${channel.name}! Drop a Vibe ⚡ and explore our dedicated Videos, Shorts, and Full Movies folders.`,
  ]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2300);
  };

  const isOwner = Boolean(
    currentUser &&
      (currentUser.id === channel.id ||
        currentUser.handle.toLowerCase() === channel.handle.toLowerCase() ||
        (channel.email && currentUser.email.toLowerCase() === channel.email.toLowerCase()))
  );

  const isVibing = reactions.vibingChannels.includes(channel.id);
  const followerCount = channel.followers + (isVibing ? 1 : 0);
  const alertLevel: AlertLevel = reactions.alertPrefs[channel.id] || 'All Alerts';

  // Strict creator isolation: strictly ONLY this creator's own videos & Shorts
  const creatorItems = useMemo(() => {
    const combined = [...allVideos, ...allVibes];
    return combined.filter((v) => {
      const sameCreator =
        v.channelId === channel.id ||
        v.channelHandle.toLowerCase() === channel.handle.toLowerCase();
      if (!sameCreator) return false;
      if (!isOwner && !isItemPublic(v)) return false;
      return true;
    });
  }, [allVideos, allVibes, channel.id, channel.handle, isOwner]);

  const fullMoviesFolder = useMemo(
    () =>
      creatorItems.filter(
        (v) =>
          isItemPublic(v) &&
          v.type === 'long' &&
          !v.isShort &&
          (v.isFullMovie || v.category === 'Full Movies 🎬' || v.durationSec >= 900)
      ),
    [creatorItems]
  );

  const videosFolder = useMemo(
    () =>
      creatorItems.filter(
        (v) =>
          isItemPublic(v) &&
          v.type === 'long' &&
          !v.isShort &&
          !(v.isFullMovie || v.category === 'Full Movies 🎬' || v.durationSec >= 900)
      ),
    [creatorItems]
  );

  const shortsFolder = useMemo(
    () => creatorItems.filter((v) => isItemPublic(v) && v.type === 'short' && v.isShort),
    [creatorItems]
  );

  // Strict Gmail isolation for Private, Unlisted & Scheduled items
  const privateScheduledFolder = useMemo(() => {
    if (!isOwner || !currentUser) return [];
    return creatorItems.filter((v) => {
      if (isItemPublic(v)) return false;
      if (v.ownerEmail) {
        return v.ownerEmail.toLowerCase() === currentUser.email.toLowerCase();
      }
      return (
        v.channelId === currentUser.id ||
        v.channelHandle.toLowerCase() === currentUser.handle.toLowerCase()
      );
    });
  }, [creatorItems, isOwner, currentUser]);

  const openCreatorItem = (item: VideoItem) => {
    if (item.isShort) onOpenVibe(item.id);
    else onOpenVideo(item);
  };

  const folderTabs: ChannelFolderTab[] = isOwner
    ? ['Videos 🎬', 'Shorts 🔥', 'Full Movies 🍿', 'Private 🔒']
    : ['Videos 🎬', 'Shorts 🔥', 'Full Movies 🍿'];

  const renderLongCard = (vid: VideoItem) => (
    <div
      key={vid.id}
      className="flex flex-col gap-2 rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-2.5"
    >
      <button
        type="button"
        onClick={() => openCreatorItem(vid)}
        className="flex gap-3 text-left w-full"
      >
        <div className="relative w-36 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#0D1021]">
          <SmartImage src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono-tabular text-white">
            {vid.isLive ? 'LIVE' : vid.durationLabel}
          </span>
          {(vid.isFullMovie || vid.category === 'Full Movies 🎬') && (
            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-purple-600/90 text-[9px] font-extrabold text-white">
              FULL MOVIE 🎬
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold line-clamp-2">{vid.title}</p>
          <p className="text-[11px] text-slate-400 font-mono-tabular mt-1">{vid.publishedAt}</p>
          {isOwner && vid.visibility && vid.visibility !== 'Public 🌐' && (
            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-purple-500/20 text-[10px] font-bold text-purple-300">
              {vid.visibility === 'Private 🔒' && <Lock className="w-2.5 h-2.5" />}
              {vid.visibility === 'Schedule ⏰' && <Clock className="w-2.5 h-2.5" />}
              {vid.visibility === 'Unlisted 🔗' && <Globe className="w-2.5 h-2.5" />}
              <span>{vid.visibility}</span>
            </span>
          )}
        </div>
      </button>

      {isOwner && (
        <div className="flex items-center justify-end pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              setEditingThumbVideoId(vid.id);
              thumbEditInputRef.current?.click();
            }}
            className="px-2.5 py-1 rounded-lg bg-[#0D1021] border border-cyan-500/30 text-[11px] font-semibold text-[#00D2FF] flex items-center gap-1 hover:bg-cyan-500/15"
          >
            <ImagePlus className="w-3 h-3" />
            <span>Edit Thumbnail 🖼️</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0D1021] dark:bg-[#0D1021] bg-slate-50 text-slate-900 dark:text-white pb-24">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/60 text-xs font-extrabold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      <input
        ref={thumbEditInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && editingThumbVideoId) {
            onUpdateThumbnail(editingThumbVideoId, f);
          }
          e.target.value = '';
          setEditingThumbVideoId(null);
        }}
      />

      <input
        ref={bannerUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && onUpdateBanner) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onUpdateBanner(reader.result);
                showToast('Channel Cover Banner updated! 🎨');
              }
            };
            reader.readAsDataURL(f);
          }
          e.target.value = '';
        }}
      />

      <input
        ref={avatarUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && onUpdateAvatar) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onUpdateAvatar(reader.result);
                showToast('Channel Logo updated! ✓');
              }
            };
            reader.readAsDataURL(f);
          }
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="sticky top-0 z-20 h-12 px-3 bg-[#0D1021]/95 dark:bg-[#0D1021]/95 bg-white/95 backdrop-blur-md border-b border-cyan-500/20 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-2.5 rounded-full hover:bg-white/10 flex items-center gap-1.5 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <p className="text-xs font-bold truncate">{channel.name}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white"
            aria-label="Share Channel"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenChannelQR({
                name: channel.name,
                handle: channel.handle,
                avatar: channel.avatar,
                verified: channel.verified,
                followers: followerCount,
              })
            }
            className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#00D2FF]"
            aria-label="Channel QR Pass"
          >
            <QrCode className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Wide 16:4 Editable Channel Cover Banner */}
      <div className="max-w-5xl mx-auto sm:px-3.5 sm:pt-3">
        <div className="relative w-full aspect-[16/4] min-h-[104px] max-h-[260px] sm:rounded-2xl bg-[#151932] overflow-hidden border-b sm:border border-white/10">
          <SmartImage
            src={channel.bannerUrl}
            alt={`${channel.name} banner`}
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(to top, rgba(13,16,33,0.9) 0%, rgba(13,16,33,0.18) 60%, transparent 100%)',
            }}
          />
          {isOwner && (
            <button
              type="button"
              onClick={() => (onUpdateBanner ? bannerUploadInputRef.current?.click() : onEditChannel())}
              className="absolute top-3 right-3 px-3 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white flex items-center gap-1.5 hover:bg-black/90 shadow-lg"
            >
              <Camera className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span>Edit Banner</span>
            </button>
          )}
        </div>
      </div>

      {/* Profile Header */}
      <div className="max-w-5xl mx-auto px-3.5 -mt-8 sm:-mt-10 relative z-10 space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-end gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden ring-4 ring-[#0D1021] shadow-xl bg-[#151932]">
                <SmartImage src={channel.avatar} alt={channel.name} className="w-full h-full object-cover" />
              </div>
              {isOwner && onUpdateAvatar && (
                <button
                  type="button"
                  onClick={() => avatarUploadInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full pv-gradient-bg border-2 border-[#0D1021] flex items-center justify-center shadow"
                  aria-label="Edit Channel Logo"
                >
                  <Camera className="w-3.5 h-3.5 text-white" />
                </button>
              )}
            </div>
            <div className="min-w-0 pb-1">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                <span className="truncate">{channel.name}</span>
                {channel.verified && <BadgeCheck className="w-5 h-5 text-[#00D2FF] shrink-0" />}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-300 font-mono-tabular flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-slate-800 dark:text-white">
                  @{channel.handle} {channel.verified ? '✓' : ''}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Tappable About / Bio ℹ️ Card */}
        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="w-full text-left rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-3.5 hover:border-[#00D2FF]/50 transition-colors flex items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#00D2FF]">
              <Info className="w-3.5 h-3.5" />
              <span>About / Bio ℹ️</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
              {channel.bio || `Official PlayVibe channel for @${channel.handle}.`}
            </p>
            {channel.links.length > 0 && (
              <p className="text-[11px] font-semibold text-[#00D2FF] truncate">
                {channel.links[0].label}: {channel.links[0].url.replace(/^https?:\/\//, '')}
                {channel.links.length > 1 ? ` +${channel.links.length - 1} more` : ''}
              </p>
            )}
          </div>
          <span className="text-xs font-bold text-slate-400 flex items-center gap-0.5 shrink-0">
            <span>More</span>
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>

        {/* Owner Mode vs Visitor Mode Action Row */}
        {isOwner ? (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onEditChannel}
              className="h-10 rounded-xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border text-xs font-bold flex items-center justify-center gap-1"
            >
              <Pencil className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span className="truncate">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setCommunityOpen((o) => !o)}
              className="h-10 rounded-xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border text-xs font-bold flex items-center justify-center gap-1"
            >
              <Users className="w-3.5 h-3.5 text-pink-400" />
              <span className="truncate">Community</span>
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-10 rounded-xl pv-gradient-bg text-white text-xs font-bold flex items-center justify-center gap-1 shadow-md"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="truncate">Share 📲</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('Vibe with this creator')) return;
                onToggleVibe(channel.id);
              }}
              className={`flex-1 h-10 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                isVibing
                  ? 'bg-[#1E293B] border border-[#00E5FF] text-[#00E5FF]'
                  : 'pv-vibe-dynamic text-white shadow-lg shadow-pink-500/30'
              }`}
            >
              <span>{isVibing ? 'Vibing ✓' : 'Vibe ⚡'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAlertMenuOpen((o) => !o)}
                className="h-10 px-3.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-white pv-card-border text-xs font-bold flex items-center gap-1.5"
              >
                <Radio className="w-4 h-4 text-[#00D2FF]" />
                <span>{alertLevel === 'Off' ? 'None 🔕' : alertLevel === 'Top Picks' ? 'Personalised 🔔' : 'All 🔔'}</span>
              </button>
              {alertMenuOpen && (
                <div className="absolute right-0 top-12 z-30 w-44 rounded-2xl bg-[#151932] border border-cyan-500/35 p-1.5 shadow-2xl text-xs text-white">
                  {([
                    { lvl: 'All Alerts' as AlertLevel, label: 'All 🔔' },
                    { lvl: 'Top Picks' as AlertLevel, label: 'Personalised 🔔' },
                    { lvl: 'Off' as AlertLevel, label: 'None 🔕' },
                  ]).map((opt) => (
                    <button
                      key={opt.lvl}
                      type="button"
                      onClick={() => {
                        onChangeAlert(channel.id, opt.lvl);
                        setAlertMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl ${
                        alertLevel === opt.lvl ? 'pv-gradient-bg font-bold' : 'hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-10 px-3.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-white pv-card-border text-xs font-bold flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4 text-[#00D2FF]" />
              <span>Share 📲</span>
            </button>
          </div>
        )}

        {/* Owner Community Post Drawer */}
        {isOwner && communityOpen && (
          <div className="rounded-2xl bg-[#151932] border border-purple-500/35 p-4 text-white space-y-3">
            <h2 className="text-sm font-extrabold">Community Updates 👥</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!communityPost.trim()) return;
                setPosts((prev) => [communityPost.trim(), ...prev]);
                setCommunityPost('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={communityPost}
                onChange={(e) => setCommunityPost(e.target.value)}
                placeholder="Share a post with your Vibers..."
                className="flex-1 h-9 rounded-xl bg-[#0D1021] border border-white/15 px-3 text-xs text-white"
              />
              <button type="submit" className="px-4 h-9 rounded-xl pv-gradient-bg text-xs font-bold">
                Post
              </button>
            </form>
            <div className="space-y-2">
              {posts.map((p, idx) => (
                <div key={idx} className="rounded-xl bg-[#0D1021] p-3 text-xs text-slate-200">
                  {p}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Strictly Separated Channel Folders */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/10 pb-2">
          {folderTabs.map((tab) => {
            const count =
              tab === 'Videos 🎬'
                ? videosFolder.length
                : tab === 'Shorts 🔥'
                ? shortsFolder.length
                : tab === 'Full Movies 🍿'
                ? fullMoviesFolder.length
                : tab === 'Private 🔒'
                ? privateScheduledFolder.length
                : null;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? 'bg-[#00D2FF] text-[#0D1021]'
                    : 'bg-[#151932] dark:bg-[#151932] bg-slate-200 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count === null ? tab : `${tab} (${count})`}
              </button>
            );
          })}
        </div>

        {activeTab === 'Videos 🎬' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {videosFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-400 col-span-full">
                No long videos in @{channel.handle}&apos;s Videos 🎬 folder yet.
              </div>
            ) : (
              videosFolder.map(renderLongCard)
            )}
          </div>
        )}

        {activeTab === 'Shorts 🔥' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {shortsFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-400 col-span-full">
                No 9:16 Shorts in @{channel.handle}&apos;s Shorts 🔥 folder yet.
              </div>
            ) : (
              shortsFolder.map((sh) => (
                <div key={sh.id} className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021]">
                  <button
                    type="button"
                    onClick={() => openCreatorItem(sh)}
                    className="w-full h-full text-left"
                  >
                    <SmartImage src={sh.thumbnailUrl} alt={sh.title} className="w-full h-full object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 55%)' }}
                    />
                    <div className="absolute bottom-2 left-2 right-2">
                      <p className="text-xs font-bold text-white line-clamp-2">{sh.title}</p>
                    </div>
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingThumbVideoId(sh.id);
                        thumbEditInputRef.current?.click();
                      }}
                      className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/75 border border-white/20 text-[10px] font-bold text-white flex items-center gap-1"
                    >
                      <ImagePlus className="w-3 h-3 text-[#00D2FF]" />
                      <span>Cover</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'Full Movies 🍿' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fullMoviesFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-400 col-span-full flex flex-col items-center gap-2">
                <Film className="w-6 h-6 text-purple-400" />
                <span>No Full Movies uploaded in @{channel.handle}&apos;s Full Movies 🍿 folder yet.</span>
              </div>
            ) : (
              fullMoviesFolder.map(renderLongCard)
            )}
          </div>
        )}

        {activeTab === 'Private 🔒' && isOwner && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {privateScheduledFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-400 col-span-full">
                No Private 🔒, Unlisted 🔗, or Scheduled ⏰ uploads for {currentUser?.email}.
              </div>
            ) : (
              privateScheduledFolder.map(renderLongCard)
            )}
          </div>
        )}
      </div>

      {/* Tappable About / Bio ℹ️ Slide-Up Drawer */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAboutOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[84vh] rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 text-white p-5 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#00D2FF]" />
                <h2 className="text-base font-extrabold">About {channel.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
                aria-label="Close About Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto pt-4 space-y-4 text-xs">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Description</p>
                <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                  {channel.bio || `Welcome to @${channel.handle} on PlayVibe!`}
                </p>
              </div>

              {channel.links.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Links</p>
                  <div className="space-y-1.5">
                    {channel.links.map((lk) => (
                      <a
                        key={lk.url}
                        href={lk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-xl bg-[#0D1021] border border-white/10 hover:border-[#00D2FF]/50 text-[#00D2FF] font-semibold"
                      >
                        <span className="truncate">{lk.label}: {lk.url}</span>
                        <ExternalLink className="w-4 h-4 shrink-0 ml-2" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Channel Details</p>
                <div className="rounded-2xl bg-[#0D1021] border border-white/10 divide-y divide-white/10">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#00D2FF]" />
                      <span>Channel Handle</span>
                    </span>
                    <span className="font-mono-tabular font-bold">
                      @{channel.handle} {channel.verified ? '✓' : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-amber-400" />
                      <span>Joined PlayVibe</span>
                    </span>
                    <span className="font-mono-tabular font-bold">2026</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Channel Share Sheet (Copy Link 🔗 + WhatsApp 🟢 + Universal QR Code + Barcode) */}
      <ShareSheetModal
        open={shareOpen}
        heading="Share Channel 📲"
        title={`${channel.name} (@${channel.handle})`}
        shareUrl={
          typeof window !== 'undefined'
            ? `${window.location.origin}/?c=${encodeURIComponent(channel.handle)}`
            : `https://playvibe.app/@${channel.handle}`
        }
        shareText={`Watch ${channel.name} (@${channel.handle}) on PlayVibe:`}
        channelTarget={{
          name: channel.name,
          handle: channel.handle,
          avatar: channel.avatar,
          verified: channel.verified,
          followers: followerCount,
        }}
        onOpenQRCard={onOpenChannelQR}
        onClose={() => setShareOpen(false)}
        onToast={showToast}
      />
    </div>
  );
};
