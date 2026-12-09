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
  Lightbulb,
  MessageCircle,
  Mic,
  MoreVertical,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  SkipForward,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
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
  CommentItem,
  QualityLevel,
  ReactionsState,
  UserSession,
  VibeEffect,
  VideoItem,
} from '../types';
import { formatCompactCount, formatRelativeTime, formatTimeSec, safeArray } from '../utils/db';
import {
  applyAudioBoost,
  BoostLevel,
  loadBoostLevel,
  resumeAudioBoostContext,
  saveBoostLevel,
} from '../utils/audioBooster';
import { getNextBackupMp4 } from '../utils/videoHealing';
import { CommentsDrawer } from './CommentsDrawer';
import { ShareSheetModal, triggerNativeShare } from './ShareSheetModal';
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
const QUALITIES: QualityLevel[] = ['Auto', '1080p', '720p', '360p'];
const SHORT_SPEED_OPTIONS = [1, 1.25, 1.5, 2, 3];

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
  onToggleDislike: (videoId: string) => void;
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
  onActiveVibeChange?: (info: { vibe: VideoItem; getTime: () => number; isPaused: boolean } | null) => void;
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
  onToggleDislike,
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
  onActiveVibeChange,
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
  const [captionsOn, setCaptionsOn] = useState(false);
  const [streamClarity, setStreamClarity] = useState<QualityLevel>('Auto');
  const [muted, setMuted] = useState(false);
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [activeVibeId, setActiveVibeId] = useState<string>(initialVibeId || shortVibes[0]?.id || '');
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
  const [progressMap, setProgressMap] = useState<Record<string, { cur: number; dur: number }>>({});
  const [draggingVibeId, setDraggingVibeId] = useState<string | null>(null);
  const [shortSpeed, setShortSpeed] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [hold2xVibeId, setHold2xVibeId] = useState<string | null>(null);
  const [downloadProgressMap, setDownloadProgressMap] = useState<Record<string, number>>({});
  const [boostLevel, setBoostLevel] = useState<BoostLevel>(() => loadBoostLevel());
  const healAttemptRef = useRef<Record<string, number>>({});

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const userMutedRef = useRef(false);
  const boostLevelRef = useRef<BoostLevel>(boostLevel);
  boostLevelRef.current = boostLevel;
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
  const isHold2xRef = useRef(false);
  const savedSpeedBeforeHoldRef = useRef<number>(1);
  const suppressClickUntilRef = useRef<number>(0);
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
    setSpeedMenuOpen(false);
    const activeEl = activeVibeId ? videoRefs.current[activeVibeId] : null;
    if (activeEl) {
      applyAudioBoost(activeEl, boostLevelRef.current);
      resumeAudioBoostContext(activeEl);
    }
  }, [activeVibeId]);

  useEffect(() => {
    const activeEl = activeVibeId ? videoRefs.current[activeVibeId] : null;
    if (activeEl) {
      applyAudioBoost(activeEl, boostLevel);
    }
  }, [activeVibeId, boostLevel]);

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
      speedMenuOpen ||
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
    setSpeedMenuOpen(false);
    setSearchSheetOpen(false);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2200);
  };

  const getEffectiveShortRate = () => {
    if (isHold2xRef.current) return 2.0;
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

  const selectShortSpeed = (e: React.MouseEvent | React.PointerEvent, vibeId: string, nextRate: number) => {
    e.stopPropagation();
    shortSpeedRef.current = nextRate;
    setShortSpeed(nextRate);
    setSpeedMenuOpen(false);
    const el = videoRefs.current[vibeId];
    applyShortRate(el, nextRate);
    if (el && el.paused && userPausedIdRef.current !== vibeId) {
      el.play().catch(() => {});
    }
    showToast(`Speed: ${nextRate}x ⚡`);
  };

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHold2xTimer = (e: React.PointerEvent<HTMLVideoElement>, vibeId: string) => {
    holdStartPosRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    cancelHoldTimer();
    savedSpeedBeforeHoldRef.current = shortSpeedRef.current;
    holdTimerRef.current = window.setTimeout(() => {
      const el = videoRefs.current[vibeId];
      if (!el) return;
      isHold2xRef.current = true;
      setHold2xVibeId(vibeId);
      applyShortRate(el, 2.0);
      if (el.paused) {
        userPausedIdRef.current = null;
        el.play().catch(() => {});
      }
    }, 220);
  };

  const releaseHold2x = (vibeId: string, suppressSwipeCancel = false) => {
    cancelHoldTimer();
    const downInfo = holdStartPosRef.current;
    holdStartPosRef.current = null;
    if (downInfo && Date.now() - downInfo.at > 180 && !suppressSwipeCancel) {
      suppressClickUntilRef.current = Date.now() + 450;
    }
    if (!isHold2xRef.current) return;
    isHold2xRef.current = false;
    setHold2xVibeId(null);
    suppressClickUntilRef.current = Date.now() + 450;
    const el = videoRefs.current[vibeId];
    applyShortRate(el, savedSpeedBeforeHoldRef.current || 1.0);
  };

  const healVibeSource = (vibe: VideoItem, currentSrc: string) => {
    const attempt = healAttemptRef.current[vibe.id] || 0;
    healAttemptRef.current[vibe.id] = attempt + 1;
    if (attempt < 3 && !(currentSrc || '').startsWith('blob:')) {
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
      applyAudioBoost(videoEl, boostLevelRef.current);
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

  const toggleShortSound = (e: React.MouseEvent | React.PointerEvent, vid: string) => {
    e.stopPropagation();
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
        el.volume = 1.0;
        applyAudioBoost(el, boostLevelRef.current);
        resumeAudioBoostContext(el);
        if (el.paused) el.play().catch(() => {});
      }
    }
    showToast(nextMuted ? 'Sound Muted 🔇' : 'Sound On 🔊');
  };

  const cycleShortBoost = (e: React.MouseEvent | React.PointerEvent, vid: string) => {
    e.stopPropagation();
    const order: BoostLevel[] = ['1x', '1.4x', '2.0x'];
    const next = order[(order.indexOf(boostLevelRef.current) + 1) % order.length];
    boostLevelRef.current = next;
    setBoostLevel(next);
    saveBoostLevel(next);
    const el = videoRefs.current[vid];
    if (el) {
      applyAudioBoost(el, next);
      resumeAudioBoostContext(el);
    }
    showToast(
      next === '2.0x'
        ? '🔊 Sound Boost: 2.0x Max'
        : next === '1.4x'
        ? '🔊 Smart Sound: 1.4x Auto-Boost'
        : '🔊 Sound: 1x Normal'
    );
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
        el.volume = 1.0;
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
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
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
                  } else {
                    videoEl.currentTime = 0;
                  }
                } catch {
                  // ignore before metadata
                }
              }
              playVibeWithAutoMuteFallback(videoEl, vid);
            }
          } else if (videoEl && entry.intersectionRatio < 0.25) {
            videoEl.pause();
          }
        });
      },
      { root, threshold: [0.15, 0.65] }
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
        if (el.paused || el.ended) {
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
    };
  }, []);

  // Register MediaSession for the active Vibe Short
  useEffect(() => {
    const activeShort = shortVibes.find((v) => v.id === activeVibeId);
    if (!activeShort || activeShort.youtubeId || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeShort.title,
        artist: activeShort.channelName,
        album: 'PlayVibe Vibes',
        artwork: activeShort.thumbnailUrl
          ? [{ src: activeShort.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = pausedId === activeShort.id ? 'paused' : 'playing';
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
    } catch {
      // Ignore MediaSession errors
    }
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
            const isDisliked = safeArray<string>(reactions?.dislikedIds).includes(vibe.id);
            const isVibing = safeArray<string>(reactions?.vibingChannels).includes(vibe.channelId);
            const vibeComments = commentsMap[vibe.id] || [];
            const isPaused = pausedId === vibe.id;
            const isDescExpanded = expandedDescId === vibe.id;
            const prog = progressMap[vibe.id] || { cur: 0, dur: vibe.durationSec || 15 };
            const pct =
              prog.dur && isFinite(prog.dur) && prog.dur > 0
                ? Math.min(100, Math.max(0, (prog.cur / prog.dur) * 100))
                : 0;
            const isScrubbing = draggingVibeId === vibe.id;
            const soundLabel = vibe.shortSoundTitle || vibe.audioTitle || `Original Sound · ${vibe.channelName}`;

            const activeIdx = Math.max(0, shortVibes.findIndex((s) => s.id === activeVibeId));
            const shouldAutoPreload = Math.abs(idx - activeIdx) <= 1;

            return (
              <section
                key={vibe.id}
                data-vibe-id={vibe.id}
                className="vibes-snap-item w-full h-[100dvh] flex items-center justify-center bg-black overflow-hidden"
              >
                {/* Full-Screen 100dvh Edge-to-Edge 9:16 Portrait Stage (Zero Borders) */}
                <div className="relative h-[100dvh] w-full sm:w-auto sm:aspect-[9/16] max-w-full mx-auto overflow-hidden bg-black">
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
                      key={`${vibe.id}:${healedSrcMap[vibe.id] || vibe.videoUrl}`}
                      ref={(el) => {
                        videoRefs.current[vibe.id] = el;
                      }}
                      src={healedSrcMap[vibe.id] || vibe.videoUrl || undefined}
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
                        const t = e.currentTarget.currentTime;
                        const d = e.currentTarget.duration || vibe.durationSec || 15;
                        const nowMs = performance.now();
                        if (nowMs - lastProgressUiTickRef.current >= 180) {
                          lastProgressUiTickRef.current = nowMs;
                          setProgressMap((prev) => ({
                            ...prev,
                            [vibe.id]: { cur: t, dur: d },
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
                          d > 1 &&
                          t >= d - 0.15 &&
                          autoScrollDoneForRef.current !== vibe.id
                        ) {
                          autoScrollDoneForRef.current = vibe.id;
                          skipToNextShort(idx);
                        }
                      }}
                      onLoadedMetadata={(e) => {
                        const el = e.currentTarget;
                        const d = el.duration || vibe.durationSec || 15;
                        applyShortRate(el, getEffectiveShortRate());
                        if (pendingResumeRef.current?.id === vibe.id && pendingResumeRef.current.sec > 0) {
                          try {
                            el.currentTime = Math.min(pendingResumeRef.current.sec, Math.max(0, d - 0.5));
                            pendingResumeRef.current = null;
                          } catch {
                            // ignore
                          }
                        }
                        setProgressMap((prev) => ({
                          ...prev,
                          [vibe.id]: { cur: el.currentTime || prev[vibe.id]?.cur || 0, dur: d },
                        }));
                      }}
                      onLoadedData={(e) => {
                        const el = e.currentTarget;
                        applyAudioBoost(el, boostLevelRef.current);
                        if (activeVibeId === vibe.id && userPausedIdRef.current !== vibe.id) {
                          playVibeWithAutoMuteFallback(el, vibe.id);
                        }
                      }}
                      onError={() => {
                        healVibeSource(vibe, healedSrcMap[vibe.id] || vibe.videoUrl);
                      }}
                      onPlay={(e) => {
                        if (userPausedIdRef.current === vibe.id) {
                          userPausedIdRef.current = null;
                        }
                        applyShortRate(e.currentTarget, getEffectiveShortRate());
                        applyAudioBoost(e.currentTarget, boostLevelRef.current);
                        resumeAudioBoostContext(e.currentTarget);
                        setPausedId((prev) => (prev === vibe.id ? null : prev));
                      }}
                      onPause={(e) => {
                        const el = e.currentTarget;
                        if (activeVibeIdRef.current === vibe.id && userPausedIdRef.current !== vibe.id && !el.ended) {
                          el.play().catch(() => {});
                          return;
                        }
                        if (userPausedIdRef.current === vibe.id) {
                          setPausedId(vibe.id);
                        }
                      }}
                      onEnded={(e) => {
                        const el = e.currentTarget;
                        el.currentTime = 0;
                        applyShortRate(el, getEffectiveShortRate());
                        el.play().catch(() => {});
                        if (autoScroll && shortVibes.length > 1) {
                          handleVideoEnded(idx);
                        }
                      }}
                      onPointerDown={(e) => startHold2xTimer(e, vibe.id)}
                      onPointerMove={(e) => {
                        if (!holdStartPosRef.current || isHold2xRef.current) return;
                        const dy = e.clientY - holdStartPosRef.current.y;
                        const dx = e.clientX - holdStartPosRef.current.x;
                        if (dy > 26 && hasAnyOverlayOpen) {
                          collapseAllOverlays();
                        }
                        if (Math.hypot(dx, dy) > 14) {
                          cancelHoldTimer();
                          holdStartPosRef.current = null;
                          suppressClickUntilRef.current = Date.now() + 300;
                        }
                      }}
                      onPointerUp={() => releaseHold2x(vibe.id)}
                      onPointerCancel={() => releaseHold2x(vibe.id, true)}
                      onPointerLeave={() => releaseHold2x(vibe.id, true)}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => {
                        if (Date.now() < suppressClickUntilRef.current) {
                          return;
                        }
                        if (hasAnyOverlayOpen) {
                          collapseAllOverlays();
                          return;
                        }
                        if (pureView) {
                          setPureView(false);
                          return;
                        }
                        const el = videoRefs.current[vibe.id];
                        if (!el) return;
                        if (mutedRef.current || el.muted) {
                          el.removeAttribute('muted');
                          el.muted = false;
                          el.volume = 1.0;
                          mutedRef.current = false;
                          setMuted(false);
                          if (el.paused) {
                            userPausedIdRef.current = null;
                            applyShortRate(el, getEffectiveShortRate());
                            el.play().catch(() => {});
                            setPausedId(null);
                          }
                          return;
                        }
                        if (el.paused) {
                          userPausedIdRef.current = null;
                          applyShortRate(el, getEffectiveShortRate());
                          el.play().catch(() => {});
                          setPausedId(null);
                        } else {
                          userPausedIdRef.current = vibe.id;
                          el.pause();
                          setPausedId(vibe.id);
                        }
                      }}
                      className={`h-full object-cover bg-black cursor-pointer select-none touch-pan-y ${
                        vibe.duetWithHandle && vibe.duetWithVideoUrl ? 'w-1/2 ml-auto' : 'w-full'
                      } ${effectFilterClass}`}
                    />
                  )}

                  {/* Side-by-Side 50% Duet Original Partner Video when viewing a Duet Vibe */}
                  {!vibe.youtubeId && vibe.duetWithHandle && vibe.duetWithVideoUrl && (
                    <div className="absolute inset-y-0 left-0 w-1/2 border-r border-white/25 bg-black pointer-events-none overflow-hidden">
                      <video
                        src={vibe.duetWithVideoUrl || undefined}
                        autoPlay={!isPaused}
                        loop
                        muted
                        playsInline
                        webkit-playsinline="true"
                        className={`w-full h-full object-cover ${effectFilterClass}`}
                      />
                      <span className="absolute top-14 left-2 px-2 py-0.5 rounded-full bg-black/75 border border-[#00D2FF]/50 text-[10px] font-extrabold text-white inline-flex items-center gap-1 max-w-[90%] truncate">
                        <Users className="w-3 h-3 text-[#00D2FF] shrink-0" />
                        <span className="truncate">Duet @{vibe.duetWithHandle}</span>
                      </span>
                    </div>
                  )}

                  {/* Glowing "2X Speed >> ⚡" Indicator during Press-and-Hold */}
                  {hold2xVibeId === vibe.id && (
                    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-black/80 border border-[#00D2FF] text-xs font-extrabold text-white shadow-[0_0_24px_rgba(0,210,255,0.75)] flex items-center gap-1.5 pointer-events-none animate-pulse">
                      <span>2X Speed &gt;&gt; ⚡</span>
                    </div>
                  )}

                  {/* Top-Left Minimize (⌄), Playback Speed Selector & Sound Booster Cycle */}
                  {!pureView && (
                    <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 flex-wrap max-w-[70%]">
                      {onMinimizeVibe && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const el = videoRefs.current[vibe.id];
                            onMinimizeVibe(vibe, el?.currentTime || 0, pausedId === vibe.id);
                          }}
                          className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/75 active:scale-95 transition-transform"
                          aria-label="Minimize Short to Floating Mini Player"
                          title="Minimize to Mini Player"
                        >
                          <ChevronDown className="w-5 h-5" />
                        </button>
                      )}

                      {!vibe.youtubeId && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSpeedMenuOpen((prev) => !prev);
                            }}
                            className={`h-9 px-3 rounded-full text-xs font-extrabold font-mono-tabular border backdrop-blur-md flex items-center gap-1 transition-all ${
                              shortSpeed !== 1 || speedMenuOpen
                                ? 'pv-gradient-bg border-white/60 text-white shadow-lg'
                                : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
                            }`}
                            aria-label="Playback Speed Selector"
                          >
                            <span>{shortSpeed}x ⚡</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => cycleShortBoost(e, vibe.id)}
                            className={`h-9 px-2.5 rounded-full text-[11px] font-extrabold font-mono-tabular border backdrop-blur-md flex items-center gap-1 transition-all ${
                              boostLevel !== '1x'
                                ? 'bg-[#00D2FF]/25 border-[#00D2FF]/70 text-[#00D2FF]'
                                : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
                            }`}
                            aria-label={`Smart Sound Booster ${boostLevel}`}
                            title="Cycle Sound Boost (1x / 1.4x / 2.0x)"
                          >
                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{boostLevel}</span>
                          </button>
                        </>
                      )}

                      {!vibe.youtubeId && speedMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 p-1 rounded-full bg-black/80 backdrop-blur-md border border-[#00D2FF]/45 shadow-xl"
                        >
                          {SHORT_SPEED_OPTIONS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={(e) => selectShortSpeed(e, vibe.id, rate)}
                              className={`px-2 h-7 rounded-full text-[11px] font-extrabold font-mono-tabular transition-all ${
                                shortSpeed === rate
                                  ? 'bg-[#00D2FF] text-[#0D1021]'
                                  : 'text-white hover:bg-white/15'
                              }`}
                            >
                              {rate}x
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Top-Right Overlay ONLY: 🔊 Sound, 🔍 Search, ••• Menu (hidden in Pure View) */}
                  {!pureView && (
                    <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
                      {muted ? (
                        <button
                          type="button"
                          onClick={(e) => toggleShortSound(e, vibe.id)}
                          className="h-9 px-3 rounded-full bg-rose-500/90 border border-white/40 text-xs font-extrabold text-white shadow-lg flex items-center gap-1.5 animate-pulse"
                          aria-label="Tap for Sound"
                        >
                          <VolumeX className="w-4 h-4" />
                          <span>Tap for Sound 🔊</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => toggleShortSound(e, vibe.id)}
                          className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/75"
                          aria-label="Toggle Sound"
                        >
                          <Volume2 className="w-4 h-4 text-[#00D2FF]" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchSheetOpen(true);
                        }}
                        className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/75"
                        aria-label="Search Vibes"
                      >
                        <Search className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMoreVibe(vibe);
                        }}
                        className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/75"
                        aria-label="Short Menu"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Pure View Exit Pill */}
                  {pureView && (
                    <button
                      type="button"
                      onClick={() => setPureView(false)}
                      className="absolute top-3 right-3 z-30 px-3 py-1.5 rounded-full bg-black/60 border border-white/20 text-[11px] font-bold text-white/90"
                    >
                      👁️ Pure View · Tap to exit
                    </button>
                  )}

                  {/* Subtitles [CC] Strip */}
                  {captionsOn && !pureView && (
                    <div className="absolute bottom-[132px] left-1/2 -translate-x-1/2 z-20 max-w-[85%] px-3 py-1.5 rounded-lg bg-black/80 text-white text-xs font-medium text-center pointer-events-none">
                      {vibe.title} · {soundLabel}
                    </div>
                  )}

                  {activeEffect === 'Sparkles ✨' && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-full h-full bg-[radial-gradient(circle_at_30%_30%,rgba(0,210,255,0.22),transparent_40%),radial-gradient(circle_at_75%_65%,rgba(236,72,153,0.22),transparent_40%)] animate-pulse" />
                    </div>
                  )}

                  {isPaused && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-8 h-8 fill-white text-white ml-1" />
                      </div>
                    </div>
                  )}

                  {!pureView && (
                    <>
                      {/* Subtle Bottom Gradient Scrim */}
                      <div
                        className="absolute inset-x-0 bottom-0 h-[44%] pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.42) 55%, transparent 100%)',
                        }}
                      />

                      {/* Right Action Column: Like, Dislike, Comment, Share, Save, Spinning Music Disc */}
                      <div className="absolute bottom-[68px] right-2 z-20 flex flex-col items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!onRequireSignIn('like this Vibe')) return;
                            onToggleLike(vibe.id);
                          }}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md ${
                              isLiked ? 'bg-[#00D2FF] text-[#0D1021]' : 'bg-black/50 text-white'
                            }`}
                          >
                            <ThumbsUp className="w-[20px] h-[20px]" />
                          </span>
                          <span className="text-[10px] leading-none font-bold font-mono-tabular drop-shadow whitespace-nowrap">
                            {formatCompactCount(vibe.likes + (isLiked ? 1 : 0))}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!onRequireSignIn('dislike this Vibe')) return;
                            onToggleDislike(vibe.id);
                          }}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md ${
                              isDisliked ? 'bg-rose-500 text-white' : 'bg-black/50 text-white'
                            }`}
                          >
                            <ThumbsDown className="w-[20px] h-[20px]" />
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                            {tr.dislike}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCommentDrawerId(vibe.id)}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <span className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white">
                            <MessageCircle className="w-[20px] h-[20px]" />
                          </span>
                          <span className="text-[10px] leading-none font-bold font-mono-tabular drop-shadow whitespace-nowrap">
                            {vibeComments.length}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareSheetVibe(vibe);
                          }}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <span className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white">
                            <Share2 className="w-[20px] h-[20px]" />
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                            {tr.share}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!onRequireSignIn('save Vibes')) return;
                            onOpenSave(vibe.id);
                          }}
                          className="flex flex-col items-center gap-0.5"
                        >
                          <span className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white">
                            <Bookmark className="w-[20px] h-[20px]" />
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                            {tr.save}
                          </span>
                        </button>

                        {/* Offline Download ⬇️ Button on Every Short */}
                        <button
                          type="button"
                          disabled={downloadProgressMap[vibe.id] !== undefined}
                          onClick={async (e) => {
                            e.stopPropagation();
                            const isSavedOffline = safeArray<string>(downloadedIds).includes(vibe.id);
                            if (isSavedOffline) {
                              onRemoveDownload(vibe.id);
                              showToast('Removed from Offline Downloads');
                              return;
                            }
                            setDownloadProgressMap((prev) => ({ ...prev, [vibe.id]: 5 }));
                            await onDownloadVibe(vibe, (pct) =>
                              setDownloadProgressMap((prev) => ({ ...prev, [vibe.id]: pct }))
                            );
                            setDownloadProgressMap((prev) => {
                              const next = { ...prev };
                              delete next[vibe.id];
                              return next;
                            });
                            showToast('Short saved to Downloads 📥 ✓');
                          }}
                          className="flex flex-col items-center gap-0.5"
                          aria-label="Download Short Offline"
                        >
                          <span
                            className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                              safeArray<string>(downloadedIds).includes(vibe.id)
                                ? 'bg-[#00D2FF] text-[#0D1021]'
                                : 'bg-black/50 text-white'
                            }`}
                          >
                            {safeArray<string>(downloadedIds).includes(vibe.id) ? (
                              <Check className="w-[19px] h-[19px]" />
                            ) : (
                              <Download
                                className={`w-[19px] h-[19px] ${
                                  downloadProgressMap[vibe.id] !== undefined ? 'animate-bounce text-[#00D2FF]' : ''
                                }`}
                              />
                            )}
                          </span>
                          <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap font-mono-tabular">
                            {downloadProgressMap[vibe.id] !== undefined
                              ? `${downloadProgressMap[vibe.id]}%`
                              : safeArray<string>(downloadedIds).includes(vibe.id)
                              ? 'Saved ✓'
                              : 'Download'}
                          </span>
                        </button>

                        {/* 1-Tap Duet / Collab 👥 Button */}
                        {!vibe.youtubeId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!onRequireSignIn('create a Duet Vibe')) return;
                              onCreateShort(
                                vibe.shortSoundTitle || vibe.audioTitle || vibe.title,
                                vibe.channelHandle || vibe.channelName,
                                healedSrcMap[vibe.id] || vibe.videoUrl
                              );
                            }}
                            className="flex flex-col items-center gap-0.5"
                            aria-label="Duet / Collab Vibe"
                          >
                            <span className="w-9 h-9 rounded-full bg-black/50 hover:bg-[#00D2FF]/25 backdrop-blur-md flex items-center justify-center text-white border border-white/15">
                              <Users className="w-[18px] h-[18px] text-[#00D2FF]" />
                            </span>
                            <span className="text-[10px] leading-none font-semibold drop-shadow whitespace-nowrap">
                              Duet 👥
                            </span>
                          </button>
                        )}

                        {/* Clickable Spinning Music Disc */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSoundPreviewPlaying(false);
                            setSoundModalVibe(vibe);
                          }}
                          className="mt-1 w-10 h-10 rounded-full p-[2px] pv-gradient-bg shadow-lg shadow-cyan-500/30 active:scale-95 transition-transform"
                          aria-label="Open Sound & Trending Music"
                        >
                          <div className="w-full h-full rounded-full bg-[#0D1021] flex items-center justify-center animate-spin-slow">
                            <Disc3 className="w-5 h-5 text-[#00D2FF]" />
                          </div>
                        </button>
                      </div>

                      {/* Bottom-Left Creator Info + Title/...more + Music Ticker */}
                      <div className="absolute left-2.5 right-14 bottom-[68px] z-20 space-y-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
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
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenChannel(vibe.channelId, vibe.channelHandle)}
                                className="flex items-center gap-2 min-w-0 text-left"
                              >
                                <SmartImage
                                  src={vibe.channelAvatar}
                                  alt={vibe.channelName}
                                  className="w-8 h-8 rounded-full object-cover ring-1.5 ring-[#00D2FF]/80 shrink-0"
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
                              <span className="text-[10px] font-mono-tabular text-cyan-300/95 bg-black/45 px-2 py-0.5 rounded-full shrink-0">
                                {formatCompactCount(vibe.views)} {tr.viewsLabel} · {formatRelativeTime(vibe.uploadedAtMs, vibe.publishedAt)}
                              </span>
                              {vibe.isAgeRestricted && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] font-extrabold text-white shrink-0">
                                  18+
                                </span>
                              )}
                            </div>

                            <div className="flex items-baseline gap-1.5">
                              <p className="text-xs font-semibold text-white line-clamp-1 leading-snug flex-1 min-w-0">
                                {vibe.title}
                              </p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedDescId(vibe.id);
                                }}
                                className="text-[11px] font-extrabold text-[#00D2FF] hover:underline shrink-0"
                              >
                                {tr.moreDot}
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSoundPreviewPlaying(false);
                                setSoundModalVibe(vibe);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-[11px] text-slate-200 max-w-full"
                            >
                              <Music2 className="w-3 h-3 text-[#00D2FF] shrink-0" />
                              <span className="truncate">{soundLabel}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}

                  {/* YouTube-Precision Finger-Draggable Bottom Scrubber Bar along very bottom edge of Short */}
                  {!vibe.youtubeId && (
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
                      className="absolute bottom-[54px] left-0 right-0 z-30 h-[24px] flex items-end cursor-pointer touch-none select-none"
                    >
                      <div
                        style={{ height: isScrubbing ? '6px' : '3px' }}
                        className="relative w-full bg-white/25 transition-[height] duration-150"
                      >
                        <div className="pv-progress-flow h-full" style={{ width: `${pct}%` }} />

                        {isScrubbing && (
                          <div
                            style={{ left: `${Math.min(90, Math.max(10, pct))}%` }}
                            className="absolute -top-8 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/90 border border-[#00D2FF]/70 text-[10px] font-mono-tabular font-extrabold text-white whitespace-nowrap shadow-xl pointer-events-none"
                          >
                            {formatTimeSec(prog.cur)} / {formatTimeSec(prog.dur)}
                          </div>
                        )}

                        <div
                          style={{
                            left: `${pct}%`,
                            width: isScrubbing ? '20px' : '14px',
                            height: isScrubbing ? '20px' : '14px',
                          }}
                          className={`pv-progress-flow absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full pointer-events-none transition-all duration-150 flex items-center justify-center shadow-[0_0_12px_rgba(0,210,255,0.95)] ${
                            isScrubbing ? 'ring-2 ring-white' : 'ring-1 ring-white/70'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        </div>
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

      {/* Original PlayVibe ••• Bottom-Sheet Menu (10 Exact Actions, slides smoothly down to translateY(100%)) */}
      <AnimatedVibeSheet
        open={Boolean(moreVibe)}
        onClose={() => setMoreVibe(null)}
      >
        {moreVibe && (
          <div className="w-full max-w-md rounded-t-3xl bg-[#151932] border-t border-cyan-500/30 p-5 text-white space-y-2 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-center pb-1">
              <span className="w-10 h-1 rounded-full bg-white/25" />
            </div>
            <div className="flex items-center justify-between mb-1 pb-2 border-b border-white/10">
              <h3 className="text-sm font-extrabold">PlayVibe Short Controls</h3>
              <button type="button" onClick={() => setMoreVibe(null)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {onEditVibe &&
              user &&
              (moreVibe.channelId === user.id ||
                (moreVibe.channelHandle || '').toLowerCase() === (user.handle || '').toLowerCase() ||
                (moreVibe.ownerEmail && user.email && moreVibe.ownerEmail.toLowerCase() === user.email.toLowerCase())) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = moreVibe;
                    setMoreVibe(null);
                    onEditVibe(target);
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#00D2FF]/15 border border-[#00D2FF]/50 flex items-center gap-3 text-xs font-extrabold text-[#00D2FF]"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Edit Short / Reel ✏️</span>
                </button>
              )}

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                setStoryVibe(target);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <Zap className="w-4 h-4 text-[#00D2FF]" />
              <span>Vibe Story 📝</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreVibe(null);
                setPureView((p) => !p);
                showToast(!pureView ? 'Pure View ON 👁️' : 'Pure View OFF');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
            >
              <span className="flex items-center gap-3">
                <Eye className="w-4 h-4 text-cyan-300" />
                <span>Pure View 👁️</span>
              </span>
              <span className={pureView ? 'text-[#00D2FF]' : 'text-slate-400'}>{pureView ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreVibe(null);
                setEffectsOpen(true);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
            >
              <span className="flex items-center gap-3">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Moods &amp; FX ✨</span>
              </span>
              <span className="text-[#00D2FF]">{activeEffect}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreVibe(null);
                setCaptionsOn((c) => !c);
                showToast(!captionsOn ? 'Subtitles [CC] ON 💬' : 'Subtitles [CC] OFF');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
            >
              <span className="flex items-center gap-3">
                <Captions className="w-4 h-4 text-purple-400" />
                <span>Subtitles [CC] 💬</span>
              </span>
              <span className={captionsOn ? 'text-[#00D2FF]' : 'text-slate-400'}>{captionsOn ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                if (!onRequireSignIn('create a Duet / Collab Vibe')) return;
                onCreateShort(
                  target.shortSoundTitle || target.audioTitle || target.title,
                  target.channelHandle || target.channelName,
                  target.youtubeId ? undefined : healedSrcMap[target.id] || target.videoUrl
                );
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <Users className="w-4 h-4 text-[#00D2FF]" />
              <span>Duet / Collab 50/50 👥</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                if (!onRequireSignIn('remix with voice & audio')) return;
                onCreateShort(target.shortSoundTitle || target.audioTitle || target.title, target.channelName);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <Mic className="w-4 h-4 text-pink-400" />
              <span>Voice &amp; Audio 🎙️</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextIdx = (QUALITIES.indexOf(streamClarity) + 1) % QUALITIES.length;
                const nextQ = QUALITIES[nextIdx];
                setStreamClarity(nextQ);
                showToast(`Stream Clarity: ${nextQ} ⚡`);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
            >
              <span className="flex items-center gap-3">
                <Zap className="w-4 h-4 text-yellow-400" />
                <span>Stream Clarity ⚡</span>
              </span>
              <span className="text-[#00D2FF]">{streamClarity}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const curIdx = shortVibes.findIndex((v) => v.id === moreVibe.id);
                setMoreVibe(null);
                skipToNextShort(curIdx >= 0 ? curIdx : 0);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <SkipForward className="w-4 h-4 text-emerald-400" />
              <span>Skip Vibe ⏭️</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                onMuteCreator(target.channelId);
                showToast(`Muted @${target.channelHandle} 🔕`);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <MuteIcon className="w-4 h-4 text-amber-300" />
              <span>Mute Creator 🔕</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                onReportVibe(target.id);
                showToast('Flagged for PlayVibe Safety review 🚩');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold text-rose-400"
            >
              <Flag className="w-4 h-4" />
              <span>Flag Content 🚩</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = moreVibe;
                setMoreVibe(null);
                if (!target) return;
                void triggerNativeShare({
                  title: target.title,
                  text: `Watch "${target.title}" on PlayVibe Vibes:`,
                  url: `${window.location.origin}/?v=${target.id}`,
                  onToast: showToast,
                });
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center gap-3 text-xs font-bold"
            >
              <Lightbulb className="w-4 h-4 text-[#00D2FF]" />
              <span>Share Idea 💡</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleAutoScroll();
                showToast(!autoScroll ? 'Auto-Scroll ON' : 'Auto-Scroll OFF');
              }}
              className="w-full h-10 px-3.5 rounded-xl bg-white/5 flex items-center justify-between text-xs font-semibold text-slate-300"
            >
              <span>Auto-Scroll Next Short</span>
              <span className="text-[#00D2FF]">{autoScroll ? 'ON' : 'OFF'}</span>
            </button>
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
                src={soundModalVibe.shortSoundUrl || soundModalVibe.videoUrl}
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
    </div>
  );
};
