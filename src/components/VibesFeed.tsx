import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Captions,
  Check,
  ChevronDown,
  Disc3,
  Download,
  Eye,
  Flag,
  Gauge,
  Headphones,
  Heart,
  MessageCircle,
  MoreVertical,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  VolumeX as MuteIcon,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import {
  AlertLevel,
  CaptionLanguage,
  CaptionSize,
  CaptionStyle,
  CommentItem,
  QualityLevel,
  ReactionsState,
  UserSession,
  VibeEffect,
  VideoItem,
} from '../types';
import {
  APP_CAPTION_LANG_OPTIONS,
  getCaptionLangLabel,
  getCaptionLangTag,
  normalizeCaptionLang,
  resolveLiveCaptionLines,
} from '../utils/captions';
import { formatCompactCount, formatRelativeTime, formatTimeSec, safeArray } from '../utils/db';
import {
  applyAudioGainPercent,
  loadBoostPercent,
  resumeAudioBoostContext,
  saveBoostLevel,
  saveBoostPercent,
} from '../utils/audioBooster';
import {
  getCachedShortBlobUrl,
  hasCachedShort,
  isNetworkSlowOrOffline,
  preloadShortIntoCache,
  supportsCorsFetch,
} from '../utils/offlineBuffer';
import { getNextBackupMp4, resolveHealthyStreamUrl } from '../utils/videoHealing';
import { CommentsDrawer } from './CommentsDrawer';
import { ShareSheetModal } from './ShareSheetModal';
import { SmartImage } from './SmartImage';
import { VibeButtonWithSheet } from './VibeButtonWithSheet';

interface AnimatedVibeSheetProps {
  open: boolean;
  onClose: () => void;
  zIndexClass?: string;
  alignBottom?: boolean;
  children: React.ReactNode;
}

const AnimatedVibeSheet: React.FC<AnimatedVibeSheetProps> = ({
  open,
  onClose,
  zIndexClass = 'z-50',
  alignBottom = true,
  children,
}) => {
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const cachedChildrenRef = useRef<React.ReactNode>(null);

  if (open && children) {
    cachedChildrenRef.current = children;
  }

  useEffect(() => {
    if (open) {
      setRendered(true);
      setDragY(0);
      setIsDragging(false);
      const raf = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(raf);
    }
    setEntered(false);
    const t = window.setTimeout(() => {
      setRendered(false);
      setDragY(0);
      cachedChildrenRef.current = null;
    }, 280);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex ${
        alignBottom ? 'items-end' : 'items-start pt-12'
      } justify-center transition-opacity duration-300 ${
        open && entered
          ? 'bg-black/75 backdrop-blur-sm opacity-100 pointer-events-auto'
          : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        style={{
          transform:
            open && entered ? `translateY(${dragY}px)` : 'translateY(100%)',
          transition: isDragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="w-full max-w-md flex justify-center"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (touchStartYRef.current === null) return;
          const dy = (e.touches[0]?.clientY ?? 0) - touchStartYRef.current;
          if (dy > 6) {
            setIsDragging(true);
            setDragY(Math.max(0, dy));
          }
        }}
        onTouchEnd={() => {
          if (touchStartYRef.current === null) return;
          touchStartYRef.current = null;
          setIsDragging(false);
          if (dragY > 85) {
            setDragY(0);
            onClose();
          } else {
            setDragY(0);
          }
        }}
      >
        {open ? children : cachedChildrenRef.current}
      </div>
    </div>
  );
};

const EFFECTS: VibeEffect[] = ['Normal', 'Neon Glow', 'Sparkles ✨', 'Retro', 'Slow-Mo 0.5x', 'Color Pop'];
const REEL_QUALITIES: QualityLevel[] = ['Auto', '1080p', '720p', '480p'];
const SHORT_SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2];
const SOUND_BOOST_OPTIONS = [100, 150, 200] as const;

interface VibesFeedProps {
  vibes: VideoItem[];
  initialVibeId?: string | null;
  resumeAt?: { id: string; sec: number } | null;
  user: UserSession | null;
  reactions: ReactionsState;
  commentsMap: Record<string, CommentItem[]>;
  autoScroll: boolean;
  downloadedIds: string[];
  onToggleAutoScroll: () => void;
  onRequireSignIn: (reason: string) => boolean;
  onToggleLike: (videoId: string) => void;
  onToggleDislike?: (videoId: string) => void;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onAddComment: (videoId: string, text: string) => void;
  onLikeComment: (videoId: string, commentId: string) => void;
  onReplyComment: (videoId: string, commentId: string, text: string) => void;
  onToggleHeartComment: (videoId: string, commentId: string) => void;
  onTogglePinComment: (videoId: string, commentId: string) => void;
  onOpenSave: (videoId: string) => void;
  onDownloadVibe: (video: VideoItem, onProgress: (pct: number) => void) => Promise<void>;
  onRemoveDownload: (videoId: string) => void;
  onMuteCreator: (channelId: string) => void;
  onReportVibe: (videoId: string) => void;
  onCreateShort: (prefillAudio?: string, duetWithTitle?: string, duetVideoUrl?: string) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onOpenChannelQR: (channel: { name: string; handle: string; avatar: string; verified: boolean; followers: number }) => void;
  onEditVibe?: (video: VideoItem) => void;
  onRecordView?: (videoId: string) => void;
  onWatchSecond?: (videoId: string, deltaSec: number) => void;
  onMinimizeVibe?: (vibe: VideoItem, currentTimeSec: number, isPaused: boolean) => void;
  onStartAudioMode?: (vibe: VideoItem, currentTimeSec: number) => void;
  onActiveVibeChange?: (info: { vibe: VideoItem; getTime: () => number; isPaused: boolean } | null) => void;
  captionLang?: CaptionLanguage;
  captionSize?: CaptionSize;
  captionStyle?: CaptionStyle;
  onChangeCaptionLang?: (lang: CaptionLanguage) => void;
  tr?: TranslationMap;
}

export const VibesFeed: React.FC<VibesFeedProps> = ({
  vibes,
  initialVibeId,
  resumeAt,
  user,
  reactions,
  commentsMap,
  autoScroll,
  downloadedIds = [],
  onToggleAutoScroll,
  onRequireSignIn,
  onToggleLike,
  onToggleVibe,
  onChangeAlert,
  onAddComment,
  onLikeComment,
  onReplyComment,
  onToggleHeartComment,
  onTogglePinComment,
  onOpenSave,
  onDownloadVibe,
  onRemoveDownload,
  onMuteCreator,
  onReportVibe,
  onCreateShort,
  onOpenChannel,
  onOpenChannelQR,
  onEditVibe,
  onRecordView,
  onWatchSecond,
  onMinimizeVibe,
  onStartAudioMode,
  onActiveVibeChange,
  captionLang = 'Off',
  captionSize = 'Normal',
  captionStyle = 'White on Black',
  onChangeCaptionLang,
  tr = DEFAULT_TR,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const soundPreviewRef = useRef<HTMLVideoElement>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);
  const pendingResumeRef = useRef<{ id: string; sec: number } | null>(resumeAt || null);

  const [vibeSearchQuery, setVibeSearchQuery] = useState('');
  const [searchSheetOpen, setSearchSheetOpen] = useState(false);

  // Strict separation: ONLY vertical 9:16 Short Videos (type === 'short' && isShort && !isFullMovie), excluding muted creators
  const shortVibes = useMemo(() => {
    const q = vibeSearchQuery.trim().toLowerCase();
    const list = Array.isArray(vibes) ? vibes : [];
    const hidden = safeArray<string>(reactions?.hiddenVideoIds);
    const mutedList = safeArray<string>(reactions?.mutedCreators);
    return list.filter((v) => {
      if (v.type !== 'short' || !v.isShort || v.isFullMovie) return false;
      if (hidden.includes(v.id)) return false;
      if (mutedList.includes(v.channelId)) return false;
      if (!q) return true;
      return (
        (v.title || '').toLowerCase().includes(q) ||
        (v.channelName || '').toLowerCase().includes(q) ||
        (v.channelHandle || '').toLowerCase().includes(q) ||
        (v.shortSoundTitle || v.audioTitle || '').toLowerCase().includes(q) ||
        safeArray<string>(v.hashtags).some((h) => (h || '').toLowerCase().includes(q))
      );
    });
  }, [vibes, reactions?.hiddenVideoIds, reactions?.mutedCreators, vibeSearchQuery]);

  const [activeEffect, setActiveEffect] = useState<VibeEffect>('Normal');
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [pureView, setPureView] = useState(false);
  const [localCaptionLang, setLocalCaptionLang] = useState<CaptionLanguage>(() =>
    normalizeCaptionLang(captionLang)
  );
  const [captionsOn, setCaptionsOn] = useState(() => normalizeCaptionLang(captionLang) !== 'Off');
  const [ccSheetOpen, setCcSheetOpen] = useState(false);
  const [ccLangQuery, setCcLangQuery] = useState('');
  const [ccPillVisible, setCcPillVisible] = useState(true);
  const ccHideTimerRef = useRef<number | null>(null);
  const [streamClarity, setStreamClarity] = useState<QualityLevel>('Auto');

  const revealCcPillWithAutoHide = () => {
    setCcPillVisible(true);
    if (ccHideTimerRef.current) window.clearTimeout(ccHideTimerRef.current);
    ccHideTimerRef.current = window.setTimeout(() => {
      setCcPillVisible(false);
    }, 2500);
  };

  useEffect(() => {
    const normalized = normalizeCaptionLang(captionLang);
    setLocalCaptionLang(normalized);
    if (normalized !== 'Off') {
      setCaptionsOn(true);
    }
  }, [captionLang]);

  const filteredCcOptions = useMemo(() => {
    const q = ccLangQuery.trim().toLowerCase();
    if (!q) return APP_CAPTION_LANG_OPTIONS;
    return APP_CAPTION_LANG_OPTIONS.filter(
      (o) =>
        o.group === 'off' ||
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        o.searchTerms.toLowerCase().includes(q)
    );
  }, [ccLangQuery]);
  const [muted, setMuted] = useState(false);
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [activeVibeId, setActiveVibeId] = useState<string>(initialVibeId || shortVibes[0]?.id || '');

  useEffect(() => {
    revealCcPillWithAutoHide();
    return () => {
      if (ccHideTimerRef.current) window.clearTimeout(ccHideTimerRef.current);
    };
  }, [activeVibeId]);
  const [expandedDescId, setExpandedDescId] = useState<string | null>(null);
  const [descDragY, setDescDragY] = useState(0);
  const descTouchStartYRef = useRef<number | null>(null);
  const [storyVibe, setStoryVibe] = useState<VideoItem | null>(null);
  const [soundModalVibe, setSoundModalVibe] = useState<VideoItem | null>(null);
  const [soundPreviewPlaying, setSoundPreviewPlaying] = useState(false);
  const [commentDrawerId, setCommentDrawerId] = useState<string | null>(null);
  const [shareSheetVibe, setShareSheetVibe] = useState<VideoItem | null>(null);
  const [moreVibe, setMoreVibe] = useState<VideoItem | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [healedSrcMap, setHealedSrcMap] = useState<Record<string, string>>({});
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [isSlowNetwork, setIsSlowNetwork] = useState<boolean>(() => isNetworkSlowOrOffline());
  const [readyVideoIds, setReadyVideoIds] = useState<Record<string, boolean>>({});
  const [offlineShortBlobMap, setOfflineShortBlobMap] = useState<Record<string, string>>({});
  const [cachedShortUrls, setCachedShortUrls] = useState<Record<string, boolean>>({});
  const [offlineActiveShortIds, setOfflineActiveShortIds] = useState<Record<string, boolean>>({});
  const offlineShortBlobMapRef = useRef<Record<string, string>>({});
  const offlineShortBlobOrderRef = useRef<string[]>([]);
  const cachedShortUrlsRef = useRef<Record<string, boolean>>({});
  const shortPrefetchAbortRef = useRef<AbortController | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, { cur: number; dur: number }>>({});
  const [draggingVibeId, setDraggingVibeId] = useState<string | null>(null);
  const [shortSpeed, setShortSpeed] = useState<number>(1);
  const [holdPauseVibeId, setHoldPauseVibeId] = useState<string | null>(null);
  const [heartBurst, setHeartBurst] = useState<{ id: string; x: number; y: number; key: number } | null>(null);
  const [soundIndicator, setSoundIndicator] = useState<{ id: string; muted: boolean; key: number } | null>(null);
  const [downloadProgressMap, setDownloadProgressMap] = useState<Record<string, number>>({});
  const [soundPercent, setSoundPercent] = useState<number>(() => {
    const p = loadBoostPercent();
    return p >= 175 ? 200 : p >= 125 ? 150 : 100;
  });
  const healAttemptRef = useRef<Record<string, number>>({});

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const userMutedRef = useRef(false);
  const soundPercentRef = useRef<number>(soundPercent);
  soundPercentRef.current = soundPercent;
  const activeEffectRef = useRef(activeEffect);
  activeEffectRef.current = activeEffect;
  const shortSpeedRef = useRef(shortSpeed);
  shortSpeedRef.current = shortSpeed;
  const pausedIdRef = useRef(pausedId);
  pausedIdRef.current = pausedId;
  const activeVibeIdRef = useRef(activeVibeId);
  activeVibeIdRef.current = activeVibeId;
  const userPausedIdRef = useRef<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartPosRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const isHoldPauseRef = useRef(false);
  const suppressClickUntilRef = useRef<number>(0);
  const lastTapRef = useRef<{ time: number; vibeId: string }>({ time: 0, vibeId: '' });
  const singleTapTimerRef = useRef<number | null>(null);
  const heartBurstTimerRef = useRef<number | null>(null);
  const soundIndicatorTimerRef = useRef<number | null>(null);
  const lastProgressUiTickRef = useRef<number>(0);
  const autoScrollDoneForRef = useRef<string | null>(null);
  const vibePlayAccumRef = useRef<number>(0);
  const vibeWatchAccumRef = useRef<number>(0);
  const vibePrevTimeRef = useRef<number>(0);
  const vibeViewCountedIdRef = useRef<string | null>(null);

  useEffect(() => {
    vibePlayAccumRef.current = 0;
    vibeWatchAccumRef.current = 0;
    vibePrevTimeRef.current = 0;
    vibeViewCountedIdRef.current = null;
    autoScrollDoneForRef.current = null;
    const activeEl = activeVibeId ? videoRefs.current[activeVibeId] : null;
    if (activeEl) {
      applyAudioGainPercent(activeEl, soundPercentRef.current);
      resumeAudioBoostContext(activeEl);
    }
  }, [activeVibeId]);

  useEffect(() => {
    const activeEl = activeVibeId ? videoRefs.current[activeVibeId] : null;
    if (activeEl) {
      applyAudioGainPercent(activeEl, soundPercent);
    }
  }, [activeVibeId, soundPercent]);

  useEffect(() => {
    if (resumeAt && resumeAt.sec > 0) {
      pendingResumeRef.current = resumeAt;
    }
  }, [resumeAt]);

  useEffect(() => {
    const currentVibe = shortVibes.find((v) => v.id === activeVibeId) || shortVibes[0] || null;
    if (!currentVibe) {
      onActiveVibeChange?.(null);
      return;
    }
    onActiveVibeChange?.({
      vibe: currentVibe,
      getTime: () => videoRefs.current[currentVibe.id]?.currentTime || 0,
      isPaused: pausedId === currentVibe.id,
    });
    return () => {
      onActiveVibeChange?.(null);
    };
  }, [activeVibeId, shortVibes, pausedId, onActiveVibeChange]);

  const hasAnyOverlayOpen = Boolean(
    commentDrawerId ||
      shareSheetVibe ||
      moreVibe ||
      storyVibe ||
      soundModalVibe ||
      expandedDescId ||
      effectsOpen ||
      searchSheetOpen
  );

  const collapseAllOverlays = () => {
    setCommentDrawerId(null);
    setShareSheetVibe(null);
    setMoreVibe(null);
    setStoryVibe(null);
    setSoundPreviewPlaying(false);
    setSoundModalVibe(null);
    setExpandedDescId(null);
    setEffectsOpen(false);
    setSearchSheetOpen(false);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2200);
  };

  const getEffectiveShortRate = () => {
    if (activeEffectRef.current === 'Slow-Mo 0.5x' && shortSpeedRef.current === 1) return 0.5;
    return shortSpeedRef.current;
  };

  const applyShortRate = (el: HTMLVideoElement | null, rate: number) => {
    if (!el) return;
    if (Math.abs(el.defaultPlaybackRate - rate) > 0.01) {
      el.defaultPlaybackRate = rate;
    }
    if (Math.abs(el.playbackRate - rate) > 0.01) {
      el.playbackRate = rate;
    }
  };

  const selectShortSpeed = (vibeId: string, nextRate: number) => {
    shortSpeedRef.current = nextRate;
    setShortSpeed(nextRate);
    const el = videoRefs.current[vibeId];
    applyShortRate(el, nextRate);
    if (el && el.paused && userPausedIdRef.current !== vibeId) {
      el.play().catch(() => {});
    }
    showToast(`Playback Speed: ${nextRate}x`);
  };

  const selectShortBoostPercent = (vibeId: string, nextPct: 100 | 150 | 200) => {
    soundPercentRef.current = nextPct;
    setSoundPercent(nextPct);
    saveBoostPercent(nextPct);
    saveBoostLevel(nextPct >= 175 ? '2.0x' : nextPct >= 120 ? '1.4x' : '1x');
    const el = videoRefs.current[vibeId];
    if (el) {
      applyAudioGainPercent(el, nextPct);
      resumeAudioBoostContext(el);
    }
    showToast(`Sound Boost: ${nextPct}%`);
  };

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHoldPauseTimer = (e: React.PointerEvent<HTMLVideoElement>, vibeId: string) => {
    holdStartPosRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    cancelHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      const el = videoRefs.current[vibeId];
      if (!el) return;
      isHoldPauseRef.current = true;
      setHoldPauseVibeId(vibeId);
      userPausedIdRef.current = vibeId;
      el.pause();
    }, 220);
  };

  const releaseHoldPause = (vibeId: string, suppressSwipeCancel = false) => {
    cancelHoldTimer();
    const downInfo = holdStartPosRef.current;
    holdStartPosRef.current = null;
    if (downInfo && Date.now() - downInfo.at > 180 && !suppressSwipeCancel) {
      suppressClickUntilRef.current = Date.now() + 420;
    }
    if (!isHoldPauseRef.current) return;
    isHoldPauseRef.current = false;
    setHoldPauseVibeId(null);
    suppressClickUntilRef.current = Date.now() + 420;
    const el = videoRefs.current[vibeId];
    userPausedIdRef.current = null;
    if (el) {
      applyShortRate(el, getEffectiveShortRate());
      el.play().catch(() => {});
    }
    setPausedId(null);
  };

  const storeOfflineShortBlob = (vibeId: string, blobUrl: string) => {
    const existing = offlineShortBlobMapRef.current[vibeId];
    if (existing && existing !== blobUrl) {
      try {
        URL.revokeObjectURL(existing);
      } catch {
        // ignore revoke errors
      }
    }
    const nextOrder = offlineShortBlobOrderRef.current.filter((id) => id !== vibeId);
    nextOrder.push(vibeId);
    const evictedIds: string[] = [];
    while (nextOrder.length > 6) {
      const oldest = nextOrder.shift();
      if (oldest) evictedIds.push(oldest);
    }
    offlineShortBlobOrderRef.current = nextOrder;
    const nextMap: Record<string, string> = { ...offlineShortBlobMapRef.current, [vibeId]: blobUrl };
    evictedIds.forEach((eid) => {
      const oldUrl = nextMap[eid];
      if (oldUrl) {
        try {
          URL.revokeObjectURL(oldUrl);
        } catch {
          // ignore
        }
      }
      delete nextMap[eid];
    });
    offlineShortBlobMapRef.current = nextMap;
    setOfflineShortBlobMap(nextMap);
    setOfflineActiveShortIds((prev) => ({ ...prev, [vibeId]: true }));
  };

  useEffect(() => {
    const updateNet = () => {
      setIsOnline(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
      setIsSlowNetwork(isNetworkSlowOrOffline());
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    const conn = (navigator as Navigator & {
      connection?: { addEventListener?: (t: string, cb: () => void) => void; removeEventListener?: (t: string, cb: () => void) => void };
    }).connection;
    conn?.addEventListener?.('change', updateNet);

    const onShortCached = (e: Event) => {
      const detail = (e as CustomEvent<{ url?: string }>).detail;
      if (detail?.url) {
        cachedShortUrlsRef.current[detail.url] = true;
        setCachedShortUrls((prev) => (prev[detail.url!] ? prev : { ...prev, [detail.url!]: true }));
      }
    };
    window.addEventListener('pv-short-cached', onShortCached);

    return () => {
      window.removeEventListener('online', updateNet);
      window.removeEventListener('offline', updateNet);
      conn?.removeEventListener?.('change', updateNet);
      window.removeEventListener('pv-short-cached', onShortCached);
      if (shortPrefetchAbortRef.current) {
        shortPrefetchAbortRef.current.abort();
        shortPrefetchAbortRef.current = null;
      }
      Object.values(offlineShortBlobMapRef.current).forEach((blobUrl) => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
      });
      offlineShortBlobMapRef.current = {};
      offlineShortBlobOrderRef.current = [];
    };
  }, []);

  // Instagram Reels-style background preloading: current + next 2–3 upcoming Shorts + previous Short
  useEffect(() => {
    if (shortVibes.length === 0) return;
    if (shortPrefetchAbortRef.current) {
      shortPrefetchAbortRef.current.abort();
    }
    const abortCtrl = new AbortController();
    shortPrefetchAbortRef.current = abortCtrl;

    const activeIdx = Math.max(0, shortVibes.findIndex((s) => s.id === activeVibeId));
    const priorityIndices = [activeIdx, activeIdx + 1, activeIdx + 2, activeIdx + 3, activeIdx - 1].filter(
      (i, pos, arr) => i >= 0 && i < shortVibes.length && arr.indexOf(i) === pos
    );
    const targets = priorityIndices
      .map((i) => shortVibes[i])
      .filter((v): v is VideoItem => Boolean(v && !v.youtubeId && v.videoUrl));

    // Gently warm browser decoding buffer for upcoming <video preload="auto"> elements
    targets.forEach((v, pos) => {
      if (pos === 0) return;
      const el = videoRefs.current[v.id];
      if (el && el.readyState === 0 && typeof navigator !== 'undefined' && navigator.onLine !== false) {
        try {
          el.load();
        } catch {
          // ignore
        }
      }
    });

    (async () => {
      const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
      const slowNow = isNetworkSlowOrOffline();

      // First check which priority Shorts are already cached offline
      for (const v of targets) {
        if (abortCtrl.signal.aborted) return;
        const cleanUrl = resolveHealthyStreamUrl(v.videoUrl);
        if (!cleanUrl) continue;
        const cached = await hasCachedShort(cleanUrl);
        if (abortCtrl.signal.aborted) return;
        if (cached) {
          if (!cachedShortUrlsRef.current[cleanUrl]) {
            cachedShortUrlsRef.current[cleanUrl] = true;
            setCachedShortUrls((prev) => ({ ...prev, [cleanUrl]: true }));
          }
          // When offline (or slow network without active playback), swap to cached Blob immediately
          const el = videoRefs.current[v.id];
          const needsBlobSwap =
            (!onlineNow || (slowNow && (!el || el.readyState < 2))) &&
            !offlineShortBlobMapRef.current[v.id];
          if (needsBlobSwap) {
            const blobUrl = await getCachedShortBlobUrl(cleanUrl);
            if (!abortCtrl.signal.aborted && blobUrl) {
              storeOfflineShortBlob(v.id, blobUrl);
            }
          }
        }
      }

      if (!onlineNow) return;

      // Sequentially preload current + next 2–3 upcoming Shorts into Cache API
      for (const v of targets) {
        if (abortCtrl.signal.aborted) return;
        const cleanUrl = resolveHealthyStreamUrl(v.videoUrl);
        if (!cleanUrl || !supportsCorsFetch(cleanUrl)) continue;
        if (cachedShortUrlsRef.current[cleanUrl]) continue;
        const ok = await preloadShortIntoCache(cleanUrl, abortCtrl.signal);
        if (!abortCtrl.signal.aborted && ok) {
          cachedShortUrlsRef.current[cleanUrl] = true;
          setCachedShortUrls((prev) => ({ ...prev, [cleanUrl]: true }));
        }
      }
    })();

    return () => {
      abortCtrl.abort();
    };
  }, [activeVibeId, shortVibes, isOnline]);

  const healVibeSource = (vibe: VideoItem, currentSrc: string) => {
    const attempt = healAttemptRef.current[vibe.id] || 0;
    healAttemptRef.current[vibe.id] = attempt + 1;
    if ((currentSrc || '').startsWith('blob:')) return;

    const cleanOriginal = resolveHealthyStreamUrl(vibe.videoUrl);
    if (cleanOriginal && attempt === 0) {
      getCachedShortBlobUrl(cleanOriginal)
        .then((blobUrl) => {
          if (blobUrl) {
            storeOfflineShortBlob(vibe.id, blobUrl);
            return;
          }
          const nextMp4 = getNextBackupMp4(currentSrc || '');
          if (nextMp4 && nextMp4 !== currentSrc) {
            setHealedSrcMap((prev) => ({ ...prev, [vibe.id]: nextMp4 }));
          }
        })
        .catch(() => {
          const nextMp4 = getNextBackupMp4(currentSrc || '');
          if (nextMp4 && nextMp4 !== currentSrc) {
            setHealedSrcMap((prev) => ({ ...prev, [vibe.id]: nextMp4 }));
          }
        });
      return;
    }

    if (attempt < 3) {
      const nextMp4 = getNextBackupMp4(currentSrc || '');
      if (nextMp4 && nextMp4 !== currentSrc) {
        setHealedSrcMap((prev) => ({ ...prev, [vibe.id]: nextMp4 }));
      }
    }
  };

  const playVibeWithAutoMuteFallback = async (videoEl: HTMLVideoElement, vid: string) => {
    try {
      if (!userMutedRef.current) {
        videoEl.removeAttribute('muted');
        videoEl.muted = false;
        videoEl.volume = 1.0;
        mutedRef.current = false;
        setMuted(false);
      } else {
        videoEl.muted = true;
      }
      applyShortRate(videoEl, getEffectiveShortRate());
      applyAudioGainPercent(videoEl, soundPercentRef.current);
      resumeAudioBoostContext(videoEl);
      await videoEl.play();
      setPausedId(null);
    } catch {
      try {
        videoEl.muted = true;
        mutedRef.current = true;
        setMuted(true);
        applyShortRate(videoEl, getEffectiveShortRate());
        await videoEl.play();
        setPausedId(null);
      } catch {
        setPausedId(vid);
      }
    }
  };

  const triggerHeartBurst = (vibeId: string, xPct: number, yPct: number) => {
    if (heartBurstTimerRef.current) {
      window.clearTimeout(heartBurstTimerRef.current);
    }
    setHeartBurst({ id: vibeId, x: xPct, y: yPct, key: Date.now() });
    heartBurstTimerRef.current = window.setTimeout(() => {
      setHeartBurst(null);
    }, 780);
  };

  const flashSoundIndicator = (vibeId: string, nextMuted: boolean) => {
    if (soundIndicatorTimerRef.current) {
      window.clearTimeout(soundIndicatorTimerRef.current);
    }
    setSoundIndicator({ id: vibeId, muted: nextMuted, key: Date.now() });
    soundIndicatorTimerRef.current = window.setTimeout(() => {
      setSoundIndicator(null);
    }, 900);
  };

  const toggleShortMuteWithIndicator = (vid: string) => {
    const nextMuted = !mutedRef.current;
    userMutedRef.current = nextMuted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    const el = videoRefs.current[vid];
    if (el) {
      if (nextMuted) {
        el.muted = true;
      } else {
        el.removeAttribute('muted');
        el.muted = false;
        applyAudioGainPercent(el, soundPercentRef.current);
        resumeAudioBoostContext(el);
        if (el.paused && userPausedIdRef.current !== vid) {
          el.play().catch(() => {});
          setPausedId(null);
        }
      }
    }
    flashSoundIndicator(vid, nextMuted);
  };

  const handleReelClick = (e: React.MouseEvent<HTMLVideoElement>, vibe: VideoItem, isLiked: boolean) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (hasAnyOverlayOpen) {
      collapseAllOverlays();
      return;
    }
    if (pureView) {
      setPureView(false);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = rect.width > 0 ? Math.min(88, Math.max(12, ((e.clientX - rect.left) / rect.width) * 100)) : 50;
    const yPct = rect.height > 0 ? Math.min(82, Math.max(18, ((e.clientY - rect.top) / rect.height) * 100)) : 45;
    const now = Date.now();

    if (lastTapRef.current.vibeId === vibe.id && now - lastTapRef.current.time < 250) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, vibeId: '' };
      triggerHeartBurst(vibe.id, xPct, yPct);
      const el = videoRefs.current[vibe.id];
      if (el && mutedRef.current && !userMutedRef.current) {
        el.removeAttribute('muted');
        el.muted = false;
        mutedRef.current = false;
        setMuted(false);
        applyAudioGainPercent(el, soundPercentRef.current);
        resumeAudioBoostContext(el);
      }
      if (!isLiked) {
        if (onRequireSignIn('like this Vibe')) {
          onToggleLike(vibe.id);
        }
      }
      return;
    }

    lastTapRef.current = { time: now, vibeId: vibe.id };
    if (singleTapTimerRef.current) {
      window.clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      revealCcPillWithAutoHide();
      toggleShortMuteWithIndicator(vibe.id);
    }, 230);
  };

  useEffect(() => {
    if (!muted || userMutedRef.current) return;
    const unlockShortSound = () => {
      const el = videoRefs.current[activeVibeId];
      userMutedRef.current = false;
      mutedRef.current = false;
      setMuted(false);
      if (el) {
        el.removeAttribute('muted');
        el.muted = false;
        applyAudioGainPercent(el, soundPercentRef.current);
        resumeAudioBoostContext(el);
        if (el.paused) el.play().catch(() => {});
      }
    };
    document.addEventListener('pointerdown', unlockShortSound, { capture: true, once: true });
    document.addEventListener('touchstart', unlockShortSound, { capture: true, once: true });
    return () => {
      document.removeEventListener('pointerdown', unlockShortSound, { capture: true });
      document.removeEventListener('touchstart', unlockShortSound, { capture: true });
    };
  }, [muted, activeVibeId]);

  useEffect(() => {
    if (!initialVibeId || !containerRef.current) return;
    const idx = shortVibes.findIndex((v) => v.id === initialVibeId);
    if (idx >= 0) {
      const target = containerRef.current.children[idx] as HTMLElement | undefined;
      target?.scrollIntoView({ behavior: 'auto' });
      setActiveVibeId(initialVibeId);
      if (pendingResumeRef.current?.id === initialVibeId && pendingResumeRef.current.sec > 0) {
        const el = videoRefs.current[initialVibeId];
        if (el && el.readyState >= 1) {
          try {
            el.currentTime = pendingResumeRef.current.sec;
            pendingResumeRef.current = null;
          } catch {
            // handled onLoadedMetadata
          }
        }
      }
    }
  }, [initialVibeId, shortVibes.length]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vid = (entry.target as HTMLElement).dataset.vibeId;
          if (!vid) return;
          const videoEl = videoRefs.current[vid];
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            Object.entries(videoRefs.current).forEach(([otherId, otherEl]) => {
              if (otherId !== vid && otherEl && !otherEl.paused) {
                otherEl.pause();
              }
            });
            setActiveVibeId(vid);
            activeVibeIdRef.current = vid;
            userPausedIdRef.current = null;
            setExpandedDescId(null);
            if (videoEl) {
              if (videoEl.readyState >= 1) {
                try {
                  if (pendingResumeRef.current?.id === vid && pendingResumeRef.current.sec > 0) {
                    videoEl.currentTime = pendingResumeRef.current.sec;
                    pendingResumeRef.current = null;
                  } else if (videoEl.currentTime > 0.5 && videoEl.ended) {
                    videoEl.currentTime = 0;
                  }
                } catch {
                  // ignore before metadata
                }
              }
              playVibeWithAutoMuteFallback(videoEl, vid);
            }
          } else if (videoEl && entry.intersectionRatio < 0.2) {
            videoEl.pause();
          }
        });
      },
      { root, threshold: [0.15, 0.55] }
    );

    Array.from(root.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [shortVibes.length]);

  // 500ms unstoppable watchdog: keep active Short continuously playing unless user explicitly tapped to pause
  useEffect(() => {
    const watchdog = window.setInterval(() => {
      const curId = activeVibeIdRef.current;
      if (!curId) return;

      Object.entries(videoRefs.current).forEach(([vid, el]) => {
        if (!el) return;
        if (vid !== curId) {
          if (!el.paused) el.pause();
          return;
        }
        if (userPausedIdRef.current === curId) return;
        applyShortRate(el, getEffectiveShortRate());
        const isPageVisible =
          typeof document === 'undefined' || document.visibilityState === 'visible';
        if (isPageVisible && (el.paused || el.ended)) {
          if (el.ended) {
            try {
              el.currentTime = 0;
            } catch {
              // ignore
            }
          }
          el.play().catch(() => {
            if (!userMutedRef.current) {
              el.muted = true;
              mutedRef.current = true;
              setMuted(true);
              el.play().catch(() => {});
            }
          });
        }
      });
    }, 500);

    return () => {
      window.clearInterval(watchdog);
      cancelHoldTimer();
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (heartBurstTimerRef.current) window.clearTimeout(heartBurstTimerRef.current);
      if (soundIndicatorTimerRef.current) window.clearTimeout(soundIndicatorTimerRef.current);
    };
  }, []);

  // Register MediaSession & Automatic Vertical 9:16 PiP for the active Vibe Short
  useEffect(() => {
    const activeIndex = shortVibes.findIndex((v) => v.id === activeVibeId);
    const activeShort = activeIndex >= 0 ? shortVibes[activeIndex] : undefined;
    if (!activeShort || activeShort.youtubeId || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const requestShortPiP = (el: HTMLVideoElement | null | undefined) => {
      if (!el || el.paused || el.ended) return;
      try {
        el.disablePictureInPicture = false;
      } catch {
        // ignore readonly disablePictureInPicture
      }
      try {
        if (
          document.pictureInPictureElement !== el &&
          document.pictureInPictureEnabled &&
          typeof el.requestPictureInPicture === 'function'
        ) {
          const res = el.requestPictureInPicture();
          if (res && typeof res.catch === 'function') res.catch(() => {});
          return;
        }
        const wkEl = el as HTMLVideoElement & {
          webkitSupportsPresentationMode?: (mode: string) => boolean;
          webkitSetPresentationMode?: (mode: string) => void;
        };
        if (wkEl.webkitSupportsPresentationMode?.('picture-in-picture')) {
          wkEl.webkitSetPresentationMode?.('picture-in-picture');
        }
      } catch {
        // ignore PiP restriction errors
      }
    };

    const exitShortPiPIfActive = (el: HTMLVideoElement | null | undefined) => {
      if (!el) return;
      try {
        if (
          document.pictureInPictureElement === el &&
          typeof document.exitPictureInPicture === 'function'
        ) {
          void document.exitPictureInPicture().catch(() => {});
        } else {
          const wkEl = el as HTMLVideoElement & {
            webkitPresentationMode?: string;
            webkitSetPresentationMode?: (mode: string) => void;
          };
          if (wkEl.webkitPresentationMode === 'picture-in-picture') {
            wkEl.webkitSetPresentationMode?.('inline');
          }
        }
      } catch {
        // ignore PiP exit errors
      }
      if (userPausedIdRef.current !== activeShort.id && el.paused && !el.ended) {
        applyShortRate(el, getEffectiveShortRate());
        el.play().catch(() => {});
      }
    };

    // Enable autoPictureInPicture strictly on the active Short so OS keeps 9:16 vertical PiP
    Object.entries(videoRefs.current).forEach(([id, el]) => {
      if (!el) return;
      const pipEl = el as HTMLVideoElement & { autoPictureInPicture?: boolean };
      try {
        pipEl.disablePictureInPicture = false;
        pipEl.autoPictureInPicture = id === activeShort.id;
      } catch {
        // ignore unsupported autoPictureInPicture
      }
    });

    try {
      const rawThumb = String(activeShort.thumbnailUrl || '').trim();
      const safeArtworkSrc =
        rawThumb &&
        (rawThumb.startsWith('https://') ||
          rawThumb.startsWith('http://') ||
          rawThumb.startsWith('data:'))
          ? rawThumb
          : typeof window !== 'undefined'
          ? `${window.location.origin}/pwa-512x512.png`
          : '';
      const artworkType =
        safeArtworkSrc.startsWith('data:image/png') || safeArtworkSrc.toLowerCase().includes('.png')
          ? 'image/png'
          : safeArtworkSrc.startsWith('data:image/webp') ||
            safeArtworkSrc.toLowerCase().includes('.webp')
          ? 'image/webp'
          : 'image/jpeg';

      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeShort.title,
        artist: activeShort.channelName,
        album: 'PlayVibe Vibes',
        artwork: safeArtworkSrc
          ? [{ src: safeArtworkSrc, sizes: '512x512', type: artworkType }]
          : [],
      });
      navigator.mediaSession.playbackState = pausedId === activeShort.id ? 'paused' : 'playing';

      const activeEl = videoRefs.current[activeShort.id];
      if (
        activeEl &&
        typeof navigator.mediaSession.setPositionState === 'function' &&
        isFinite(activeEl.duration) &&
        activeEl.duration > 0
      ) {
        navigator.mediaSession.setPositionState({
          duration: activeEl.duration,
          playbackRate: activeEl.playbackRate || 1,
          position: Math.max(0, Math.min(activeEl.duration, activeEl.currentTime || 0)),
        });
      }

      navigator.mediaSession.setActionHandler('play', () => {
        userPausedIdRef.current = null;
        const el = videoRefs.current[activeShort.id];
        if (el) {
          applyShortRate(el, getEffectiveShortRate());
          el.play().catch(() => {});
        }
        setPausedId(null);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        userPausedIdRef.current = activeShort.id;
        videoRefs.current[activeShort.id]?.pause();
        setPausedId(activeShort.id);
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const el = videoRefs.current[activeShort.id];
        if (!el) return;
        const offset =
          typeof details?.seekOffset === 'number' && details.seekOffset > 0
            ? details.seekOffset
            : 5;
        el.currentTime = Math.max(0, (el.currentTime || 0) - offset);
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const el = videoRefs.current[activeShort.id];
        if (!el) return;
        const offset =
          typeof details?.seekOffset === 'number' && details.seekOffset > 0
            ? details.seekOffset
            : 5;
        const dur = isFinite(el.duration) && el.duration > 0 ? el.duration : activeShort.durationSec || 15;
        el.currentTime = Math.min(dur, (el.currentTime || 0) + offset);
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        const el = videoRefs.current[activeShort.id];
        if (!el || typeof details?.seekTime !== 'number' || !isFinite(details.seekTime)) return;
        const dur = isFinite(el.duration) && el.duration > 0 ? el.duration : activeShort.durationSec || 15;
        el.currentTime = Math.max(0, Math.min(dur, details.seekTime));
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (shortVibes.length > 1) {
          skipToNextShort(activeIndex);
        }
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        const el = videoRefs.current[activeShort.id];
        if (el && el.currentTime > 2) {
          el.currentTime = 0;
        } else if (activeIndex > 0) {
          const prevNode = containerRef.current?.children[activeIndex - 1] as
            | HTMLElement
            | undefined;
          prevNode?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      try {
        navigator.mediaSession.setActionHandler(
          'enterpictureinpicture' as MediaSessionAction,
          () => {
            requestShortPiP(videoRefs.current[activeShort.id]);
          }
        );
      } catch {
        // ignore unsupported enterpictureinpicture action
      }
    } catch {
      // Ignore MediaSession errors
    }

    const activeVideoEl = videoRefs.current[activeShort.id];
    const handleLeaveShortPiP = () => {
      if (document.visibilityState === 'visible' && activeVideoEl && !activeVideoEl.ended) {
        if (userPausedIdRef.current !== activeShort.id && activeVideoEl.paused) {
          applyShortRate(activeVideoEl, getEffectiveShortRate());
          activeVideoEl.play().catch(() => {});
        }
      }
    };
    const onPageHide = () => {
      requestShortPiP(videoRefs.current[activeShort.id]);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        requestShortPiP(videoRefs.current[activeShort.id]);
      } else if (document.visibilityState === 'visible') {
        exitShortPiPIfActive(videoRefs.current[activeShort.id]);
      }
    };
    activeVideoEl?.addEventListener('leavepictureinpicture', handleLeaveShortPiP);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      activeVideoEl?.removeEventListener('leavepictureinpicture', handleLeaveShortPiP);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [activeVibeId, shortVibes, pausedId]);

  useEffect(() => {
    const rate = getEffectiveShortRate();
    Object.values(videoRefs.current).forEach((el) => {
      applyShortRate(el, rate);
    });
  }, [activeEffect, shortSpeed]);

  const effectFilterClass =
    activeEffect === 'Neon Glow'
      ? 'saturate-150 contrast-125 brightness-105'
      : activeEffect === 'Retro'
      ? 'sepia contrast-110 brightness-95'
      : activeEffect === 'Color Pop'
      ? 'saturate-200 contrast-115'
      : '';

  const skipToNextShort = (idx: number) => {
    if (!containerRef.current || shortVibes.length === 0) return;
    const nextIdx = (idx + 1) % shortVibes.length;
    const nextEl = containerRef.current.children[nextIdx] as HTMLElement | undefined;
    nextEl?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleVideoEnded = (idx: number) => {
    if (autoScroll && containerRef.current && shortVibes.length > 0) {
      skipToNextShort(idx);
    } else {
      const vid = shortVibes[idx]?.id;
      const el = vid ? videoRefs.current[vid] : null;
      if (el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
    }
  };

  const seekShortFromPointer = (vibeId: string, trackEl: HTMLDivElement, clientX: number, fallbackDur: number) => {
    const rect = trackEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const el = videoRefs.current[vibeId];
    const targetDur = el?.duration && isFinite(el.duration) && el.duration > 0 ? el.duration : fallbackDur || 15;
    const targetSec = ratio * targetDur;
    setProgressMap((prev) => ({
      ...prev,
      [vibeId]: { cur: targetSec, dur: targetDur },
    }));
    if (el) {
      el.currentTime = targetSec;
    }
  };

  // Matching Shorts for the currently opened Sound modal
  const soundMatchingVibes = useMemo(() => {
    if (!soundModalVibe) return [];
    const soundName = (soundModalVibe.shortSoundTitle || soundModalVibe.audioTitle || '').toLowerCase();
    return shortVibes.filter((v) => {
      const s = (v.shortSoundTitle || v.audioTitle || '').toLowerCase();
      return v.id === soundModalVibe.id || (soundName && s === soundName) || v.category === soundModalVibe.category;
    });
  }, [soundModalVibe, shortVibes]);

  return (
    <div className="relative bg-black text-white select-none overflow-hidden">
      {toastMsg && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-[#151932] border border-[#00D2FF]/45 text-xs font-semibold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* True 9:16 Edge-to-Edge Full-Screen Vertical Portrait Snap Container — Short Videos Only */}
      <div
        ref={containerRef}
        onScroll={() => {
          if (hasAnyOverlayOpen) {
            collapseAllOverlays();
          }
        }}
        className="vibes-snap-container no-scrollbar"
      >
        {shortVibes.length === 0 ? (
          <div className="vibes-snap-item flex flex-col items-center justify-center p-6 text-center space-y-3">
            <p className="text-base font-bold">
              {vibeSearchQuery ? `No Shorts found for "${vibeSearchQuery}"` : 'No Vibes Shorts yet'}
            </p>
            {vibeSearchQuery && (
              <button
                type="button"
                onClick={() => setVibeSearchQuery('')}
                className="px-4 py-2 rounded-full bg-white/10 text-xs font-bold text-[#00D2FF]"
              >
                Clear Filter
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('create a Vibe Short')) return;
                onCreateShort();
              }}
              className="px-4 py-2 rounded-full pv-fire-grad text-xs font-extrabold text-white"
            >
              Create First Short 🔥
            </button>
          </div>
        ) : (
          shortVibes.map((vibe, idx) => {
            const isLiked = safeArray<string>(reactions?.likedIds).includes(vibe.id);
            const isVibing = safeArray<string>(reactions?.vibingChannels).includes(vibe.channelId);
            const vibeComments = commentsMap[vibe.id] || [];
            const isPaused = pausedId === vibe.id;
            const isHoldPaused = holdPauseVibeId === vibe.id;
            const overlaysHidden = pureView || isHoldPaused;
            const isDescExpanded = expandedDescId === vibe.id;
            const prog = progressMap[vibe.id] || { cur: 0, dur: vibe.durationSec || 15 };
            const pct =
              prog.dur && isFinite(prog.dur) && prog.dur > 0
                ? Math.min(100, Math.max(0, (prog.cur / prog.dur) * 100))
                : 0;
            const isScrubbing = draggingVibeId === vibe.id;
            const soundLabel = vibe.shortSoundTitle || vibe.audioTitle || `Original Sound · ${vibe.channelName}`;

            const activeIdx = Math.max(0, shortVibes.findIndex((s) => s.id === activeVibeId));
            const deltaIdx = idx - activeIdx;
            const shouldAutoPreload = deltaIdx >= -1 && deltaIdx <= 3;
            const cleanStreamUrl = resolveHealthyStreamUrl(vibe.videoUrl);
            const activeVideoSrc =
              offlineShortBlobMap[vibe.id] ||
              healedSrcMap[vibe.id] ||
              cleanStreamUrl ||
              undefined;
            const isVideoReady = Boolean(readyVideoIds[vibe.id]);
            const showOfflineBufferPill =
              activeVibeId === vibe.id &&
              (Boolean(offlineActiveShortIds[vibe.id]) ||
                ((!isOnline || isSlowNetwork) && Boolean(cleanStreamUrl && cachedShortUrls[cleanStreamUrl])));

            return (
              <section
                key={vibe.id}
                data-vibe-id={vibe.id}
                className="vibes-snap-item w-full h-[100dvh] flex items-center justify-center bg-[#0B0C10] overflow-hidden"
              >
                {/* Full-Screen 100dvh Edge-to-Edge 9:16 Portrait Stage */}
                <div className="relative h-[100dvh] w-full sm:w-auto sm:aspect-[9/16] max-w-full mx-auto overflow-hidden bg-gradient-to-br from-[#14172B] via-[#12131A] to-[#1E1638]">
                  {/* Instant Thumbnail Backdrop prevents any black flash while swiping between Shorts */}
                  {!vibe.youtubeId && vibe.thumbnailUrl && (
                    <SmartImage
                      src={vibe.thumbnailUrl}
                      alt=""
                      aria-hidden="true"
                      className={`absolute inset-0 h-full object-cover pointer-events-none select-none transition-opacity duration-300 ${
                        vibe.duetWithHandle && vibe.duetWithVideoUrl ? 'w-1/2 ml-auto' : 'w-full'
                      } ${isVideoReady ? 'opacity-0' : 'opacity-100'} ${effectFilterClass}`}
                    />
                  )}
                  {vibe.youtubeId ? (
                    <iframe
                      key={vibe.id}
                      src={`https://www.youtube.com/embed/${vibe.youtubeId}?autoplay=1&playsinline=1&loop=1&playlist=${vibe.youtubeId}`}
                      title={vibe.title}
                      className={`w-full h-full border-0 ${effectFilterClass}`}
                      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      key={`${vibe.id}:${offlineShortBlobMap[vibe.id] ? 'offline-blob' : healedSrcMap[vibe.id] || vibe.videoUrl}`}
                      ref={(el) => {
                        videoRefs.current[vibe.id] = el;
                      }}
                      src={activeVideoSrc}
                      poster={vibe.thumbnailUrl}
                      preload={shouldAutoPreload ? 'auto' : 'metadata'}
                      loop={true}
                      playsInline
                      webkit-playsinline="true"
                      autoPlay={activeVibeId === vibe.id}
                      style={{ transform: 'scale(1)' }}
                      onTimeUpdate={(e) => {
                        if (draggingVibeId === vibe.id) return;
                        if (activeVibeIdRef.current !== vibe.id) return;
                        const el = e.currentTarget;
                        const rawDur = el.duration || vibe.durationSec || 15;
                        const trimStart = Math.max(0, Number(vibe.trimStart ?? vibe.trimStartSec ?? 0) || 0);
                        const rawTrimEnd = Number(vibe.trimEnd ?? vibe.trimEndSec ?? 0);
                        const capDur = rawTrimEnd > trimStart ? Math.min(rawDur, rawTrimEnd) : rawDur;
                        const t = el.currentTime;
                        const clampedPos = Math.max(0, Math.min(t - trimStart, capDur - trimStart));
                        const displayDur = Math.max(0.1, capDur - trimStart);
                        if (rawTrimEnd > trimStart && t >= capDur - 0.12) {
                          if (autoScroll && shortVibes.length > 1 && autoScrollDoneForRef.current !== vibe.id) {
                            autoScrollDoneForRef.current = vibe.id;
                            skipToNextShort(idx);
                            return;
                          }
                          try {
                            el.currentTime = trimStart;
                          } catch {
                            // ignore
                          }
                          return;
                        }
                        const nowMs = performance.now();
                        if (nowMs - lastProgressUiTickRef.current >= 180) {
                          lastProgressUiTickRef.current = nowMs;
                          setProgressMap((prev) => ({
                            ...prev,
                            [vibe.id]: { cur: clampedPos, dur: displayDur },
                          }));
                        }
                        const delta = t - vibePrevTimeRef.current;
                        vibePrevTimeRef.current = t;
                        if (delta > 0 && delta <= 2.5) {
                          vibePlayAccumRef.current += delta;
                          vibeWatchAccumRef.current += delta;
                          if (
                            vibePlayAccumRef.current >= 2.0 &&
                            vibeViewCountedIdRef.current !== vibe.id
                          ) {
                            vibeViewCountedIdRef.current = vibe.id;
                            onRecordView?.(vibe.id);
                          }
                          if (vibeWatchAccumRef.current >= 1.0) {
                            const wholeSec = Math.floor(vibeWatchAccumRef.current);
                            vibeWatchAccumRef.current -= wholeSec;
                            onWatchSecond?.(vibe.id, wholeSec);
                          }
                        }
                        if (
                          autoScroll &&
                          shortVibes.length > 1 &&
                          capDur > 1 &&
                          t >= capDur - 0.15 &&
                          autoScrollDoneForRef.current !== vibe.id
                        ) {
                          autoScrollDoneForRef.current = vibe.id;
                          skipToNextShort(idx);
                        }
                      }}
                      onLoadedMetadata={(e) => {
                        const el = e.currentTarget;
                        const rawDur = el.duration || vibe.durationSec || 15;
                        const trimStart = Math.max(0, Number(vibe.trimStart ?? vibe.trimStartSec ?? 0) || 0);
                        const rawTrimEnd = Number(vibe.trimEnd ?? vibe.trimEndSec ?? 0);
                        const capDur = rawTrimEnd > trimStart ? Math.min(rawDur, rawTrimEnd) : rawDur;
                        const displayDur = Math.max(0.1, capDur - trimStart);
                        applyShortRate(el, getEffectiveShortRate());
                        if (pendingResumeRef.current?.id === vibe.id && pendingResumeRef.current.sec > 0) {
                          try {
                            el.currentTime = Math.min(trimStart + pendingResumeRef.current.sec, Math.max(trimStart, capDur - 0.5));
                            pendingResumeRef.current = null;
                          } catch {
                            // ignore
                          }
                        } else if (trimStart > 0 && el.currentTime < trimStart) {
                          try {
                            el.currentTime = trimStart;
                          } catch {
                            // ignore
                          }
                        }
                        setProgressMap((prev) => ({
                          ...prev,
                          [vibe.id]: { cur: Math.max(0, (el.currentTime || trimStart) - trimStart), dur: displayDur },
                        }));
                      }}
                      onLoadedData={(e) => {
                        const el = e.currentTarget;
                        setReadyVideoIds((prev) => (prev[vibe.id] ? prev : { ...prev, [vibe.id]: true }));
                        applyAudioGainPercent(el, soundPercentRef.current);
                        if (activeVibeId === vibe.id && userPausedIdRef.current !== vibe.id) {
                          playVibeWithAutoMuteFallback(el, vibe.id);
                        }
                      }}
                      onCanPlay={() => {
                        setReadyVideoIds((prev) => (prev[vibe.id] ? prev : { ...prev, [vibe.id]: true }));
                      }}
                      onPlaying={() => {
                        setReadyVideoIds((prev) => (prev[vibe.id] ? prev : { ...prev, [vibe.id]: true }));
                      }}
                      onError={() => {
                        healVibeSource(vibe, activeVideoSrc || cleanStreamUrl);
                      }}
                      onPlay={(e) => {
                        if (userPausedIdRef.current === vibe.id && !isHoldPauseRef.current) {
                          userPausedIdRef.current = null;
                        }
                        applyShortRate(e.currentTarget, getEffectiveShortRate());
                        applyAudioGainPercent(e.currentTarget, soundPercentRef.current);
                        resumeAudioBoostContext(e.currentTarget);
                        setPausedId((prev) => (prev === vibe.id ? null : prev));
                      }}
                      onPause={(e) => {
                        const el = e.currentTarget;
                        const isPageVisible =
                          typeof document === 'undefined' || document.visibilityState === 'visible';
                        if (
                          isPageVisible &&
                          activeVibeIdRef.current === vibe.id &&
                          userPausedIdRef.current !== vibe.id &&
                          !el.ended
                        ) {
                          el.play().catch(() => {});
                          return;
                        }
                        if (userPausedIdRef.current === vibe.id && !isHoldPauseRef.current) {
                          setPausedId(vibe.id);
                        }
                      }}
                      onEnded={(e) => {
                        const el = e.currentTarget;
                        const trimStart = Math.max(0, Number(vibe.trimStart ?? vibe.trimStartSec ?? 0) || 0);
                        el.currentTime = trimStart;
                        applyShortRate(el, getEffectiveShortRate());
                        el.play().catch(() => {});
                        if (autoScroll && shortVibes.length > 1) {
                          handleVideoEnded(idx);
                        }
                      }}
                      onPointerDown={(e) => startHoldPauseTimer(e, vibe.id)}
                      onPointerMove={(e) => {
                        if (!holdStartPosRef.current || isHoldPauseRef.current) return;
                        const dy = e.clientY - holdStartPosRef.current.y;
                        const dx = e.clientX - holdStartPosRef.current.x;
                        if (dy > 26 && hasAnyOverlayOpen) {
                          collapseAllOverlays();
                        }
                        if (Math.hypot(dx, dy) > 12) {
                          cancelHoldTimer();
                          holdStartPosRef.current = null;
                          suppressClickUntilRef.current = Date.now() + 280;
                        }
                      }}
                      onPointerUp={() => releaseHoldPause(vibe.id)}
                      onPointerCancel={() => releaseHoldPause(vibe.id, true)}
                      onPointerLeave={() => releaseHoldPause(vibe.id, true)}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={(e) => handleReelClick(e, vibe, isLiked)}
                      className={`relative z-[1] h-full object-cover cursor-pointer select-none touch-pan-y transition-opacity duration-200 ${
                        isVideoReady ? 'opacity-100' : 'opacity-0'
                      } ${
                        vibe.duetWithHandle && vibe.duetWithVideoUrl ? 'w-1/2 ml-auto' : 'w-full'
                      } ${effectFilterClass}`}
                    />
                  )}

                  {/* Side-by-Side 50% Duet Original Partner Video when viewing a Duet Vibe */}
                  {!vibe.youtubeId && vibe.duetWithHandle && vibe.duetWithVideoUrl && (
                    <div className="absolute inset-y-0 left-0 w-1/2 border-r border-white/25 bg-black pointer-events-none overflow-hidden">
                      <video
                        src={resolveHealthyStreamUrl(vibe.duetWithVideoUrl) || undefined}
                        autoPlay={!isPaused && !isHoldPaused}
                        loop
                        muted
                        playsInline
                        webkit-playsinline="true"
                        className={`w-full h-full object-cover ${effectFilterClass}`}
                      />
                      {!overlaysHidden && (
                        <span className="absolute top-14 left-2 px-2 py-0.5 rounded-full bg-black/75 border border-[#00D2FF]/50 text-[10px] font-extrabold text-white inline-flex items-center gap-1 max-w-[90%] truncate">
                          <Users className="w-3 h-3 text-[#00D2FF] shrink-0" />
                          <span className="truncate">Duet @{vibe.duetWithHandle}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Instagram Reels Double-Tap Animated Heart Burst */}
                  {heartBurst?.id === vibe.id && (
                    <div
                      key={heartBurst.key}
                      style={{ left: `${heartBurst.x}%`, top: `${heartBurst.y}%` }}
                      className="pv-heart-burst absolute z-40 pointer-events-none"
                    >
                      <Heart className="w-24 h-24 text-rose-500 fill-rose-500 drop-shadow-[0_6px_24px_rgba(244,63,94,0.75)]" />
                    </div>
                  )}

                  {/* Brief Centered Sound Mute/Unmute Pill on Single Tap */}
                  {soundIndicator?.id === vibe.id && (
                    <div
                      key={soundIndicator.key}
                      className="absolute inset-0 z-35 flex items-center justify-center pointer-events-none"
                    >
                      <div className="px-4 py-2.5 rounded-full bg-black/70 backdrop-blur-md border border-white/20 flex items-center gap-2 text-xs font-extrabold text-white shadow-2xl">
                        {soundIndicator.muted ? (
                          <>
                            <VolumeX className="w-4 h-4 text-rose-400" />
                            <span>Muted</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4 text-[#00D2FF]" />
                            <span>Sound On</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Clean Top Bar: ONLY Top-Left Minimize (⌄) and Top-Right Menu (⋮) */}
                  {!overlaysHidden && (
                    <div className="absolute top-3 left-3 right-3 z-30 flex items-center justify-between pointer-events-none">
                      <div className="pointer-events-auto">
                        {onMinimizeVibe && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const el = videoRefs.current[vibe.id];
                              onMinimizeVibe(vibe, el?.currentTime || 0, pausedId === vibe.id);
                            }}
                            className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/65 active:scale-95 transition-transform"
                            aria-label="Minimize Short to Floating Mini Player"
                            title="Minimize"
                          >
                            <ChevronDown className="w-5 h-5" />
                          </button>
                        )}
                      </div>

                      {showOfflineBufferPill && (
                        <div className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#00D2FF]/40 text-[10px] font-semibold text-white/95 flex items-center gap-1.5 shadow-lg pointer-events-none">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#00D2FF]" />
                          <span>Playing from offline buffer</span>
                        </div>
                      )}

                      <div className="pointer-events-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMoreVibe(vibe);
                          }}
                          className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/65 active:scale-95 transition-transform"
                          aria-label="Short Options"
                          title="Options"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Pure View Exit Pill */}
                  {pureView && !isHoldPaused && (
                    <button
                      type="button"
                      onClick={() => setPureView(false)}
                      className="absolute top-3 right-3 z-30 px-3 py-1.5 rounded-full bg-black/60 border border-white/20 text-[11px] font-bold text-white/90"
                    >
                      👁️ Pure View · Tap to exit
                    </button>
                  )}

                  {/* Auto-hiding compact CC / Language button (fades out after 2.5s when playing) */}
                  {!pureView && !overlaysHidden && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (ccHideTimerRef.current) window.clearTimeout(ccHideTimerRef.current);
                        setCcPillVisible(false);
                        setCcSheetOpen(true);
                      }}
                      tabIndex={ccPillVisible ? 0 : -1}
                      aria-label="Captions and language"
                      title={
                        captionsOn && localCaptionLang !== 'Off'
                          ? `Captions: ${getCaptionLangLabel(localCaptionLang)}`
                          : 'Live Captions (CC)'
                      }
                      className={`absolute top-14 right-3 z-25 h-7 px-2 rounded-full backdrop-blur-sm border text-[10.5px] font-extrabold inline-flex items-center gap-1 transition-opacity duration-[250ms] ease-out pv-caption-font ${
                        captionsOn && localCaptionLang !== 'Off'
                          ? 'bg-[#00D2FF]/90 border-[#00D2FF] text-[#090D16]'
                          : 'bg-black/50 border-white/20 text-white hover:bg-black/75'
                      } ${
                        ccPillVisible || isPaused
                          ? 'opacity-100 pointer-events-auto'
                          : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      <Captions className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[56px]">
                        {captionsOn && localCaptionLang !== 'Off'
                          ? getCaptionLangTag(localCaptionLang)
                          : 'CC'}
                      </span>
                    </button>
                  )}

                  {/* Live Captions (CC) Compact Translucent Overlay Bar (active playing Short only) */}
                  {activeVibeId === vibe.id && !isPaused && captionsOn && localCaptionLang !== 'Off' && !overlaysHidden && (() => {
                    const shortProg = progressMap[vibe.id];
                    const shortCap = resolveLiveCaptionLines(
                      vibe,
                      shortProg?.cur || 0,
                      localCaptionLang
                    );
                    return (
                      <div
                        data-testid="vibe-live-caption-bar"
                        className={`absolute bottom-[148px] left-1/2 -translate-x-1/2 z-20 max-w-[88%] px-3 py-1 rounded-lg font-medium text-center pointer-events-none pv-caption-font ${
                          captionSize === 'Small'
                            ? 'text-[10.5px]'
                            : captionSize === 'Large'
                            ? 'text-[13px]'
                            : captionSize === 'Extra Large'
                            ? 'text-[15px]'
                            : 'text-[11.5px]'
                        } ${
                          captionStyle === 'Yellow on Black'
                            ? 'bg-black/70 backdrop-blur-sm text-yellow-300 border border-yellow-300/15'
                            : captionStyle === 'Clean Outline'
                            ? 'bg-transparent text-white [text-shadow:_0_1px_4px_rgba(0,0,0,0.95)]'
                            : 'bg-black/62 backdrop-blur-sm text-white/95 border border-white/10'
                        }`}
                      >
                        <p className="leading-snug">{shortCap.primary}</p>
                        {shortCap.secondary && (
                          <p className="text-[10px] opacity-80 mt-0.5 leading-snug">
                            {shortCap.secondary}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {activeEffect === 'Sparkles ✨' && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-full h-full bg-[radial-gradient(circle_at_30%_30%,rgba(0,210,255,0.22),transparent_40%),radial-gradient(circle_at_75%_65%,rgba(236,72,153,0.22),transparent_40%)] animate-pulse" />
                    </div>
                  )}

                  {isPaused && !isHoldPaused && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-8 h-8 fill-white text-white ml-1" />
                      </div>
                    </div>
                  )}

                  {!overlaysHidden && (
                    <>
                      {/* Subtle Bottom Gradient Scrim */}
                      <div
                        className="absolute inset-x-0 bottom-0 h-[44%] pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 55%, transparent 100%)',
                        }}
                      />

                      {/* Translucent Glass Right Icon Stack (Heart, Comment, Share, Bookmark, Spinning Disc Thumbnail) */}
                      <div className="absolute bottom-[72px] right-2.5 z-20 flex flex-col items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!onRequireSignIn('like this Vibe')) return;
                            onToggleLike(vibe.id);
                          }}
                          className="flex flex-col items-center gap-1"
                          aria-label="Like Reel"
                        >
                          <span
                            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-transform active:scale-90 ${
                              isLiked
                                ? 'bg-rose-500/25 border-rose-400/55 text-rose-500'
                                : 'bg-black/35 border-white/15 text-white hover:bg-black/50'
                            }`}
                          >
                            <Heart className={`w-[22px] h-[22px] ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                          </span>
                          <span className="text-[11px] leading-none font-bold font-mono-tabular drop-shadow whitespace-nowrap">
                            {formatCompactCount(vibe.likes + (isLiked ? 1 : 0))}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCommentDrawerId(vibe.id);
                          }}
                          className="flex flex-col items-center gap-1"
                          aria-label="Comments"
                        >
                          <span className="w-11 h-11 rounded-full bg-black/35 border border-white/15 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/50 active:scale-90 transition-transform">
                            <MessageCircle className="w-[22px] h-[22px]" />
                          </span>
                          <span className="text-[11px] leading-none font-bold font-mono-tabular drop-shadow whitespace-nowrap">
                            {formatCompactCount(vibeComments.length)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareSheetVibe(vibe);
                          }}
                          className="flex flex-col items-center gap-1"
                          aria-label="Share Reel"
                        >
                          <span className="w-11 h-11 rounded-full bg-black/35 border border-white/15 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/50 active:scale-90 transition-transform">
                            <Share2 className="w-[21px] h-[21px]" />
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                            {tr.share}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!onRequireSignIn('save Vibes')) return;
                            onOpenSave(vibe.id);
                          }}
                          className="flex flex-col items-center gap-1"
                          aria-label="Bookmark Reel"
                        >
                          <span className="w-11 h-11 rounded-full bg-black/35 border border-white/15 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/50 active:scale-90 transition-transform">
                            <Bookmark className="w-[21px] h-[21px]" />
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                            {tr.save}
                          </span>
                        </button>

                        {/* Spinning Sound / Album Disc Thumbnail */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSoundPreviewPlaying(false);
                            setSoundModalVibe(vibe);
                          }}
                          className="mt-0.5 w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-[#00D2FF] via-white/80 to-pink-500 shadow-lg shadow-black/50 active:scale-95 transition-transform"
                          aria-label="Open Sound & Trending Music"
                        >
                          <div className="relative w-full h-full rounded-full overflow-hidden bg-[#0D1021] animate-spin-slow">
                            <SmartImage
                              src={vibe.thumbnailUrl || vibe.channelAvatar}
                              alt={soundLabel}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 m-auto w-2.5 h-2.5 rounded-full bg-[#0D1021] border border-white/70" />
                          </div>
                        </button>
                      </div>

                      {/* Bottom-Left Creator Info + Expandable 2-Line Caption + Scrolling Audio Ticker */}
                      <div className="absolute left-3 right-16 bottom-[70px] z-20 space-y-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                        {isDescExpanded ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              descTouchStartYRef.current = e.touches[0]?.clientY ?? null;
                            }}
                            onTouchMove={(e) => {
                              if (descTouchStartYRef.current === null) return;
                              const dy = (e.touches[0]?.clientY ?? 0) - descTouchStartYRef.current;
                              if (dy > 6) {
                                setDescDragY(dy);
                              }
                            }}
                            onTouchEnd={() => {
                              if (descTouchStartYRef.current === null) return;
                              descTouchStartYRef.current = null;
                              if (descDragY > 56) {
                                setExpandedDescId(null);
                              }
                              setDescDragY(0);
                            }}
                            style={{
                              transform: descDragY > 0 ? `translateY(${descDragY}px)` : 'translateY(0)',
                              transition: descDragY > 0 ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                            className="rounded-2xl bg-[#0D1021]/92 backdrop-blur-md border border-cyan-500/35 p-3.5 shadow-2xl space-y-2 max-h-[46vh] overflow-y-auto"
                          >
                            <div className="flex justify-center pb-0.5">
                              <span className="w-8 h-1 rounded-full bg-white/25" />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenChannel(vibe.channelId, vibe.channelHandle)}
                                className="flex items-center gap-2 min-w-0 text-left"
                              >
                                <SmartImage
                                  src={vibe.channelAvatar}
                                  alt={vibe.channelName}
                                  className="w-7 h-7 rounded-full object-cover ring-1 ring-[#00D2FF]/80 shrink-0"
                                />
                                <span className="text-xs font-extrabold text-white truncate">
                                  @{vibe.channelHandle}
                                </span>
                              </button>
                              <div className="flex items-center gap-2 shrink-0">
                                <VibeButtonWithSheet
                                  channelId={vibe.channelId}
                                  channelName={vibe.channelName}
                                  channelHandle={vibe.channelHandle}
                                  channelAvatar={vibe.channelAvatar}
                                  isVibing={isVibing}
                                  alertLevel={reactions?.alertPrefs?.[vibe.channelId] || 'Top Picks'}
                                  variant="compact"
                                  tr={tr}
                                  onRequireSignIn={onRequireSignIn}
                                  onToggleVibe={onToggleVibe}
                                  onChangeAlert={onChangeAlert}
                                  onToast={showToast}
                                />
                                <button
                                  type="button"
                                  onClick={() => setExpandedDescId(null)}
                                  className="text-[11px] font-extrabold text-[#00D2FF] hover:underline shrink-0"
                                >
                                  {tr.showLess}
                                </button>
                              </div>
                            </div>

                            <p className="text-xs font-bold text-white leading-snug">{vibe.title}</p>

                            <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                              {vibe.description || 'No additional description provided.'}
                            </p>

                            {safeArray<string>(vibe.hashtags).length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {safeArray<string>(vibe.hashtags).map((tag) => (
                                  <span key={tag} className="text-[11px] font-semibold text-[#00D2FF]">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenChannel(vibe.channelId, vibe.channelHandle);
                                }}
                                className="flex items-center gap-2 min-w-0 text-left"
                              >
                                <SmartImage
                                  src={vibe.channelAvatar}
                                  alt={vibe.channelName}
                                  className="w-8 h-8 rounded-full object-cover ring-1.5 ring-white/80 shrink-0"
                                />
                                <span className="text-xs font-extrabold text-white inline-flex items-center gap-1 hover:text-[#00D2FF] truncate">
                                  <span className="truncate">@{vibe.channelHandle}</span>
                                  {vibe.channelVerified && (
                                    <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
                                  )}
                                </span>
                              </button>

                              <VibeButtonWithSheet
                                channelId={vibe.channelId}
                                channelName={vibe.channelName}
                                channelHandle={vibe.channelHandle}
                                channelAvatar={vibe.channelAvatar}
                                isVibing={isVibing}
                                alertLevel={reactions?.alertPrefs?.[vibe.channelId] || 'Top Picks'}
                                variant="compact"
                                tr={tr}
                                onRequireSignIn={onRequireSignIn}
                                onToggleVibe={onToggleVibe}
                                onChangeAlert={onChangeAlert}
                                onToast={showToast}
                              />

                              <span className="text-[10px] font-mono-tabular text-white/80 shrink-0">
                                {formatCompactCount(vibe.views)} · {formatRelativeTime(vibe.uploadedAtMs, vibe.publishedAt)}
                              </span>
                            </div>

                            {/* 2-Line Expandable Caption */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedDescId(vibe.id);
                              }}
                              className="w-full text-left block group"
                            >
                              <p className="text-xs font-medium text-white/95 line-clamp-2 leading-snug">
                                {vibe.title}
                                {vibe.description ? ` — ${vibe.description}` : ''}
                              </p>
                              <span className="text-[10px] font-bold text-white/65 group-hover:text-[#00D2FF]">
                                {tr.moreDot}
                              </span>
                            </button>

                            {/* Scrolling Audio Track Ticker */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSoundPreviewPlaying(false);
                                setSoundModalVibe(vibe);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-[11px] text-white max-w-[230px] overflow-hidden"
                            >
                              <Music2 className="w-3 h-3 text-[#00D2FF] shrink-0" />
                              <div className="min-w-0 flex-1 overflow-hidden">
                                <div className="pv-marquee-track text-[11px] font-medium">
                                  <span className="pr-6">{soundLabel}</span>
                                  <span className="pr-6">{soundLabel}</span>
                                </div>
                              </div>
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}

                  {/* Thin Interactive Bottom Scrubber Bar */}
                  {!vibe.youtubeId && !isHoldPaused && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        scrubTrackRef.current = e.currentTarget;
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore unsupported pointer capture
                        }
                        setDraggingVibeId(vibe.id);
                        seekShortFromPointer(vibe.id, e.currentTarget, e.clientX, prog.dur);
                      }}
                      onPointerMove={(e) => {
                        if (draggingVibeId !== vibe.id) return;
                        seekShortFromPointer(vibe.id, e.currentTarget, e.clientX, prog.dur);
                      }}
                      onPointerUp={(e) => {
                        if (draggingVibeId !== vibe.id) return;
                        seekShortFromPointer(vibe.id, e.currentTarget, e.clientX, prog.dur);
                        setDraggingVibeId(null);
                        try {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                        } catch {
                          // ignore
                        }
                      }}
                      onPointerCancel={() => setDraggingVibeId(null)}
                      style={{ touchAction: 'none' }}
                      className="absolute bottom-[54px] left-0 right-0 z-30 h-[20px] flex items-end cursor-pointer touch-none select-none"
                    >
                      <div
                        style={{ height: isScrubbing ? '5px' : '2.5px' }}
                        className="relative w-full bg-white/25 transition-[height] duration-150"
                      >
                        <div className="h-full bg-white" style={{ width: `${pct}%` }} />

                        {isScrubbing && (
                          <div
                            style={{ left: `${Math.min(90, Math.max(10, pct))}%` }}
                            className="absolute -top-8 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/90 border border-[#00D2FF]/70 text-[10px] font-mono-tabular font-extrabold text-white whitespace-nowrap shadow-xl pointer-events-none"
                          >
                            {formatTimeSec(prog.cur)} / {formatTimeSec(prog.dur)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* Vibes Search Modal (🔍) */}
      <AnimatedVibeSheet
        open={searchSheetOpen}
        onClose={() => setSearchSheetOpen(false)}
        alignBottom={false}
      >
        <div className="w-full max-w-md rounded-2xl bg-[#151932] border border-cyan-500/35 p-4 text-white space-y-3 mx-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">Search Vibes Shorts 🔍</h3>
            <button type="button" onClick={() => setSearchSheetOpen(false)} className="p-1.5 rounded-full hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={vibeSearchQuery}
              onChange={(e) => setVibeSearchQuery(e.target.value)}
              placeholder="Filter Shorts by title, @creator, #tag or sound..."
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#0D1021] border border-cyan-500/30 text-xs text-white focus:outline-none"
            />
            {vibeSearchQuery && (
              <button
                type="button"
                onClick={() => setVibeSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['#DJBeat', 'Horizon', 'Magic', 'Comedy', 'Ocean'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setVibeSearchQuery(chip);
                  setSearchSheetOpen(false);
                }}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-cyan-500/25 text-xs font-semibold"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </AnimatedVibeSheet>

      {/* Top-Right ⋮ Options Bottom Sheet */}
      <AnimatedVibeSheet
        open={Boolean(moreVibe)}
        onClose={() => setMoreVibe(null)}
      >
        {moreVibe && (
          <div className="w-full max-w-md rounded-t-3xl bg-[#151932] border-t border-cyan-500/30 p-5 text-white space-y-3 max-h-[82vh] overflow-y-auto">
            <div className="flex justify-center pb-0.5">
              <span className="w-10 h-1 rounded-full bg-white/25" />
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-sm font-extrabold">Short Options</h3>
              <button type="button" onClick={() => setMoreVibe(null)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!moreVibe.youtubeId && (
              <>
                {/* Playback Speed */}
                <div className="p-3 rounded-2xl bg-[#0D1021] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2 text-slate-200">
                      <Gauge className="w-4 h-4 text-[#00D2FF]" />
                      <span>Playback Speed</span>
                    </span>
                    <span className="text-[#00D2FF] font-mono-tabular">{shortSpeed}x</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {SHORT_SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => selectShortSpeed(moreVibe.id, rate)}
                        className={`h-8 rounded-lg text-xs font-extrabold font-mono-tabular border transition-colors ${
                          shortSpeed === rate
                            ? 'bg-[#00D2FF] border-[#00D2FF] text-[#0D1021]'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sound Boost */}
                <div className="p-3 rounded-2xl bg-[#0D1021] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2 text-slate-200">
                      <Volume2 className="w-4 h-4 text-[#00D2FF]" />
                      <span>Sound Boost</span>
                    </span>
                    <span className="text-[#00D2FF] font-mono-tabular">{soundPercent}%</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SOUND_BOOST_OPTIONS.map((pctOpt) => (
                      <button
                        key={pctOpt}
                        type="button"
                        onClick={() => selectShortBoostPercent(moreVibe.id, pctOpt)}
                        className={`h-8 rounded-lg text-xs font-extrabold font-mono-tabular border transition-colors ${
                          soundPercent === pctOpt
                            ? 'bg-[#00D2FF] border-[#00D2FF] text-[#0D1021]'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {pctOpt}%
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Audio Mode (Background Play) */}
            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                const curSec = videoRefs.current[target.id]?.currentTime || 0;
                setMoreVibe(null);
                if (target.youtubeId) {
                  showToast('Audio Mode is available on uploaded PlayVibe Shorts');
                  return;
                }
                if (onStartAudioMode) {
                  onStartAudioMode(target, curSec);
                }
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#00D2FF]/15 border border-[#00D2FF]/45 flex items-center justify-between text-xs font-extrabold text-[#00D2FF]"
            >
              <span className="flex items-center gap-3">
                <Headphones className="w-4 h-4" />
                <span>Audio Mode (Background Play)</span>
              </span>
              <span className="text-[10px] font-bold">Listen</span>
            </button>

            {/* Quality Selector */}
            <div className="p-3 rounded-2xl bg-[#0D1021] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2 text-slate-200">
                  <Zap className="w-4 h-4 text-yellow-400" />
                  <span>Quality</span>
                </span>
                <span className="text-[#00D2FF]">{streamClarity}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {REEL_QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setStreamClarity(q);
                      showToast(`Quality: ${q}`);
                    }}
                    className={`h-8 rounded-lg text-xs font-extrabold border transition-colors ${
                      streamClarity === q
                        ? 'bg-[#00D2FF] border-[#00D2FF] text-[#0D1021]'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Shorts */}
            <button
              type="button"
              onClick={() => {
                setMoreVibe(null);
                setSearchSheetOpen(true);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <Search className="w-4 h-4 text-[#00D2FF]" />
              <span>Search Shorts</span>
            </button>

            {/* Loop / Auto-Scroll Toggle */}
            <button
              type="button"
              onClick={() => {
                onToggleAutoScroll();
                showToast(!autoScroll ? 'Auto-Scroll Next Short ON' : 'Loop Current Short ON');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
            >
              <span>{autoScroll ? 'Auto-Scroll Next Short' : 'Loop Current Short'}</span>
              <span className="text-[#00D2FF]">{autoScroll ? 'Auto-Scroll' : 'Loop'}</span>
            </button>

            {/* Report */}
            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                onReportVibe(target.id);
                showToast('Reported for review');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold text-rose-400"
            >
              <Flag className="w-4 h-4" />
              <span>Report</span>
            </button>

            {/* Additional Creator & Utility Actions */}
            <div className="pt-1 border-t border-white/10 grid grid-cols-2 gap-2">
              {onEditVibe &&
                user &&
                (moreVibe.channelId === user.id ||
                  moreVibe.creatorUid === user.id ||
                  moreVibe.ownerId === user.id ||
                  (user.handle &&
                    moreVibe.channelHandle &&
                    moreVibe.channelHandle.toLowerCase() === user.handle.toLowerCase()) ||
                  (moreVibe.ownerEmail && user.email && moreVibe.ownerEmail.toLowerCase() === user.email.toLowerCase())) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = moreVibe;
                      setMoreVibe(null);
                      onEditVibe(target);
                    }}
                    className="h-10 px-3 rounded-xl bg-[#00D2FF]/15 border border-[#00D2FF]/40 flex items-center gap-2 text-xs font-bold text-[#00D2FF]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Short</span>
                  </button>
                )}

              <button
                type="button"
                disabled={downloadProgressMap[moreVibe.id] !== undefined}
                onClick={async () => {
                  const target = moreVibe;
                  const isSavedOffline = safeArray<string>(downloadedIds).includes(target.id);
                  setMoreVibe(null);
                  if (isSavedOffline) {
                    onRemoveDownload(target.id);
                    showToast('Removed from Offline Downloads');
                    return;
                  }
                  setDownloadProgressMap((prev) => ({ ...prev, [target.id]: 5 }));
                  await onDownloadVibe(target, (pct) =>
                    setDownloadProgressMap((prev) => ({ ...prev, [target.id]: pct }))
                  );
                  setDownloadProgressMap((prev) => {
                    const next = { ...prev };
                    delete next[target.id];
                    return next;
                  });
                  showToast('Saved Offline');
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
              >
                {safeArray<string>(downloadedIds).includes(moreVibe.id) ? (
                  <Check className="w-3.5 h-3.5 text-[#00D2FF]" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{safeArray<string>(downloadedIds).includes(moreVibe.id) ? 'Saved Offline' : 'Download'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreVibe(null);
                  setCcSheetOpen(true);
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold pv-caption-font"
              >
                <Captions className="w-3.5 h-3.5 text-purple-400" />
                <span className="truncate">
                  CC: {captionsOn && localCaptionLang !== 'Off' ? getCaptionLangTag(localCaptionLang) : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreVibe(null);
                  setEffectsOpen(true);
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>FX: {activeEffect}</span>
              </button>

              {!moreVibe.youtubeId && (
                <button
                  type="button"
                  onClick={() => {
                    const target = moreVibe;
                    setMoreVibe(null);
                    if (!onRequireSignIn('create a Duet Vibe')) return;
                    onCreateShort(
                      target.shortSoundTitle || target.audioTitle || target.title,
                      target.channelHandle || target.channelName,
                      healedSrcMap[target.id] || target.videoUrl
                    );
                  }}
                  className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
                >
                  <Users className="w-3.5 h-3.5 text-[#00D2FF]" />
                  <span>Duet / Remix</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreVibe(null);
                  setPureView((p) => !p);
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
              >
                <Eye className="w-3.5 h-3.5 text-cyan-300" />
                <span>Pure View</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = moreVibe;
                  setMoreVibe(null);
                  setStoryVibe(target);
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
              >
                <Zap className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Vibe Story</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = moreVibe;
                  setMoreVibe(null);
                  onMuteCreator(target.channelId);
                  showToast(`Muted @${target.channelHandle}`);
                }}
                className="h-10 px-3 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-2 text-xs font-bold"
              >
                <MuteIcon className="w-3.5 h-3.5 text-amber-300" />
                <span>Mute Creator</span>
              </button>
            </div>
          </div>
        )}
      </AnimatedVibeSheet>

      {/* Vibe Story 📝 / Details Sheet (slides smoothly down to translateY(100%)) */}
      <AnimatedVibeSheet
        open={Boolean(storyVibe)}
        onClose={() => setStoryVibe(null)}
      >
        {storyVibe && (
          <div className="w-full max-w-md rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 p-5 text-white space-y-3 max-h-[75vh] overflow-y-auto">
            <div className="flex justify-center pb-1">
              <span className="w-10 h-1 rounded-full bg-white/25" />
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-sm font-extrabold">Vibe Story 📝</h3>
              <button type="button" onClick={() => setStoryVibe(null)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm font-bold">{storyVibe.title}</p>
            <p className="text-xs text-[#00D2FF] font-semibold">@{storyVibe.channelHandle} · {storyVibe.category}</p>
            <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">{storyVibe.description}</p>
            <div className="flex flex-wrap gap-1.5">
              {safeArray<string>(storyVibe.hashtags).map((tag) => (
                <span key={tag} className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] text-[#00D2FF]">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </AnimatedVibeSheet>

      {/* Sound & Trending Music Page/Modal (Opened from Spinning Music Disc) */}
      <AnimatedVibeSheet
        open={Boolean(soundModalVibe)}
        onClose={() => {
          setSoundPreviewPlaying(false);
          setSoundModalVibe(null);
        }}
      >
        {soundModalVibe && (
          <div className="w-full max-w-md max-h-[82vh] rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 p-5 text-white flex flex-col gap-4 overflow-hidden">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Music2 className="w-4 h-4 text-[#00D2FF]" />
                <span>Sound &amp; Trending Music</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSoundPreviewPlaying(false);
                  setSoundModalVibe(null);
                }}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#0D1021] border border-cyan-500/25">
              <div className={`w-14 h-14 rounded-2xl pv-gradient-bg flex items-center justify-center shrink-0 ${soundPreviewPlaying ? 'animate-spin-slow' : ''}`}>
                <Disc3 className="w-8 h-8 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate">
                  {soundModalVibe.shortSoundTitle || soundModalVibe.audioTitle || `Original Sound — ${soundModalVibe.channelName}`}
                </p>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  @{soundModalVibe.channelHandle} · {soundMatchingVibes.length} Shorts using this sound
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const el = soundPreviewRef.current;
                  if (!el) return;
                  if (soundPreviewPlaying) {
                    el.pause();
                    setSoundPreviewPlaying(false);
                  } else {
                    el.muted = false;
                    el.volume = 1.0;
                    el.play().catch(() => {});
                    setSoundPreviewPlaying(true);
                  }
                }}
                className="w-10 h-10 rounded-full bg-[#00D2FF] text-[#0D1021] flex items-center justify-center shrink-0"
                aria-label={soundPreviewPlaying ? 'Pause sound preview' : 'Play sound preview'}
              >
                {soundPreviewPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <video
                ref={soundPreviewRef}
                src={resolveHealthyStreamUrl(soundModalVibe.shortSoundUrl || soundModalVibe.videoUrl)}
                playsInline
                className="hidden"
                onEnded={() => setSoundPreviewPlaying(false)}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const audioName =
                  soundModalVibe.shortSoundTitle ||
                  soundModalVibe.audioTitle ||
                  `Sound by ${soundModalVibe.channelName}`;
                setSoundPreviewPlaying(false);
                setSoundModalVibe(null);
                if (!onRequireSignIn('create a Short with this sound')) return;
                onCreateShort(audioName);
              }}
              className="w-full h-11 rounded-xl pv-fire-grad text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Use this sound 🎵</span>
            </button>

            <div className="flex-1 overflow-y-auto">
              <p className="text-xs font-bold text-slate-300 mb-2">Shorts Using This Vibe</p>
              <div className="grid grid-cols-3 gap-2">
                {soundMatchingVibes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSoundPreviewPlaying(false);
                      setSoundModalVibe(null);
                      const idx = shortVibes.findIndex((v) => v.id === item.id);
                      if (idx >= 0 && containerRef.current) {
                        (containerRef.current.children[idx] as HTMLElement)?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021] text-left"
                  >
                    <SmartImage src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <span className="absolute bottom-1.5 left-1.5 right-1.5 text-[10px] font-bold text-white line-clamp-2">
                      {formatCompactCount(item.views)} views
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </AnimatedVibeSheet>

      {/* Live Effects Panel */}
      <AnimatedVibeSheet
        open={effectsOpen}
        onClose={() => setEffectsOpen(false)}
        zIndexClass="z-40"
      >
        <div className="w-full max-w-md mx-auto rounded-t-3xl bg-[#151932]/95 border-t border-cyan-500/35 p-4 pb-16 backdrop-blur-lg shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-white">Moods &amp; FX ✨</span>
            <button type="button" onClick={() => setEffectsOpen(false)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {EFFECTS.map((ef) => (
              <button
                key={ef}
                type="button"
                onClick={() => {
                  setActiveEffect(ef);
                  showToast(`Effect: ${ef}`);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${
                  activeEffect === ef ? 'pv-gradient-bg text-white' : 'bg-white/10 text-slate-200'
                }`}
              >
                {ef}
              </button>
            ))}
          </div>
        </div>
      </AnimatedVibeSheet>

      {/* Smooth Slide-Down Share Sheet for Shorts */}
      <ShareSheetModal
        open={Boolean(shareSheetVibe)}
        heading="Share Vibe Short"
        title={shareSheetVibe?.title || ''}
        shareUrl={shareSheetVibe ? `${window.location.origin}/?v=${shareSheetVibe.id}` : ''}
        shareText={shareSheetVibe ? `Watch "${shareSheetVibe.title}" on PlayVibe Vibes:` : ''}
        channelTarget={{
          name: shareSheetVibe?.channelName || 'PlayVibe Studio',
          handle: shareSheetVibe?.channelHandle || 'playvibestudio',
          avatar: shareSheetVibe?.channelAvatar || '',
          verified: Boolean(shareSheetVibe?.channelVerified),
          followers: 10000,
        }}
        qrTarget={
          shareSheetVibe
            ? {
                kind: 'short',
                title: shareSheetVibe.title,
                handle: shareSheetVibe.channelHandle,
                channelName: shareSheetVibe.channelName,
                imageUrl: shareSheetVibe.thumbnailUrl,
                avatarUrl: shareSheetVibe.channelAvatar,
                verified: Boolean(shareSheetVibe.channelVerified),
                shareUrl: `${window.location.origin}/?v=${shareSheetVibe.id}`,
                metaLabel: shareSheetVibe.durationLabel,
              }
            : undefined
        }
        onOpenQRCard={(target) => {
          setShareSheetVibe(null);
          onOpenChannelQR(target);
        }}
        onClose={() => setShareSheetVibe(null)}
        onToast={showToast}
      />

      {/* Full Interactive Vibes Comments & Replies Drawer */}
      <CommentsDrawer
        open={Boolean(commentDrawerId)}
        video={shortVibes.find((v) => v.id === commentDrawerId) || null}
        comments={commentDrawerId ? commentsMap[commentDrawerId] || [] : []}
        user={user}
        tr={tr}
        onRequireSignIn={onRequireSignIn}
        onAddComment={onAddComment}
        onLikeComment={onLikeComment}
        onReplyComment={onReplyComment}
        onToggleHeartComment={onToggleHeartComment}
        onTogglePinComment={onTogglePinComment}
        onClose={() => setCommentDrawerId(null)}
      />

      {/* All-Languages Live Captions (CC) Selector Sheet */}
      <AnimatedVibeSheet
        open={ccSheetOpen}
        onClose={() => {
          setCcLangQuery('');
          setCcSheetOpen(false);
        }}
        zIndexClass="z-[75]"
      >
        <div className="w-full max-w-md rounded-t-3xl bg-[#12131A] border-t border-white/15 text-white max-h-[72vh] flex flex-col overflow-hidden">
          <div className="px-4 pt-3 pb-2.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate">Live Captions (CC)</p>
              <p className="text-[10.5px] text-slate-400 truncate">
                All {APP_CAPTION_LANG_OPTIONS.length - 1} app languages
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCcLangQuery('');
                setCcSheetOpen(false);
              }}
              aria-label="Close captions menu"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-4 py-2 border-b border-white/10 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={ccLangQuery}
                onChange={(e) => setCcLangQuery(e.target.value)}
                placeholder="Search language (Odia, Hindi, Tamil...)"
                className="w-full h-9 pl-8 pr-8 rounded-xl bg-white/10 text-xs font-medium text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00D2FF]/60 pv-caption-font"
              />
              {ccLangQuery && (
                <button
                  type="button"
                  onClick={() => setCcLangQuery('')}
                  aria-label="Clear language search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div
            style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}
            className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-6 space-y-0.5"
          >
            {(['off', 'indian', 'world'] as const).map((groupKey) => {
              const items = filteredCcOptions.filter((o) => o.group === groupKey);
              if (items.length === 0) return null;
              return (
                <React.Fragment key={groupKey}>
                  {groupKey !== 'off' && (
                    <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {groupKey === 'indian' ? 'Indian Languages' : 'World Languages'}
                    </p>
                  )}
                  {items.map((opt) => {
                    const isSelected =
                      opt.value === 'Off'
                        ? !captionsOn || localCaptionLang === 'Off'
                        : captionsOn && normalizeCaptionLang(localCaptionLang) === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setLocalCaptionLang(opt.value);
                          onChangeCaptionLang?.(opt.value);
                          const turnOn = opt.value !== 'Off';
                          setCaptionsOn(turnOn);
                          setCcLangQuery('');
                          setCcSheetOpen(false);
                          revealCcPillWithAutoHide();
                          showToast(
                            turnOn
                              ? `Live Captions: ${getCaptionLangLabel(opt.value)} ✓`
                              : 'Captions OFF'
                          );
                        }}
                        className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between gap-3 text-left transition-colors pv-caption-font ${
                          isSelected ? 'bg-white/10 font-bold' : 'hover:bg-white/5'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="w-5 flex items-center justify-center shrink-0">
                            {isSelected && <Check className="w-4 h-4 text-[#00D2FF]" />}
                          </span>
                          <span className="text-sm font-semibold truncate">{opt.label}</span>
                        </span>
                        {opt.value !== 'Off' && (
                          <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">
                            {opt.shortTag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </React.Fragment>
              );
            })}
            {filteredCcOptions.length <= 1 && ccLangQuery.trim() && (
              <p className="px-3 py-4 text-center text-xs text-slate-400">
                No matching language found
              </p>
            )}
          </div>
        </div>
      </AnimatedVibeSheet>
    </div>
  );
};
