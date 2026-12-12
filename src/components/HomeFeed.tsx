import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  MessageCircle,
  Mic,
  MoreVertical,
  Sparkles,
  ThumbsUp,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_TR,
  getBaseFeedLanguage,
  translateCategoryLabel,
  TranslationMap,
} from '../data/i18n';
import {
  AlertLevel,
  AppSettings,
  CategoryType,
  CREATOR_CATEGORIES,
  CreatorChannel,
  OwnerAdSettings,
  PlaylistItem,
  ReactionsState,
  VideoItem,
} from '../types';
import { formatCompactCount, formatRelativeTime, safeArray } from '../utils/db';
import { AdSlotContainer } from './AdSlotContainer';
import { DurationPill } from './DurationPill';
import { SmartImage } from './SmartImage';
import { VibeButtonWithSheet } from './VibeButtonWithSheet';
import { VideoActionSheet } from './VideoActionSheet';

export const CATEGORIES: CategoryType[] = ['All', ...CREATOR_CATEGORIES];

const CATEGORY_NEON_GLOW_MAP: Record<CategoryType, string> = {
  All: 'bg-[#06B6D4] text-[#04141A] border-[#22D3EE] shadow-[0_0_16px_rgba(6,182,212,0.62)]',
  'Odia Songs': 'bg-[#8B5CF6] text-white border-[#A78BFA] shadow-[0_0_16px_rgba(139,92,246,0.62)]',
  Comedy: 'bg-[#F59E0B] text-[#1A1002] border-[#FBBF24] shadow-[0_0_16px_rgba(245,158,11,0.62)]',
  'Full Movie': 'bg-[#EF4444] text-white border-[#F87171] shadow-[0_0_16px_rgba(239,68,68,0.62)]',
  'Kids & Animation': 'bg-[#22C55E] text-[#031A0B] border-[#4ADE80] shadow-[0_0_16px_rgba(34,197,94,0.62)]',
  Music: 'bg-[#EC4899] text-white border-[#F472B6] shadow-[0_0_16px_rgba(236,72,153,0.62)]',
  Vlogs: 'bg-[#10B981] text-[#031A12] border-[#34D399] shadow-[0_0_16px_rgba(16,185,129,0.62)]',
  Shorts: 'bg-[#F97316] text-white border-[#FB923C] shadow-[0_0_16px_rgba(249,115,22,0.62)]',
  Live: 'bg-[#F43F5E] text-white border-[#FB7185] shadow-[0_0_16px_rgba(244,63,94,0.65)]',
  Tech: 'bg-[#0EA5E9] text-white border-[#38BDF8] shadow-[0_0_16px_rgba(14,165,233,0.62)]',
  Gaming: 'bg-[#14B8A6] text-[#031A17] border-[#2DD4BF] shadow-[0_0_16px_rgba(20,184,166,0.62)]',
  Education: 'bg-[#6366F1] text-white border-[#818CF8] shadow-[0_0_16px_rgba(99,102,241,0.62)]',
  Devotional: 'bg-[#EA580C] text-white border-[#FB923C] shadow-[0_0_16px_rgba(234,88,12,0.65)]',
};

interface HomeFeedProps {
  videos: VideoItem[];
  vibes: VideoItem[];
  selectedCategory: CategoryType;
  onSelectCategory: (cat: CategoryType) => void;
  selectedLanguage: string;
  onSelectLanguage: (lang: string) => void;
  searchQuery: string;
  onClearSearch: () => void;
  reactions: ReactionsState;
  playlists: PlaylistItem[];
  settings: AppSettings;
  ownerAds: OwnerAdSettings;
  onRequireSignIn: (reason: string) => boolean;
  onOpenVideo: (video: VideoItem, startAtSec?: number, openComments?: boolean) => void;
  onOpenVibe: (vibeId: string) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onToggleLike: (videoId: string) => void;
  onOpenPlaylistPicker: (videoId: string) => void;
  onOpenShare: (video: VideoItem) => void;
  onToggleDownload: (videoId: string) => void;
  onHideVideo: (videoId: string) => void;
  onDontRecommendChannel?: (video: VideoItem) => void;
  onToggleWatchLater?: (video: VideoItem) => void;
  onReportVideo: (videoId: string) => void;
  onPlayNextInQueue?: (video: VideoItem) => void;
  onJoinVipChannel?: (channelId: string) => void;
  onOpenTrending?: () => void;
  currentUserId?: string;
  currentUserEmail?: string;
  onEditVideo?: (video: VideoItem) => void;
  creators?: CreatorChannel[];
  onToggleVibe?: (channelId: string) => void;
  onChangeAlert?: (channelId: string, level: AlertLevel) => void;
  tr?: TranslationMap;
  feedFilterPreset?: { filter: SearchFilterChip; nonce: number } | null;
  headerHidden?: boolean;
  hideFeedBadges?: boolean;
  labels: {
    continueWatching: string;
    vibesShelf: string;
  };
}

export type SearchFilterChip = 'All' | 'Videos' | 'Vibes' | 'Channels' | 'Recently uploaded' | '4K' | 'Live';

const SEARCH_FILTER_CHIPS: SearchFilterChip[] = [
  'All',
  'Videos',
  'Vibes',
  'Channels',
  'Recently uploaded',
  '4K',
  'Live',
];

function getSearchFilterChipLabel(chip: SearchFilterChip, tr: TranslationMap): string {
  switch (chip) {
    case 'All':
      return tr.catAll;
    case 'Videos':
      return tr.videosChip;
    case 'Vibes':
      return tr.vibesChip;
    case 'Channels':
      return tr.channelsChip;
    case 'Recently uploaded':
      return tr.recentlyUploaded;
    case 'Live':
      return tr.catLive;
    default:
      return chip;
  }
}

function isPublishedThisWeek(v: VideoItem): boolean {
  if (v.isUserUpload || v.isLive) return true;
  const p = (v.publishedAt || '').toLowerCase();
  return (
    p.includes('just now') ||
    p.includes('min') ||
    p.includes('hour') ||
    p.includes('m ago') ||
    p.includes('h ago') ||
    p.includes('today') ||
    p.includes('yesterday') ||
    p.includes('day') ||
    p.includes('d ago') ||
    p.includes('1 week') ||
    p.includes('live')
  );
}

function is4KQualityVideo(v: VideoItem): boolean {
  const hay = [
    v.title,
    v.description,
    ...(Array.isArray(v.tags) ? v.tags : []),
    ...(Array.isArray(v.hashtags) ? v.hashtags : []),
  ]
    .join(' ')
    .toLowerCase();
  return (
    hay.includes('4k') ||
    hay.includes('2160p') ||
    hay.includes('ultra hd') ||
    hay.includes('uhd') ||
    hay.includes('hdr') ||
    hay.includes('cinema')
  );
}

interface VideoCardProps {
  video: VideoItem;
  isPreviewActive: boolean;
  dataSaver: boolean;
  isLiked: boolean;
  isSaved: boolean;
  hideFeedBadges?: boolean;
  tr: TranslationMap;
  onEnterCenter: (id: string) => void;
  onClick: () => void;
  onOpenChannel: () => void;
  onLike: () => void;
  onComment: () => void;
  onSave: () => void;
  onMore: () => void;
  progressSec?: number;
}

function resolveCompactFeedBadge(video: VideoItem): {
  label: string;
  tone: string;
  isAi?: boolean;
} | null {
  if (video.contentType === 'ai' || video.isAIGenerated) {
    return { label: 'AI', tone: 'bg-black/80 text-cyan-300 border border-cyan-400/40', isAi: true };
  }
  if (video.audience === 'kids' || video.isKidsSafe || video.category === 'Kids & Animation') {
    return { label: 'KIDS', tone: 'bg-emerald-600/90 text-white border border-emerald-300/40' };
  }
  if (video.isFullMovie || video.category === 'Full Movie') {
    return { label: 'FULL MOVIE', tone: 'pv-gradient-bg text-white border border-white/25' };
  }
  if (video.category === 'Vlogs') {
    return { label: 'VLOGS', tone: 'bg-black/75 text-emerald-300 border border-emerald-400/35' };
  }
  if (video.category) {
    return {
      label: video.category.toUpperCase(),
      tone: 'bg-black/75 text-white border border-white/20',
    };
  }
  if (video.contentType === 'real') {
    return { label: 'REAL', tone: 'bg-black/75 text-amber-300 border border-amber-400/35' };
  }
  return null;
}

const LongVideoCard: React.FC<VideoCardProps> = React.memo(({
  video,
  isPreviewActive,
  dataSaver,
  isLiked,
  isSaved,
  hideFeedBadges = false,
  tr,
  onEnterCenter,
  onClick,
  onOpenChannel,
  onLike,
  onComment,
  onSave,
  onMore,
  progressSec,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            onEnterCenter(video.id);
          }
        });
      },
      { threshold: [0.65] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [video.id, onEnterCenter]);

  useEffect(() => {
    if (!isPreviewActive || dataSaver || video.youtubeId) {
      setPreviewPlaying(false);
      return;
    }
    setPreviewPlaying(true);
    const timer = window.setTimeout(() => {
      setPreviewPlaying(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isPreviewActive, dataSaver, video.youtubeId]);

  const progressPct =
    progressSec && video.durationSec > 0 ? Math.min(100, Math.round((progressSec / video.durationSec) * 100)) : 0;

  return (
    <article
      ref={cardRef}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        e.currentTarget.style.setProperty('--pv-rx', `${(-py * 3.5).toFixed(2)}deg`);
        e.currentTarget.style.setProperty('--pv-ry', `${(px * 4).toFixed(2)}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.removeProperty('--pv-rx');
        e.currentTarget.style.removeProperty('--pv-ry');
      }}
      onPointerCancel={(e) => {
        e.currentTarget.style.removeProperty('--pv-rx');
        e.currentTarget.style.removeProperty('--pv-ry');
      }}
      className="group rounded-2xl overflow-hidden bg-[#FFFFFF]/90 dark:bg-[#151932]/82 backdrop-blur-md pv-card-border pv-3d-card"
    >
      <div onClick={onClick} className="relative aspect-video w-full bg-[#0D1021] overflow-hidden cursor-pointer">
        <SmartImage
          src={video.thumbnailUrl}
          alt={video.title}
          fallbackTitle={video.title}
          className="w-full h-full object-cover"
        />

        {previewPlaying && (
          <video
            key={video.id}
            src={video.videoUrl}
            preload="auto"
            muted
            playsInline
            webkit-playsinline="true"
            autoPlay
            onError={() => setPreviewPlaying(false)}
            style={{ transform: 'scale(1)' }}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        <DurationPill
          durationSec={video.durationSec}
          label={video.durationLabel}
          isLive={video.isLive}
          className="absolute bottom-2 right-2"
        />

        {video.location && (
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-semibold text-white max-w-[65%] truncate">
            📍 {video.location}
          </div>
        )}

        {!hideFeedBadges && (() => {
          const badge = resolveCompactFeedBadge(video);
          return (
            <>
              {badge && (
                <div
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-sm shadow inline-flex items-center gap-1 ${badge.tone}`}
                >
                  {badge.isAi && <Sparkles className="w-2.5 h-2.5" />}
                  <span>{badge.label}</span>
                </div>
              )}
              {video.isAgeRestricted && (
                <div
                  className={`absolute top-2 ${
                    badge ? 'right-2' : 'left-2'
                  } px-1.5 py-0.5 rounded-full bg-rose-600/90 text-[10px] font-extrabold text-white shadow`}
                >
                  18+
                </div>
              )}
            </>
          );
        })()}

        {progressPct > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div className="h-full pv-gradient-bg" style={{ width: `${progressPct}%` }} />
          </div>
        )}
      </div>

      {/* Card Body + 4-Icon Quick-Action Footer */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={onOpenChannel}
            className="w-9 h-9 rounded-full overflow-hidden shrink-0 ring-1 ring-cyan-400/40"
            aria-label={`Open ${video.channelName}`}
          >
            <SmartImage src={video.channelAvatar} alt={video.channelName} className="w-full h-full object-cover" />
          </button>

          <div className="min-w-0 flex-1">
            <h3
              onClick={onClick}
              className="text-[14px] font-bold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 cursor-pointer group-hover:text-[#00D2FF] transition-colors"
            >
              {video.title}
            </h3>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              <button
                type="button"
                onClick={onOpenChannel}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-[#00D2FF]"
              >
                <span>@{video.channelHandle}</span>
                {video.channelVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatCompactCount(video.views)} {tr.viewsLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(video.uploadedAtMs, video.publishedAt)}</span>
            </div>
          </div>
        </div>

        {/* Clean Horizontal 4-Icon Action Bar on Right Side of Card */}
        <div className="flex items-center justify-end gap-1 pt-1 border-t border-[#E5E7EB] dark:border-white/5">
          <button
            type="button"
            onClick={onLike}
            className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
              isLiked
                ? 'bg-[#00D2FF]/15 text-[#00D2FF]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-white/10'
            }`}
            aria-label={tr.like}
            title={tr.like}
          >
            <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-[#00D2FF]/30' : ''}`} />
            <span className="font-mono-tabular text-[11px]">{formatCompactCount(video.likes + (isLiked ? 1 : 0))}</span>
          </button>

          <button
            type="button"
            onClick={onComment}
            className="h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:bg-white/10 transition-colors"
            aria-label={tr.comments}
            title={tr.comment}
          >
            <MessageCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSave}
            className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
              isSaved
                ? 'bg-purple-500/20 text-[#00D2FF]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-white/10'
            }`}
            aria-label={isSaved ? tr.saved : tr.save}
            title={isSaved ? tr.saved : tr.save}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#00D2FF]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onMore}
            className="h-8 px-2.5 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-white/10 transition-colors"
            aria-label={tr.more}
            title={tr.more}
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
});

export const HomeFeed: React.FC<HomeFeedProps> = ({
  videos,
  vibes,
  selectedCategory,
  onSelectCategory,
  selectedLanguage,
  onSelectLanguage,
  searchQuery,
  onClearSearch,
  hideFeedBadges = false,
  reactions,
  playlists,
  settings,
  ownerAds,
  onRequireSignIn,
  onOpenVideo,
  onOpenVibe,
  onOpenChannel,
  onToggleLike,
  onOpenPlaylistPicker,
  onOpenShare,
  onToggleDownload,
  onHideVideo,
  onDontRecommendChannel,
  onToggleWatchLater,
  onReportVideo,
  onPlayNextInQueue,
  onJoinVipChannel,
  onOpenTrending: _onOpenTrending,
  currentUserId,
  currentUserEmail,
  onEditVideo,
  creators = [],
  onToggleVibe,
  onChangeAlert,
  tr = DEFAULT_TR,
  feedFilterPreset = null,
  headerHidden = false,
  labels,
}) => {
  const [centeredVideoId, setCenteredVideoId] = useState<string | null>(null);
  const [moreVideo, setMoreVideo] = useState<VideoItem | null>(null);
  const [searchFilter, setSearchFilter] = useState<SearchFilterChip>('All');
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    if (feedFilterPreset) {
      setSearchFilter(feedFilterPreset.filter);
    }
  }, [feedFilterPreset]);

  const isAdFreeVip = safeArray<string>(reactions?.vipChannels).length > 0;
  const watchLaterIds = safeArray<string>(
    safeArray<PlaylistItem>(playlists).find((pl) => pl.id === 'pl-watch-later')?.videoIds
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2300);
  };

  const q = searchQuery.trim().toLowerCase();
  const baseFeedLang = getBaseFeedLanguage(selectedLanguage);

  const matchingCreators = useMemo(() => {
    const mutedList = safeArray<string>(reactions?.mutedCreators);
    const safeCreators = safeArray<CreatorChannel>(creators);
    if (!q && searchFilter !== 'Channels') return [];
    return safeCreators.filter(
      (ch) =>
        !mutedList.includes(ch.id) &&
        (!q ||
          (ch.name || '').toLowerCase().includes(q) ||
          (ch.handle || '').toLowerCase().includes(q) ||
          (ch.bio || '').toLowerCase().includes(q))
    );
  }, [creators, q, searchFilter, reactions?.mutedCreators]);

  // Strict separation: Home main 16:9 feed shows ONLY Long Videos (type === 'long')
  const filteredVideos = useMemo(() => {
    if (searchFilter === 'Vibes' || searchFilter === 'Channels' || selectedCategory === 'Shorts') {
      return [];
    }
    const safeVideos = safeArray<VideoItem>(videos);
    const hidden = safeArray<string>(reactions?.hiddenVideoIds);
    const muted = safeArray<string>(reactions?.mutedCreators);
    const raw = safeVideos.filter((v) => {
      if (v.type !== 'long' || v.isShort) return false;
      if (hidden.includes(v.id)) return false;
      if (muted.includes(v.channelId)) return false;
      const isOdiaSong =
        v.category === 'Odia Songs' ||
        (v.category === 'Music' &&
          ((v.language || '').includes('ଓଡ଼ିଆ') ||
            (v.language || '').toLowerCase() === 'odia' ||
            (v.title || '').toLowerCase().includes('odia') ||
            safeArray<string>(v.tags).some((t) => (t || '').toLowerCase().includes('odia'))));
      const matchCat =
        selectedCategory === 'All' ||
        v.category === selectedCategory ||
        (selectedCategory === 'Full Movie' && Boolean(v.isFullMovie)) ||
        (selectedCategory === 'Live' && Boolean(v.isLive)) ||
        (selectedCategory === 'Odia Songs' && isOdiaSong);
      if (!matchCat) return false;
      if (searchFilter === 'Recently uploaded' && !isPublishedThisWeek(v)) return false;
      if (searchFilter === '4K' && !is4KQualityVideo(v)) return false;
      if (searchFilter === 'Live' && !v.isLive) return false;
      if (!q) return true;
      return (
        (v.title || '').toLowerCase().includes(q) ||
        (v.channelName || '').toLowerCase().includes(q) ||
        (v.channelHandle || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        safeArray<string>(v.hashtags).some((h) => (h || '').toLowerCase().includes(q)) ||
        safeArray<string>(v.tags).some((t) => (t || '').toLowerCase().includes(q))
      );
    });

    const seenIds = new Set<string>();
    const deduped = raw.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });

    return [...deduped].sort((a, b) => {
      if (searchFilter === 'Recently uploaded') {
        const timeDiff = Number(b.uploadedAtMs || 0) - Number(a.uploadedAtMs || 0);
        if (timeDiff !== 0) return timeDiff;
      }
      if (baseFeedLang !== 'All') {
        const aMatch = a.language === selectedLanguage || a.language === baseFeedLang ? 1 : 0;
        const bMatch = b.language === selectedLanguage || b.language === baseFeedLang ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
      }
      return 0;
    });
  }, [
    videos,
    searchFilter,
    reactions?.hiddenVideoIds,
    reactions?.mutedCreators,
    selectedCategory,
    q,
    baseFeedLang,
    selectedLanguage,
  ]);

  // Strict separation: Vibes shelf shows ONLY Short Videos (type === 'short')
  const filteredVibes = useMemo(() => {
    if (searchFilter === 'Videos' || searchFilter === 'Channels') return [];
    const safeVibes = safeArray<VideoItem>(vibes);
    const hidden = safeArray<string>(reactions?.hiddenVideoIds);
    const muted = safeArray<string>(reactions?.mutedCreators);
    const raw = safeVibes.filter((v) => {
      if (v.type !== 'short' || !v.isShort) return false;
      if (hidden.includes(v.id)) return false;
      if (muted.includes(v.channelId)) return false;
      if (selectedCategory !== 'All' && selectedCategory !== 'Shorts') {
        const isOdiaShort =
          v.category === 'Odia Songs' ||
          (v.category === 'Music' &&
            ((v.language || '').includes('ଓଡ଼ିଆ') ||
              (v.language || '').toLowerCase() === 'odia' ||
              (v.title || '').toLowerCase().includes('odia')));
        const matchVibeCat =
          v.category === selectedCategory ||
          (selectedCategory === 'Live' && Boolean(v.isLive)) ||
          (selectedCategory === 'Odia Songs' && isOdiaShort);
        if (!matchVibeCat) return false;
      }
      if (searchFilter === 'Recently uploaded' && !isPublishedThisWeek(v)) return false;
      if (searchFilter === '4K' && !is4KQualityVideo(v)) return false;
      if (searchFilter === 'Live' && !v.isLive) return false;
      if (!q) return true;
      return (
        (v.title || '').toLowerCase().includes(q) ||
        (v.channelName || '').toLowerCase().includes(q) ||
        (v.channelHandle || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        safeArray<string>(v.hashtags).some((h) => (h || '').toLowerCase().includes(q)) ||
        safeArray<string>(v.tags).some((t) => (t || '').toLowerCase().includes(q))
      );
    });

    return [...raw].sort((a, b) => {
      if (searchFilter === 'Recently uploaded') {
        const timeDiff = Number(b.uploadedAtMs || 0) - Number(a.uploadedAtMs || 0);
        if (timeDiff !== 0) return timeDiff;
      }
      if (baseFeedLang !== 'All') {
        const aMatch = a.language === selectedLanguage || a.language === baseFeedLang ? 1 : 0;
        const bMatch = b.language === selectedLanguage || b.language === baseFeedLang ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
      }
      return 0;
    });
  }, [
    vibes,
    searchFilter,
    selectedCategory,
    reactions?.hiddenVideoIds,
    reactions?.mutedCreators,
    q,
    baseFeedLang,
    selectedLanguage,
  ]);

  const progressMap = useMemo(() => {
    const map = new Map<string, number>();
    safeArray(reactions?.watchHistory).forEach((h) => map.set(h.videoId, h.progressSec));
    return map;
  }, [reactions?.watchHistory]);

  const chunks = useMemo(() => {
    const res: VideoItem[][] = [];
    for (let i = 0; i < filteredVideos.length; i += 3) {
      res.push(filteredVideos.slice(i, i + 3));
    }
    return res;
  }, [filteredVideos]);

  const isDesktopMode = settings.viewMode === 'desktop';

  return (
    <div className={`pb-20 mx-auto ${isDesktopMode ? 'max-w-6xl' : 'max-w-[540px]'}`}>
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/50 text-xs font-bold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Clean Category Filter Strip + Quick Voice Search Trigger */}
      <div
        style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
        className={`sticky top-[52px] z-20 bg-[#FFFFFF]/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-cyan-500/15 px-3 py-2 space-y-2 ${
          headerHidden && !q ? '-translate-y-[calc(100%+52px)] pointer-events-none' : 'translate-y-0'
        }`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('pv-open-voice-search'))}
            className="w-7 h-7 rounded-full bg-cyan-500/15 border border-[#00D2FF]/35 text-[#0284C7] dark:text-[#00D2FF] flex items-center justify-center shrink-0 hover:bg-cyan-500/25 transition-colors"
            title="Hands-free Voice Search"
            aria-label="Hands-free Voice Search"
          >
            <Mic className="w-3.5 h-3.5" />
          </button>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const activeGlow =
              CATEGORY_NEON_GLOW_MAP[cat] ||
              'bg-[#06B6D4] text-[#04141A] border-[#22D3EE] shadow-[0_0_16px_rgba(6,182,212,0.62)]';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`pv-3d-chip px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 backdrop-blur-md ${
                  active
                    ? `${activeGlow} scale-[1.03] -translate-y-[1px]`
                    : 'bg-[#F8FAFC]/85 dark:bg-[#151932]/75 text-[#0F0F0F] dark:text-slate-300 border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]'
                }`}
              >
                {translateCategoryLabel(cat, tr)}
              </button>
            );
          })}
        </div>

        {/* Search Filter Chips + Voice Search when searching or a filter is active */}
        {(q || searchFilter !== 'All') && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('pv-open-voice-search'))}
              className="px-2.5 py-1 rounded-full bg-[#090D16] dark:bg-white/10 border border-[#00D2FF]/50 text-[11px] font-bold text-[#00D2FF] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Mic className="w-3 h-3" />
              <span>Voice</span>
            </button>
            {SEARCH_FILTER_CHIPS.map((chip) => {
              const active = searchFilter === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSearchFilter(chip)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? chip === '4K'
                        ? 'pv-gradient-bg border-transparent text-white shadow-sm shadow-cyan-500/30'
                        : 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                      : 'bg-[#F8FAFC] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                  }`}
                >
                  {getSearchFilterChipLabel(chip, tr)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search result indicator + Matching Creator Channels */}
      {(q || searchFilter !== 'All') && (
        <div className="px-3 pt-3 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {q ? (
                <>
                  {tr.search}: <strong className="text-slate-900 dark:text-white">"{searchQuery}"</strong>
                </>
              ) : (
                <>
                  <strong className="text-slate-900 dark:text-white">
                    {getSearchFilterChipLabel(searchFilter, tr)}
                  </strong>
                </>
              )}{' '}
              ({matchingCreators.length > 0 ? `${matchingCreators.length} ${tr.channelsChip}, ` : ''}
              {filteredVideos.length} {tr.videosChip}, {filteredVibes.length} {tr.vibesChip})
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchFilter('All');
                onClearSearch();
              }}
              className="text-[#00D2FF] font-semibold hover:underline"
            >
              {tr.resetLabel}
            </button>
          </div>

          {matchingCreators.length > 0 && (
            <div className="space-y-2">
              {matchingCreators.map((ch) => {
                const isVibing = safeArray<string>(reactions?.vibingChannels).includes(ch.id);
                const alertLevel: AlertLevel = reactions?.alertPrefs?.[ch.id] || 'Top Picks';
                return (
                  <div
                    key={ch.id}
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChannel(ch.id, ch.handle)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <SmartImage
                        src={ch.avatar}
                        alt={ch.name}
                        className="w-12 h-12 rounded-full object-cover ring-2 ring-[#00D2FF]/50 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1 truncate">
                          <span className="truncate">{ch.name}</span>
                          {ch.verified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                          @{ch.handle} · {formatCompactCount(ch.followers + (isVibing ? 1 : 0))} Vibers
                        </p>
                      </div>
                    </button>
                    {onToggleVibe && onChangeAlert && (
                      <VibeButtonWithSheet
                        channelId={ch.id}
                        channelName={ch.name}
                        channelHandle={ch.handle}
                        channelAvatar={ch.avatar}
                        isVibing={isVibing}
                        alertLevel={alertLevel}
                        variant="watch"
                        tr={tr}
                        onRequireSignIn={onRequireSignIn}
                        onToggleVibe={onToggleVibe}
                        onChangeAlert={onChangeAlert}
                        onToast={showToast}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Owner Ad Slot (Hidden automatically when VIP/Ad-Free mode is active) */}
      <div className="px-3 pt-3">
        <AdSlotContainer slotId="ad-slot-home-feed" ownerAds={ownerAds} isAdFree={isAdFreeVip} />
      </div>

      {/* Main Video & Vibes Feed (Playable Videos and Vibe Shorts Only) */}
      <div className="px-3 pt-3 space-y-6">
        {filteredVideos.length === 0 && filteredVibes.length === 0 && matchingCreators.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-8 text-center">
            <p className="text-sm font-semibold text-[#0F0F0F] dark:text-white mb-1">{tr.noResultsTitle}</p>
            <p className="text-xs text-slate-400 mb-3">{tr.allLanguages}</p>
            <button
              type="button"
              onClick={() => {
                setSearchFilter('All');
                onSelectCategory('All');
                onSelectLanguage('All');
                onClearSearch();
              }}
              className="px-4 py-2 rounded-full pv-gradient-bg text-xs font-bold text-white"
            >
              {tr.showAllContent}
            </button>
          </div>
        ) : (
          chunks.map((chunk, chunkIdx) => {
            const shelfStart = chunkIdx * 4;
            const shelfVibes =
              shelfStart < filteredVibes.length
                ? filteredVibes.slice(shelfStart, shelfStart + 4)
                : [];

            return (
              <React.Fragment key={`chunk-${chunkIdx}`}>
                <div
                  className={
                    isDesktopMode
                      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                      : 'grid grid-cols-1 gap-4'
                  }
                >
                  {chunk.map((vid) => {
                    const navConn =
                      typeof navigator !== 'undefined'
                        ? (navigator as unknown as { connection?: { type?: string } }).connection
                        : undefined;
                    const isCellular = navConn?.type === 'cellular';
                    const previewBlocked =
                      settings.dataSaver ||
                      settings.playbackInFeeds === 'off' ||
                      (settings.playbackInFeeds === 'wifi' && isCellular);
                    return (
                    <LongVideoCard
                      key={vid.id}
                      video={vid}
                      isPreviewActive={centeredVideoId === vid.id}
                      dataSaver={previewBlocked}
                      isLiked={safeArray<string>(reactions?.likedIds).includes(vid.id)}
                      isSaved={safeArray(playlists).some((pl) => safeArray<string>(pl?.videoIds).includes(vid.id))}
                      hideFeedBadges={hideFeedBadges}
                      tr={tr}
                      onEnterCenter={setCenteredVideoId}
                      onClick={() => onOpenVideo(vid)}
                      onOpenChannel={() => onOpenChannel(vid.channelId, vid.channelHandle)}
                      onLike={() => {
                        if (!onRequireSignIn('like this video')) return;
                        onToggleLike(vid.id);
                      }}
                      onComment={() => onOpenVideo(vid, undefined, true)}
                      onSave={() => {
                        if (!onRequireSignIn('save videos to playlists')) return;
                        onOpenPlaylistPicker(vid.id);
                      }}
                      onMore={() => setMoreVideo(vid)}
                      progressSec={progressMap.get(vid.id)}
                    />
                    );
                  })}
                </div>

                {/* Recurring 2x2 Vibes 🔥 Short-Video Shelf */}
                {shelfVibes.length > 0 && (
                  <section className="rounded-2xl bg-[#FFFFFF]/88 dark:bg-[#151932]/80 backdrop-blur-md pv-card-border p-3.5 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-xl pv-fire-grad flex items-center justify-center text-white shadow-md shadow-orange-500/30">
                          <Zap className="w-4 h-4 fill-white" />
                        </span>
                        <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                          {labels.vibesShelf}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenVibe(shelfVibes[0].id)}
                        className="text-xs font-bold text-[#00D2FF] hover:underline"
                      >
                        {tr.watchAll}
                      </button>
                    </div>

                    <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
                      {shelfVibes.map((vibe) => (
                        <div
                          key={`${chunkIdx}-${vibe.id}`}
                          className="pv-3d-short-card relative h-[240px] w-[135px] sm:h-[270px] sm:w-[152px] aspect-[9/16] shrink-0 rounded-xl overflow-hidden bg-[#0D1021] border border-white/15 group"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenVibe(vibe.id)}
                            className="w-full h-full text-left active:scale-[0.98] transition-transform"
                          >
                            <SmartImage
                              src={vibe.thumbnailUrl}
                              alt={vibe.title}
                              fallbackTitle={vibe.title}
                              className="w-full h-full object-cover"
                            />
                            <div
                              className="absolute inset-0"
                              style={{
                                background:
                                  'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 40%, transparent 100%)',
                              }}
                            />
                            <div className="absolute bottom-2 left-2 right-2">
                              <p className="text-xs font-bold text-white line-clamp-2 drop-shadow-sm">{vibe.title}</p>
                              <p className="text-[10px] text-cyan-300 mt-0.5 truncate">
                                @{vibe.channelHandle} · {formatCompactCount(vibe.views)} · {formatRelativeTime(vibe.uploadedAtMs, vibe.publishedAt)}
                              </p>
                            </div>
                          </button>
                          {!hideFeedBadges && vibe.isAgeRestricted && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] font-extrabold text-white pointer-events-none">
                              18+
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMoreVideo(vibe);
                            }}
                            aria-label={`More options for ${vibe.title}`}
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/80"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {/* Non-Intrusive Sponsored / AdSense Banner Slot Between Feed Sections (Auto-hidden in VIP/Ad-Free mode) */}
                {chunkIdx % 2 === 0 && (
                  <AdSlotContainer
                    slotId="ad-slot-home-feed"
                    ownerAds={ownerAds}
                    isAdFree={isAdFreeVip}
                    showPlaceholder
                    onJoinVipHint={() => {
                      const firstChannel = creators.find((c) => c.verified || c.followers >= 100);
                      if (onJoinVipChannel && firstChannel) {
                        onJoinVipChannel(firstChannel.id);
                      } else if (firstChannel) {
                        onOpenChannel(firstChannel.id, firstChannel.handle);
                      }
                    }}
                  />
                )}
              </React.Fragment>
            );
          })
        )}

        {filteredVideos.length === 0 && filteredVibes.length > 0 && (
          <section className="rounded-2xl bg-[#FFFFFF]/88 dark:bg-[#151932]/80 backdrop-blur-md pv-card-border p-3.5 shadow-sm">
            <h2 className="text-sm font-extrabold text-[#0F0F0F] dark:text-white mb-3">{labels.vibesShelf}</h2>
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {filteredVibes.map((vibe) => (
                <div
                  key={vibe.id}
                  className="pv-3d-short-card relative h-[240px] w-[135px] sm:h-[270px] sm:w-[152px] aspect-[9/16] shrink-0 rounded-xl overflow-hidden bg-[#0D1021] border border-white/15"
                >
                  <button
                    type="button"
                    onClick={() => onOpenVibe(vibe.id)}
                    className="w-full h-full text-left"
                  >
                    <SmartImage src={vibe.thumbnailUrl} alt={vibe.title} className="w-full h-full object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 60%)' }}
                    />
                    <div className="absolute bottom-2 left-2 right-2">
                      <p className="text-xs font-bold text-white line-clamp-2">{vibe.title}</p>
                      <p className="text-[10px] text-cyan-300 mt-0.5 truncate">
                        {formatCompactCount(vibe.views)} {tr.viewsLabel} · {formatRelativeTime(vibe.uploadedAtMs, vibe.publishedAt)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMoreVideo(vibe);
                    }}
                    aria-label={`More options for ${vibe.title}`}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/80"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Unified 3-Dot (⋮) Slide-Up Action Sheet */}
      <VideoActionSheet
        video={moreVideo}
        onClose={() => setMoreVideo(null)}
        isInWatchLater={Boolean(moreVideo && watchLaterIds.includes(moreVideo.id))}
        isDownloaded={Boolean(moreVideo && safeArray<string>(reactions.downloadedIds).includes(moreVideo.id))}
        canEdit={Boolean(
          onEditVideo &&
            moreVideo &&
            ((currentUserEmail &&
              moreVideo.ownerEmail &&
              moreVideo.ownerEmail.toLowerCase() === currentUserEmail.toLowerCase()) ||
              (currentUserId &&
                (moreVideo.creatorUid === currentUserId ||
                  moreVideo.ownerId === currentUserId ||
                  moreVideo.channelId === currentUserId)))
        )}
        onEditVideo={onEditVideo}
        onPlayNextInQueue={onPlayNextInQueue}
        onToggleWatchLater={onToggleWatchLater}
        onOpenPlaylistPicker={(vId) => onOpenPlaylistPicker(vId)}
        onToggleDownload={(vId) => onToggleDownload(vId)}
        onShare={onOpenShare}
        onNotInterested={(vid) => onHideVideo(vid.id)}
        onDontRecommendChannel={onDontRecommendChannel}
        onReportVideo={(vId) => onReportVideo(vId)}
        onRequireSignIn={onRequireSignIn}
        onToast={showToast}
      />
    </div>
  );
};
