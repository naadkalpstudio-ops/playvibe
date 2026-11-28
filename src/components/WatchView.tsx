import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  BellOff,
  Bookmark,
  Captions,
  Check,
  ChevronDown,
  Download,
  Flag,
  Flame,
  Headphones,
  ImagePlus,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Settings,
  Share2,
  SkipBack,
  SkipForward,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AlertLevel,
  CommentItem,
  OwnerAdSettings,
  PlaylistItem,
  QualityLevel,
  ReactionsState,
  SeekIntervalSec,
  UserSession,
  VideoItem,
} from '../types';
import { formatCompactCount, formatTimeSec } from '../utils/db';
import { createInMemoryWebmVideo, getNextBackupMp4 } from '../utils/videoHealing';
import { AdSlotContainer } from './AdSlotContainer';
import { CommentsDrawer } from './CommentsDrawer';
import { SavePlaylistModal } from './SavePlaylistModal';
import { ShareSheetModal } from './ShareSheetModal';
import { SmartImage } from './SmartImage';

interface WatchViewProps {
  video: VideoItem;
  startAtSec?: number;
  initialCommentsOpen?: boolean;
  isMiniMode?: boolean;
  onExpandFromMini?: () => void;
  allVideos: VideoItem[];
  user: UserSession | null;
  reactions: ReactionsState;
  comments: CommentItem[];
  playlists: PlaylistItem[];
  ownerAds: OwnerAdSettings;
  seekIntervalSec: SeekIntervalSec;
  defaultQuality?: QualityLevel;
  defaultAutoplay?: boolean;
  onChangeAutoplay?: (val: boolean) => void;
  onChangeSeekInterval: (sec: SeekIntervalSec) => void;
  onCloseToMini: (currentTimeSec: number) => void;
  onCloseWatch: () => void;
  onSelectVideo: (v: VideoItem) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onRequireSignIn: (reason: string) => boolean;
  onToggleLike: (videoId: string) => void;
  onToggleDislike: (videoId: string) => void;
  onToggleFire: (videoId: string) => void;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onAddComment: (videoId: string, text: string) => void;
  onLikeComment: (videoId: string, commentId: string) => void;
  onReplyComment: (videoId: string, commentId: string, text: string) => void;
  onToggleHeartComment: (videoId: string, commentId: string) => void;
  onTogglePinComment: (videoId: string, commentId: string) => void;
  onDownloadVideo: (video: VideoItem, onProgress: (pct: number) => void) => Promise<void>;
  onRemoveDownload: (videoId: string) => void;
  isDownloadedOffline?: boolean;
  onToggleSaveToPlaylist: (playlistId: string, videoId: string) => void;
  onCreatePlaylist: (
    name: string,
    initialVideoId?: string,
    visibility?: 'Public 🌐' | 'Private 🔒'
  ) => void;
  onReportVideo: (videoId: string, reason: string) => void;
  onSaveProgress: (videoId: string, progressSec: number, durationSec: number) => void;
  onSearchHashtag: (tag: string) => void;
  onOpenChannelQR: (channel: { name: string; handle: string; avatar: string; verified: boolean; followers: number }) => void;
  onUpdateThumbnail: (videoId: string, file: File) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  channelFollowers?: number;
  onRecordView?: (videoId: string) => void;
  onWatchSecond?: (videoId: string, deltaSec: number) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2, 3];
const SEEK_INTERVAL_OPTIONS: SeekIntervalSec[] = [5, 10, 15, 20, 30, 60];

const ALERT_LABELS: { level: AlertLevel; label: string }[] = [
  { level: 'All Alerts', label: 'All 🔔' },
  { level: 'Top Picks', label: 'Personalised 🔔' },
  { level: 'Off', label: 'None 🔕' },
];

export const WatchView: React.FC<WatchViewProps> = ({
  video,
  startAtSec = 0,
  initialCommentsOpen = false,
  isMiniMode = false,
  onExpandFromMini,
  allVideos,
  user,
  reactions,
  comments,
  playlists,
  ownerAds,
  seekIntervalSec,
  defaultQuality = 'Auto',
  defaultAutoplay = true,
  onChangeAutoplay,
  onChangeSeekInterval,
  onCloseToMini,
  onCloseWatch,
  onSelectVideo,
  onOpenChannel,
  onRequireSignIn,
  onToggleLike,
  onToggleDislike,
  onToggleFire,
  onToggleVibe,
  onChangeAlert,
  onAddComment,
  onLikeComment,
  onReplyComment,
  onToggleHeartComment,
  onTogglePinComment,
  onDownloadVideo,
  onRemoveDownload,
  isDownloadedOffline,
  onToggleSaveToPlaylist,
  onCreatePlaylist,
  onReportVideo,
  onSaveProgress,
  onSearchHashtag,
  onOpenChannelQR,
  onUpdateThumbnail,
  onFullscreenChange,
  channelFollowers,
  onRecordView,
  onWatchSecond,
}) => {
  const playerWrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const thumbEditInputRef = useRef<HTMLInputElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const isHoldBoostRef = useRef<boolean>(false);
  const savedRateBeforeHoldRef = useRef<number>(1);
  const enteredNativeFsRef = useRef<boolean>(false);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' | 'center' }>({ time: 0, side: 'center' });
  const seekChainRef = useRef<{ side: 'left' | 'right' | null; amount: number; time: number; key: number }>({
    side: null,
    amount: 0,
    time: 0,
    key: 0,
  });
  const seekTimerRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastSavedSecRef = useRef<number>(-1);
  const singleTapTimerRef = useRef<number | null>(null);
  const viewCountedForIdRef = useRef<string | null>(null);
  const playAccumSecRef = useRef<number>(0);
  const watchSecAccumRef = useRef<number>(0);
  const prevMediaTimeRef = useRef<number>(0);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(startAtSec || 0);
  const [duration, setDuration] = useState(video.durationSec || 18);
  const [quality, setQuality] = useState<QualityLevel>(defaultQuality);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    setQuality(defaultQuality);
  }, [defaultQuality]);
  const [isHold2x, setIsHold2x] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [autoplayNext, setAutoplayNext] = useState<boolean>(defaultAutoplay);

  useEffect(() => {
    setAutoplayNext(defaultAutoplay);
    if (!defaultAutoplay) setUpNextState(null);
  }, [defaultAutoplay]);
  const [touchLocked, setTouchLocked] = useState(false);
  const [bgAudioMode, setBgAudioMode] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState<'none' | 'straight' | 'landscape'>('none');
  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : true
  );
  const [seekFeedback, setSeekFeedback] = useState<{ side: 'left' | 'right'; amount: number; key: number } | null>(null);
  const [activeVideoSrc, setActiveVideoSrc] = useState<string>(video.videoUrl);
  const [isDraggingProgress, setIsDraggingProgress] = useState(false);
  const progressTrackRef = useRef<HTMLDivElement>(null);
  const healAttemptRef = useRef<number>(0);
  const isHealedWebmRef = useRef<boolean>(false);
  const stallGuardRef = useRef<number | null>(null);

  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(initialCommentsOpen);
  const [shareOpen, setShareOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [clipOpen, setClipOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [alertMenuOpen, setAlertMenuOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [upNextState, setUpNextState] = useState<{ target: VideoItem; secondsLeft: number } | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const [clipStart, setClipStart] = useState(0);
  const [reportReason, setReportReason] = useState('Adult or explicit content');

  const [isMuted, setIsMuted] = useState(false);
  const userMutedRef = useRef(false);
  const userPausedRef = useRef(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2500);
  };

  // Auto-hide player controls after 3 full seconds (3000ms)
  const resetHideTimer = () => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  };

  const toggleControlsCleanly = () => {
    setControlsVisible((prev) => {
      const next = !prev;
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (next) {
        hideTimerRef.current = window.setTimeout(() => {
          setControlsVisible(false);
        }, 3000);
      }
      return next;
    });
  };

  useEffect(() => {
    setCommentsOpen(initialCommentsOpen);
  }, [initialCommentsOpen, video.id]);

  const healVideoPlayback = async () => {
    if (isHealedWebmRef.current) return;
    const attempt = healAttemptRef.current;
    healAttemptRef.current += 1;

    if (attempt < 2 && !activeVideoSrc.startsWith('blob:')) {
      const nextMp4 = getNextBackupMp4(activeVideoSrc);
      if (nextMp4 && nextMp4 !== activeVideoSrc) {
        setActiveVideoSrc(nextMp4);
        return;
      }
    }

    isHealedWebmRef.current = true;
    const webmUrl = await createInMemoryWebmVideo({
      id: video.id,
      title: video.title,
      isShort: false,
      posterUrl: video.thumbnailUrl,
    });
    if (webmUrl) {
      setActiveVideoSrc(webmUrl);
    }
  };

  // Start native HTML5 video playback immediately on video switch
  useEffect(() => {
    lastSavedSecRef.current = -1;
    viewCountedForIdRef.current = null;
    playAccumSecRef.current = 0;
    watchSecAccumRef.current = 0;
    prevMediaTimeRef.current = startAtSec || 0;
    healAttemptRef.current = 0;
    isHealedWebmRef.current = false;
    userPausedRef.current = false;
    setDownloadProgress(null);
    setUpNextState(null);
    setActiveVideoSrc(video.videoUrl);
    setControlsVisible(false);
    setSettingsSheetOpen(false);
    setSeekFeedback(null);
    seekChainRef.current = { side: null, amount: 0, time: 0, key: 0 };
    lastTapRef.current = { time: 0, side: 'center' };
    setCurrentTime(startAtSec || 0);
    setDuration(video.durationSec || 18);
    setIsPlaying(true);
    userMutedRef.current = false;
    setIsMuted(false);

    if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
    if (!video.youtubeId && !video.videoUrl.startsWith('blob:')) {
      stallGuardRef.current = window.setTimeout(() => {
        const currentEl = videoRef.current;
        if (currentEl && currentEl.readyState < 2 && !isHealedWebmRef.current) {
          healVideoPlayback();
        }
      }, 4500);
    }

    const el = videoRef.current;
    if (el && !video.youtubeId) {
      const startPlayback = async () => {
        try {
          el.removeAttribute('muted');
          el.currentTime = startAtSec && startAtSec > 0 ? startAtSec : 0;
          el.muted = false;
          el.volume = 1.0;
          el.playbackRate = playbackRate;
          await el.play();
          setIsPlaying(true);
          setIsMuted(false);
        } catch {
          try {
            el.muted = true;
            setIsMuted(true);
            await el.play();
            setIsPlaying(true);
          } catch {
            setIsPlaying(false);
            setControlsVisible(true);
            resetHideTimer();
          }
        }
      };
      startPlayback();
    }

    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
      if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    };
  }, [video.id, video.videoUrl]);

  // 3-second "Up Next" countdown auto-advance effect
  useEffect(() => {
    if (!upNextState) return;
    if (!autoplayNext) {
      setUpNextState(null);
      return;
    }
    if (upNextState.secondsLeft <= 0) {
      const target = upNextState.target;
      setUpNextState(null);
      onSelectVideo(target);
      return;
    }
    const timer = window.setTimeout(() => {
      setUpNextState((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [upNextState, autoplayNext]);

  useEffect(() => {
    onFullscreenChange?.(fullscreenMode !== 'none' && !isMiniMode);
  }, [fullscreenMode, isMiniMode, onFullscreenChange]);

  useEffect(() => {
    return () => {
      onFullscreenChange?.(false);
    };
  }, [onFullscreenChange]);

  // Keep the exact same <video> element continuously playing when minimized to Mini-Player
  useEffect(() => {
    if (isMiniMode) {
      setControlsVisible(false);
      setSettingsSheetOpen(false);
      if (fullscreenMode !== 'none') {
        setFullscreenMode('none');
      }
      const el = videoRef.current;
      if (el && !video.youtubeId) {
        if (!userMutedRef.current) {
          el.removeAttribute('muted');
          el.muted = false;
          el.volume = 1.0;
          setIsMuted(false);
        }
        el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
        if (!userPausedRef.current && el.paused) {
          el.play().catch(() => {});
        }
      }
    }
  }, [isMiniMode]);

  // Ensure playbackRate stays synchronized across Portrait, Landscape Rotate, and Mini-Player modes
  useEffect(() => {
    const el = videoRef.current;
    if (el && !video.youtubeId) {
      const rate = isHoldBoostRef.current ? 2.0 : playbackRate;
      if (Math.abs(el.defaultPlaybackRate - rate) > 0.01) el.defaultPlaybackRate = rate;
      if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = rate;
    }
  }, [playbackRate, fullscreenMode, isMiniMode, video.youtubeId]);

  // 500ms Unstoppable Playback Watchdog: keeps active <video> playing continuously unless manually paused
  useEffect(() => {
    const watchdog = window.setInterval(() => {
      if (video.youtubeId) return;
      const el = videoRef.current;
      if (!el || userPausedRef.current || el.ended) return;
      const rate = isHoldBoostRef.current ? 2.0 : playbackRate;
      if (Math.abs(el.defaultPlaybackRate - rate) > 0.01) el.defaultPlaybackRate = rate;
      if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = rate;
      if (el.paused) {
        if (!userMutedRef.current) {
          el.removeAttribute('muted');
          el.muted = false;
          el.volume = 1.0;
        }
        el.play().catch(() => {
          if (!userMutedRef.current) {
            el.muted = true;
            setIsMuted(true);
            el.play().catch(() => {});
          }
        });
      }
    }, 500);
    return () => window.clearInterval(watchdog);
  }, [video.id, video.youtubeId, playbackRate]);

  // Register MediaSession API for continuous background/system playback control
  useEffect(() => {
    if (video.youtubeId || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: video.title,
        artist: video.channelName,
        album: 'PlayVibe',
        artwork: video.thumbnailUrl
          ? [{ src: video.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        userPausedRef.current = false;
        const el = videoRef.current;
        if (el) {
          el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
          el.play().catch(() => {});
        }
        setIsPlaying(true);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        userPausedRef.current = true;
        videoRef.current?.pause();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => triggerSideSeek('left'));
      navigator.mediaSession.setActionHandler('seekforward', () => triggerSideSeek('right'));
    } catch {
      // Ignore browsers that restrict specific MediaSession handlers
    }
  }, [video.id, video.title, video.channelName, video.thumbnailUrl, video.youtubeId, isPlaying, playbackRate]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || video.youtubeId || !activeVideoSrc) return;
    if (!userMutedRef.current) {
      el.removeAttribute('muted');
      el.muted = false;
      el.volume = 1.0;
    }
    el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
    el.play().catch(() => {
      el.muted = true;
      setIsMuted(true);
      el.play().catch(() => {});
    });
  }, [activeVideoSrc, video.youtubeId]);

  useEffect(() => {
    if (!isMuted || userMutedRef.current) return;
    const unlockOnGesture = () => {
      const el = videoRef.current;
      if (el && !userMutedRef.current) {
        el.removeAttribute('muted');
        el.muted = false;
        el.volume = 1.0;
        setIsMuted(false);
        if (el.paused) el.play().catch(() => {});
      }
    };
    document.addEventListener('pointerdown', unlockOnGesture, { capture: true, once: true });
    document.addEventListener('touchstart', unlockOnGesture, { capture: true, once: true });
    return () => {
      document.removeEventListener('pointerdown', unlockOnGesture, { capture: true });
      document.removeEventListener('touchstart', unlockOnGesture, { capture: true });
    };
  }, [isMuted, video.id]);

  useEffect(() => {
    const updateViewport = () => setIsPortraitViewport(window.innerHeight > window.innerWidth);
    const onFsChange = () => {
      if (document.fullscreenElement) {
        enteredNativeFsRef.current = true;
      } else if (enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        const orientationApi = screen.orientation as ScreenOrientation & { unlock?: () => void };
        try {
          orientationApi?.unlock?.();
        } catch {
          // ignore
        }
        setFullscreenMode('none');
      }
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const exitFullscreenModes = async () => {
    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };
    enteredNativeFsRef.current = false;
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    try {
      orientationApi?.unlock?.();
    } catch {
      // ignore
    }
    setFullscreenMode('none');
  };

  // Mode 1: Straight Fullscreen (0deg orientation)
  const handleToggleStraightFullscreen = async (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const wrapper = playerWrapperRef.current;
    if (fullscreenMode === 'straight') {
      await exitFullscreenModes();
      resetHideTimer();
      return;
    }
    const orientationApi = screen.orientation as ScreenOrientation & { unlock?: () => void };
    try {
      orientationApi?.unlock?.();
    } catch {
      // ignore
    }
    setFullscreenMode('straight');
    if (!document.fullscreenElement && wrapper?.requestFullscreen) {
      try {
        await wrapper.requestFullscreen();
        enteredNativeFsRef.current = true;
      } catch {
        // CSS fixed inset-0 straight fullscreen remains active
      }
    }
    resetHideTimer();
  };

  // Mode 2: True Landscape Fullscreen (requestFullscreen + orientation.lock + 90deg CSS fallback)
  const handleToggleLandscapeFullscreen = async (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const wrapper = playerWrapperRef.current;
    if (fullscreenMode === 'landscape') {
      await exitFullscreenModes();
      resetHideTimer();
      return;
    }
    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    setFullscreenMode('landscape');
    if (!document.fullscreenElement && wrapper?.requestFullscreen) {
      try {
        await wrapper.requestFullscreen();
        enteredNativeFsRef.current = true;
      } catch {
        // CSS 90deg fallback remains active
      }
    }
    try {
      await orientationApi?.lock?.('landscape');
    } catch {
      // CSS 90deg landscape rotation fallback handles portrait devices cleanly
    }
    resetHideTimer();
  };

  const cyclePlaybackSpeed = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const curIdx = SPEED_OPTIONS.indexOf(playbackRate);
    const nextRate = SPEED_OPTIONS[(curIdx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.defaultPlaybackRate = nextRate;
      videoRef.current.playbackRate = nextRate;
    }
    showToast(`Speed: ${nextRate}x ⚡`);
    resetHideTimer();
  };

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (!userMutedRef.current) {
      el.removeAttribute('muted');
      el.muted = false;
      el.volume = 1.0;
      setIsMuted(false);
    }
    if (el.paused) {
      userPausedRef.current = false;
      el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      userPausedRef.current = true;
      el.pause();
      setIsPlaying(false);
    }
    if (!isMiniMode) {
      setControlsVisible(true);
      resetHideTimer();
    }
  };

  const toggleSound = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    const nextMuted = !isMuted;
    userMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (el) {
      if (nextMuted) {
        el.muted = true;
      } else {
        el.removeAttribute('muted');
        el.muted = false;
        el.volume = 1.0;
        if (el.paused) el.play().catch(() => {});
      }
    }
    showToast(nextMuted ? 'Audio Muted 🔇' : 'Sound On 🔊');
    resetHideTimer();
  };

  const unmuteIfNeeded = () => {
    const el = videoRef.current;
    if (el && !userMutedRef.current && (isMuted || el.muted)) {
      el.removeAttribute('muted');
      el.muted = false;
      el.volume = 1.0;
      setIsMuted(false);
    }
  };

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const releaseHoldBoost = (): boolean => {
    cancelHoldTimer();
    if (!isHoldBoostRef.current) return false;
    isHoldBoostRef.current = false;
    setIsHold2x(false);
    if (videoRef.current) {
      const restore = savedRateBeforeHoldRef.current || 1.0;
      videoRef.current.defaultPlaybackRate = restore;
      videoRef.current.playbackRate = restore;
    }
    return true;
  };

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    cancelHoldTimer();
    if (!touchLocked) {
      savedRateBeforeHoldRef.current = playbackRate;
      holdTimerRef.current = window.setTimeout(() => {
        const el = videoRef.current;
        if (el && !touchLocked) {
          isHoldBoostRef.current = true;
          setIsHold2x(true);
          el.defaultPlaybackRate = 2.0;
          el.playbackRate = 2.0;
          if (el.paused) {
            el.play().catch(() => {});
          }
        }
      }, 240);
    }
  };

  const handleZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    if (!start || isHoldBoostRef.current) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 14) {
      cancelHoldTimer();
    }
  };

  const isTapGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start) return true;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    return dist < 14;
  };

  const triggerSideSeek = (side: 'left' | 'right') => {
    const step = seekIntervalSec || 10;
    const el = videoRef.current;
    const now = Date.now();
    if (el) {
      const dur = el.duration && isFinite(el.duration) ? el.duration : duration || 9999;
      const nextTime =
        side === 'right' ? Math.min(dur, el.currentTime + step) : Math.max(0, el.currentTime - step);
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    }

    const continuingChain = seekChainRef.current.side === side && now - seekChainRef.current.time < 800;
    const nextAmount = continuingChain ? seekChainRef.current.amount + step : step;
    const nextKey = seekChainRef.current.key + 1;
    seekChainRef.current = { side, amount: nextAmount, time: now, key: nextKey };
    setSeekFeedback({ side, amount: nextAmount, key: nextKey });

    if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
    seekTimerRef.current = window.setTimeout(() => {
      setSeekFeedback(null);
      seekChainRef.current = { side: null, amount: 0, time: 0, key: seekChainRef.current.key };
    }, 800);
  };

  // Dedicated Left 40% & Right 40% Touch-Seek Zone Handler
  const handleSeekZonePointerUp = (e: React.PointerEvent<HTMLDivElement>, side: 'left' | 'right') => {
    e.stopPropagation();
    if (releaseHoldBoost()) {
      pointerDownPosRef.current = null;
      return;
    }
    if (!isTapGesture(e)) return;
    unmuteIfNeeded();

    if (touchLocked) {
      toggleControlsCleanly();
      return;
    }

    const now = Date.now();
    const isActiveChain = seekChainRef.current.side === side && now - seekChainRef.current.time < 800;
    const isDoubleTap = now - lastTapRef.current.time < 320 && lastTapRef.current.side === side;

    if (isActiveChain || isDoubleTap) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, side: 'center' };
      triggerSideSeek(side);
      return;
    }

    lastTapRef.current = { time: now, side };
    if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      toggleControlsCleanly();
    }, 250);
  };

  // Single-Tap Anywhere Else
  const handleBackgroundPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (releaseHoldBoost()) {
      pointerDownPosRef.current = null;
      return;
    }
    if (!isTapGesture(e)) return;
    unmuteIfNeeded();
    if (singleTapTimerRef.current) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
    lastTapRef.current = { time: 0, side: 'center' };
    toggleControlsCleanly();
  };

  // Finger Swipe-Down to minimize to continuous 168x94 Mini-Player
  const handleTouchStart = (e: React.TouchEvent) => {
    if (touchLocked || isAnyFullscreen) return;
    const t = e.touches[0];
    if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchLocked || isAnyFullscreen || !swipeStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const deltaY = t.clientY - swipeStartRef.current.y;
    const deltaX = Math.abs(t.clientX - swipeStartRef.current.x);
    swipeStartRef.current = null;
    if (deltaY > 60 && deltaY > deltaX * 1.2) {
      onCloseToMini(currentTime);
    }
  };

  const isLiked = reactions.likedIds.includes(video.id);
  const isDisliked = reactions.dislikedIds.includes(video.id);
  const isFired = reactions.firedIds.includes(video.id);
  const isVibing = reactions.vibingChannels.includes(video.channelId);
  const isDownloaded = Boolean(isDownloadedOffline || reactions.downloadedIds.includes(video.id));
  const isSaved = playlists.some((p) => p.videoIds.includes(video.id));
  const alertLevel: AlertLevel = reactions.alertPrefs[video.channelId] || 'All Alerts';
  const alertLabel = ALERT_LABELS.find((a) => a.level === alertLevel)?.label || 'All 🔔';

  const isVideoOwner = Boolean(
    user &&
      (user.id === video.channelId ||
        user.handle.toLowerCase() === video.channelHandle.toLowerCase() ||
        (video.ownerEmail && user.email.toLowerCase() === video.ownerEmail.toLowerCase()))
  );

  const likeCount = video.likes + (isLiked ? 1 : 0);
  const fireCount = video.fires + (isFired ? 1 : 0);

  const sortedComments = comments
    .slice()
    .sort(
      (a, b) =>
        (b.isSuperVibe ? 2 : 0) + (b.pinned ? 1 : 0) - ((a.isSuperVibe ? 2 : 0) + (a.pinned ? 1 : 0))
    );

  // Dynamically rank Up Next / Related videos by category, tags, and creator
  const recommended = useMemo(() => {
    const activeTags = new Set(
      [...video.tags, ...video.hashtags].map((t) => t.replace(/^#/, '').toLowerCase())
    );
    return allVideos
      .filter((v) => v.id !== video.id && v.type === 'long' && !v.isShort)
      .map((item) => {
        let score = 0;
        if (item.category === video.category) score += 10;
        if (item.channelId === video.channelId) score += 8;
        if (item.language === video.language) score += 2;
        const itemTags = [...item.tags, ...item.hashtags].map((t) => t.replace(/^#/, '').toLowerCase());
        itemTags.forEach((t) => {
          if (activeTags.has(t)) score += 3;
        });
        return { item, score };
      })
      .sort((a, b) => b.score - a.score || b.item.views - a.item.views)
      .map((x) => x.item)
      .slice(0, 10);
  }, [allVideos, video]);

  const longVideosQueue = useMemo(
    () => allVideos.filter((v) => v.type === 'long' && !v.isShort),
    [allVideos]
  );
  const currentIdx = longVideosQueue.findIndex((v) => v.id === video.id);
  const prevVideo =
    longVideosQueue.length > 1
      ? longVideosQueue[(currentIdx - 1 + longVideosQueue.length) % longVideosQueue.length]
      : recommended[recommended.length - 1];
  const nextVideo =
    longVideosQueue.length > 1
      ? currentIdx >= 0
        ? longVideosQueue[(currentIdx + 1) % longVideosQueue.length]
        : recommended[0] || longVideosQueue[0]
      : recommended[0];

  const activeCaption =
    video.lyrics?.slice().reverse().find((l) => currentTime >= l.time)?.line ||
    video.lyrics?.[0]?.line ||
    video.title;

  // Strict 0%-start progress calculation
  const progressRatio =
    duration && isFinite(duration) && duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  const isCssLandscapeRotated = fullscreenMode === 'landscape' && isPortraitViewport;
  const isAnyFullscreen = fullscreenMode !== 'none';

  const seekProgressFromPointer = (clientX: number, clientY: number) => {
    const track = progressTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    let ratio = 0;
    if (isCssLandscapeRotated) {
      if (rect.height <= 0) return;
      ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    } else {
      if (rect.width <= 0) return;
      ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    }
    const el = videoRef.current;
    const targetDur = el?.duration && isFinite(el.duration) ? el.duration : duration || 18;
    const targetSec = ratio * targetDur;
    setCurrentTime(targetSec);
    if (el) {
      el.currentTime = targetSec;
    }
  };

  return (
    <div
      style={
        isMiniMode || isAnyFullscreen
          ? undefined
          : {
              height: 'calc(100dvh - 54px)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }
      }
      className={
        isMiniMode
          ? 'contents'
          : 'bg-[#0D1021] dark:bg-[#0D1021] bg-slate-50 text-slate-900 dark:text-white'
      }
    >
      {toastMsg && !isMiniMode && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[10060] px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/50 text-xs font-semibold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Pinned 16:9 Video Player (or seamless 168x94 Mini-Player keeping the exact same <video> playing!) */}
      <div
        ref={playerWrapperRef}
        style={
          isMiniMode
            ? {
                position: 'fixed',
                bottom: '62px',
                right: '12px',
                width: '168px',
                height: '94px',
                zIndex: 9999,
                background: '#000',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '1px solid rgba(0, 210, 255, 0.65)',
                boxShadow: '0 8px 28px rgba(0, 0, 0, 0.75)',
              }
            : isAnyFullscreen
            ? {
                position: 'fixed',
                inset: 0,
                width: '100vw',
                height: '100dvh',
                zIndex: 9999,
                background: '#000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }
            : {
                flexShrink: 0,
                position: 'relative',
                zIndex: 40,
                width: '100%',
                background: '#000',
              }
        }
      >
        <div
          style={
            isMiniMode
              ? {
                  width: '100%',
                  height: '100%',
                  position: 'relative',
                  background: '#000',
                }
              : isCssLandscapeRotated
              ? {
                  width: '100dvh',
                  height: '100vw',
                  transform: 'rotate(90deg)',
                  transformOrigin: 'center center',
                  transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                  display: 'flex',
                  flexDirection: 'column',
                  background: '#000',
                  flexShrink: 0,
                }
              : isAnyFullscreen
              ? {
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  background: '#000',
                }
              : {
                  width: '100%',
                }
          }
        >
        <div
          onTouchStart={isMiniMode ? undefined : handleTouchStart}
          onTouchEnd={isMiniMode ? undefined : handleTouchEnd}
          style={
            isMiniMode
              ? { width: '100%', height: '100%', background: '#000' }
              : isAnyFullscreen
              ? undefined
              : {
                  width: '100%',
                  aspectRatio: '16 / 9',
                  maxHeight: '235px',
                  background: '#000',
                }
          }
          className={`relative mx-auto bg-black overflow-hidden select-none w-full ${
            isAnyFullscreen && !isMiniMode ? 'flex-1' : ''
          }`}
        >
          {video.youtubeId ? (
            <iframe
              key={video.id}
              src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&rel=0`}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <>
              <video
                key={`${video.id}:${activeVideoSrc}`}
                ref={videoRef}
                src={activeVideoSrc}
                poster={video.thumbnailUrl}
                preload="auto"
                playsInline
                webkit-playsinline="true"
                loop={isHealedWebmRef.current}
                autoPlay
                style={{ transform: 'scale(1)' }}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  const d = e.currentTarget.duration || video.durationSec || 18;
                  if (!isDraggingProgress) {
                    setCurrentTime(t);
                  }
                  setDuration(d);
                  const delta = t - prevMediaTimeRef.current;
                  prevMediaTimeRef.current = t;
                  if (delta > 0 && delta <= 2.5) {
                    playAccumSecRef.current += delta;
                    watchSecAccumRef.current += delta;
                    if (
                      playAccumSecRef.current >= 2.0 &&
                      viewCountedForIdRef.current !== video.id
                    ) {
                      viewCountedForIdRef.current = video.id;
                      onRecordView?.(video.id);
                    }
                    if (watchSecAccumRef.current >= 1.0) {
                      const wholeSec = Math.floor(watchSecAccumRef.current);
                      watchSecAccumRef.current -= wholeSec;
                      onWatchSecond?.(video.id, wholeSec);
                    }
                  }
                  const sec = Math.floor(t);
                  if (sec > 0 && sec % 3 === 0 && lastSavedSecRef.current !== sec) {
                    lastSavedSecRef.current = sec;
                    onSaveProgress(video.id, t, d);
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
                  const el = e.currentTarget;
                  if (!userMutedRef.current) {
                    el.removeAttribute('muted');
                    el.muted = false;
                    el.volume = 1.0;
                    setIsMuted(false);
                  }
                  setDuration(el.duration || video.durationSec || 18);
                  el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
                  if (startAtSec && startAtSec > 0 && el.currentTime < 1) {
                    el.currentTime = Math.min(startAtSec, Math.max(0, (el.duration || startAtSec) - 1));
                  }
                }}
                onCanPlay={(e) => {
                  if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
                  const el = e.currentTarget;
                  if (!userMutedRef.current) {
                    el.removeAttribute('muted');
                    el.muted = false;
                    el.volume = 1.0;
                  }
                }}
                onError={() => {
                  healVideoPlayback();
                }}
                onPlay={(e) => {
                  userPausedRef.current = false;
                  e.currentTarget.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
                  setIsPlaying(true);
                }}
                onPlaying={(e) => {
                  userPausedRef.current = false;
                  e.currentTarget.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
                  setIsPlaying(true);
                }}
                onPause={(e) => {
                  const el = e.currentTarget;
                  if (!userPausedRef.current && !el.ended) {
                    el.play().catch(() => {});
                    return;
                  }
                  setIsPlaying(false);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  if (autoplayNext && nextVideo && nextVideo.id !== video.id) {
                    setControlsVisible(false);
                    setUpNextState({ target: nextVideo, secondsLeft: 3 });
                  }
                }}
                className={`w-full h-full ${isMiniMode ? 'object-cover' : 'object-contain'}`}
              />

              {/* Mini-Player Overlay Controls (Expands seamlessly back to full Watch Page on tap) */}
              {isMiniMode && (
                <>
                  <div
                    onClick={() => onExpandFromMini?.()}
                    className="absolute inset-0 z-20 cursor-pointer"
                    aria-label="Expand Mini-Player"
                  />
                  <div className="absolute top-1 right-1 z-30 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const nextRate = playbackRate === 2 ? 1 : 2;
                        setPlaybackRate(nextRate);
                        if (videoRef.current) {
                          videoRef.current.playbackRate = nextRate;
                        }
                      }}
                      className={`h-6 px-1.5 rounded-full text-[9px] font-extrabold font-mono-tabular flex items-center justify-center transition-colors ${
                        playbackRate === 2
                          ? 'bg-[#00D2FF] text-[#0D1021]'
                          : 'bg-black/75 text-white hover:bg-[#00D2FF] hover:text-[#0D1021]'
                      }`}
                      aria-label="Toggle 2x speed in mini player"
                    >
                      {playbackRate === 2 ? '2x⚡' : '1x'}
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-[#00D2FF] hover:text-[#0D1021]"
                      aria-label={isPlaying ? 'Pause mini player' : 'Play mini player'}
                    >
                      {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        userPausedRef.current = true;
                        videoRef.current?.pause();
                        onCloseWatch();
                      }}
                      className="w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-500"
                      aria-label="Close mini player"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 z-20 pointer-events-none">
                    <div className="bg-gradient-to-t from-black/90 to-transparent px-1.5 pb-1 pt-2">
                      <p className="text-[9px] font-bold text-white truncate">{video.title}</p>
                    </div>
                    <div className="w-full h-[2px] bg-white/20">
                      <div className="pv-progress-flow h-full" style={{ width: `${progressRatio}%` }} />
                    </div>
                  </div>
                  {upNextState && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-0 z-40 bg-black/90 flex flex-col justify-between p-1.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[9px] font-extrabold text-[#00D2FF]">
                          Up Next in {Math.max(1, upNextState.secondsLeft)}s...
                        </p>
                        <p className="text-[10px] font-bold text-white truncate">{upNextState.target.title}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const target = upNextState.target;
                            setUpNextState(null);
                            onSelectVideo(target);
                          }}
                          className="flex-1 h-6 rounded-full pv-gradient-bg text-[9px] font-extrabold text-white"
                        >
                          Play Now ▶
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUpNextState(null);
                          }}
                          className="h-6 px-2 rounded-full bg-white/15 text-[9px] font-bold text-white"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Sleek YouTube-Style "Up Next in 3s..." Overlay Card on End */}
              {!isMiniMode && upNextState && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
                >
                  <div className="w-full max-w-sm rounded-2xl bg-[#151932]/95 border border-[#00D2FF]/50 shadow-2xl p-3.5 text-white space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#00D2FF]">
                        Up Next in {Math.max(1, upNextState.secondsLeft)}s...
                      </span>
                      <span className="text-[10px] font-mono-tabular text-slate-300">
                        Autoplay ON ⏯
                      </span>
                    </div>

                    <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full pv-progress-flow transition-all duration-700"
                        style={{ width: `${Math.min(100, ((4 - Math.max(1, upNextState.secondsLeft)) / 3) * 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-24 aspect-video rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                        <SmartImage
                          src={upNextState.target.thumbnailUrl}
                          alt={upNextState.target.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-white line-clamp-2 leading-snug">
                          {upNextState.target.title}
                        </p>
                        <p className="text-[11px] text-slate-300 truncate mt-0.5">
                          {upNextState.target.channelName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const target = upNextState.target;
                          setUpNextState(null);
                          onSelectVideo(target);
                        }}
                        className="flex-1 h-9 rounded-full pv-gradient-bg text-xs font-extrabold text-white flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/25"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Play Now ▶️</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpNextState(null)}
                        className="h-9 px-4 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-slate-200 flex items-center justify-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Subtle Background Audio indicator badge */}
              {!isMiniMode && bgAudioMode && (
                <div className="absolute top-12 right-3 z-20 px-2.5 py-1 rounded-full bg-black/70 border border-[#00D2FF]/50 text-[10px] font-bold text-[#00D2FF] flex items-center gap-1 pointer-events-none">
                  <Headphones className="w-3 h-3" />
                  <span>Background Audio 🎧</span>
                </div>
              )}

              {/* Live Captions (CC) Strip */}
              {!isMiniMode && captionsOn && (
                <div className="absolute bottom-11 left-1/2 -translate-x-1/2 z-20 max-w-[90%] px-3 py-1 rounded-lg bg-black/80 text-white text-xs font-medium text-center pointer-events-none">
                  {activeCaption}
                </div>
              )}

              {/* Press-and-Hold 2x Fast Forward Badge */}
              {!isMiniMode && isHold2x && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-black/80 border border-[#00D2FF] text-xs font-extrabold text-white shadow-[0_0_20px_rgba(0,210,255,0.65)] flex items-center gap-1.5 pointer-events-none animate-pulse">
                  <span>2x Fast Forward ⚡</span>
                </div>
              )}

              {/* Floating "Tap for Sound 🔊" Pill ONLY when browser autoplay forced mute */}
              {!isMiniMode && isMuted && !controlsVisible && (
                <button
                  type="button"
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    userMutedRef.current = false;
                    unmuteIfNeeded();
                    const el = videoRef.current;
                    if (el && el.paused) el.play().catch(() => {});
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    userMutedRef.current = false;
                    unmuteIfNeeded();
                  }}
                  className="absolute top-3 right-3 z-30 h-8 px-3 rounded-full bg-rose-500/90 border border-white/40 text-[11px] font-extrabold text-white shadow-lg flex items-center gap-1.5 animate-pulse"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Tap for Sound 🔊</span>
                </button>
              )}

              {/* Full-Frame Background Single-Tap & Hold-2x Surface */}
              {!isMiniMode && (
                <>
                  <div
                    onPointerDown={handleZonePointerDown}
                    onPointerMove={handleZonePointerMove}
                    onPointerUp={handleBackgroundPointerUp}
                    onPointerCancel={() => releaseHoldBoost()}
                    className="absolute inset-0 z-10 touch-manipulation cursor-pointer"
                  />

                  {/* Dedicated Left 40% Touch-Seek Zone */}
                  <div
                    onPointerDown={handleZonePointerDown}
                    onPointerMove={handleZonePointerMove}
                    onPointerUp={(e) => handleSeekZonePointerUp(e, 'left')}
                    onPointerCancel={() => releaseHoldBoost()}
                    aria-label={`Double tap left to rewind ${seekIntervalSec} seconds`}
                    className="absolute top-[44px] bottom-[44px] left-0 w-[40%] z-20 touch-manipulation select-none cursor-pointer"
                  />

                  {/* Dedicated Right 40% Touch-Seek Zone */}
                  <div
                    onPointerDown={handleZonePointerDown}
                    onPointerMove={handleZonePointerMove}
                    onPointerUp={(e) => handleSeekZonePointerUp(e, 'right')}
                    onPointerCancel={() => releaseHoldBoost()}
                    aria-label={`Double tap right to skip forward ${seekIntervalSec} seconds`}
                    className="absolute top-[44px] bottom-[44px] right-0 w-[40%] z-20 touch-manipulation select-none cursor-pointer"
                  />
                </>
              )}

              {/* Luminous Shining Ripple Effect */}
              {!isMiniMode && seekFeedback?.side === 'left' && (
                <div
                  key={`left-${seekFeedback.key}`}
                  className="pv-seek-shine absolute inset-y-0 left-0 w-1/2 rounded-r-[999px] bg-[radial-gradient(circle_at_35%_50%,rgba(0,210,255,0.48)_0%,rgba(139,92,246,0.28)_48%,rgba(255,255,255,0.08)_100%)] shadow-[0_0_40px_rgba(0,210,255,0.55)] flex items-center justify-center pointer-events-none z-25 overflow-hidden"
                >
                  <span className="pv-ripple-expand absolute w-24 h-24 rounded-full bg-white/35 border border-cyan-200/70" />
                  <span className="relative px-3.5 py-1.5 rounded-full bg-black/60 border border-[#00D2FF]/70 text-sm font-extrabold text-white shadow-[0_0_20px_rgba(0,210,255,0.75)]">
                    ✨ « {seekFeedback.amount}s
                  </span>
                </div>
              )}
              {!isMiniMode && seekFeedback?.side === 'right' && (
                <div
                  key={`right-${seekFeedback.key}`}
                  className="pv-seek-shine absolute inset-y-0 right-0 w-1/2 rounded-l-[999px] bg-[radial-gradient(circle_at_65%_50%,rgba(0,210,255,0.48)_0%,rgba(236,72,153,0.28)_48%,rgba(255,255,255,0.08)_100%)] shadow-[0_0_40px_rgba(0,210,255,0.55)] flex items-center justify-center pointer-events-none z-25 overflow-hidden"
                >
                  <span className="pv-ripple-expand absolute w-24 h-24 rounded-full bg-white/35 border border-cyan-200/70" />
                  <span className="relative px-3.5 py-1.5 rounded-full bg-black/60 border border-[#00D2FF]/70 text-sm font-extrabold text-white shadow-[0_0_20px_rgba(0,210,255,0.75)]">
                    {seekFeedback.amount}s » ✨
                  </span>
                </div>
              )}

              {/* Auto-Hide Controls Overlay (3s timeout) */}
              {!isMiniMode && controlsVisible && (
                <div className="absolute inset-0 z-30 bg-black/40 flex flex-col justify-between pointer-events-none transition-opacity duration-200">
                  {touchLocked ? (
                    <div className="flex-1 flex items-center justify-center">
                      <button
                        type="button"
                        onPointerUp={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTouchLocked(false);
                          resetHideTimer();
                        }}
                        className="pointer-events-auto px-4 py-2 rounded-full bg-black/80 border border-[#00D2FF]/40 text-xs font-bold text-white flex items-center gap-2"
                      >
                        <Unlock className="w-4 h-4 text-[#00D2FF]" />
                        <span>Screen Locked · Tap to Unlock</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Top Row: ⌄ Mini-Player, Autoplay, CC, ⚙️ Settings, ✕ Close */}
                      <div
                        className="h-[44px] px-2.5 flex items-center justify-between pointer-events-auto bg-gradient-to-b from-black/75 to-transparent"
                        onPointerUp={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isAnyFullscreen) {
                                exitFullscreenModes();
                              } else {
                                onCloseToMini(currentTime);
                              }
                            }}
                            className="w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/80"
                            aria-label={isAnyFullscreen ? 'Exit Fullscreen' : 'Minimize to Mini-Player'}
                          >
                            <ChevronDown className="w-5 h-5" />
                          </button>

                          {isAnyFullscreen && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                exitFullscreenModes();
                              }}
                              className="h-7 px-2.5 rounded-full bg-black/70 border border-[#00D2FF]/60 text-[10px] font-bold text-white flex items-center gap-1"
                            >
                              <Minimize2 className="w-3 h-3 text-[#00D2FF]" />
                              <span>Exit Fullscreen</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = !autoplayNext;
                              setAutoplayNext(next);
                              if (!next) setUpNextState(null);
                              onChangeAutoplay?.(next);
                              try {
                                localStorage.setItem('pv_autoplay', next ? '1' : '0');
                              } catch {
                                // ignore
                              }
                              showToast(next ? 'Autoplay: ON ⏯' : 'Autoplay: OFF');
                              resetHideTimer();
                            }}
                            className={`h-7 px-2.5 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 border transition-colors ${
                              autoplayNext
                                ? 'bg-[#00D2FF]/25 border-[#00D2FF] text-white'
                                : 'bg-black/55 border-white/20 text-slate-300'
                            }`}
                            aria-label="Toggle Autoplay Next Video"
                          >
                            <span
                              className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                                autoplayNext ? 'bg-[#00D2FF] justify-end' : 'bg-slate-600 justify-start'
                              }`}
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-[#0D1021]" />
                            </span>
                            <span>{autoplayNext ? 'Autoplay: ON ⏯' : 'Autoplay: OFF'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCaptionsOn((c) => !c);
                              resetHideTimer();
                            }}
                            className={`h-7 px-2 rounded-full text-[11px] font-extrabold border flex items-center gap-1 transition-colors ${
                              captionsOn
                                ? 'bg-[#00D2FF]/25 border-[#00D2FF] text-white'
                                : 'bg-black/55 border-white/20 text-slate-300'
                            }`}
                            aria-label="Toggle Captions"
                          >
                            <Captions className="w-3.5 h-3.5" />
                            <span>CC</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSettingsSheetOpen(true);
                              setControlsVisible(false);
                            }}
                            className="w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/80"
                            aria-label="Player Settings"
                          >
                            <Settings className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isAnyFullscreen) {
                                exitFullscreenModes();
                              } else {
                                userPausedRef.current = true;
                                videoRef.current?.pause();
                                onCloseWatch();
                              }
                            }}
                            className="w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-rose-500/80"
                            aria-label="Close Video Player"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Center Row: ↺10, ⏮, ⏸/▶, ⏭, ↻10 (Previous & Next right beside Play/Pause) */}
                      <div
                        className="flex items-center justify-center gap-3 sm:gap-5 pointer-events-auto"
                        onPointerUp={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerSideSeek('left');
                            resetHideTimer();
                          }}
                          className="relative w-10 h-10 rounded-full bg-black/55 border border-white/20 text-white flex items-center justify-center active:scale-95"
                          aria-label={`Rewind ${seekIntervalSec} seconds`}
                        >
                          <RotateCcw className="w-5 h-5" />
                          <span className="absolute text-[8px] font-extrabold font-mono-tabular mt-0.5">
                            {seekIntervalSec}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (prevVideo) {
                              setUpNextState(null);
                              onSelectVideo(prevVideo);
                            }
                          }}
                          disabled={!prevVideo}
                          className="w-10 h-10 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center disabled:opacity-40 active:scale-95 hover:border-[#00D2FF]"
                          aria-label="Previous video"
                        >
                          <SkipBack className="w-4 h-4 fill-white" />
                        </button>

                        <button
                          type="button"
                          onClick={togglePlay}
                          className="w-13 h-13 rounded-full bg-black/70 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white active:scale-95 transition-transform"
                          aria-label={isPlaying ? 'Pause' : 'Play'}
                        >
                          {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5 fill-white" />}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (nextVideo) {
                              setUpNextState(null);
                              onSelectVideo(nextVideo);
                            }
                          }}
                          disabled={!nextVideo}
                          className="w-10 h-10 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center disabled:opacity-40 active:scale-95 hover:border-[#00D2FF]"
                          aria-label="Next video"
                        >
                          <SkipForward className="w-4 h-4 fill-white" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerSideSeek('right');
                            resetHideTimer();
                          }}
                          className="relative w-10 h-10 rounded-full bg-black/55 border border-white/20 text-white flex items-center justify-center active:scale-95"
                          aria-label={`Forward ${seekIntervalSec} seconds`}
                        >
                          <RotateCw className="w-5 h-5" />
                          <span className="absolute text-[8px] font-extrabold font-mono-tabular mt-0.5">
                            {seekIntervalSec}
                          </span>
                        </button>
                      </div>

                      {/* Bottom Row: Timing, Sound 🔊, Straight Fullscreen ⛶, Rotate Landscape 🔄 */}
                      <div
                        className="h-[44px] px-3 pb-2 flex items-end justify-between pointer-events-auto bg-gradient-to-t from-black/75 to-transparent"
                        onClick={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] font-mono-tabular text-white/95 leading-none pb-1">
                          {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={cyclePlaybackSpeed}
                            title="Cycle Playback Speed (0.5x – 3x)"
                            aria-label="Cycle Playback Speed"
                            className={`h-7 px-2.5 rounded-full text-[11px] font-extrabold font-mono-tabular border flex items-center gap-1 transition-colors ${
                              playbackRate !== 1
                                ? 'pv-gradient-bg border-white/50 text-white shadow'
                                : 'bg-black/60 border-white/20 text-white hover:bg-black/80'
                            }`}
                          >
                            <span>{playbackRate}x ⚡</span>
                          </button>

                          <button
                            type="button"
                            onClick={toggleSound}
                            className={`h-7 px-2 rounded-full text-[10px] font-bold border flex items-center gap-1 transition-colors ${
                              isMuted
                                ? 'bg-rose-500/35 border-rose-400 text-rose-100'
                                : 'bg-[#00D2FF]/25 border-[#00D2FF] text-white'
                            }`}
                            aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                          >
                            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleStraightFullscreen}
                            title="Straight Fullscreen (0°)"
                            aria-label="Straight Fullscreen"
                            className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10px] font-bold border transition-colors ${
                              fullscreenMode === 'straight'
                                ? 'bg-[#00D2FF] text-[#0D1021] border-[#00D2FF]'
                                : 'bg-black/60 text-white border-white/20 hover:bg-black/80'
                            }`}
                          >
                            {fullscreenMode === 'straight' ? (
                              <Minimize2 className="w-3.5 h-3.5" />
                            ) : (
                              <Maximize2 className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleLandscapeFullscreen}
                            title="Rotate Landscape Fullscreen (90°)"
                            aria-label="Rotate Landscape Fullscreen"
                            className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10px] font-bold border transition-colors ${
                              fullscreenMode === 'landscape'
                                ? 'bg-gradient-to-r from-[#00D2FF] to-[#EC4899] text-white border-white/50'
                                : 'bg-black/60 text-white border-white/20 hover:bg-black/80'
                            }`}
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            {fullscreenMode === 'landscape' && <span>90°</span>}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* YouTube-Precision Finger-Draggable Timeline & Glowing Scrubber Thumb BELOW Video Screen */}
        {!isMiniMode && !video.youtubeId && (
          <div
            ref={progressTrackRef}
            role="slider"
            aria-label="Seek video progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration || 18)}
            aria-valuenow={Math.round(currentTime)}
            onPointerDown={(e) => {
              e.stopPropagation();
              unmuteIfNeeded();
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDraggingProgress(true);
              seekProgressFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!isDraggingProgress) return;
              seekProgressFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (!isDraggingProgress) return;
              seekProgressFromPointer(e.clientX, e.clientY);
              setIsDraggingProgress(false);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => setIsDraggingProgress(false)}
            style={{ touchAction: 'none' }}
            className="relative w-full h-[24px] flex items-center bg-[#0D1021] cursor-pointer touch-none select-none px-0"
          >
            {/* Track Line (3px -> 6px while dragging) */}
            <div
              style={{ height: isDraggingProgress ? '6px' : '3px' }}
              className="relative w-full bg-white/20 transition-[height] duration-150"
            >
              <div className="pv-progress-flow h-full" style={{ width: `${progressRatio}%` }} />

              {/* Floating Live Timestamp Tooltip While Scrubbing */}
              {isDraggingProgress && (
                <div
                  style={{ left: `${Math.min(92, Math.max(8, progressRatio))}%` }}
                  className="absolute -top-8 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/90 border border-[#00D2FF]/70 text-[10px] font-mono-tabular font-extrabold text-white pointer-events-none whitespace-nowrap shadow-xl z-50"
                >
                  {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
                </div>
              )}

              {/* Glowing Scrubber Arrow / Thumb (14px -> 20px when touched) */}
              <div
                style={{
                  left: `${progressRatio}%`,
                  width: isDraggingProgress ? '20px' : '14px',
                  height: isDraggingProgress ? '20px' : '14px',
                }}
                className={`pv-progress-flow absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full pointer-events-none transition-all duration-150 flex items-center justify-center shadow-[0_0_12px_rgba(0,210,255,0.95),0_0_18px_rgba(236,72,153,0.75)] ${
                  isDraggingProgress ? 'ring-2 ring-white' : 'ring-1 ring-white/70'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Scrollable Lower Container (Hidden while Fullscreen or Mini-Player; Title, Channel Row, Actions, Comments & Up Next) */}
      <div
        style={{ WebkitOverflowScrolling: 'touch' }}
        className={`flex-1 overflow-y-auto overscroll-y-contain w-full ${isMiniMode || isAnyFullscreen ? 'hidden' : ''}`}
      >
        <div className="max-w-5xl mx-auto px-3 pt-2.5 pb-10 space-y-4">
          {/* Hidden Pre-Roll Ad Slot */}
          <AdSlotContainer slotId="ad-slot-pre-roll" ownerAds={ownerAds} label="Pre-Roll Ad" />

          {/* Clickable Hashtags & Title */}
          <div>
            {video.hashtags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {video.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSearchHashtag(tag)}
                    className="text-xs font-semibold text-[#00D2FF] hover:underline"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            <h1 className="text-base sm:text-xl font-extrabold leading-snug text-slate-900 dark:text-white text-balance">
              {video.title}
            </h1>

            <button
              type="button"
              onClick={() => setDescOpen(true)}
              className="mt-1.5 w-full text-left text-xs text-slate-500 dark:text-slate-400 hover:text-[#00D2FF] transition-colors space-y-0.5"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span>@{video.channelHandle}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{formatCompactCount(video.views)} views</span>
                <span aria-hidden="true">·</span>
                <span>{video.publishedAt}</span>
                <span className="font-bold text-slate-900 dark:text-white ml-1">...more</span>
              </div>
              {video.description && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {video.description}
                </p>
              )}
            </button>
          </div>

          {/* Channel Row: Logo + Vibe ⚡ -> Vibing ✓ + Notification Bell */}
          <div className="flex items-center justify-between gap-2 py-1">
            <button
              type="button"
              onClick={() => onOpenChannel(video.channelId, video.channelHandle)}
              className="flex items-center gap-2.5 min-w-0 text-left group"
            >
              <SmartImage
                src={video.channelAvatar}
                alt={video.channelName}
                className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-[#00D2FF]/50"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold truncate text-slate-900 dark:text-white group-hover:text-[#00D2FF]">
                    {video.channelName}
                  </span>
                  {video.channelVerified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  @{video.channelHandle} · {formatCompactCount((channelFollowers ?? 250000) + (isVibing ? 1 : 0))} Vibers
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0 relative">
              {isVibing && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAlertMenuOpen((o) => !o)}
                    className="h-9 px-2.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-200 border border-cyan-500/25 text-xs font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-1 whitespace-nowrap"
                  >
                    {alertLevel === 'Off' ? (
                      <BellOff className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <Bell className="w-3.5 h-3.5 text-[#00D2FF]" />
                    )}
                    <span>{alertLabel}</span>
                  </button>
                  {alertMenuOpen && (
                    <div className="absolute right-0 top-11 z-40 w-44 rounded-xl bg-[#151932] border border-cyan-500/30 p-1.5 shadow-xl text-xs text-white">
                      {ALERT_LABELS.map(({ level, label }) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => {
                            onChangeAlert(video.channelId, level);
                            setAlertMenuOpen(false);
                            showToast(`Alerts: ${label}`);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg ${
                            alertLevel === level ? 'pv-gradient-bg font-bold' : 'hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('Vibe with this creator')) return;
                  onToggleVibe(video.channelId);
                }}
                className={`h-9 px-4 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                  isVibing
                    ? 'bg-[#1E293B] border border-[#00E5FF] text-[#00E5FF]'
                    : 'pv-vibe-dynamic text-white shadow-md shadow-pink-500/30'
                }`}
              >
                {isVibing ? 'Vibing ✓' : 'Vibe ⚡'}
              </button>
            </div>
          </div>

          {/* Horizontal Action Pills */}
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap flex-nowrap no-scrollbar py-1">
            <div className="inline-flex items-center rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-200 border border-cyan-500/20 shrink-0 overflow-hidden h-9">
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('like this video')) return;
                  onToggleLike(video.id);
                }}
                className={`h-full px-3 flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                  isLiked ? 'text-[#00D2FF] bg-[#00D2FF]/15' : 'text-slate-800 dark:text-slate-200 hover:bg-white/5'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                <span className="font-mono-tabular">{formatCompactCount(likeCount)}</span>
              </button>
              <span className="w-px h-5 bg-slate-400/25" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('dislike this video')) return;
                  onToggleDislike(video.id);
                }}
                className={`h-full px-3 flex items-center gap-1 text-xs font-semibold transition-colors ${
                  isDisliked ? 'text-rose-400 bg-rose-500/15' : 'text-slate-800 dark:text-slate-200 hover:bg-white/5'
                }`}
                aria-label="Dislike"
              >
                <ThumbsDown className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('send Fire 🔥')) return;
                onToggleFire(video.id);
              }}
              className={`h-9 px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                isFired
                  ? 'bg-orange-500/20 border-orange-500/50 text-orange-400'
                  : 'bg-[#151932] dark:bg-[#151932] bg-slate-200 border-cyan-500/20 text-slate-800 dark:text-slate-200'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span className="font-mono-tabular">{formatCompactCount(fireCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-9 px-3.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-200 border border-cyan-500/20 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>Share 📲</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('save videos to playlists')) return;
                setSaveOpen(true);
              }}
              className={`h-9 px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                isSaved
                  ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                  : 'bg-[#151932] dark:bg-[#151932] bg-slate-200 border-cyan-500/20 text-slate-800 dark:text-slate-200'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>{isSaved ? 'Saved 🔖' : 'Save 🔖'}</span>
            </button>

            {isVideoOwner && (
              <>
                <input
                  ref={thumbEditInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      onUpdateThumbnail(video.id, f);
                      showToast('Thumbnail updated 🖼️');
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => thumbEditInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/45 text-xs font-bold text-[#00D2FF] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Edit Thumbnail 🖼️</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setClipOpen(true)}
              className="h-9 px-3.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-200 border border-cyan-500/20 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Scissors className="w-4 h-4 text-[#00D2FF]" />
              <span>30s Clip ✂️</span>
            </button>

            <button
              type="button"
              disabled={downloadProgress !== null}
              onClick={async () => {
                if (isDownloaded) {
                  onRemoveDownload(video.id);
                  showToast('Removed from Offline Downloads');
                  return;
                }
                setDownloadProgress(5);
                await onDownloadVideo(video, (pct) => setDownloadProgress(pct));
                setDownloadProgress(null);
                showToast('Saved offline to You → Downloads 📥 ✓');
              }}
              className={`h-9 px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                isDownloaded || downloadProgress !== null
                  ? 'bg-[#00D2FF]/20 border-[#00D2FF]/50 text-[#00D2FF]'
                  : 'bg-[#151932] dark:bg-[#151932] bg-slate-200 border-cyan-500/20 text-slate-800 dark:text-slate-200'
              }`}
            >
              {downloadProgress !== null ? (
                <>
                  <Download className="w-4 h-4 animate-bounce text-[#00D2FF]" />
                  <span className="font-mono-tabular">Downloading... {downloadProgress}%</span>
                </>
              ) : isDownloaded ? (
                <>
                  <Check className="w-4 h-4 text-[#00D2FF]" />
                  <span>Downloaded ✓</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download ⬇️</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('report content')) return;
                setReportOpen(true);
              }}
              className="h-9 px-3.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-200 border border-cyan-500/20 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Flag className="w-4 h-4 text-rose-400" />
              <span>Report 🚩</span>
            </button>
          </div>

          {/* Hidden Owner Ad Slot (Watch Below) */}
          <AdSlotContainer slotId="ad-slot-watch-below" ownerAds={ownerAds} />

          {/* Compact Comments Preview Card */}
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="w-full text-left rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-3.5 hover:border-[#00D2FF]/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#00D2FF]" />
                <span>Comments</span>
                <span className="font-mono-tabular text-slate-400">({comments.length})</span>
              </span>
              <span className="text-[11px] font-semibold text-[#00D2FF]">Tap to comment</span>
            </div>

            {sortedComments[0] ? (
              <div className="flex items-center gap-2.5">
                <SmartImage
                  src={sortedComments[0].authorAvatar}
                  alt={sortedComments[0].authorName}
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
                <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1">{sortedComments[0].text}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Be the first to share your vibe on this video...</p>
            )}
          </button>

          {/* Dynamically Ranked Up Next / Related Feed */}
          <section className="pt-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Up Next · Related Videos</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {recommended.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3 text-left rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-2 hover:border-[#00D2FF]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectVideo(item)}
                    className="relative w-40 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#0D1021]"
                  >
                    <SmartImage src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono-tabular text-white">
                      {item.durationLabel}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 py-0.5">
                    <button type="button" onClick={() => onSelectVideo(item)} className="text-left">
                      <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {item.title}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChannel(item.channelId, item.channelHandle)}
                      className="text-[11px] text-slate-400 hover:text-[#00D2FF] mt-1 flex items-center gap-1"
                    >
                      <span className="truncate">{item.channelName}</span>
                      {item.channelVerified && <BadgeCheck className="w-3 h-3 text-[#00D2FF] shrink-0" />}
                    </button>
                    <p className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                      {formatCompactCount(item.views)} views · {item.publishedAt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Player Settings ⚙️ Bottom Sheet */}
      {settingsSheetOpen && (
        <div
          className="fixed inset-0 z-[10050] flex items-end justify-center bg-black/75 backdrop-blur-sm"
          onClick={() => setSettingsSheetOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 p-5 text-white space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#00D2FF]" />
                <span>Player Settings ⚙️</span>
              </h3>
              <button type="button" onClick={() => setSettingsSheetOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Double-Tap Seek Interval Selector (5s, 10s, 15s, 20s, 30s, 60s) */}
            <div>
              <p className="text-xs font-bold text-slate-300 mb-2">Double-Tap Seek Interval (Left / Right)</p>
              <div className="grid grid-cols-6 gap-1.5">
                {SEEK_INTERVAL_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      onChangeSeekInterval(sec);
                      showToast(`Double-tap seek set to ${sec}s`);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold ${
                      seekIntervalSec === sec
                        ? 'pv-gradient-bg text-white'
                        : 'bg-[#0D1021] text-slate-300 border border-white/10'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Quality */}
            <div>
              <p className="text-xs font-bold text-slate-300 mb-2">Video Quality</p>
              <div className="grid grid-cols-4 gap-2">
                {(['Auto', '1080p', '720p', '360p'] as QualityLevel[]).map((qOpt) => (
                  <button
                    key={qOpt}
                    type="button"
                    onClick={() => {
                      setQuality(qOpt);
                      showToast(`Quality: ${qOpt}`);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold ${
                      quality === qOpt ? 'pv-gradient-bg text-white' : 'bg-[#0D1021] text-slate-300 border border-white/10'
                    }`}
                  >
                    {qOpt}
                  </button>
                ))}
              </div>
            </div>

            {/* Playback Speed */}
            <div>
              <p className="text-xs font-bold text-slate-300 mb-2">Playback Speed ⚡</p>
              <div className="grid grid-cols-6 gap-1.5">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      setPlaybackRate(spd);
                      if (videoRef.current) {
                        videoRef.current.playbackRate = spd;
                      }
                      showToast(`Speed: ${spd}x ⚡`);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold ${
                      playbackRate === spd ? 'pv-gradient-bg text-white' : 'bg-[#0D1021] text-slate-300 border border-white/10'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles: Captions (CC), Lock Screen 🔒, Background Audio 🎧 */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setCaptionsOn((c) => !c);
                  showToast(!captionsOn ? 'Captions (CC) ON' : 'Captions (CC) OFF');
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
              >
                <span className="flex items-center gap-2.5">
                  <Captions className="w-4 h-4 text-[#00D2FF]" />
                  <span>Captions (CC)</span>
                </span>
                <span className={captionsOn ? 'text-[#00D2FF]' : 'text-slate-400'}>{captionsOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTouchLocked(true);
                  setSettingsSheetOpen(false);
                  showToast('Screen Locked 🔒');
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
              >
                <span className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-purple-400" />
                  <span>Lock Screen 🔒</span>
                </span>
                <span className="text-slate-400">Tap to Lock</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBgAudioMode((b) => !b);
                  showToast(!bgAudioMode ? 'Background Audio 🎧 Enabled' : 'Background Audio OFF');
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#0D1021] border border-white/10 flex items-center justify-between text-xs font-bold"
              >
                <span className="flex items-center gap-2.5">
                  <Headphones className="w-4 h-4 text-pink-400" />
                  <span>Background Audio 🎧</span>
                </span>
                <span className={bgAudioMode ? 'text-[#00D2FF]' : 'text-slate-400'}>
                  {bgAudioMode ? 'ACTIVE' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Video Description Sheet */}
      {descOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={() => setDescOpen(false)}>
          <div
            className="w-full max-w-2xl max-h-[84vh] rounded-t-3xl bg-[#151932] border-t border-cyan-500/30 text-white p-5 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-extrabold">Description</h3>
              <button
                type="button"
                onClick={() => setDescOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto pt-4 space-y-4 text-sm">
              <p className="font-extrabold text-base text-white leading-snug text-balance">{video.title}</p>

              {/* Quick Channel Card */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0D1021] border border-cyan-500/20 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setDescOpen(false);
                    onOpenChannel(video.channelId, video.channelHandle);
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left group"
                >
                  <SmartImage
                    src={video.channelAvatar}
                    alt={video.channelName}
                    className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-[#00D2FF]/50"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-white truncate group-hover:text-[#00D2FF]">
                        {video.channelName}
                      </span>
                      {video.channelVerified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono-tabular truncate">
                      @{video.channelHandle} · {formatCompactCount((channelFollowers ?? 250000) + (isVibing ? 1 : 0))} Vibers
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireSignIn('Vibe with this creator')) return;
                    onToggleVibe(video.channelId);
                  }}
                  className={`h-8 px-3.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 ${
                    isVibing
                      ? 'bg-[#1E293B] border border-[#00E5FF] text-[#00E5FF]'
                      : 'pv-vibe-dynamic text-white'
                  }`}
                >
                  {isVibing ? 'Vibing ✓' : 'Vibe ⚡'}
                </button>
              </div>

              {/* Exact Stats Row */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#0D1021] p-3 text-center">
                <div>
                  <p className="text-sm font-extrabold font-mono-tabular text-white">
                    {likeCount.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-400">Exact Likes</p>
                </div>
                <div>
                  <p className="text-sm font-extrabold font-mono-tabular text-[#00D2FF]">
                    {video.views.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-400">Exact Views</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{video.publishedAt}</p>
                  <p className="text-[11px] text-slate-400">Published</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
                  {video.isAIGenerated ? 'Made with AI 🤖' : 'Real Video 🎥'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">{video.category}</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">{video.language}</span>
              </div>

              <div className="rounded-2xl bg-[#0D1021] border border-white/10 p-3.5 whitespace-pre-wrap leading-relaxed text-slate-200 text-xs sm:text-sm">
                {video.description || 'No description added yet.'}
              </div>

              {video.hashtags.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-slate-400 mb-1.5">Hashtags</p>
                  <div className="flex flex-wrap gap-2">
                    {video.hashtags.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          setDescOpen(false);
                          onSearchHashtag(h);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#00D2FF]/10 border border-[#00D2FF]/30 text-xs font-semibold text-[#00D2FF] hover:bg-[#00D2FF]/20"
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full Interactive Comments & Replies Drawer */}
      <CommentsDrawer
        open={commentsOpen}
        video={video}
        comments={comments}
        user={user}
        onRequireSignIn={onRequireSignIn}
        onAddComment={onAddComment}
        onLikeComment={onLikeComment}
        onReplyComment={onReplyComment}
        onToggleHeartComment={onToggleHeartComment}
        onTogglePinComment={onTogglePinComment}
        onClose={() => setCommentsOpen(false)}
      />

      {/* Share Sheet (Copy Link 🔗, WhatsApp 🟢, Universal QR + Barcode) */}
      <ShareSheetModal
        open={shareOpen}
        heading="Share Video 📲"
        title={video.title}
        shareUrl={`${window.location.origin}/?v=${video.id}`}
        shareText={`Watch "${video.title}" on PlayVibe:`}
          channelTarget={{
            name: video.channelName,
            handle: video.channelHandle,
            avatar: video.channelAvatar,
            verified: video.channelVerified,
            followers: (channelFollowers ?? 250000) + (isVibing ? 1 : 0),
          }}
        onOpenQRCard={onOpenChannelQR}
        onClose={() => setShareOpen(false)}
        onToast={showToast}
      />

      {/* 30s Status Clip Modal */}
      {clipOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={() => setClipOpen(false)}>
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/30 p-5 text-white space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">30s Status Clip Cutter ✂️</h3>
              <button type="button" onClick={() => setClipOpen(false)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Select a start point to prepare a crisp 30-second vertical status clip from "{video.title}".
            </p>
            <div>
              <div className="flex justify-between text-xs font-mono-tabular mb-1">
                <span>Start: {formatTimeSec(clipStart)}</span>
                <span>End: {formatTimeSec(Math.min(duration, clipStart + 30))}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, Math.floor(duration - 5))}
                value={clipStart}
                onChange={(e) => setClipStart(Number(e.target.value))}
                className="w-full accent-[#00D2FF]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setClipOpen(false);
                showToast(`30s Status Clip (${formatTimeSec(clipStart)}–${formatTimeSec(Math.min(duration, clipStart + 30))}) ready!`);
              }}
              className="w-full h-11 rounded-xl pv-gradient-bg font-bold text-sm text-white"
            >
              Export 30s Status Clip
            </button>
          </div>
        </div>
      )}

      {/* Save Video To... Playlist & Watch Later Modal */}
      <SavePlaylistModal
        open={saveOpen}
        video={video}
        playlists={playlists}
        isLiked={isLiked}
        onToggleLike={onToggleLike}
        onToggleSaveToPlaylist={onToggleSaveToPlaylist}
        onCreatePlaylist={onCreatePlaylist}
        onClose={() => setSaveOpen(false)}
        onToast={showToast}
      />

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={() => setReportOpen(false)}>
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/30 p-5 text-white space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Report Video 🚩</h3>
              <button type="button" onClick={() => setReportOpen(false)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              PlayVibe enforces strict safety guidelines under Sole Owner moderation. Select a violation category:
            </p>
            <div className="space-y-1.5">
              {[
                'Adult or explicit content',
                'Violence, self-harm, or dangerous weapons',
                'Arson, fire hazards, or illegal activity',
                'Copyright infringement / DMCA',
                'Spam or misleading content',
              ].map((r) => (
                <label key={r} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0D1021] border border-white/10 text-xs cursor-pointer">
                  <input
                    type="radio"
                    name="reportReason"
                    checked={reportReason === r}
                    onChange={() => setReportReason(r)}
                    className="accent-rose-500"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onReportVideo(video.id, reportReason);
                setReportOpen(false);
                showToast('Report submitted to PlayVibe Safety Team 🚩');
              }}
              className="w-full h-11 rounded-xl bg-rose-500 font-bold text-sm text-white"
            >
              Submit Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
