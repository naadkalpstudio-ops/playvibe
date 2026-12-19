import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  MessageCircle,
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
import { formatCompactCount, formatRelativeTime, formatTimeSec, safeArray } from '../utils/db';
import { CaptionLanguage, CaptionSize, CaptionStyle } from '../types';
import { normalizeCaptionLang, resolveLiveCaptionLines } from '../utils/captions';
import { resolveHealthyStreamUrl } from '../utils/videoHealing';
import { AdSlotContainer } from './AdSlotContainer';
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
  onClick: (startAtSec?: number) => void;
  onOpenChannel: () => void;
  onLike: () => void;
  onComment: () => void;
  onSave: () => void;
  onMore: () => void;
  progressSec?: number;
  captionLang?: CaptionLanguage;
  captionSize?: CaptionSize;
  captionStyle?: CaptionStyle;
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
  if ((video.category || '').startsWith('Vlogs')) {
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

const SCRUB_DAMPING = 0.35;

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
  captionLang = 'Off',
  captionSize = 'Normal',
  captionStyle = 'White on Black',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const dragAnchorRef = useRef<{ startX: number; startRatio: number } | null>(null);
  const didDragScrubRef = useRef(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewTimeSec, setPreviewTimeSec] = useState(0);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const [isDraggingLine, setIsDraggingLine] = useState(false);
  const [scrollAmbientRatio, setScrollAmbientRatio] = useState(0);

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
      setPreviewTimeSec(0);
      return;
    }
    setPreviewPlaying(true);
    const timer = window.setTimeout(() => {
      setPreviewPlaying(false);
      setPreviewTimeSec(0);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isPreviewActive, dataSaver, video.youtubeId]);

  useEffect(() => {
    if (progressSec && progressSec > 0) return;
    let rafId = 0;
    const updateScrollLine = () => {
      rafId = 0;
      const el = cardRef.current;
      if (!el || typeof window === 'undefined') return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh - rect.top) / (vh + Math.max(1, rect.height));
      const clamped = Math.min(1, Math.max(0, raw));
      setScrollAmbientRatio(Number((clamped * SCRUB_DAMPING).toFixed(4)));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollLine);
    };
    updateScrollLine();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [progressSec]);

  const savedRatio =
    progressSec && video.durationSec > 0
      ? Math.min(1, Math.max(0, progressSec / video.durationSec))
      : 0;
  const activeRatio = scrubRatio !== null ? scrubRatio : savedRatio > 0 ? savedRatio : scrollAmbientRatio;
  const displayPct = Math.min(100, Math.max(0, activeRatio * 100));
  const durationSec = Math.max(0, Number(video.durationSec) || 0);
  const durationText =
    video.durationLabel || (durationSec > 0 ? formatTimeSec(durationSec) : '0:00');
  const scrubbedSec = durationSec > 0 ? Math.round(activeRatio * durationSec) : 0;

  const handleOpenCard = () => {
    const startSec =
      scrubRatio !== null && durationSec > 0 ? Math.round(scrubRatio * durationSec) : undefined;
    onClick(startSec);
  };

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
      className="group rounded-2xl overflow-hidden bg-[#FFFFFF]/92 dark:bg-[#12131A]/95 backdrop-blur-md pv-card-border pv-3d-card pv-feed-card"
    >
      {/* 16:9 Clean Video Frame */}
      <div
        onClick={handleOpenCard}
        className="relative aspect-video w-full bg-gradient-to-br from-[#14172B] via-[#12131A] to-[#1E1638] overflow-hidden cursor-pointer"
      >
        <SmartImage
          src={video.thumbnailUrl}
          alt={video.title}
          fallbackTitle={video.title}
          className="w-full h-full object-cover"
        />

        {previewPlaying && (
          <video
            key={video.id}
            src={resolveHealthyStreamUrl(video.videoUrl)}
            poster={video.thumbnailUrl}
            preload="metadata"
            muted
            playsInline
            webkit-playsinline="true"
            autoPlay
            onTimeUpdate={(e) => setPreviewTimeSec(e.currentTarget.currentTime || 0)}
            onPause={() => setPreviewPlaying(false)}
            onEnded={() => setPreviewPlaying(false)}
            onError={() => setPreviewPlaying(false)}
            style={{ transform: 'scale(1)' }}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {previewPlaying && normalizeCaptionLang(captionLang) !== 'Off' && (() => {
          const cap = resolveLiveCaptionLines(video, previewTimeSec, captionLang);
          return (
            <div
              data-testid="home-preview-caption"
              className={`absolute bottom-2 left-1/2 -translate-x-1/2 z-10 max-w-[92%] px-2.5 py-0.5 rounded-md font-medium text-center pointer-events-none pv-caption-font truncate ${
                captionSize === 'Small'
                  ? 'text-[9.5px]'
                  : captionSize === 'Large'
                  ? 'text-[11.5px]'
                  : captionSize === 'Extra Large'
                  ? 'text-[12.5px]'
                  : 'text-[10.5px]'
              } ${
                captionStyle === 'Yellow on Black'
                  ? 'bg-black/70 backdrop-blur-sm text-yellow-300'
                  : captionStyle === 'Clean Outline'
                  ? 'bg-transparent text-white [text-shadow:_0_1px_4px_rgba(0,0,0,0.95)]'
                  : 'bg-black/62 backdrop-blur-sm text-white/95 border border-white/10'
              }`}
            >
              {cap.primary}
            </div>
          );
        })()}

        {video.location && !previewPlaying && (
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-semibold text-white max-w-[65%] truncate">
            📍 {video.location}
          </div>
        )}

        {/* Auto-hiding AI / KIDS / Category badge (hides immediately when video plays) */}
        {!hideFeedBadges && !previewPlaying && (() => {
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
      </div>

      {/* Below-Frame 3px Progress Line with Soft Subtle Glowing Dot + Duration on Right */}
      <div className="px-3 pt-2.5 pb-1 flex items-center gap-2.5">
        <div
          role="slider"
          aria-label={`Scrub progress for ${video.title}`}
          aria-valuemin={0}
          aria-valuemax={durationSec || 100}
          aria-valuenow={scrubbedSec}
          onPointerDown={(e) => {
            e.stopPropagation();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore unsupported pointer capture
            }
            didDragScrubRef.current = false;
            dragAnchorRef.current = { startX: e.clientX, startRatio: activeRatio };
            setIsDraggingLine(true);
          }}
          onPointerMove={(e) => {
            if (!dragAnchorRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0) return;
            const dx = e.clientX - dragAnchorRef.current.startX;
            if (Math.abs(dx) >= 3) {
              didDragScrubRef.current = true;
            }
            const nextRatio = Math.min(
              1,
              Math.max(0, dragAnchorRef.current.startRatio + (dx / rect.width) * SCRUB_DAMPING)
            );
            setScrubRatio(nextRatio);
          }}
          onPointerUp={(e) => {
            if (dragAnchorRef.current) {
              const rect = e.currentTarget.getBoundingClientRect();
              const dx = e.clientX - dragAnchorRef.current.startX;
              if (!didDragScrubRef.current && rect.width > 0) {
                const targetRatio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                const nudged = Math.min(
                  1,
                  Math.max(0, activeRatio + (targetRatio - activeRatio) * SCRUB_DAMPING)
                );
                setScrubRatio(nudged);
              } else if (rect.width > 0) {
                const nextRatio = Math.min(
                  1,
                  Math.max(0, dragAnchorRef.current.startRatio + (dx / rect.width) * SCRUB_DAMPING)
                );
                setScrubRatio(nextRatio);
              }
            }
            dragAnchorRef.current = null;
            setIsDraggingLine(false);
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
          }}
          onPointerCancel={() => {
            dragAnchorRef.current = null;
            setIsDraggingLine(false);
          }}
          onWheel={(e) => {
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (!delta) return;
            const step = (delta / 360) * SCRUB_DAMPING;
            setScrubRatio((prev) => {
              const base = prev !== null ? prev : activeRatio;
              return Math.min(1, Math.max(0, base + step));
            });
          }}
          onClick={(e) => {
            e.stopPropagation();
          }}
          style={{ touchAction: 'none' }}
          className="flex-1 py-2 -my-2 cursor-pointer touch-none select-none flex items-center"
        >
          <div className="relative w-full h-[3px] rounded-full bg-slate-200 dark:bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00D2FF] via-[#38BDF8] to-[#8B5CF6] transition-[width] duration-75"
              style={{ width: `${displayPct}%` }}
            />
            {isDraggingLine && durationSec > 0 && (
              <div
                style={{ left: `${Math.min(92, Math.max(8, displayPct))}%` }}
                className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0B0C10]/90 border border-[#00D2FF]/60 text-[10px] font-mono-tabular font-bold text-white whitespace-nowrap pointer-events-none shadow-md"
              >
                {formatTimeSec(scrubbedSec)}
              </div>
            )}
            <span
              aria-hidden="true"
              style={{ left: `${displayPct}%` }}
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full pointer-events-none transition-all duration-150 bg-[#00D2FF] ring-2 ring-white/90 dark:ring-[#0B0C10] ${
                isDraggingLine
                  ? 'w-3 h-3 shadow-[0_0_12px_rgba(0,210,255,0.85)]'
                  : 'w-2 h-2 shadow-[0_0_8px_rgba(0,210,255,0.65)]'
              }`}
            />
          </div>
        </div>

        {video.isLive ? (
          <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold font-mono-tabular tracking-wide shrink-0">
            LIVE
          </span>
        ) : (
          <span className="text-[11px] font-mono-tabular font-bold text-slate-600 dark:text-slate-300 shrink-0">
            {isDraggingLine && durationSec > 0 ? `${formatTimeSec(scrubbedSec)} / ${durationText}` : durationText}
          </span>
        )}
      </div>

      {/* Below Line: 2-Line Bold Title + Creator Row (Left: Avatar, @handle, views/time; Right: Like, Comment, Save, ⋮) */}
      <div className="px-3 pb-3 pt-1 space-y-2">
        <h3
          onClick={handleOpenCard}
          className="text-[14px] font-bold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 cursor-pointer group-hover:text-[#00D2FF] transition-colors"
        >
          {video.title}
        </h3>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onOpenChannel}
              className="w-8 h-8 rounded-full overflow-hidden shrink-0 ring-1 ring-cyan-400/40"
              aria-label={`Open ${video.channelName}`}
            >
              <SmartImage src={video.channelAvatar} alt={video.channelName} className="w-full h-full object-cover" />
            </button>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpenChannel}
                className="inline-flex items-center gap-1 max-w-full text-[12px] font-semibold text-slate-800 dark:text-slate-200 hover:text-[#00D2FF] truncate"
              >
                <span className="truncate">@{video.channelHandle}</span>
                {video.channelVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                {formatCompactCount(video.views)} {tr.viewsLabel} · {formatRelativeTime(video.uploadedAtMs, video.publishedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onLike}
              className={`h-8 px-2 rounded-full inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
                isLiked
                  ? 'bg-[#00D2FF]/15 text-[#00D2FF]'
                  : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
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
              className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label={tr.comments}
              title={tr.comment}
            >
              <MessageCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onSave}
              className={`h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors ${
                isSaved
                  ? 'bg-purple-500/20 text-[#00D2FF]'
                  : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
              aria-label={isSaved ? tr.saved : tr.save}
              title={isSaved ? tr.saved : tr.save}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#00D2FF]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onMore}
              className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label={tr.more}
              title={tr.more}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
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
  onOpenTrending,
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
        (selectedCategory === 'Vlogs' && (v.category || '').startsWith('Vlogs')) ||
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
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#12131A] border border-[#00D2FF]/50 text-xs font-bold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Clean Category Filter Strip */}
        <div
          style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
          className={`sticky top-[52px] z-20 bg-[#FFFFFF]/95 dark:bg-[#0B0C10]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-white/10 px-3 py-2 space-y-2 ${
            headerHidden && !q ? '-translate-y-[calc(100%+52px)] pointer-events-none' : 'translate-y-0'
          }`}
        >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onOpenTrending}
            className="pv-3d-chip px-3 py-1 rounded-full text-[11px] font-extrabold border whitespace-nowrap shrink-0 bg-gradient-to-r from-orange-500/20 to-rose-500/20 border-orange-500/50 text-orange-500 dark:text-orange-300 hover:border-orange-400"
          >
            🔥 Trending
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
                    : 'bg-[#F8FAFC]/85 dark:bg-[#12131A]/75 text-[#0F0F0F] dark:text-slate-300 border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]'
                }`}
              >
                {translateCategoryLabel(cat, tr)}
              </button>
            );
          })}
        </div>

        {/* Search Filter Chips when searching or a filter is active */}
        {(q || searchFilter !== 'All') && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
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
                        : 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#0B0C10]'
                      : 'bg-[#F8FAFC] dark:bg-[#12131A] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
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
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-3 flex items-center justify-between gap-3"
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
          safeArray(videos).length === 0 &&
          safeArray(vibes).length === 0 &&
          !q &&
          selectedCategory === 'All' &&
          searchFilter === 'All' ? (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-8 text-center space-y-2">
              <p className="text-sm font-bold text-[#0F0F0F] dark:text-white">
                No videos uploaded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real uploads from creators appear here live as soon as they are published.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-8 text-center">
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
          )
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
                      onClick={(startAtSec) => onOpenVideo(vid, startAtSec)}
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
                      captionLang={settings.captionLang || 'Off'}
                      captionSize={settings.captionSize || 'Normal'}
                      captionStyle={settings.captionStyle || 'White on Black'}
                    />
                    );
                  })}
                </div>

                {/* Recurring 2x2 Vibes 🔥 Short-Video Shelf */}
                {shelfVibes.length > 0 && (
                  <section className="rounded-2xl bg-[#FFFFFF]/88 dark:bg-[#12131A]/80 backdrop-blur-md pv-card-border p-3.5 shadow-sm">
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

                    <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1 pv-scroll-smooth-gpu">
                      {shelfVibes.map((vibe) => (
                        <div
                          key={`${chunkIdx}-${vibe.id}`}
                          className="pv-3d-short-card relative h-[240px] w-[135px] sm:h-[270px] sm:w-[152px] aspect-[9/16] shrink-0 rounded-xl overflow-hidden bg-[#0B0C10] border border-white/15 group"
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
          <section className="rounded-2xl bg-[#FFFFFF]/88 dark:bg-[#12131A]/80 backdrop-blur-md pv-card-border p-3.5 shadow-sm">
            <h2 className="text-sm font-extrabold text-[#0F0F0F] dark:text-white mb-3">{labels.vibesShelf}</h2>
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {filteredVibes.map((vibe) => (
                <div
                  key={vibe.id}
                  className="pv-3d-short-card relative h-[240px] w-[135px] sm:h-[270px] sm:w-[152px] aspect-[9/16] shrink-0 rounded-xl overflow-hidden bg-[#0B0C10] border border-white/15"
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
