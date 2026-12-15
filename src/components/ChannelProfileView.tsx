import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart2,
  BarChart3,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Eye,
  ExternalLink,
  Flame,
  Globe,
  ImagePlus,
  Info,
  Instagram,
  Link2,
  ListVideo,
  Lock,
  Mail,
  MapPin,
  MessageSquarePlus,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  QrCode,
  Radio,
  Repeat,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Twitter,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import {
  AlertLevel,
  CircleModerationMode,
  CircleSettings,
  CircleWhoCanPost,
  CreatorChannel,
  PlaylistItem,
  ReactionsState,
  UserSession,
  VibePollOption,
  VibePostItem,
  VideoItem,
} from '../types';
import {
  checkCirclePostModeration,
  formatCompactCount,
  formatRelativeTime,
  formatVisibilityStatusBadge,
  loadCircleSettings,
  saveCircleSettings,
  saveMediaBlob,
  safeArray,
} from '../utils/db';
import { BrandLogo } from './BrandLogo';
import { ChannelPassTarget } from './ChannelCardModal';
import { DurationPill } from './DurationPill';
import { copyTextSafely, ShareSheetModal } from './ShareSheetModal';
import { SmartImage } from './SmartImage';
import { VibeButtonWithSheet } from './VibeButtonWithSheet';
import { VibePostCard } from './VibePostCard';
import { VideoActionSheet } from './VideoActionSheet';
import { VipMembershipModal } from './VipMembershipModal';

interface ChannelProfileViewProps {
  channel: CreatorChannel;
  currentUser: UserSession | null;
  allVideos: VideoItem[];
  allVibes: VideoItem[];
  playlists: PlaylistItem[];
  reactions: ReactionsState;
  vibePosts?: VibePostItem[];
  onBack: () => void;
  onRequireSignIn: (reason: string) => boolean;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onOpenVideo: (video: VideoItem) => void;
  onOpenVibe: (vibeId: string) => void;
  onEditChannel: () => void;
  onOpenStudio?: () => void;
  onPlayPlaylist?: (videoIds: string[], opts?: { shuffle?: boolean; loop?: boolean }) => void;
  queueLoop?: boolean;
  onToggleQueueLoop?: () => void;
  onUpdateBanner?: (bannerDataUrl: string) => void;
  onUpdateAvatar?: (avatarDataUrl: string) => void;
  onOpenChannelQR: (target: ChannelPassTarget) => void;
  onUpdateThumbnail: (videoId: string, file: File) => void;
  onEditVideo?: (video: VideoItem) => void;
  onPublishVibePost?: (post: VibePostItem) => void;
  onToggleVibePostFire?: (postId: string) => void;
  onToggleVibePostCheer?: (postId: string) => void;
  onVoteVibePostPoll?: (postId: string, optionId: string) => void;
  onReplyVibePost?: (postId: string, text: string) => void;
  onShareVibePost?: (post: VibePostItem) => void;
  onDeleteVibePost?: (postId: string) => void;
  onToggleVipChannel?: (channelId: string, channelName?: string) => void;
  onPlayNextInQueue?: (video: VideoItem) => void;
  onToggleWatchLater?: (video: VideoItem) => void;
  onOpenPlaylistPicker?: (videoId: string) => void;
  onToggleDownload?: (videoId: string) => void;
  onHideVideo?: (videoId: string) => void;
  onDontRecommendChannel?: (video: VideoItem) => void;
  onReportVideo?: (videoId: string) => void;
  isViewerTopViber?: boolean;
  viewMode?: 'mobile' | 'desktop';
  tr?: TranslationMap;
}

type ChannelFolderTab =
  | 'Home'
  | 'Videos'
  | 'Vibes'
  | 'Live'
  | 'Playlists'
  | 'Posts'
  | 'About'
  | 'Membership'
  | 'Store'
  | 'Private 🔒';
type CircleFilterType = 'Featured' | 'Latest' | 'My Posts';
type ChannelVideoSort = 'Latest' | 'Popular' | 'Oldest';

function getPublishedAgeScore(v: VideoItem, idx: number): number {
  const idMatch = /^vid-(\d+)/.exec(v.id);
  if (idMatch) {
    return Math.max(0, (Date.now() - Number(idMatch[1])) / 60_000);
  }
  const p = (v.publishedAt || '').toLowerCase();
  if (!p || p.includes('just now') || p.includes('live')) return 0;
  if (p.includes('yesterday')) return 1440;
  const numMatch = /(\d+)/.exec(p);
  const n = numMatch ? Number(numMatch[1]) : idx + 1;
  if (p.includes('min') || p.includes('m ago')) return n;
  if (p.includes('hour') || p.includes('h ago')) return n * 60;
  if (p.includes('day') || p.includes('d ago')) return n * 1440;
  if (p.includes('week') || p.includes('w ago')) return n * 10080;
  if (p.includes('month') || p.includes('mo ago')) return n * 43200;
  if (p.includes('year') || p.includes('y ago')) return n * 525600;
  return 100_000 + idx;
}

function isItemFutureScheduled(v: VideoItem): boolean {
  if (v.visibility !== 'Schedule ⏰' || !v.scheduledAt) return false;
  const schedMs = Date.parse(v.scheduledAt);
  return !Number.isNaN(schedMs) && schedMs > Date.now();
}

function isItemPublic(v: VideoItem): boolean {
  if (v.isDraft) return false;
  if (v.visibility === 'Private 🔒' || v.visibility === 'Unlisted 🔗') return false;
  if (isItemFutureScheduled(v)) return false;
  return true;
}

function getSocialIcon(url: string) {
  const low = (url || '').toLowerCase();
  if (low.includes('youtube.com') || low.includes('youtu.be')) {
    return <Youtube className="w-4 h-4 text-rose-500 shrink-0" />;
  }
  if (low.includes('instagram.com')) {
    return <Instagram className="w-4 h-4 text-pink-500 shrink-0" />;
  }
  if (low.includes('twitter.com') || low.includes('x.com')) {
    return <Twitter className="w-4 h-4 text-sky-500 shrink-0" />;
  }
  return <Globe className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />;
}

function formatJoinedLabel(raw?: string): string {
  if (!raw) return 'Nov 2026';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export const ChannelProfileView: React.FC<ChannelProfileViewProps> = ({
  channel,
  currentUser,
  allVideos,
  allVibes,
  playlists,
  reactions,
  vibePosts = [],
  onBack,
  onRequireSignIn,
  onToggleVibe,
  onChangeAlert,
  onOpenVideo,
  onOpenVibe,
  onEditChannel,
  onOpenStudio,
  onPlayPlaylist,
  queueLoop = false,
  onToggleQueueLoop,
  onUpdateBanner,
  onUpdateAvatar,
  onOpenChannelQR,
  onUpdateThumbnail,
  onEditVideo,
  onPublishVibePost,
  onToggleVibePostFire,
  onToggleVibePostCheer,
  onVoteVibePostPoll,
  onReplyVibePost,
  onShareVibePost,
  onDeleteVibePost,
  onToggleVipChannel,
  onPlayNextInQueue,
  onToggleWatchLater,
  onOpenPlaylistPicker,
  onToggleDownload,
  onHideVideo,
  onDontRecommendChannel,
  onReportVideo,
  isViewerTopViber = false,
  viewMode = 'mobile',
  tr = DEFAULT_TR,
}) => {
  const isDesktopMode = viewMode === 'desktop';
  const thumbEditInputRef = useRef<HTMLInputElement>(null);
  const bannerUploadInputRef = useRef<HTMLInputElement>(null);
  const avatarUploadInputRef = useRef<HTMLInputElement>(null);
  const circlePhotoInputRef = useRef<HTMLInputElement>(null);
  const channelSearchInputRef = useRef<HTMLInputElement>(null);

  const [editingThumbVideoId, setEditingThumbVideoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ChannelFolderTab>('Home');
  const [videoSort, setVideoSort] = useState<ChannelVideoSort>('Latest');
  const [channelSearchQuery, setChannelSearchQuery] = useState('');
  const [moreVideo, setMoreVideo] = useState<VideoItem | null>(null);
  const [channelShareOpen, setChannelShareOpen] = useState(false);
  const [shareVideoTarget, setShareVideoTarget] = useState<VideoItem | null>(null);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Vibe Circle state
  const [circleFilter, setCircleFilter] = useState<CircleFilterType>('Latest');
  const [composerOpen, setComposerOpen] = useState(false);
  const [communityPost, setCommunityPost] = useState('');
  const [circlePhotoFile, setCirclePhotoFile] = useState<File | null>(null);
  const [circlePhotoPreview, setCirclePhotoPreview] = useState('');
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [postError, setPostError] = useState('');

  // Circle Settings bottom sheet (owner-only)
  const [circleSettingsOpen, setCircleSettingsOpen] = useState(false);
  const [circleSettings, setCircleSettings] = useState<CircleSettings>(() =>
    loadCircleSettings(channel.id)
  );
  const [blockedWordsInput, setBlockedWordsInput] = useState('');

  useEffect(() => {
    setCircleSettings(loadCircleSettings(channel.id));
  }, [channel.id]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2300);
  };

  const playVibeChannelUrl = `https://playvibe.app/@${channel.handle}`;

  const handleNativeShareChannel = () => {
    setChannelShareOpen(true);
  };

  const channelOwnerUid = channel.ownerUid || channel.id;
  const isOwner = Boolean(
    currentUser &&
      (currentUser.id === channelOwnerUid ||
        (channel.email &&
          currentUser.email &&
          currentUser.email.toLowerCase() === channel.email.toLowerCase()))
  );

  const isVibing = safeArray<string>(reactions?.vibingChannels).includes(channel.id);
  const isVipMember = safeArray<string>(reactions?.vipChannels).includes(channel.id);
  const followerCount = channel.followers + (isVibing ? 1 : 0);
  const isVipEligible = !isOwner && (channel.verified || followerCount >= 100);
  const alertLevel: AlertLevel = reactions?.alertPrefs?.[channel.id] || 'Top Picks';
  const watchLaterIds = safeArray<string>(
    safeArray(playlists).find((pl) => pl.id === 'pl-watch-later')?.videoIds
  );

  // Strict creator isolation: strictly ONLY this creator's own videos & Vibes
  const creatorItems = useMemo(() => {
    const combined = [
      ...(Array.isArray(allVideos) ? allVideos : []),
      ...(Array.isArray(allVibes) ? allVibes : []),
    ];
    return combined.filter((v) => {
      if (safeArray<string>(reactions?.hiddenVideoIds).includes(v.id)) return false;
      const sameCreator =
        v.channelId === channel.id ||
        v.creatorUid === channelOwnerUid ||
        v.ownerId === channelOwnerUid ||
        Boolean(
          channel.handle &&
            v.channelHandle &&
            v.channelHandle.toLowerCase() === channel.handle.toLowerCase()
        );
      if (!sameCreator) return false;
      if (!isOwner && !isItemPublic(v)) return false;
      return true;
    });
  }, [allVideos, allVibes, channel.id, channelOwnerUid, channel.handle, isOwner, reactions?.hiddenVideoIds]);

  const channelQueryLower = channelSearchQuery.trim().toLowerCase();

  const matchesChannelQuery = (v: VideoItem) => {
    if (!channelQueryLower) return true;
    return (
      (v.title || '').toLowerCase().includes(channelQueryLower) ||
      (v.description || '').toLowerCase().includes(channelQueryLower) ||
      (v.category || '').toLowerCase().includes(channelQueryLower) ||
      (Array.isArray(v.hashtags) && v.hashtags.some((h) => (h || '').toLowerCase().includes(channelQueryLower)))
    );
  };

  const videosFolder = useMemo(() => {
    const filtered = creatorItems
      .filter((v) => isItemPublic(v) && v.type === 'long' && !v.isShort && matchesChannelQuery(v))
      .map((v, idx) => ({ v, idx }));
    filtered.sort((a, b) => {
      if (videoSort === 'Popular') {
        return b.v.views - a.v.views;
      }
      const ageA = getPublishedAgeScore(a.v, a.idx);
      const ageB = getPublishedAgeScore(b.v, b.idx);
      return videoSort === 'Oldest' ? ageB - ageA : ageA - ageB;
    });
    return filtered.map((x) => x.v);
  }, [creatorItems, videoSort, channelQueryLower]);

  const vibesFolder = useMemo(
    () =>
      creatorItems.filter(
        (v) => isItemPublic(v) && v.type === 'short' && v.isShort && matchesChannelQuery(v)
      ),
    [creatorItems, channelQueryLower]
  );

  const liveFolder = useMemo(
    () => creatorItems.filter((v) => isItemPublic(v) && Boolean(v.isLive) && matchesChannelQuery(v)),
    [creatorItems, channelQueryLower]
  );

  const totalChannelViews = useMemo(
    () => creatorItems.reduce((sum, item) => sum + (Number(item.views) || 0), 0),
    [creatorItems]
  );

  const channelPlaylists = useMemo(() => {
    const creatorVideoIds = new Set(creatorItems.map((i) => i.id));
    const list = Array.isArray(playlists) ? playlists : [];
    return list.filter((pl) => {
      if (!isOwner && pl.visibility === 'Private 🔒') return false;
      if (isOwner) return true;
      return safeArray<string>(pl?.videoIds).some((id) => creatorVideoIds.has(id));
    });
  }, [playlists, creatorItems, isOwner]);

  const privateScheduledFolder = useMemo(() => {
    if (!isOwner || !currentUser) return [];
    return creatorItems.filter((v) => {
      if (isItemPublic(v)) return false;
      if (v.ownerEmail && currentUser.email) {
        return v.ownerEmail.toLowerCase() === currentUser.email.toLowerCase();
      }
      return (
        v.creatorUid === currentUser.id ||
        v.ownerId === currentUser.id ||
        v.channelId === currentUser.id
      );
    });
  }, [creatorItems, isOwner, currentUser]);

  const channelCommunityPosts = useMemo(
    () =>
      (Array.isArray(vibePosts) ? vibePosts : []).filter(
        (p) =>
          p.channelId === channel.id ||
          (p.channelHandle || '').toLowerCase() === (channel.handle || '').toLowerCase()
      ),
    [vibePosts, channel.id, channel.handle]
  );

  const filteredCirclePosts = useMemo(() => {
    const list = [...safeArray(channelCommunityPosts)];
    if (circleFilter === 'Featured') {
      return list
        .filter((p) => p.isFeatured || p.vibesCount >= 2 || (Array.isArray(p.pollOptions) && p.pollOptions.length > 0))
        .sort((a, b) => b.vibesCount + b.cheersCount - (a.vibesCount + a.cheersCount));
    }
    if (circleFilter === 'My Posts') {
      if (!currentUser) return [];
      return list.filter(
        (p) =>
          p.authorId === currentUser.id ||
          p.channelId === currentUser.id ||
          (p.channelHandle || '').toLowerCase() === (currentUser.handle || '').toLowerCase()
      );
    }
    return list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  }, [channelCommunityPosts, circleFilter, currentUser]);

  const canViewerPostInCircle = useMemo(() => {
    if (isOwner) return true;
    if (channel.vibeCircleOpen === false) return false;
    if (circleSettings.whoCanPost === 'Creator Only') return false;
    if (circleSettings.whoCanPost === 'Vibers Only') return isVibing;
    return true;
  }, [isOwner, channel.vibeCircleOpen, circleSettings.whoCanPost, isVibing]);

  const openCreatorItem = (item: VideoItem) => {
    if (item.isShort) onOpenVibe(item.id);
    else onOpenVideo(item);
  };

  const folderTabs: ChannelFolderTab[] = isOwner
    ? ['Home', 'Videos', 'Vibes', 'Live', 'Playlists', 'Posts', 'About', 'Membership', 'Store', 'Private 🔒']
    : ['Home', 'Videos', 'Vibes', 'Live', 'Playlists', 'Posts', 'About', 'Membership', 'Store'];

  const updateCircleSettings = (next: CircleSettings) => {
    setCircleSettings(next);
    saveCircleSettings(channel.id, next);
  };

  const handleAddBlockedWords = () => {
    const parsed = blockedWordsInput
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean);
    if (parsed.length === 0) return;
    const merged = Array.from(new Set([...safeArray<string>(circleSettings?.blockedWords), ...parsed]));
    updateCircleSettings({ ...circleSettings, blockedWords: merged });
    setBlockedWordsInput('');
    showToast('Blocked words updated 🛡️');
  };

  const renderLongCard = (vid: VideoItem) => (
    <div
      key={vid.id}
      className="pv-3d-card flex flex-col gap-2 rounded-2xl bg-[#FFFFFF]/92 dark:bg-[#151932]/85 backdrop-blur-md pv-card-border p-2.5"
    >
      <div className="flex items-start gap-2 w-full">
        <button
          type="button"
          onClick={() => openCreatorItem(vid)}
          className="flex gap-3 text-left flex-1 min-w-0"
        >
          <div className="relative w-36 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#0D1021]">
            <SmartImage src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
            <DurationPill
              durationSec={vid.durationSec}
              label={vid.durationLabel}
              isLive={vid.isLive}
              className="absolute bottom-1 right-1"
            />
            {(vid.isFullMovie || vid.category === 'Full Movie') && (
              <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-purple-600/90 text-[9px] font-extrabold text-white">
                FULL MOVIE 🎬
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold line-clamp-2">{vid.title}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular mt-1">
              {formatCompactCount(vid.views)} views · {formatRelativeTime(vid.uploadedAtMs, vid.publishedAt)}
            </p>
            {isOwner && (
              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-[#F8FAFC] dark:bg-purple-500/20 border border-[#E5E7EB] dark:border-transparent text-[10px] font-bold text-[#0F0F0F] dark:text-purple-300">
                {vid.visibility === 'Private 🔒' && !vid.isDraft && <Lock className="w-2.5 h-2.5" />}
                {vid.visibility === 'Schedule ⏰' && !vid.isDraft && <Clock className="w-2.5 h-2.5" />}
                {(!vid.visibility ||
                  vid.visibility === 'public' ||
                  vid.visibility === 'Public 🌐' ||
                  vid.visibility === 'Unlisted 🔗') &&
                  !vid.isDraft && <Globe className="w-2.5 h-2.5" />}
                <span>{formatVisibilityStatusBadge(vid)}</span>
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMoreVideo(vid)}
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
          aria-label={`More options for ${vid.title}`}
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {isOwner && (
        <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#E5E7EB] dark:border-white/10">
          {onEditVideo && (
            <button
              type="button"
              onClick={() => onEditVideo(vid)}
              className="px-2.5 py-1 rounded-lg bg-[#0F0F0F] dark:bg-white/10 text-[11px] font-bold text-white flex items-center gap-1"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingThumbVideoId(vid.id);
              thumbEditInputRef.current?.click();
            }}
            className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-cyan-500/30 text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1 hover:bg-cyan-50 dark:hover:bg-cyan-500/15"
          >
            <ImagePlus className="w-3 h-3" />
            <span>Cover</span>
          </button>
        </div>
      )}
    </div>
  );

  const renderAboutInsights = () => (
    <div className="space-y-4">
      {/* Description */}
      <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 space-y-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Description
        </p>
        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
          {channel.bio || `Welcome to @${channel.handle} on PlayVibe!`}
        </p>
      </div>

      {/* Social Links & Optional Public Business Contact Email */}
      {((Array.isArray(channel.links) ? channel.links : []).length > 0 || Boolean(channel.businessEmail)) && (
        <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Links &amp; Contact
          </p>
          <div className="space-y-2">
            {(Array.isArray(channel.links) ? channel.links : []).map((lk, idx) => (
              <a
                key={`${idx}-${lk.url}`}
                href={lk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]/60 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {getSocialIcon(lk.url)}
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {lk.label}
                    </span>
                    <span className="block text-[11px] text-[#0284C7] dark:text-[#00D2FF] truncate">
                      {lk.url.replace(/^https?:\/\//, '')}
                    </span>
                  </span>
                </span>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
              </a>
            ))}

            {channel.businessEmail && (
              <a
                href={`mailto:${channel.businessEmail}`}
                className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]/60 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                      Business Inquiries
                    </span>
                    <span className="block text-[11px] text-[#0284C7] dark:text-[#00D2FF] truncate">
                      {channel.businessEmail}
                    </span>
                  </span>
                </span>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Channel Stats & Trust Badges */}
      <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Channel Insights &amp; Info
          </p>
          {(channel.verified || channel.phoneVerified) && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Creator / Phone Verified ✓</span>
            </span>
          )}
        </div>

        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 divide-y divide-[#E5E7EB] dark:divide-white/10 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
              <Link2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              <span>Channel Link</span>
            </span>
            <button
              type="button"
              onClick={() => {
                copyTextSafely(playVibeChannelUrl);
                setCopiedUrl(true);
                showToast('Channel link copied ✓');
                window.setTimeout(() => setCopiedUrl(false), 2000);
              }}
              className="flex items-center gap-1.5 font-mono-tabular font-bold text-[#0284C7] dark:text-[#00D2FF] truncate"
            >
              <span className="truncate">{playVibeChannelUrl.replace(/^https?:\/\//, '')}</span>
              {copiedUrl ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
            </button>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-500" />
              <span>Country / Region</span>
            </span>
            <span className="font-bold">{channel.country || 'India'}</span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-500" />
              <span>Joined PlayVibe</span>
            </span>
            <span className="font-mono-tabular font-bold">{formatJoinedLabel(channel.joinedAt)}</span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Eye className="w-4 h-4 text-violet-500" />
              <span>Total Channel Views</span>
            </span>
            <span className="font-mono-tabular font-extrabold">
              {totalChannelViews.toLocaleString()} views
            </span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              <span>Vibers</span>
            </span>
            <span className="font-mono-tabular font-extrabold">
              {formatCompactCount(followerCount)} Vibers
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0D1021] text-[#0F0F0F] dark:text-white pb-24">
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

      <input
        ref={circlePhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setCirclePhotoFile(f);
            setCirclePhotoPreview((prev) => {
              if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
              return URL.createObjectURL(f);
            });
            setPostError('');
          }
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="sticky top-0 z-20 h-12 px-3 bg-[#FFFFFF]/95 dark:bg-[#0D1021]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-cyan-500/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1.5 text-xs font-bold shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <BrandLogo size="sm" showText={false} />
          <p className="text-xs font-bold truncate">{channel.name}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              channelSearchInputRef.current?.focus();
              channelSearchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-[#0F0F0F] dark:text-white"
            aria-label="Search in channel"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNativeShareChannel}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-[#0F0F0F] dark:text-white"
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
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-[#0284C7] dark:text-[#00D2FF]"
            aria-label="Channel QR Pass"
          >
            <QrCode className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Wide 16:4 Editable Channel Cover Banner */}
      <div className={`${isDesktopMode ? 'max-w-5xl' : 'max-w-[540px]'} mx-auto sm:px-3.5 sm:pt-3`}>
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
      <div className={`${isDesktopMode ? 'max-w-5xl' : 'max-w-[540px]'} mx-auto px-3.5 -mt-8 sm:-mt-10 relative z-10 space-y-4`}>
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
                  @{channel.handle} · {formatCompactCount(followerCount)} Vibers
                </span>
                {!isOwner && currentUser && isViewerTopViber && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/45 text-[10px] font-extrabold text-amber-500 dark:text-amber-300">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>Top Viber</span>
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Tappable Bio / About Snippet Card */}
        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="w-full text-left rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3.5 hover:border-[#00D2FF]/50 transition-colors flex items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
              <Info className="w-3.5 h-3.5" />
              <span>About &amp; Insights</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
              {channel.bio || `Official PlayVibe channel for @${channel.handle}.`}
            </p>
            {Array.isArray(channel.links) && channel.links.length > 0 && (
              <p className="text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF] truncate">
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
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onEditChannel}
              className="flex-1 min-w-[150px] h-10 px-3 rounded-full bg-[#FFFFFF] dark:bg-[#151932] pv-card-border hover:border-[#00D2FF] text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
              <span className="truncate">Customise channel ↗</span>
            </button>
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="h-10 px-3.5 rounded-full bg-[#FFFFFF] dark:bg-[#151932] pv-card-border hover:border-[#00D2FF] text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                <span>Manage videos ↗</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('Posts')}
              className="h-10 px-3.5 rounded-full bg-[#FFFFFF] dark:bg-[#151932] pv-card-border text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-pink-500 dark:text-pink-400" />
              <span>Posts</span>
            </button>
            <button
              type="button"
              onClick={handleNativeShareChannel}
              className="h-10 px-3.5 rounded-full pv-gradient-bg text-white text-xs font-bold flex items-center justify-center gap-1 shadow-md shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{tr.share}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <VibeButtonWithSheet
              channelId={channel.id}
              channelName={channel.name}
              channelHandle={channel.handle}
              channelAvatar={channel.avatar}
              isVibing={isVibing}
              alertLevel={alertLevel}
              variant="profile"
              tr={tr}
              onRequireSignIn={onRequireSignIn}
              onToggleVibe={onToggleVibe}
              onChangeAlert={onChangeAlert}
              onToast={showToast}
              className="flex-1 min-w-[140px]"
            />

            {isVipEligible && onToggleVipChannel && (
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('join creator VIP membership')) return;
                  setVipModalOpen(true);
                }}
                className={`h-10 px-3.5 rounded-full border text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-all ${
                  isVipMember
                    ? 'bg-amber-400/20 border-amber-400 text-amber-600 dark:text-amber-300 shadow-sm'
                    : 'bg-[#FFFFFF] dark:bg-[#151932] border-amber-400/50 text-amber-600 dark:text-amber-300 hover:bg-amber-400/10'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{isVipMember ? 'VIP Member 👑' : 'Join VIP'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNativeShareChannel}
              className="h-10 px-4 rounded-full bg-[#FFFFFF] dark:bg-[#151932] pv-card-border text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Share2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              <span>Share</span>
            </button>
          </div>
        )}

        {/* 🔍 Search in Channel Header Bar */}
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            ref={channelSearchInputRef}
            type="search"
            value={channelSearchQuery}
            onChange={(e) => setChannelSearchQuery(e.target.value)}
            placeholder={`Search in @${channel.handle}...`}
            aria-label={`Search in ${channel.name}`}
            className="w-full h-10 pl-10 pr-9 rounded-full bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-cyan-500/25 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
          />
          {channelSearchQuery && (
            <button
              type="button"
              onClick={() => setChannelSearchQuery('')}
              className="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400"
              aria-label="Clear channel search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* PlayVibe 8-Tab Channel Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E5E7EB] dark:border-white/10 pb-2">
          {folderTabs.map((tab) => {
            const count =
              tab === 'Videos'
                ? videosFolder.length
                : tab === 'Vibes'
                ? vibesFolder.length
                : tab === 'Live'
                ? liveFolder.length
                : tab === 'Playlists'
                ? channelPlaylists.length
                : tab === 'Posts'
                ? channelCommunityPosts.length
                : tab === 'Private 🔒'
                ? privateScheduledFolder.length
                : null;
              const displayTabLabel = tab === 'Vibes' ? 'Shorts' : tab;
              return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors pointer-events-auto cursor-pointer ${
                  activeTab === tab
                    ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] text-white dark:text-[#0D1021]'
                    : 'bg-[#F8FAFC] dark:bg-[#151932] border border-[#E5E7EB] dark:border-transparent text-[#0F0F0F] dark:text-slate-300'
                }`}
              >
                {count === null ? displayTabLabel : `${displayTabLabel} (${count})`}
              </button>
            );
          })}
        </div>

        {activeTab === 'Home' && (
          <div className="space-y-5">
            {videosFolder[0] || vibesFolder[0] ? (
              (() => {
                const featured = videosFolder[0] || vibesFolder[0];
                return (
                  <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border overflow-hidden">
                    <button
                      type="button"
                      onClick={() => openCreatorItem(featured)}
                      className="w-full grid grid-cols-1 sm:grid-cols-12 text-left group"
                    >
                      <div className="sm:col-span-5 relative aspect-video bg-[#0D1021] overflow-hidden">
                        <SmartImage
                          src={featured.thumbnailUrl}
                          alt={featured.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                        <DurationPill
                          durationSec={featured.durationSec}
                          label={featured.durationLabel}
                          isLive={featured.isLive}
                          className="absolute bottom-2 right-2"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full pv-gradient-bg text-[10px] font-extrabold text-white shadow">
                          Featured Upload ✨
                        </span>
                      </div>
                      <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-2">
                        <div className="space-y-1.5">
                          <h2 className="text-sm sm:text-base font-extrabold line-clamp-2 group-hover:text-[#0284C7] dark:group-hover:text-[#00D2FF]">
                            {featured.title}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {formatCompactCount(featured.views)} views · {formatRelativeTime(featured.uploadedAtMs, featured.publishedAt)}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {featured.description || `Latest upload on @${channel.handle}.`}
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Watch now</span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })()
            ) : (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No uploads published on @{channel.handle} yet.
              </div>
            )}

            {videosFolder.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">Videos ({videosFolder.length})</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Videos')}
                    className="text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                  >
                    View all →
                  </button>
                </div>
                <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
                  {videosFolder.slice(0, 4).map(renderLongCard)}
                </div>
              </section>
            )}

            {vibesFolder.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">9:16 Vibes ({vibesFolder.length})</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Vibes')}
                    className="text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                  >
                    View all →
                  </button>
                </div>
                <div className={isDesktopMode ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5' : 'grid grid-cols-2 gap-2.5'}>
                  {vibesFolder.slice(0, 4).map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => openCreatorItem(sh)}
                      className="pv-3d-short-card relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021] text-left"
                    >
                      <SmartImage src={sh.thumbnailUrl} alt={sh.title} className="w-full h-full object-cover" />
                      <div
                        className="absolute inset-0"
                        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 55%)' }}
                      />
                      {isOwner && (
                        <span className="absolute top-2 left-2 max-w-[calc(100%-16px)] truncate px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-[#00D2FF]">
                          {formatVisibilityStatusBadge(sh)}
                        </span>
                      )}
                      <div className="absolute bottom-2 left-2 right-2">
                        <p className="text-xs font-bold text-white line-clamp-2">{sh.title}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'Videos' && (
          <div className="space-y-3">
            {/* Latest / Popular / Oldest Filter Pills */}
            <div className="flex items-center gap-1.5">
              {(['Latest', 'Popular', 'Oldest'] as ChannelVideoSort[]).map((opt) => {
                const active = videoSort === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setVideoSort(opt)}
                    className={`h-8 px-3.5 rounded-full text-xs font-bold border transition-colors ${
                      active
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300 hover:border-[#00D2FF]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
              {videosFolder.length === 0 ? (
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400 col-span-full">
                  {channelQueryLower
                    ? `No videos matching "${channelSearchQuery}" on @${channel.handle}.`
                    : `No videos uploaded to @${channel.handle} yet.`}
                </div>
              ) : (
                videosFolder.map(renderLongCard)
              )}
            </div>
          </div>
        )}

        {activeTab === 'Vibes' && (
          <div className={isDesktopMode ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5' : 'grid grid-cols-2 gap-2.5'}>
            {vibesFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400 col-span-full">
                No 9:16 Vibes Shorts on @{channel.handle} yet.
              </div>
            ) : (
              vibesFolder.map((sh) => (
                <div key={sh.id} className="pv-3d-short-card relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021]">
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
                    {isOwner && (
                      <span className="absolute top-2 left-2 max-w-[calc(100%-16px)] truncate px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-[#00D2FF]">
                        {formatVisibilityStatusBadge(sh)}
                      </span>
                    )}
                    <div className="absolute bottom-2 left-2 right-2">
                      <p className="text-xs font-bold text-white line-clamp-2">{sh.title}</p>
                    </div>
                  </button>
                  {isOwner && (
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      {onEditVideo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditVideo(sh);
                          }}
                          className="px-2 py-1 rounded-lg bg-black/75 border border-white/20 text-[10px] font-bold text-white flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3 text-[#00D2FF]" />
                          <span>Edit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingThumbVideoId(sh.id);
                          thumbEditInputRef.current?.click();
                        }}
                        className="px-2 py-1 rounded-lg bg-black/75 border border-white/20 text-[10px] font-bold text-white flex items-center gap-1"
                      >
                        <ImagePlus className="w-3 h-3 text-[#00D2FF]" />
                        <span>Cover</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'Playlists' && (
          <div className={isDesktopMode ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
            {channelPlaylists.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400 col-span-full flex flex-col items-center gap-2">
                <ListVideo className="w-6 h-6 text-[#0284C7] dark:text-[#00D2FF]" />
                <span>No public playlists on @{channel.handle} yet.</span>
              </div>
            ) : (
              channelPlaylists.map((pl) => {
                const plIds = safeArray<string>(pl?.videoIds);
                const matchedVideos = [...safeArray(allVideos), ...safeArray(allVibes)].filter((v) =>
                  plIds.includes(v.id)
                );
                const coverThumb = matchedVideos[0]?.thumbnailUrl || channel.bannerUrl;
                return (
                  <div
                    key={pl.id}
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3 space-y-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (matchedVideos.length > 0 && onPlayPlaylist) {
                          onPlayPlaylist(matchedVideos.map((v) => v.id));
                        } else if (matchedVideos[0]) {
                          openCreatorItem(matchedVideos[0]);
                        } else {
                          showToast(`${pl.name} has no videos yet`);
                        }
                      }}
                      className="w-full flex items-center gap-3 text-left hover:opacity-90 transition-opacity"
                    >
                      <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-[#0D1021] shrink-0">
                        <SmartImage src={coverThumb} alt={pl.name} className="w-full h-full object-cover" />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono-tabular font-bold text-white flex items-center gap-1">
                          <ListVideo className="w-2.5 h-2.5 text-[#00D2FF]" />
                          {plIds.length}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold truncate">{pl.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {plIds.length} videos · {pl.visibility || 'Public 🌐'}
                        </p>
                      </div>
                    </button>

                    {matchedVideos.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[#E5E7EB] dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => {
                            if (onPlayPlaylist) onPlayPlaylist(matchedVideos.map((v) => v.id));
                            else if (matchedVideos[0]) openCreatorItem(matchedVideos[0]);
                          }}
                          className="h-8 px-3 rounded-full pv-gradient-bg text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm"
                        >
                          <Play className="w-3 h-3 fill-white" />
                          <span>Play All</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onPlayPlaylist) {
                              onPlayPlaylist(matchedVideos.map((v) => v.id), { shuffle: true });
                            } else if (matchedVideos[0]) {
                              openCreatorItem(matchedVideos[Math.floor(Math.random() * matchedVideos.length)]);
                            }
                          }}
                          className="h-8 px-3 rounded-full bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Shuffle className="w-3 h-3 text-[#0284C7] dark:text-[#00D2FF]" />
                          <span>Shuffle</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onToggleQueueLoop) {
                              onToggleQueueLoop();
                            } else if (onPlayPlaylist) {
                              onPlayPlaylist(matchedVideos.map((v) => v.id), { loop: true });
                            }
                          }}
                          className={`h-8 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                            queueLoop
                              ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                              : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15'
                          }`}
                        >
                          <Repeat className="w-3 h-3" />
                          <span>Loop</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'Live' && (
          <div className="space-y-3">
            {liveFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center space-y-2.5">
                <Radio className="w-8 h-8 text-rose-500 mx-auto" />
                <p className="text-sm font-bold">No Active Live Streams</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When @{channel.handle} starts a live broadcast or premiere, it will appear right here.
                </p>
                {isOwner && onOpenStudio && (
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="h-9 px-4 rounded-full bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Open Studio Broadcast</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liveFolder.map(renderLongCard)}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Posts' && (
          <div className="space-y-4">
            {/* Vibe Circle Filter Pills + Create Post + Owner Sliders Settings */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['Latest', 'Featured', 'My Posts'] as CircleFilterType[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCircleFilter(f)}
                    className={`h-8 px-3 rounded-full text-xs font-bold border transition-colors ${
                      circleFilter === f
                        ? 'bg-[#090D16] dark:bg-[#00D2FF] border-[#090D16] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#F8FAFC] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {onPublishVibePost && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!onRequireSignIn('post in Vibe Circle')) return;
                      if (!canViewerPostInCircle) {
                        if (channel.vibeCircleOpen === false || circleSettings.whoCanPost === 'Creator Only') {
                          showToast('Only the creator can post in this Vibe Circle right now');
                        } else {
                          showToast(`Tap Vibe with @${channel.handle} first to post in Vibe Circle 🔔`);
                        }
                        return;
                      }
                      setComposerOpen((v) => !v);
                    }}
                    className="h-8 px-3.5 rounded-full pv-gradient-bg text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>+ Create Vibe Post</span>
                  </button>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setCircleSettingsOpen(true)}
                    className="w-8 h-8 rounded-full bg-[#F8FAFC] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] flex items-center justify-center"
                    aria-label="Circle Settings"
                    title="Circle Settings"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                  </button>
                )}
              </div>
            </div>

            {/* Composer */}
            {composerOpen && onPublishVibePost && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onRequireSignIn('publish a Vibe Circle post') || !currentUser) return;
                  const cleanText = communityPost.trim();
                  const cleanOpts = showPollCreator
                    ? pollOptions.map((o) => o.trim()).filter(Boolean)
                    : [];
                  if (!cleanText && !circlePhotoPreview && cleanOpts.length < 2) {
                    setPostError('Write an update, attach a photo, or add at least 2 poll options.');
                    return;
                  }

                  const modCheck = checkCirclePostModeration(cleanText, circleSettings, isOwner);
                  if (!modCheck.allowed) {
                    setPostError(modCheck.reason || 'Post held by Vibe Circle moderation settings.');
                    return;
                  }

                  const id = `vpost-${Date.now()}`;
                  let hasLocalImageBlob = false;
                  if (circlePhotoFile) {
                    await saveMediaBlob(`vibepost_${id}`, circlePhotoFile);
                    hasLocalImageBlob = true;
                  }

                  const formattedPoll: VibePollOption[] | undefined =
                    cleanOpts.length >= 2
                      ? cleanOpts.map((opt, idx) => ({
                          id: `poll-${id}-${idx}`,
                          text: opt,
                          votes: 0,
                        }))
                      : undefined;

                  const newPost: VibePostItem = {
                    id,
                    channelId: channel.id,
                    channelName: isOwner ? channel.name : currentUser.name,
                    channelHandle: isOwner ? channel.handle : currentUser.handle,
                    channelAvatar: isOwner ? channel.avatar : currentUser.avatar,
                    channelVerified: isOwner ? channel.verified : currentUser.verified,
                    authorId: currentUser.id,
                    ownerEmail: currentUser.email,
                    visibility: 'Public 🌐',
                    text: cleanText,
                    imageUrl: circlePhotoPreview || undefined,
                    hasLocalImageBlob,
                    pollOptions: formattedPoll,
                    vibesCount: 0,
                    cheersCount: 0,
                    replies: [],
                    isFeatured: isOwner,
                    createdAt: 'Just now',
                    timestampMs: Date.now(),
                  };
                  onPublishVibePost(newPost);
                  setCommunityPost('');
                  setCirclePhotoFile(null);
                  setCirclePhotoPreview('');
                  setShowPollCreator(false);
                  setPollOptions(['', '']);
                  setPostError('');
                  setComposerOpen(false);
                  showToast('Vibe Circle post published ✨');
                }}
                className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-[#00D2FF]" />
                    <span>Post to {channel.name}&apos;s Vibe Circle</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center"
                    aria-label="Close post composer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {postError && (
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                    {postError}
                  </div>
                )}

                <textarea
                  rows={3}
                  value={communityPost}
                  onChange={(e) => {
                    setCommunityPost(e.target.value);
                    setPostError('');
                  }}
                  placeholder="Share an update, question, or shoutout in Odia, Hindi, Kannada, or English..."
                  className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 p-3 text-xs text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                />

                {circlePhotoPreview && (
                  <div className="relative rounded-xl overflow-hidden border border-[#E5E7EB] dark:border-white/15 bg-black/20">
                    <img
                      src={circlePhotoPreview}
                      alt="Vibe post attachment"
                      className="w-full max-h-60 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCirclePhotoFile(null);
                        setCirclePhotoPreview((prev) => {
                          if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
                          return '';
                        });
                      }}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center"
                      aria-label="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {showPollCreator && (
                  <div className="space-y-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 p-3">
                    {pollOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setPollOptions((prev) =>
                              prev.map((item, i) => (i === idx ? e.target.value : item))
                            )
                          }
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 px-2.5 text-xs text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-500/15 flex items-center justify-center text-xs font-bold"
                            aria-label="Remove poll option"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptions.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => [...safeArray<string>(prev), ''])}
                        className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add option</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => circlePhotoInputRef.current?.click()}
                      className="h-8 px-3 rounded-full text-[11px] font-bold border bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15 flex items-center gap-1"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPollCreator((v) => !v)}
                      className={`h-8 px-3 rounded-full text-[11px] font-bold border flex items-center gap-1 ${
                        showPollCreator
                          ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                          : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15'
                      }`}
                    >
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>{showPollCreator ? 'Poll Added ✓' : 'Add Poll'}</span>
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-5 rounded-full pv-gradient-bg text-white text-xs font-extrabold shadow-sm"
                  >
                    Publish
                  </button>
                </div>
              </form>
            )}

            {filteredCirclePosts.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {circleFilter === 'My Posts'
                  ? 'You have not posted in this Vibe Circle yet.'
                  : `No ${circleFilter.toLowerCase()} posts in @${channel.handle}'s Vibe Circle yet.`}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredCirclePosts.map((post) => (
                  <VibePostCard
                    key={post.id}
                    post={post}
                    isVibed={(reactions.vibedPostIds || []).includes(post.id)}
                    isCheered={(reactions.cheeredPostIds || []).includes(post.id)}
                    votedOptionId={reactions.votedPollPosts?.[post.id] || null}
                    canDelete={
                      isOwner || Boolean(currentUser && post.authorId && post.authorId === currentUser.id)
                    }
                    onToggleVibe={(pid) => onToggleVibePostFire?.(pid)}
                    onToggleCheer={(pid) => onToggleVibePostCheer?.(pid)}
                    onVotePoll={(pid, oid) => onVoteVibePostPoll?.(pid, oid)}
                    onReply={(pid, txt) => {
                      const modCheck = checkCirclePostModeration(txt, circleSettings, isOwner);
                      if (!modCheck.allowed) {
                        showToast(modCheck.reason || 'Reply held by Vibe Circle moderation');
                        return;
                      }
                      onReplyVibePost?.(pid, txt);
                    }}
                    onShare={(p) => onShareVibePost?.(p)}
                    onDelete={(pid) => onDeleteVibePost?.(pid)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Membership' && (
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold">{channel.name} VIP Membership</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ₹99/month · Support @{channel.handle} &amp; unlock creator perks
                  </p>
                </div>
              </div>
              {isVipMember && (
                <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400 text-xs font-extrabold text-amber-600 dark:text-amber-300">
                  Active VIP Member 👑
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { title: 'VIP Crown Badge 👑', desc: 'Stands out next to your name in comments & Live Chat' },
                { title: 'Ad-Free Viewing', desc: 'Enjoy PlayVibe streams uninterrupted across channels' },
                { title: 'Members-Only Polls', desc: 'Vote on new videos & Vibes drops early' },
                { title: 'Priority Replies', desc: 'Creator-highlighted cheers and shoutout eligibility' },
              ].map((perk) => (
                <div
                  key={perk.title}
                  className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 p-3"
                >
                  <p className="font-extrabold">{perk.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{perk.desc}</p>
                </div>
              ))}
            </div>

            {onToggleVipChannel && !isOwner ? (
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('join creator VIP membership')) return;
                  setVipModalOpen(true);
                }}
                className="w-full sm:w-auto h-10 px-5 rounded-full pv-gradient-bg text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md"
              >
                <Crown className="w-4 h-4" />
                <span>{isVipMember ? 'Manage VIP Membership' : 'Join VIP Membership 👑'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onEditChannel}
                className="h-10 px-5 rounded-full bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] text-xs font-extrabold inline-flex items-center gap-2"
              >
                <Crown className="w-4 h-4 text-amber-500" />
                <span>Customise Membership Perks</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'Store' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
                <div>
                  <h2 className="text-sm font-extrabold">@{channel.handle} Official Store &amp; Merch</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Creator digital packs, soundtrack stems &amp; verified links
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNativeShareChannel}
                className="h-9 px-3.5 rounded-full bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                <span>Share Store</span>
              </button>
            </div>

            {safeArray<{ label: string; url: string }>(channel.links).length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {safeArray<{ label: string; url: string }>(channel.links).map((lk, idx) => (
                  <a
                    key={`store-${idx}-${lk.url}`}
                    href={lk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3.5 flex items-center justify-between gap-2 hover:border-[#00D2FF]/60 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <ShoppingBag className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-xs font-extrabold truncate">{lk.label}</span>
                        <span className="block text-[11px] text-[#0284C7] dark:text-[#00D2FF] truncate">
                          {lk.url.replace(/^https?:\/\//, '')}
                        </span>
                      </span>
                    </span>
                    <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'pack-super-fan',
                  name: `${channel.name} Digital Wallpapers & Ringtone Pack`,
                  price: '₹49',
                  tag: 'Digital Drop',
                },
                {
                  id: 'pack-studio-hoodie',
                  name: `${channel.name} Creator Edition Tee`,
                  price: '₹699',
                  tag: 'Merchandise',
                },
              ].map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#00D2FF]/15 text-[#0284C7] dark:text-[#00D2FF] text-[10px] font-extrabold mb-1">
                      {item.tag}
                    </span>
                    <p className="text-xs font-extrabold line-clamp-1">{item.name}</p>
                    <p className="text-xs font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {item.price}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!onRequireSignIn('save creator merch item')) return;
                      showToast(`Saved "${item.name}" to your Store Wishlist 🛍️`);
                    }}
                    className="h-9 px-3.5 rounded-full pv-gradient-bg text-white text-xs font-extrabold shrink-0"
                  >
                    Save
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'About' && (
          <div className="space-y-4">
            {renderAboutInsights()}
          </div>
        )}

        {activeTab === 'Private 🔒' && isOwner && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {privateScheduledFolder.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center text-xs text-slate-500 dark:text-slate-400 col-span-full">
                No Private, Unlisted, Scheduled, or Draft uploads for @{currentUser?.handle || 'your channel'}.
              </div>
            ) : (
              privateScheduledFolder.map(renderLongCard)
            )}
          </div>
        )}
      </div>

      {/* Circle Settings Bottom Sheet (Creator Only) */}
      {circleSettingsOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setCircleSettingsOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#151932] border border-cyan-500/35 text-[#0F172A] dark:text-white p-5 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] dark:border-white/10">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                <h2 className="text-base font-extrabold">Vibe Circle Settings</h2>
              </div>
              <button
                type="button"
                onClick={() => setCircleSettingsOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label="Close Circle Settings"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto pt-4 space-y-4 text-xs">
              {/* Post Moderation */}
              <div className="space-y-2">
                <p className="font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Post Moderation
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Standard', 'Strict', 'Off'] as CircleModerationMode[]).map((mode) => {
                    const active = circleSettings.moderation === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateCircleSettings({ ...circleSettings, moderation: mode })}
                        className={`h-9 rounded-xl font-bold border transition-colors ${
                          active
                            ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                            : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15'
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Who Can Post */}
              <div className="space-y-2">
                <p className="font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Who Can Post
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Creator Only', 'Vibers Only', 'Everyone'] as CircleWhoCanPost[]).map((who) => {
                    const active = circleSettings.whoCanPost === who;
                    return (
                      <button
                        key={who}
                        type="button"
                        onClick={() => updateCircleSettings({ ...circleSettings, whoCanPost: who })}
                        className={`h-9 rounded-xl font-bold border transition-colors px-1 ${
                          active
                            ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                            : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15'
                        }`}
                      >
                        {who}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Blocked Words Filter */}
              <div className="space-y-2">
                <p className="font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Blocked Words Filter
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={blockedWordsInput}
                    onChange={(e) => setBlockedWordsInput(e.target.value)}
                    placeholder="Comma-separated words (e.g. spam, promo)"
                    className="flex-1 h-9 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3 focus:outline-none focus:border-[#00D2FF]"
                  />
                  <button
                    type="button"
                    onClick={handleAddBlockedWords}
                    className="h-9 px-3.5 rounded-xl bg-[#00D2FF] text-[#090D16] font-extrabold shrink-0"
                  >
                    Add
                  </button>
                </div>
                {circleSettings.blockedWords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {circleSettings.blockedWords.map((word) => (
                      <span
                        key={word}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 font-bold"
                      >
                        <span>{word}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCircleSettings({
                              ...circleSettings,
                              blockedWords: circleSettings.blockedWords.filter((w) => w !== word),
                            })
                          }
                          aria-label={`Remove ${word}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Block Links & Hashtags */}
              <button
                type="button"
                role="switch"
                aria-checked={circleSettings.blockLinksAndHashtags}
                onClick={() =>
                  updateCircleSettings({
                    ...circleSettings,
                    blockLinksAndHashtags: !circleSettings.blockLinksAndHashtags,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold">Block Links &amp; Hashtags</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically hold posts containing external URLs or #hashtags
                  </span>
                </span>
                <span
                  className={`w-10 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                    circleSettings.blockLinksAndHashtags
                      ? 'bg-[#00D2FF] justify-end'
                      : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tappable About & Insights Slide-Up Sheet */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAboutOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-3xl bg-[#F8FAFC] dark:bg-[#090D16] border border-cyan-500/35 text-[#0F172A] dark:text-white p-5 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] dark:border-white/10">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                <h2 className="text-base font-extrabold">About {channel.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10"
                aria-label="Close About Sheet"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto pt-4 pb-2">{renderAboutInsights()}</div>
          </div>
        </div>
      )}

      {/* 3-Dot (⋮) Slide-Up Video Action Sheet */}
      <VideoActionSheet
        video={moreVideo}
        onClose={() => setMoreVideo(null)}
        isInWatchLater={Boolean(moreVideo && watchLaterIds.includes(moreVideo.id))}
        isDownloaded={Boolean(
          moreVideo && safeArray<string>(reactions?.downloadedIds).includes(moreVideo.id)
        )}
        canEdit={Boolean(isOwner && onEditVideo)}
        onEditVideo={onEditVideo}
        onPlayNextInQueue={onPlayNextInQueue}
        onToggleWatchLater={onToggleWatchLater}
        onOpenPlaylistPicker={onOpenPlaylistPicker}
        onToggleDownload={onToggleDownload}
        onShare={(vid) => setShareVideoTarget(vid)}
        onNotInterested={onHideVideo ? (vid) => onHideVideo(vid.id) : undefined}
        onDontRecommendChannel={onDontRecommendChannel}
        onReportVideo={onReportVideo}
        onRequireSignIn={onRequireSignIn}
        onToast={showToast}
      />

      {/* Share Sheet with 1-Tap Generate Vibe QR Card 📲 (Channel & Video) */}
      <ShareSheetModal
        open={channelShareOpen || Boolean(shareVideoTarget)}
        heading={
          shareVideoTarget
            ? shareVideoTarget.isShort
              ? 'Share Vibe Short'
              : 'Share Video'
            : 'Share Channel'
        }
        title={shareVideoTarget ? shareVideoTarget.title : `${channel.name} (@${channel.handle})`}
        shareUrl={
          shareVideoTarget
            ? typeof window !== 'undefined'
              ? `${window.location.origin}/?v=${shareVideoTarget.id}`
              : `https://playvibe.app/?v=${shareVideoTarget.id}`
            : typeof window !== 'undefined'
            ? `${window.location.origin}/?c=${encodeURIComponent(channel.handle)}`
            : playVibeChannelUrl
        }
        shareText={
          shareVideoTarget
            ? `Watch "${shareVideoTarget.title}" on PlayVibe:`
            : `Check out ${channel.name} (@${channel.handle}) on PlayVibe:`
        }
        channelTarget={{
          name: channel.name,
          handle: channel.handle,
          avatar: channel.avatar,
          verified: channel.verified,
          followers: followerCount,
        }}
        qrTarget={
          shareVideoTarget
            ? {
                kind: shareVideoTarget.isShort ? 'short' : 'video',
                title: shareVideoTarget.title,
                handle: shareVideoTarget.channelHandle,
                channelName: shareVideoTarget.channelName,
                imageUrl: shareVideoTarget.thumbnailUrl,
                avatarUrl: shareVideoTarget.channelAvatar,
                verified: shareVideoTarget.channelVerified,
                shareUrl:
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/?v=${shareVideoTarget.id}`
                    : `https://playvibe.app/?v=${shareVideoTarget.id}`,
                metaLabel: shareVideoTarget.durationLabel,
              }
            : {
                kind: 'channel',
                title: channel.name,
                handle: channel.handle,
                channelName: channel.name,
                imageUrl: channel.avatar,
                avatarUrl: channel.avatar,
                verified: channel.verified,
                shareUrl:
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/?c=${encodeURIComponent(channel.handle)}`
                    : playVibeChannelUrl,
                metaLabel: `${formatCompactCount(followerCount)} Vibers`,
              }
        }
        onOpenQRCard={(target) => {
          setChannelShareOpen(false);
          setShareVideoTarget(null);
          onOpenChannelQR(target);
        }}
        onClose={() => {
          setChannelShareOpen(false);
          setShareVideoTarget(null);
        }}
        onToast={showToast}
      />

      {/* Creator VIP Membership Modal */}
      <VipMembershipModal
        open={vipModalOpen}
        channelName={channel.name}
        channelHandle={channel.handle}
        channelAvatar={channel.avatar}
        channelVerified={channel.verified}
        isVipMember={isVipMember}
        onJoinOrLeaveVip={() => {
          onToggleVipChannel?.(channel.id, channel.name);
        }}
        onClose={() => setVipModalOpen(false)}
      />
    </div>
  );
};
