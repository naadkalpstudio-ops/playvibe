import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart2,
  Bookmark,
  Captions,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Crown,
  Disc3,
  Download,
  Flag,
  Flame,
  Gauge,
  Globe,
  Headphones,
  Heart,
  ImagePlus,
  Lock,
  Maximize2,
  MessageCircle,
  Mic,
  Minimize2,
  MoreVertical,
  Music2,
  Pause,
  Pencil,
  PictureInPicture2,
  Play,
  Radio,
  Repeat,
  Repeat2,
  RotateCw,
  Scan,
  Scissors,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  ThumbsDown,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_TR,
  getBaseFeedLanguage,
  isSameLanguageSelection,
  TranslationMap,
} from '../data/i18n';
import {
  AlertLevel,
  CaptionLanguage,
  CaptionSize,
  CaptionStyle,
  CommentItem,
  OwnerAdSettings,
  PlaylistItem,
  QualityLevel,
  ReactionsState,
  SeekIntervalSec,
  SleepTimerSelection,
  UserSession,
  VideoAudioTrack,
  VideoItem,
} from '../types';
import {
  applyAudioEqualizer,
  applyAudioGainPercent,
  BoostLevel,
  EQ_BANDS,
  EQ_PRESETS,
  EqPresetId,
  loadBoostLevel,
  loadBoostPercent,
  loadEqPreset,
  resumeAudioBoostContext,
  saveBoostLevel,
  saveBoostPercent,
  saveEqPreset,
} from '../utils/audioBooster';
import {
  formatCompactCount,
  formatExactUploadDateTime,
  formatRelativeTime,
  formatTimeSec,
  getAudioTrackSlug,
  MONETIZATION_TARGETS,
  safeArray,
} from '../utils/db';
import {
  getOfflineBufferedVideoBlobUrl,
  hasOfflineVideoBuffer,
  isNetworkSlowOrOffline,
  OFFLINE_BUFFER_TARGET_SECONDS,
  preloadLongVideoOfflineBuffer,
} from '../utils/offlineBuffer';
import {
  APP_CAPTION_LANG_OPTIONS,
  getCaptionLangLabel,
  getCaptionLangTag,
  mapTrackLabelToCaptionLang,
  normalizeCaptionLang,
  resolveLiveCaptionLines,
} from '../utils/captions';
import { createInMemoryWebmVideo, getNextBackupMp4, resolveHealthyStreamUrl } from '../utils/videoHealing';
import { AdSlotContainer } from './AdSlotContainer';
import { CommentsDrawer } from './CommentsDrawer';
import { DurationPill } from './DurationPill';
import { SavePlaylistModal } from './SavePlaylistModal';
import { ShareSheetModal, triggerNativeShare } from './ShareSheetModal';
import { SmartImage } from './SmartImage';
import { VibeButtonWithSheet } from './VibeButtonWithSheet';
import { VideoActionSheet } from './VideoActionSheet';
import { VipMembershipModal } from './VipMembershipModal';

interface WatchViewProps {
  video: VideoItem;
  startAtSec?: number;
  initialPaused?: boolean;
  initialCommentsOpen?: boolean;
  isMiniMode?: boolean;
  bottomNavHidden?: boolean;
  onExpandFromMini?: (resumeSec?: number) => void;
  allVideos: VideoItem[];
  allVibes?: VideoItem[];
  user: UserSession | null;
  reactions: ReactionsState;
  comments: CommentItem[];
  playlists: PlaylistItem[];
  ownerAds: OwnerAdSettings;
  seekIntervalSec: SeekIntervalSec;
  defaultQuality?: QualityLevel;
  defaultAutoplay?: boolean;
  preferredLanguage?: string;
  tr?: TranslationMap;
  onChangeQuality?: (quality: QualityLevel) => void;
  onCloseToMini: (currentTimeSec: number) => void;
  onCloseWatch: () => void;
  onSelectVideo: (v: VideoItem, keepMini?: boolean) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onRequireSignIn: (reason: string) => boolean;
  onToggleLike: (videoId: string) => void;
  onToggleDislike: (videoId: string) => void;
  onToggleFire: (videoId: string) => void;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onAddComment: (videoId: string, text: string, isSuperVibe?: boolean) => void;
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
  onEditVideo?: (video: VideoItem) => void;
  onRemixVideo?: (prefillAudio: string, duetWithChannel: string, duetVideoUrl?: string) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  channelFollowers?: number;
  backgroundAudioPlay?: boolean;
  dataSaver?: boolean;
  onToggleDataSaver?: (enabled: boolean) => void;
  isViewerTopViber?: boolean;
  externalPauseTick?: number;
  ambientMode?: boolean;
  onToggleAmbientMode?: (val: boolean) => void;
  onToggleAutoplay?: (val: boolean) => void;
  sleepTimerMinutes?: SleepTimerSelection;
  sleepTimerRemainingSec?: number | null;
  onSelectSleepTimer?: (mins: SleepTimerSelection) => void;
  audioOnlyTriggerTick?: number;
  onRecordView?: (videoId: string) => void;
  onWatchSecond?: (videoId: string, deltaSec: number) => void;
  captionSize?: CaptionSize;
  captionStyle?: CaptionStyle;
  captionLang?: CaptionLanguage;
  onChangeCaptionLang?: (lang: CaptionLanguage) => void;
  accessibilityControls?: boolean;
  creatorUpiId?: string;
  votedVideoPollOptionId?: string;
  liveVideoPollVotes?: Record<string, number>;
  onVoteVideoPoll?: (videoId: string, optionId: string) => void;
  onSendVibeBoost?: (payload: {
    video: VideoItem;
    amount: number;
    tierId: 'spark' | 'super' | 'mega' | 'legend';
    tierName: string;
    message: string;
    paymentMethod: 'UPI' | 'Card' | 'Wallet';
  }) => void;
  playQueueIds?: string[];
  queueShuffle?: boolean;
  queueLoop?: boolean;
  onConsumeQueueItem?: (videoId: string) => void;
  onToggleQueueShuffle?: () => void;
  onToggleQueueLoop?: () => void;
  onToggleVipChannel?: (channelId: string, channelName?: string) => void;
  onPlayNextInQueue?: (video: VideoItem) => void;
  onToggleWatchLater?: (video: VideoItem) => void;
  onToggleDownload?: (videoId: string) => void;
  onHideVideo?: (videoId: string) => void;
  onDontRecommendChannel?: (video: VideoItem) => void;
  onOpenPlaylistPicker?: (videoId: string) => void;
}

const WATCH_LANGUAGE_TRACK_OPTIONS: {
  label: string;
  short: string;
  tag: string;
  slug: string;
  keys: string[];
}[] = [
  { label: 'ଓଡ଼ିଆ (Odia)', short: 'Odia', tag: 'ଓଡ଼ିଆ', slug: 'odia', keys: ['odia', 'ଓଡ଼ିଆ', 'or'] },
  { label: 'हिन्दी (Hindi)', short: 'Hindi', tag: 'हिन्दी', slug: 'hindi', keys: ['hindi', 'हिन्दी', 'hi'] },
  { label: 'English', short: 'English', tag: 'EN', slug: 'english', keys: ['english', 'en'] },
  { label: 'ಕನ್ನಡ (Kannada)', short: 'Kannada', tag: 'ಕನ್ನಡ', slug: 'kannada', keys: ['kannada', 'ಕನ್ನಡ', 'kn'] },
  { label: 'తెలుగు (Telugu)', short: 'Telugu', tag: 'తెలుగు', slug: 'telugu', keys: ['telugu', 'తెలుగు', 'te'] },
  { label: 'தமிழ் (Tamil)', short: 'Tamil', tag: 'தமிழ்', slug: 'tamil', keys: ['tamil', 'தமிழ்', 'ta'] },
  { label: 'বাংলা (Bengali)', short: 'Bengali', tag: 'বাংলা', slug: 'bengali', keys: ['bengali', 'বাংলা', 'bn'] },
  { label: 'मराठी (Marathi)', short: 'Marathi', tag: 'मराठी', slug: 'marathi', keys: ['marathi', 'मराठी', 'mr'] },
  { label: 'ସମ୍ବଲପୁରୀ (Sambalpuri)', short: 'Sambalpuri', tag: 'ସମ୍ବଲପୁରୀ', slug: 'sambalpuri', keys: ['sambalpuri', 'ସମ୍ବଲପୁରୀ'] },
];

function getShortLanguageName(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return 'Original';
  const low = clean.toLowerCase();
  const matched = WATCH_LANGUAGE_TRACK_OPTIONS.find(
    (opt) =>
      opt.label === clean ||
      opt.slug === getAudioTrackSlug(clean) ||
      opt.keys.some((k) => low.includes(k))
  );
  if (matched) return matched.short;
  return clean.replace(/\s*\([^)]*\)\s*/g, '').trim() || clean;
}

function findMatchingStudioTrack(
  tracks: VideoAudioTrack[] | undefined,
  preferredLang: string
): VideoAudioTrack | null {
  if (!Array.isArray(tracks) || !preferredLang || preferredLang === 'All') return null;
  const prefBase = getBaseFeedLanguage(preferredLang).toLowerCase();
  const prefSlug = getAudioTrackSlug(preferredLang);
  return (
    tracks.find((t) => {
      if (!t || !t.language || !t.audioUrl) return false;
      return (
        t.language === preferredLang ||
        getBaseFeedLanguage(t.language).toLowerCase() === prefBase ||
        getAudioTrackSlug(t.language) === prefSlug
      );
    }) || null
  );
}

type VibeBoostTierId = 'spark' | 'super' | 'mega' | 'legend';
type BoostPaymentMethod = 'UPI' | 'Card' | 'Wallet';

const VIBE_BOOST_TIERS: {
  id: VibeBoostTierId;
  amount: number;
  name: string;
  cardClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'spark',
    amount: 19,
    name: 'Mini Spark',
    cardClass:
      'bg-gradient-to-br from-cyan-500 via-sky-500 to-teal-400 border-cyan-300 text-white shadow-lg shadow-cyan-500/25',
    badgeClass: 'bg-cyan-500/20 border-cyan-400 text-cyan-200',
  },
  {
    id: 'super',
    amount: 49,
    name: 'Super Vibe',
    cardClass:
      'bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-500 border-violet-300 text-white shadow-lg shadow-violet-500/25',
    badgeClass: 'bg-violet-500/25 border-violet-400 text-violet-200',
  },
  {
    id: 'mega',
    amount: 99,
    name: 'Mega Boost',
    cardClass:
      'bg-gradient-to-br from-rose-500 via-pink-500 to-amber-400 border-amber-200 text-white shadow-lg shadow-rose-500/25',
    badgeClass: 'bg-rose-500/25 border-amber-300 text-amber-200',
  },
  {
    id: 'legend',
    amount: 199,
    name: 'Royal Legend',
    cardClass:
      'pv-prism-card border-amber-200 text-white shadow-lg shadow-purple-500/35',
    badgeClass: 'pv-prism-badge border-amber-200 text-white',
  },
];

const SPEED_OPTIONS: { value: number; label: string }[] = [
  { value: 0.25, label: '0.25x' },
  { value: 0.5, label: '0.5x' },
  { value: 0.75, label: '0.75x' },
  { value: 1, label: 'Normal' },
  { value: 1.25, label: '1.25x' },
  { value: 1.5, label: '1.5x' },
  { value: 1.75, label: '1.75x' },
  { value: 2, label: '2x' },
];

const SLEEP_TIMER_OPTIONS: { mins: SleepTimerSelection; label: string }[] = [
  { mins: null, label: 'Off' },
  { mins: 15, label: '15 min' },
  { mins: 30, label: '30 min' },
  { mins: 45, label: '45 min' },
  { mins: 60, label: '60 min' },
  { mins: 'end', label: 'End of video' },
];

const PLAYER_QUALITY_OPTIONS: {
  value: QualityLevel;
  label: string;
  badge?: string;
  subtitle?: string;
  summary: string;
}[] = [
  {
    value: 'Auto',
    label: 'Auto (Recommended)',
    subtitle: 'Adjusts to give you the best experience for your conditions',
    summary: 'Auto (1080p HD)',
  },
  { value: '2160p', label: '2160p', badge: '4K', subtitle: 'Ultra HD', summary: '2160p 4K' },
  { value: '1440p', label: '1440p', badge: '2K', subtitle: 'QHD', summary: '1440p 2K' },
  { value: '1080p', label: '1080p', badge: 'Full HD', summary: '1080p Full HD' },
  { value: '720p', label: '720p', badge: 'HD', summary: '720p HD' },
  { value: '480p', label: '480p', subtitle: 'Standard', summary: '480p' },
  { value: '360p', label: '360p', summary: '360p' },
  { value: '240p', label: '240p', summary: '240p' },
  { value: '144p', label: '144p', subtitle: 'Data Saver', summary: '144p (Data Saver)' },
];

function parseTimestampToSeconds(ts: string): number {
  const parts = ts.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function extractChaptersFromVideo(video: VideoItem): { time: number; title: string }[] {
  const byTime = new Map<number, string>();
  if (Array.isArray(video.chapters)) {
    video.chapters.forEach((ch) => {
      if (ch && typeof ch.time === 'number' && typeof ch.title === 'string' && ch.title.trim()) {
        byTime.set(Math.max(0, Math.floor(ch.time)), ch.title.trim());
      }
    });
  }
  const lines = (video.description || '').split('\n');
  lines.forEach((line) => {
    const m = line.trim().match(/^((?:\d{1,2}:)?\d{1,2}:\d{2})\s+[-–—•]?\s*(.+)$/);
    if (m) {
      const sec = parseTimestampToSeconds(m[1]);
      const title = m[2].trim();
      if (title && !byTime.has(sec)) {
        byTime.set(sec, title);
      }
    }
  });
  return Array.from(byTime.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([time, title]) => ({ time, title }));
}

export const WatchView: React.FC<WatchViewProps> = ({
  video,
  startAtSec = 0,
  initialPaused = false,
  initialCommentsOpen = false,
  isMiniMode = false,
  bottomNavHidden = false,
  onExpandFromMini,
  allVideos,
  allVibes = [],
  user,
  reactions,
  comments,
  playlists,
  ownerAds,
  seekIntervalSec,
  defaultQuality = 'Auto',
  defaultAutoplay = true,
  preferredLanguage = 'English',
  tr = DEFAULT_TR,
  onChangeQuality,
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
  onEditVideo,
  onRemixVideo,
  onFullscreenChange,
  channelFollowers,
  backgroundAudioPlay = false,
  dataSaver = false,
  onToggleDataSaver,
  isViewerTopViber = false,
  externalPauseTick = 0,
  ambientMode = true,
  onToggleAmbientMode,
  onToggleAutoplay,
  sleepTimerMinutes = null,
  sleepTimerRemainingSec = null,
  onSelectSleepTimer,
  audioOnlyTriggerTick = 0,
  onRecordView,
  onWatchSecond,
  captionSize = 'Normal',
  captionStyle = 'White on Black',
  captionLang = 'Off',
  onChangeCaptionLang,
  accessibilityControls = false,
  creatorUpiId,
  votedVideoPollOptionId,
  liveVideoPollVotes,
  onVoteVideoPoll,
  onSendVibeBoost,
  playQueueIds = [],
  queueShuffle = false,
  queueLoop = false,
  onConsumeQueueItem,
  onToggleQueueShuffle,
  onToggleQueueLoop,
  onToggleVipChannel,
  onPlayNextInQueue,
  onToggleWatchLater,
  onToggleDownload,
  onHideVideo,
  onDontRecommendChannel,
  onOpenPlaylistPicker,
}) => {
  const playerWrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dubAudioRef = useRef<HTMLAudioElement>(null);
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
  const pointerDownPosRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const didVerticalDragRef = useRef(false);
  const mouseDragCleanupRef = useRef<(() => void) | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [miniOffset, setMiniOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMiniDragging, setIsMiniDragging] = useState(false);
  const [miniControlsVisible, setMiniControlsVisible] = useState(true);
  const miniHideTimerRef = useRef<number | null>(null);
  const clearMiniHideTimer = () => {
    if (miniHideTimerRef.current !== null) {
      window.clearTimeout(miniHideTimerRef.current);
      miniHideTimerRef.current = null;
    }
  };
  const resetMiniHideTimer = () => {
    clearMiniHideTimer();
    setMiniControlsVisible(true);
    miniHideTimerRef.current = window.setTimeout(() => {
      setMiniControlsVisible(false);
      miniHideTimerRef.current = null;
    }, 2500);
  };
  const miniDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    baseX: number;
    baseY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, startTime: 0, baseX: 0, baseY: 0, moved: false });
  const suppressMiniTapRef = useRef(false);
  const isMiniModeRef = useRef(isMiniMode);
  isMiniModeRef.current = isMiniMode;
  const onExpandFromMiniRef = useRef(onExpandFromMini);
  onExpandFromMiniRef.current = onExpandFromMini;

  useEffect(() => {
    setDragOffsetY(0);
    setMiniOffset({ x: 0, y: 0 });
    didVerticalDragRef.current = false;
    mouseDragCleanupRef.current?.();
    mouseDragCleanupRef.current = null;
    if (isMiniMode) {
      resetMiniHideTimer();
    } else {
      clearMiniHideTimer();
      setMiniControlsVisible(true);
    }
    return () => {
      clearMiniHideTimer();
    };
  }, [isMiniMode, video.id]);

  useEffect(() => {
    return () => {
      mouseDragCleanupRef.current?.();
      mouseDragCleanupRef.current = null;
    };
  }, []);
  const lastSavedSecRef = useRef<number>(-1);
  const singleTapTimerRef = useRef<number | null>(null);
  const viewCountedForIdRef = useRef<string | null>(null);
  const playAccumSecRef = useRef<number>(0);
  const watchSecAccumRef = useRef<number>(0);
  const prevMediaTimeRef = useRef<number>(0);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [settingsSheetView, setSettingsSheetView] = useState<'main' | 'quality' | 'speed' | 'captions' | 'sleep' | null>(null);
  const [localSleepTimerMin, setLocalSleepTimerMin] = useState<SleepTimerSelection>(sleepTimerMinutes);
  const [ambientRgb, setAmbientRgb] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(startAtSec || 0);
  const [duration, setDuration] = useState(video.durationSec || 18);
  const [quality, setQuality] = useState<QualityLevel>(defaultQuality);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    setLocalSleepTimerMin(sleepTimerMinutes);
  }, [sleepTimerMinutes]);

  useEffect(() => {
    setQuality(defaultQuality);
  }, [defaultQuality]);
  const [isHold2x, setIsHold2x] = useState(false);
  const [localCaptionLang, setLocalCaptionLang] = useState<CaptionLanguage>(() =>
    normalizeCaptionLang(captionLang)
  );
  const [captionsOn, setCaptionsOn] = useState(() => normalizeCaptionLang(captionLang) !== 'Off');
  const [captionLangQuery, setCaptionLangQuery] = useState('');
  const [autoplayNext, setAutoplayNext] = useState<boolean>(defaultAutoplay);

  useEffect(() => {
    const normalized = normalizeCaptionLang(captionLang);
    setLocalCaptionLang(normalized);
    if (normalized !== 'Off') {
      setCaptionsOn(true);
    }
  }, [captionLang]);

  useEffect(() => {
    setAutoplayNext(defaultAutoplay);
    if (!defaultAutoplay) setUpNextState(null);
  }, [defaultAutoplay]);
  const [touchLocked, setTouchLocked] = useState(false);
  const [bgAudioMode, setBgAudioMode] = useState<boolean>(backgroundAudioPlay);
  const [loopVideo, setLoopVideo] = useState<boolean>(false);
  const [isSystemPiP, setIsSystemPiP] = useState<boolean>(false);
  const [playerMode, setPlayerMode] = useState<'video' | 'audio'>('video');

  useEffect(() => {
    setBgAudioMode(backgroundAudioPlay);
  }, [backgroundAudioPlay]);

  useEffect(() => {
    if (!externalPauseTick) return;
    userPausedRef.current = true;
    const el = videoRef.current;
    if (el && !el.paused) {
      el.pause();
    }
    if (dubAudioRef.current && !dubAudioRef.current.paused) {
      dubAudioRef.current.pause();
    }
    setIsPlaying(false);
    showToast('Sleep Timer finished — playback paused 😴');
  }, [externalPauseTick]);

  const requestSystemPiP = async (silent = false): Promise<boolean> => {
    if (video.youtubeId) {
      if (!silent) showToast('Picture-in-Picture works on native PlayVibe streams');
      return false;
    }
    const el = videoRef.current;
    if (!el) return false;
    try {
      el.disablePictureInPicture = false;
    } catch {
      // ignore readonly disablePictureInPicture
    }
    try {
      if (typeof document !== 'undefined' && document.pictureInPictureElement === el) {
        if (!silent && document.exitPictureInPicture) {
          await document.exitPictureInPicture();
          setIsSystemPiP(false);
        }
        return true;
      }
      if (
        typeof document !== 'undefined' &&
        document.pictureInPictureEnabled &&
        typeof el.requestPictureInPicture === 'function'
      ) {
        await el.requestPictureInPicture();
        setIsSystemPiP(true);
        if (!userPausedRef.current && el.paused && !el.ended) {
          el.play().catch(() => {});
        }
        return true;
      }
      const wkEl = el as HTMLVideoElement & {
        webkitSupportsPresentationMode?: (mode: string) => boolean;
        webkitSetPresentationMode?: (mode: string) => void;
      };
      if (wkEl.webkitSupportsPresentationMode?.('picture-in-picture')) {
        wkEl.webkitSetPresentationMode?.('picture-in-picture');
        setIsSystemPiP(true);
        if (!userPausedRef.current && el.paused && !el.ended) {
          el.play().catch(() => {});
        }
        return true;
      }
    } catch {
      // Ignore browser PiP gesture restriction during background transitions
    }
    if (!silent) {
      showToast('Floating Mini-Player active (System PiP blocked by browser)');
      if (!isMiniMode) {
        onCloseToMini(el.currentTime || currentTime);
      }
    }
    return false;
  };

  // Sync HTMLVideoElement.autoPictureInPicture so supported browsers float automatically on Home/tab switch
  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & { autoPictureInPicture?: boolean }) | null;
    if (!el || video.youtubeId) return;
    try {
      el.disablePictureInPicture = false;
      el.autoPictureInPicture = playerMode === 'video' && !bgAudioMode;
    } catch {
      // ignore unsupported autoPictureInPicture
    }
  }, [playerMode, bgAudioMode, video.youtubeId, video.id]);

  // Continuous Background Audio Playback (when Audio Mode is active) OR Automatic System PiP on Home/app switch (in Video Mode)
  useEffect(() => {
    if (video.youtubeId) return;
    const handleVisibilityChange = () => {
      const el = videoRef.current;
      if (!el || el.ended) return;
      const isHidden = document.visibilityState === 'hidden';
      const isVisible = document.visibilityState === 'visible';
      if (playerMode === 'audio' || bgAudioMode) {
        if (userPausedRef.current) return;
        resumeAudioBoostContext(el);
        if (dubAudioRef.current) resumeAudioBoostContext(dubAudioRef.current);
        if (isHidden && el.paused) {
          el.play().catch(() => {});
        }
        if (isHidden && activeDubTrackUrlRef.current && dubAudioRef.current?.paused) {
          dubAudioRef.current.play().catch(() => {});
        }
        return;
      }
      if (isVisible) {
        const wasInPiP =
          (typeof document !== 'undefined' && document.pictureInPictureElement === el) ||
          ((el as HTMLVideoElement & { webkitPresentationMode?: string }).webkitPresentationMode ===
            'picture-in-picture');
        if (wasInPiP) {
          try {
            if (document.pictureInPictureElement === el && typeof document.exitPictureInPicture === 'function') {
              void document.exitPictureInPicture().catch(() => {});
            } else {
              const wkEl = el as HTMLVideoElement & { webkitSetPresentationMode?: (mode: string) => void };
              wkEl.webkitSetPresentationMode?.('inline');
            }
          } catch {
            // ignore PiP exit restriction
          }
          setIsSystemPiP(false);
          if (isMiniModeRef.current) {
            onExpandFromMiniRef.current?.(el.currentTime || 0);
          }
          if (!userPausedRef.current && el.paused && !el.ended) {
            resumeAudioBoostContext(el);
            el.play().catch(() => {});
          }
        }
        return;
      }
      if (
        isHidden &&
        !el.paused &&
        !el.ended &&
        document.pictureInPictureElement !== el
      ) {
        void requestSystemPiP(true);
      }
    };
    const handlePageHide = () => {
      const el = videoRef.current;
      if (!el || el.ended) return;
      if (playerMode === 'audio' || bgAudioMode) {
        if (userPausedRef.current) return;
        resumeAudioBoostContext(el);
        if (dubAudioRef.current) resumeAudioBoostContext(dubAudioRef.current);
        if (el.paused) el.play().catch(() => {});
        if (activeDubTrackUrlRef.current && dubAudioRef.current?.paused) {
          dubAudioRef.current.play().catch(() => {});
        }
        return;
      }
      if (!el.paused && !el.ended && document.pictureInPictureElement !== el) {
        void requestSystemPiP(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [playerMode, bgAudioMode, video.youtubeId]);

  const [fullscreenMode, setFullscreenMode] = useState<'none' | 'straight' | 'landscape'>('none');
  const fullscreenModeRef = useRef<'none' | 'straight' | 'landscape'>('none');
  const autoLandscapeRef = useRef<boolean>(false);
  const manualRotateUntilRef = useRef<number>(0);
  const sensorCandidateRef = useRef<{ orient: 'portrait' | 'landscape'; since: number } | null>(null);
  const lastSensorOrientRef = useRef<'portrait' | 'landscape' | null>(null);
  const prevLandscapeRef = useRef<boolean>(
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : true
  );
  const [videoResizeMode, setVideoResizeMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [overlayBadge, setOverlayBadge] = useState<{ label: string; key: number } | null>(null);
  const overlayBadgeTimerRef = useRef<number | null>(null);
  const [seekFeedback, setSeekFeedback] = useState<{ side: 'left' | 'right'; amount: number; key: number } | null>(null);
  const [activeVideoSrc, setActiveVideoSrc] = useState<string>(() => resolveHealthyStreamUrl(video.videoUrl));

  // Sync system Picture-in-Picture state & return seamlessly to full player when user taps back from PiP
  useEffect(() => {
    const el = videoRef.current;
    if (!el || video.youtubeId) return;
    let leaveTimer: number | null = null;
    const handleEnterPiP = () => setIsSystemPiP(true);
    const handleLeavePiP = () => {
      setIsSystemPiP(false);
      if (leaveTimer !== null) window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => {
        leaveTimer = null;
        const visibleNow =
          typeof document === 'undefined' || document.visibilityState === 'visible';
        if (visibleNow && !el.ended) {
          if (isMiniModeRef.current) {
            onExpandFromMiniRef.current?.(el.currentTime || 0);
          }
          if (!userPausedRef.current && el.paused) {
            resumeAudioBoostContext(el);
            el.play().catch(() => {});
          }
          return;
        }
        if (
          !visibleNow &&
          (playerMode === 'audio' || bgAudioMode) &&
          !userPausedRef.current &&
          el.paused &&
          !el.ended
        ) {
          resumeAudioBoostContext(el);
          el.play().catch(() => {});
        }
      }, 60);
    };
    el.addEventListener('enterpictureinpicture', handleEnterPiP);
    el.addEventListener('leavepictureinpicture', handleLeavePiP);
    return () => {
      if (leaveTimer !== null) window.clearTimeout(leaveTimer);
      el.removeEventListener('enterpictureinpicture', handleEnterPiP);
      el.removeEventListener('leavepictureinpicture', handleLeavePiP);
    };
  }, [video.id, video.youtubeId, activeVideoSrc, playerMode, bgAudioMode]);

  const [isDraggingProgress, setIsDraggingProgress] = useState(false);
  const [scrubNeonActive, setScrubNeonActive] = useState(false);
  const [clipScrubActive, setClipScrubActive] = useState(false);
  const progressTrackRef = useRef<HTMLDivElement>(null);
  const scrubNeonTimerRef = useRef<number | null>(null);
  const clipScrubTimerRef = useRef<number | null>(null);
  const healAttemptRef = useRef<number>(0);
  const isHealedWebmRef = useRef<boolean>(false);
  const stallGuardRef = useRef<number | null>(null);
  const pendingResumeRef = useRef<{ time: number; shouldPlay: boolean } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [isSlowNetwork, setIsSlowNetwork] = useState<boolean>(() => isNetworkSlowOrOffline());
  const [offlineBufferReady, setOfflineBufferReady] = useState(false);
  const [playingFromOfflineBlob, setPlayingFromOfflineBlob] = useState(false);
  const [bufferedAheadSec, setBufferedAheadSec] = useState(0);
  const [bufferedEndRatio, setBufferedEndRatio] = useState(0);
  const [isStalledWithBuffer, setIsStalledWithBuffer] = useState(false);
  const offlineBlobUrlRef = useRef<string | null>(null);
  const lastRollingPrefetchSecRef = useRef<number>(-1);
  const bufferAbortRef = useRef<AbortController | null>(null);

  const [descOpen, setDescOpen] = useState(false);
  const [descTab, setDescTab] = useState<'desc' | 'chapters' | 'lyrics'>('desc');
  const [lyricsCopied, setLyricsCopied] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(initialCommentsOpen);
  const [liveChatOpen, setLiveChatOpen] = useState(Boolean(video.isLive));
  const [liveChatInput, setLiveChatInput] = useState('');
  const [liveViewerCount, setLiveViewerCount] = useState(() => Math.max(24, video.views || 36));
  const [liveChatMessages, setLiveChatMessages] = useState<
    { id: string; author: string; text: string; isBoost?: boolean; boostAmount?: number }[]
  >([
    { id: 'lc-1', author: '@aaron_k', text: 'Welcome everyone to the PlayVibe live stream! 🔥' },
    { id: 'lc-2', author: '@priya_vibes', text: 'Audio and video look crystal clear ✨' },
  ]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [upNextMoreVideo, setUpNextMoreVideo] = useState<VideoItem | null>(null);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [clipOpen, setClipOpen] = useState(false);
  const [boostSheetOpen, setBoostSheetOpen] = useState(false);
  const [boostTierId, setBoostTierId] = useState<VibeBoostTierId>('super');
  const [boostNote, setBoostNote] = useState('');
  const [boostPaymentMethod, setBoostPaymentMethod] = useState<BoostPaymentMethod>('UPI');
  const [boostSentAmount, setBoostSentAmount] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [clipStart, setClipStart] = useState(0);
  const [clipEnd, setClipEnd] = useState(30);
  const [reportReason, setReportReason] = useState('Adult or explicit content');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [upNextState, setUpNextState] = useState<{ target: VideoItem; secondsLeft: number } | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [boostLevel, setBoostLevel] = useState<BoostLevel>(() => loadBoostLevel());
  const [soundPercent, setSoundPercent] = useState<number>(() => loadBoostPercent());
  const [eqPreset, setEqPreset] = useState<EqPresetId>(() => loadEqPreset());
  const [karaokeOpen, setKaraokeOpen] = useState(false);
  const [isAudioOnlyMedia, setIsAudioOnlyMedia] = useState(video.mediaType === 'audio');
  const [shareSheetVideo, setShareSheetVideo] = useState<VideoItem | null>(null);
  const [actionLanguage, setActionLanguage] = useState<string>(video.language || 'English');
  const [selectedLanguageBadge, setSelectedLanguageBadge] = useState<string | null>(null);
  const [customCaptionTag, setCustomCaptionTag] = useState<string | null>(null);
  const [activeDubLang, setActiveDubLang] = useState<string | null>(null);
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [shareActivated, setShareActivated] = useState(false);
  const [remixActivated, setRemixActivated] = useState(false);
  const [clipActivated, setClipActivated] = useState(false);
  const [theaterEntering, setTheaterEntering] = useState(() => !isMiniMode);

  const availableStudioTracks = useMemo(
    () =>
      safeArray(video.audioTracks).filter(
        (t) => Boolean(t && t.language && t.audioUrl)
      ),
    [video.audioTracks]
  );

  const extraStudioTracks = useMemo(
    () =>
      safeArray(availableStudioTracks).filter(
        (track) =>
          !WATCH_LANGUAGE_TRACK_OPTIONS.some(
            (opt) =>
              (track.language || '') === opt.label ||
              getAudioTrackSlug(track.language || '') === opt.slug ||
              opt.keys.some((k) => (track.language || '').toLowerCase().includes(k))
          )
      ),
    [availableStudioTracks]
  );

  const activeDubTrack = useMemo(() => {
    if (!activeDubLang) return null;
    const targetSlug = getAudioTrackSlug(activeDubLang);
    return (
      availableStudioTracks.find(
        (t) => t.language === activeDubLang || getAudioTrackSlug(t.language) === targetSlug
      ) || null
    );
  }, [activeDubLang, availableStudioTracks]);

  const activeDubTrackUrlRef = useRef<string | null>(null);
  activeDubTrackUrlRef.current = !video.youtubeId && activeDubTrack?.audioUrl ? activeDubTrack.audioUrl : null;

  useEffect(() => {
    if (!audioOnlyTriggerTick || video.youtubeId) return;
    setPlayerMode('audio');
    setSettingsSheetView(null);
  }, [audioOnlyTriggerTick, video.youtubeId]);

  useEffect(() => {
    setBoostSentAmount(null);
    setBoostNote('');
    setDescTab('desc');
    setLyricsCopied(false);
    setLiveChatOpen(Boolean(video.isLive));
    setLiveViewerCount(Math.max(24, video.views || 36));
    setLangPickerOpen(false);
    setIsAudioOnlyMedia(video.mediaType === 'audio');
    if (!audioOnlyTriggerTick) {
      setPlayerMode('video');
    }
    setShareActivated(false);
    setRemixActivated(false);
    setClipActivated(false);
  }, [video.id, video.isLive, video.mediaType, audioOnlyTriggerTick]);

  useEffect(() => {
    if (isMiniMode) {
      setTheaterEntering(false);
      return;
    }
    setTheaterEntering(true);
    const t = window.setTimeout(() => setTheaterEntering(false), 360);
    return () => window.clearTimeout(t);
  }, [video.id, isMiniMode]);

  // Auto-prefer matching Studio Audio Track & preferred caption language when UI language or video changes (manual override stays intact during playback)
  useEffect(() => {
    const origLang = video.language || 'English';
    setCustomCaptionTag(null);
    if (preferredLanguage && preferredLanguage !== 'All') {
      const mappedCap = mapTrackLabelToCaptionLang(preferredLanguage);
      setLocalCaptionLang(mappedCap);
      if (isSameLanguageSelection(preferredLanguage, origLang)) {
        setActiveDubLang(null);
        setActionLanguage(origLang);
        setSelectedLanguageBadge(null);
        return;
      }
      const matched = findMatchingStudioTrack(availableStudioTracks, preferredLanguage);
      if (matched) {
        setActiveDubLang(matched.language);
        setActionLanguage(matched.language);
        setSelectedLanguageBadge(getShortLanguageName(matched.language));
        return;
      }
      setActiveDubLang(null);
      setActionLanguage(origLang);
      setSelectedLanguageBadge(null);
      return;
    }
    setActiveDubLang(null);
    setActionLanguage(origLang);
    setSelectedLanguageBadge(null);
  }, [video.id, video.language, preferredLanguage, availableStudioTracks]);

  useEffect(() => {
    if (!video.isLive) return;
    const sampleFeed = [
      { author: '@rohan_tech', text: 'Loving this premiere! 🚀' },
      { author: '@nisha_beats', text: 'Drop a 🔥 if you are watching live!' },
      { author: '@kiran_odia', text: 'Greetings from Bhubaneswar! 🙌' },
    ];
    let idx = 0;
    const timer = window.setInterval(() => {
      setLiveViewerCount((v) => Math.max(18, v + (Math.random() > 0.45 ? 1 : -1)));
      const item = sampleFeed[idx % sampleFeed.length];
      idx += 1;
      setLiveChatMessages((prev) => [
        ...safeArray(prev).slice(-30),
        { id: `lc-sim-${Date.now()}-${idx}`, author: item.author, text: item.text },
      ]);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [video.id, video.isLive]);

  const [isMuted, setIsMuted] = useState(false);
  const userMutedRef = useRef(false);
  const userPausedRef = useRef(false);
  const soundPercentRef = useRef(soundPercent);
  soundPercentRef.current = soundPercent;
  const eqPresetRef = useRef(eqPreset);
  eqPresetRef.current = eqPreset;
  const playerModeRef = useRef(playerMode);
  playerModeRef.current = playerMode;
  const bgAudioModeRef = useRef(bgAudioMode);
  bgAudioModeRef.current = bgAudioMode;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2500);
  };

  useEffect(() => {
    if (video.youtubeId || !videoRef.current) return;
    applyAudioGainPercent(videoRef.current, soundPercent, eqPreset);
    if (dubAudioRef.current && activeDubTrackUrlRef.current) {
      applyAudioGainPercent(dubAudioRef.current, soundPercent, eqPreset);
    }
  }, [soundPercent, eqPreset, activeVideoSrc, activeDubTrack?.audioUrl, video.id, video.youtubeId]);

  // Keep studio-mixed dubbed <audio> track strictly locked to <video> timing & playback state
  useEffect(() => {
    const vidEl = videoRef.current;
    const dubEl = dubAudioRef.current;
    if (!vidEl || video.youtubeId) return;

    if (activeDubTrack?.audioUrl && dubEl) {
      vidEl.muted = true;
      const syncDubAudioNow = () => {
        if (!dubAudioRef.current || !videoRef.current) return;
        const targetEl = dubAudioRef.current;
        const masterEl = videoRef.current;
        targetEl.muted = userMutedRef.current;
        targetEl.volume = soundPercent <= 100 ? soundPercent / 100 : 1.0;
        targetEl.playbackRate = masterEl.playbackRate || 1;
        if (targetEl.readyState >= 1 && isFinite(masterEl.currentTime)) {
          try {
            targetEl.currentTime = masterEl.currentTime;
          } catch {
            // Ignore seek before metadata finishes loading
          }
        }
        applyAudioGainPercent(targetEl, soundPercent, eqPreset);
        resumeAudioBoostContext(targetEl);
        if (!masterEl.paused && !userPausedRef.current) {
          targetEl.play().catch(() => {});
        } else {
          targetEl.pause();
        }
      };

      dubEl.addEventListener('loadedmetadata', syncDubAudioNow);
      dubEl.addEventListener('canplay', syncDubAudioNow);
      if (dubEl.readyState === 0) {
        dubEl.load();
      } else {
        syncDubAudioNow();
      }
      return () => {
        dubEl.removeEventListener('loadedmetadata', syncDubAudioNow);
        dubEl.removeEventListener('canplay', syncDubAudioNow);
      };
    }

    if (dubEl && !dubEl.paused) {
      dubEl.pause();
    }
    if (!userMutedRef.current) {
      vidEl.removeAttribute('muted');
      vidEl.muted = false;
      vidEl.volume = soundPercent <= 100 ? soundPercent / 100 : 1.0;
      setIsMuted(false);
    }
  }, [activeDubTrack?.audioUrl, video.id, video.youtubeId, soundPercent, eqPreset]);

  const handleSelectBoostLevel = (lvl: BoostLevel) => {
    const pct = lvl === '1x' ? 100 : lvl === '1.4x' ? 140 : 200;
    setBoostLevel(lvl);
    saveBoostLevel(lvl);
    setSoundPercent(pct);
    saveBoostPercent(pct);
    userMutedRef.current = false;
    setIsMuted(false);
    if (videoRef.current) {
      if (!activeDubTrackUrlRef.current) videoRef.current.muted = false;
      applyAudioGainPercent(videoRef.current, pct, eqPreset);
      resumeAudioBoostContext(videoRef.current);
    }
    if (dubAudioRef.current && activeDubTrackUrlRef.current) {
      dubAudioRef.current.muted = false;
      applyAudioGainPercent(dubAudioRef.current, pct, eqPreset);
      resumeAudioBoostContext(dubAudioRef.current);
    }
    showToast(
      lvl === '1x'
        ? 'Standard Audio (100%)'
        : lvl === '1.4x'
        ? 'Smart Sound Boost 140% ON 🔊'
        : 'Max Sound Boost 200% ⚡🔊'
    );
  };

  const handleSoundPercentChange = (nextPct: number) => {
    const clamped = Math.max(0, Math.min(200, Math.round(nextPct)));
    setSoundPercent(clamped);
    saveBoostPercent(clamped);
    const derivedLvl: BoostLevel = clamped >= 175 ? '2.0x' : clamped >= 120 ? '1.4x' : '1x';
    setBoostLevel(derivedLvl);
    saveBoostLevel(derivedLvl);
    const shouldMute = clamped === 0;
    userMutedRef.current = shouldMute;
    setIsMuted(shouldMute);
    const el = videoRef.current;
    const dub = dubAudioRef.current;
    if (activeDubTrackUrlRef.current && dub) {
      if (el) el.muted = true;
      dub.muted = shouldMute;
      applyAudioGainPercent(dub, clamped, eqPreset);
      resumeAudioBoostContext(dub);
    } else if (el) {
      el.muted = shouldMute;
      applyAudioGainPercent(el, clamped, eqPreset);
      resumeAudioBoostContext(el);
    }
  };

  const handleSelectEqPreset = (preset: EqPresetId) => {
    setEqPreset(preset);
    saveEqPreset(preset);
    if (videoRef.current) {
      applyAudioEqualizer(videoRef.current, preset, boostLevel);
      applyAudioGainPercent(videoRef.current, soundPercent, preset);
      resumeAudioBoostContext(videoRef.current);
    }
    if (dubAudioRef.current && activeDubTrackUrlRef.current) {
      applyAudioEqualizer(dubAudioRef.current, preset, boostLevel);
      applyAudioGainPercent(dubAudioRef.current, soundPercent, preset);
      resumeAudioBoostContext(dubAudioRef.current);
    }
    showToast(`5-Band EQ: ${EQ_PRESETS[preset].label} 🎚️`);
  };

  const toggleAudioMode = () => {
    if (video.youtubeId) {
      showToast('Audio-Only background mode is ready on native & uploaded PlayVibe videos 🎧');
      return;
    }
    setPlayerMode((prev) => {
      const next = prev === 'video' ? 'audio' : 'video';
      if (next === 'audio') {
        setBgAudioMode(true);
        if (videoRef.current) {
          resumeAudioBoostContext(videoRef.current);
          if (!userPausedRef.current && videoRef.current.paused) {
            videoRef.current.play().catch(() => {});
          }
        }
      }
      showToast(next === 'audio' ? '🎧 Audio Mode ON (Background Play Active)' : '🎬 Video Mode ON');
      return next;
    });
  };

  const extractedChapters = useMemo(() => extractChaptersFromVideo(video), [video]);

  const activeChapter = useMemo(() => {
    if (extractedChapters.length === 0) return null;
    let found = extractedChapters[0];
    for (const ch of extractedChapters) {
      if (ch.time <= currentTime + 0.5) found = ch;
    }
    return found;
  }, [extractedChapters, currentTime]);

  const seekToChapterSec = (targetSec: number) => {
    const el = videoRef.current;
    const maxD = (el && el.duration && isFinite(el.duration) ? el.duration : duration) || 60;
    const clamped = Math.max(0, Math.min(targetSec, Math.max(0, maxD - 0.2)));
    setCurrentTime(clamped);
    if (el) {
      el.currentTime = clamped;
      if (el.paused) {
        userPausedRef.current = false;
        el.play().catch(() => {});
      }
    }
    setDescOpen(false);
    showToast(`Jumped to ${formatTimeSec(clamped)} ⏱️`);
  };

  // Ambient Cinema Glow live video frame color sampler (safe CORS fallback to thumbnail aura)
  useEffect(() => {
    setAmbientRgb(null);
    if (!ambientMode || isMiniMode || video.youtubeId) return;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 9;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const sampleFrame = () => {
      if (cancelled || !ctx) return;
      const el = videoRef.current;
      if (!el || el.readyState < 2 || el.videoWidth === 0) return;
      try {
        ctx.drawImage(el, 0, 0, 16, 9);
        const data = ctx.getImageData(0, 0, 16, 9).data;
        let r = 0;
        let g = 0;
        let b = 0;
        const count = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        if (count > 0) {
          const avgR = Math.min(255, Math.round((r / count) * 1.15));
          const avgG = Math.min(255, Math.round((g / count) * 1.15));
          const avgB = Math.min(255, Math.round((b / count) * 1.15));
          setAmbientRgb(`rgba(${avgR}, ${avgG}, ${avgB}, 0.52)`);
        }
      } catch {
        // Cross-origin streams safely fall back to blurred thumbnail ambient layer
      }
    };

    const interval = window.setInterval(sampleFrame, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [ambientMode, isMiniMode, video.id, video.youtubeId]);

  // Auto-hide player controls & CC/Language button after 2.5s of inactivity while playing
  const resetHideTimer = () => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (settingsSheetView !== null) return;
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2500);
  };

  const triggerScrubNeonStart = () => {
    if (scrubNeonTimerRef.current) {
      window.clearTimeout(scrubNeonTimerRef.current);
      scrubNeonTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setScrubNeonActive(true);
    setControlsVisible(true);
  };

  const scheduleScrubNeonFade = () => {
    if (scrubNeonTimerRef.current) window.clearTimeout(scrubNeonTimerRef.current);
    scrubNeonTimerRef.current = window.setTimeout(() => {
      setScrubNeonActive(false);
    }, 2500);
    resetHideTimer();
  };

  const triggerClipScrubStart = () => {
    if (clipScrubTimerRef.current) {
      window.clearTimeout(clipScrubTimerRef.current);
      clipScrubTimerRef.current = null;
    }
    setClipScrubActive(true);
  };

  const scheduleClipScrubFade = () => {
    if (clipScrubTimerRef.current) window.clearTimeout(clipScrubTimerRef.current);
    clipScrubTimerRef.current = window.setTimeout(() => {
      setClipScrubActive(false);
    }, 2500);
  };

  const toggleControlsCleanly = () => {
    setSettingsSheetView(null);
    setControlsVisible((prev) => {
      const next = !prev;
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (next) {
        hideTimerRef.current = window.setTimeout(() => {
          setControlsVisible(false);
        }, 2500);
      }
      return next;
    });
  };

  useEffect(() => {
    setCommentsOpen(initialCommentsOpen);
  }, [initialCommentsOpen, video.id]);

  const capturePlaybackForSrcSwap = () => {
    const el = videoRef.current;
    if (!el) return;
    if (Number.isFinite(el.currentTime) && el.currentTime > 0) {
      pendingResumeRef.current = {
        time: el.currentTime,
        shouldPlay: !userPausedRef.current && !el.paused,
      };
    } else if (!pendingResumeRef.current && startAtSec && startAtSec > 0) {
      pendingResumeRef.current = {
        time: startAtSec,
        shouldPlay: !userPausedRef.current,
      };
    }
  };

  const healVideoPlayback = async () => {
    if (isHealedWebmRef.current) return;
    const attempt = healAttemptRef.current;
    healAttemptRef.current += 1;

    const resolvedBaseUrl = resolveHealthyStreamUrl(video.videoUrl);
    if (
      !video.isShort &&
      video.type === 'long' &&
      resolvedBaseUrl &&
      !(activeVideoSrc || '').startsWith('blob:')
    ) {
      const bufferedBlob = await getOfflineBufferedVideoBlobUrl(resolvedBaseUrl);
      if (bufferedBlob) {
        capturePlaybackForSrcSwap();
        if (offlineBlobUrlRef.current && offlineBlobUrlRef.current !== bufferedBlob) {
          URL.revokeObjectURL(offlineBlobUrlRef.current);
        }
        offlineBlobUrlRef.current = bufferedBlob;
        setOfflineBufferReady(true);
        setPlayingFromOfflineBlob(true);
        setActiveVideoSrc(bufferedBlob);
        return;
      }
    }

    if (attempt < 2 && !(activeVideoSrc || '').startsWith('blob:')) {
      const nextMp4 = getNextBackupMp4(activeVideoSrc || '');
      if (nextMp4 && nextMp4 !== activeVideoSrc) {
        capturePlaybackForSrcSwap();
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

  const syncVideoBufferedRanges = (el: HTMLVideoElement | null) => {
    if (!el || !el.buffered || el.buffered.length === 0) return;
    const t = el.currentTime || 0;
    const dur = el.duration && isFinite(el.duration) && el.duration > 0 ? el.duration : duration || 0;
    let end = 0;
    for (let i = 0; i < el.buffered.length; i += 1) {
      const s = el.buffered.start(i);
      const e = el.buffered.end(i);
      if (s <= t + 0.5 && e >= end) {
        end = e;
      } else if (e > end && s === 0) {
        end = e;
      }
    }
    const ahead = Math.max(0, end - t);
    setBufferedAheadSec(ahead);
    if (dur > 0) {
      setBufferedEndRatio(Math.min(100, Math.max(0, (end / dur) * 100)));
    }
  };

  // Prefetch & rollingly cache up to the next 2 minutes (120 seconds) of long videos safely
  useEffect(() => {
    setOfflineBufferReady(false);
    setPlayingFromOfflineBlob(false);
    setBufferedAheadSec(0);
    setBufferedEndRatio(0);
    setIsStalledWithBuffer(false);
    lastRollingPrefetchSecRef.current = -1;
    if (bufferAbortRef.current) {
      bufferAbortRef.current.abort();
      bufferAbortRef.current = null;
    }
    if (offlineBlobUrlRef.current) {
      URL.revokeObjectURL(offlineBlobUrlRef.current);
      offlineBlobUrlRef.current = null;
    }

    const cleanUrl = resolveHealthyStreamUrl(video.videoUrl || '');
    const isCacheableLong =
      !video.isShort &&
      video.type === 'long' &&
      !video.youtubeId &&
      !isAudioOnlyMedia &&
      /^https?:\/\//i.test(cleanUrl);

    if (!isCacheableLong) return;

    let cancelled = false;
    const abortCtrl = new AbortController();
    bufferAbortRef.current = abortCtrl;

    const handleBufferReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ url?: string }>).detail;
      if (!cancelled && detail?.url === cleanUrl) {
        setOfflineBufferReady(true);
      }
    };
    window.addEventListener('pv-offline-buffer-ready', handleBufferReady);

    const checkAndPrefetch = async () => {
      const alreadyBuffered = await hasOfflineVideoBuffer(cleanUrl);
      if (cancelled) return;
      if (alreadyBuffered) {
        setOfflineBufferReady(true);
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false && alreadyBuffered) {
        const blobUrl = await getOfflineBufferedVideoBlobUrl(cleanUrl);
        if (!cancelled && blobUrl) {
          if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
          capturePlaybackForSrcSwap();
          offlineBlobUrlRef.current = blobUrl;
          setPlayingFromOfflineBlob(true);
          setActiveVideoSrc(blobUrl);
        } else if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
        }
        return;
      }

      if (!alreadyBuffered) {
        const ok = await preloadLongVideoOfflineBuffer(cleanUrl, {
          currentTimeSec: startAtSec || 0,
          durationSec: video.durationSec,
          signal: abortCtrl.signal,
        });
        if (!cancelled && ok) {
          setOfflineBufferReady(true);
        }
      }
    };

    void checkAndPrefetch();

    const handleOfflineSwitch = () => {
      setIsOnline(false);
      setIsSlowNetwork(true);
      syncVideoBufferedRanges(videoRef.current);
      void (async () => {
        const el = videoRef.current;
        if (!el || (el.src && el.src.startsWith('blob:'))) return;
        const blobUrl = await getOfflineBufferedVideoBlobUrl(cleanUrl);
        if (!cancelled && blobUrl) {
          if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
          capturePlaybackForSrcSwap();
          offlineBlobUrlRef.current = blobUrl;
          setOfflineBufferReady(true);
          setPlayingFromOfflineBlob(true);
          setActiveVideoSrc(blobUrl);
        } else if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
        }
      })();
    };
    const handleOnlineRecover = () => {
      setIsOnline(true);
      setIsSlowNetwork(isNetworkSlowOrOffline());
      setIsStalledWithBuffer(false);
    };
    const conn = (navigator as Navigator & {
      connection?: EventTarget;
    }).connection;
    const handleConnChange = () => {
      setIsSlowNetwork(isNetworkSlowOrOffline());
    };
    window.addEventListener('offline', handleOfflineSwitch);
    window.addEventListener('online', handleOnlineRecover);
    conn?.addEventListener?.('change', handleConnChange);

    return () => {
      cancelled = true;
      abortCtrl.abort();
      if (bufferAbortRef.current === abortCtrl) bufferAbortRef.current = null;
      window.removeEventListener('pv-offline-buffer-ready', handleBufferReady);
      window.removeEventListener('offline', handleOfflineSwitch);
      window.removeEventListener('online', handleOnlineRecover);
      conn?.removeEventListener?.('change', handleConnChange);
      if (offlineBlobUrlRef.current) {
        URL.revokeObjectURL(offlineBlobUrlRef.current);
        offlineBlobUrlRef.current = null;
      }
    };
  }, [video.id, video.videoUrl, video.isShort, video.type, video.youtubeId, video.durationSec, isAudioOnlyMedia]);

  // Start native HTML5 video playback immediately on video switch
  useEffect(() => {
    lastSavedSecRef.current = -1;
    viewCountedForIdRef.current = null;
    playAccumSecRef.current = 0;
    watchSecAccumRef.current = 0;
    prevMediaTimeRef.current = startAtSec || 0;
    pendingResumeRef.current = null;
    healAttemptRef.current = 0;
    isHealedWebmRef.current = false;
    userPausedRef.current = Boolean(initialPaused);
    setDownloadProgress(null);
    setUpNextState(null);
    setActiveVideoSrc(resolveHealthyStreamUrl(video.videoUrl));
    setControlsVisible(false);
    setSeekFeedback(null);
    seekChainRef.current = { side: null, amount: 0, time: 0, key: 0 };
    lastTapRef.current = { time: 0, side: 'center' };
    setCurrentTime(startAtSec || 0);
    setDuration(video.durationSec || 18);
    setIsPlaying(!initialPaused);
    userMutedRef.current = false;
    setIsMuted(false);

    if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
    if (!video.youtubeId && !(video.videoUrl || '').startsWith('blob:')) {
      const scheduleStallCheck = (delayMs: number, allowLoadingGrace: boolean) => {
        stallGuardRef.current = window.setTimeout(() => {
          const currentEl = videoRef.current;
          if (!currentEl || currentEl.readyState >= 2 || isHealedWebmRef.current) return;
          const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
          if (allowLoadingGrace && !offlineNow && currentEl.networkState === HTMLMediaElement.NETWORK_LOADING) {
            scheduleStallCheck(7500, false);
            return;
          }
          void healVideoPlayback();
        }, delayMs);
      };
      const initialDelay = typeof navigator !== 'undefined' && navigator.onLine === false ? 2000 : 9000;
      scheduleStallCheck(initialDelay, true);
    }

    const el = videoRef.current;
    if (el && !video.youtubeId) {
      const startPlayback = async () => {
        try {
          el.removeAttribute('muted');
          el.currentTime = startAtSec && startAtSec > 0 ? startAtSec : 0;
          el.muted = soundPercent === 0;
          applyAudioGainPercent(el, soundPercent, eqPreset);
          el.playbackRate = playbackRate;
          if (initialPaused) {
            el.pause();
            setIsPlaying(false);
            setIsMuted(false);
            return;
          }
          await el.play();
          setIsPlaying(true);
          setIsMuted(false);
        } catch {
          if (initialPaused) {
            setIsPlaying(false);
            return;
          }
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
      if (scrubNeonTimerRef.current) window.clearTimeout(scrubNeonTimerRef.current);
      if (clipScrubTimerRef.current) window.clearTimeout(clipScrubTimerRef.current);
    };
  }, [video.id, video.videoUrl]);

  // 5-second "Up Next" countdown auto-advance effect
  useEffect(() => {
    if (!upNextState) return;
    if (!autoplayNext) {
      setUpNextState(null);
      return;
    }
    if (upNextState.secondsLeft <= 0) {
      const target = upNextState.target;
      setUpNextState(null);
      onConsumeQueueItem?.(target.id);
      onSelectVideo(target);
      return;
    }
    const timer = window.setTimeout(() => {
      setUpNextState((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [upNextState, autoplayNext, onConsumeQueueItem, onSelectVideo]);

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
    setMiniOffset({ x: 0, y: 0 });
    setIsMiniDragging(false);
    setSettingsSheetView(null);
    if (isMiniMode) {
      setControlsVisible(false);
      if (fullscreenMode !== 'none') {
        setFullscreenMode('none');
      }
      const el = videoRef.current;
      if (el && !video.youtubeId) {
        if (!userMutedRef.current && soundPercent > 0) {
          el.removeAttribute('muted');
          el.muted = false;
          applyAudioGainPercent(el, soundPercent, eqPreset);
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

  // 500ms Unstoppable Playback Watchdog: keeps active <video> playing continuously unless manually paused or in OS PiP / hidden video mode
  useEffect(() => {
    const watchdog = window.setInterval(() => {
      if (video.youtubeId) return;
      const el = videoRef.current;
      if (!el || userPausedRef.current || el.ended) return;
      const rate = isHoldBoostRef.current ? 2.0 : playbackRate;
      if (Math.abs(el.defaultPlaybackRate - rate) > 0.01) el.defaultPlaybackRate = rate;
      if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = rate;
      const inSystemPiP = typeof document !== 'undefined' && document.pictureInPictureElement === el;
      const canAutoResumeVisibility =
        playerModeRef.current === 'audio' ||
        bgAudioModeRef.current ||
        typeof document === 'undefined' ||
        document.visibilityState === 'visible';
      if (el.paused) {
        if (inSystemPiP || !canAutoResumeVisibility) return;
        if (activeDubTrackUrlRef.current) {
          el.muted = true;
        } else if (!userMutedRef.current && soundPercentRef.current > 0) {
          el.removeAttribute('muted');
          el.muted = false;
          applyAudioGainPercent(el, soundPercentRef.current, eqPresetRef.current);
        }
        el.play().catch(() => {
          if (!userMutedRef.current && !activeDubTrackUrlRef.current) {
            el.muted = true;
            setIsMuted(true);
            el.play().catch(() => {});
          }
        });
      } else if (activeDubTrackUrlRef.current && dubAudioRef.current) {
        const dub = dubAudioRef.current;
        el.muted = true;
        dub.muted = userMutedRef.current;
        if (Math.abs(dub.playbackRate - rate) > 0.01) dub.playbackRate = rate;
        if (Math.abs(dub.currentTime - el.currentTime) > 0.22) dub.currentTime = el.currentTime;
        if (dub.paused) dub.play().catch(() => {});
      }
    }, 500);
    return () => window.clearInterval(watchdog);
  }, [video.id, video.youtubeId, playbackRate]);

  const onSelectVideoRef = useRef(onSelectVideo);
  onSelectVideoRef.current = onSelectVideo;
  const navTrackRef = useRef<{ prev?: VideoItem; next?: VideoItem }>({});

  // Register MediaSession API for continuous background & lock-screen playback control
  useEffect(() => {
    if (video.youtubeId || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const rawThumb = String(video.thumbnailUrl || '').trim();
      const safeArtworkSrc =
        rawThumb && (rawThumb.startsWith('https://') || rawThumb.startsWith('http://') || rawThumb.startsWith('data:'))
          ? rawThumb
          : typeof window !== 'undefined'
          ? `${window.location.origin}/pwa-512x512.png`
          : '';
      const artworkType = safeArtworkSrc.startsWith('data:image/png') || safeArtworkSrc.toLowerCase().includes('.png')
        ? 'image/png'
        : safeArtworkSrc.startsWith('data:image/webp') || safeArtworkSrc.toLowerCase().includes('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: video.title,
        artist: video.channelName,
        album: playerMode === 'audio' ? 'PlayVibe Audio' : 'PlayVibe',
        artwork: safeArtworkSrc
          ? [{ src: safeArtworkSrc, sizes: '512x512', type: artworkType }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      if (typeof navigator.mediaSession.setPositionState === 'function') {
        const el = videoRef.current;
        const totalDur = el && isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
        const pos = el && isFinite(el.currentTime) ? el.currentTime : 0;
        if (totalDur > 0 && isFinite(totalDur)) {
          navigator.mediaSession.setPositionState({
            duration: totalDur,
            playbackRate: playbackRate || 1,
            position: Math.max(0, Math.min(totalDur, pos)),
          });
        }
      }
      navigator.mediaSession.setActionHandler('play', () => {
        userPausedRef.current = false;
        const el = videoRef.current;
        if (el) {
          resumeAudioBoostContext(el);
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
      navigator.mediaSession.setActionHandler('stop', () => {
        userPausedRef.current = true;
        videoRef.current?.pause();
        if (dubAudioRef.current && !dubAudioRef.current.paused) {
          dubAudioRef.current.pause();
        }
        setIsPlaying(false);
        setBgAudioMode(false);
        setPlayerMode('video');
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        const prev = navTrackRef.current.prev;
        if (prev) {
          setUpNextState(null);
          onSelectVideoRef.current(prev);
        } else if (videoRef.current) {
          videoRef.current.currentTime = 0;
          setCurrentTime(0);
        }
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        const next = navTrackRef.current.next;
        if (next) {
          setUpNextState(null);
          onSelectVideoRef.current(next);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const el = videoRef.current;
        if (el && typeof details?.seekOffset === 'number' && details.seekOffset > 0) {
          const next = Math.max(0, el.currentTime - details.seekOffset);
          el.currentTime = next;
          setCurrentTime(next);
          return;
        }
        triggerSideSeek('left');
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const el = videoRef.current;
        if (el && typeof details?.seekOffset === 'number' && details.seekOffset > 0) {
          const dur = el.duration && isFinite(el.duration) ? el.duration : duration || 18;
          const next = Math.min(dur, el.currentTime + details.seekOffset);
          el.currentTime = next;
          setCurrentTime(next);
          return;
        }
        triggerSideSeek('right');
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        const el = videoRef.current;
        if (el && typeof details.seekTime === 'number' && isFinite(details.seekTime)) {
          const dur = el.duration && isFinite(el.duration) ? el.duration : duration || 18;
          const clamped = Math.max(0, Math.min(dur, details.seekTime));
          el.currentTime = clamped;
          setCurrentTime(clamped);
        }
      });
      try {
        navigator.mediaSession.setActionHandler(
          'enterpictureinpicture' as MediaSessionAction,
          playerMode === 'video'
            ? () => {
                const el = videoRef.current;
                if (el && !el.paused && !el.ended && document.pictureInPictureElement !== el) {
                  void requestSystemPiP(true);
                }
              }
            : null
        );
      } catch {
        // Ignore browsers that do not support MediaSession enterpictureinpicture
      }
    } catch {
      // Ignore browsers that restrict specific MediaSession handlers
    }
  }, [video.id, video.title, video.channelName, video.thumbnailUrl, video.youtubeId, isPlaying, playbackRate, bgAudioMode, playerMode, duration]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || video.youtubeId || !activeVideoSrc) return;
    if (userPausedRef.current) {
      if (!el.paused) el.pause();
      return;
    }
    if (!userMutedRef.current) {
      el.removeAttribute('muted');
      el.muted = false;
      el.volume = 1.0;
    }
    el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
    el.play().catch(() => {
      if (userPausedRef.current) return;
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
    fullscreenModeRef.current = fullscreenMode;
  }, [fullscreenMode]);

  useEffect(() => {
    return () => {
      if (overlayBadgeTimerRef.current) window.clearTimeout(overlayBadgeTimerRef.current);
    };
  }, []);

  const showOverlayBadge = (label: string) => {
    if (overlayBadgeTimerRef.current) window.clearTimeout(overlayBadgeTimerRef.current);
    setOverlayBadge({ label, key: Date.now() });
    overlayBadgeTimerRef.current = window.setTimeout(() => {
      setOverlayBadge(null);
    }, 1300);
  };

  useEffect(() => {
    const landscapeMql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;

    const handleOrientationCheck = () => {
      const portraitNow = window.innerHeight > window.innerWidth;
      const landscapeNow = Boolean(landscapeMql?.matches) || !portraitNow;
      setIsPortraitViewport(portraitNow);

      const wasLandscape = prevLandscapeRef.current;
      prevLandscapeRef.current = landscapeNow;

      if (isMiniModeRef.current) return;

      // In fullscreen, adapt seamlessly between native landscape and portrait
      if (fullscreenModeRef.current !== 'none') {
        if (landscapeNow && fullscreenModeRef.current === 'landscape') {
          setFullscreenMode('straight');
        } else if (!landscapeNow && wasLandscape && autoLandscapeRef.current) {
          autoLandscapeRef.current = false;
          enteredNativeFsRef.current = false;
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
          setFullscreenMode('none');
        }
        return;
      }

      // Auto-expand into true edge-to-edge landscape fullscreen when phone rotates horizontally
      if (!wasLandscape && landscapeNow) {
        autoLandscapeRef.current = true;
        setFullscreenMode('straight');
      }
    };

    const onDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (isMiniModeRef.current) return;
      if (fullscreenModeRef.current === 'none') return;
      if (Date.now() < manualRotateUntilRef.current) return;
      const beta = ev.beta;
      const gamma = ev.gamma;
      if (typeof beta !== 'number' || typeof gamma !== 'number') return;

      const absB = Math.abs(beta);
      const absG = Math.abs(gamma);
      let detected: 'portrait' | 'landscape' | null = null;
      if (absG > 48 && absB < 42) {
        detected = 'landscape';
      } else if (absB > 52 && absG < 28) {
        detected = 'portrait';
      }
      if (!detected) return;

      const now = Date.now();
      if (!sensorCandidateRef.current || sensorCandidateRef.current.orient !== detected) {
        sensorCandidateRef.current = { orient: detected, since: now };
        return;
      }
      if (now - sensorCandidateRef.current.since < 320) return;
      if (lastSensorOrientRef.current === detected) return;
      lastSensorOrientRef.current = detected;

      const portraitNow = window.innerHeight > window.innerWidth;
      if (detected === 'landscape' && fullscreenModeRef.current === 'straight' && portraitNow) {
        setFullscreenMode('landscape');
      } else if (detected === 'portrait' && fullscreenModeRef.current === 'landscape') {
        setFullscreenMode('straight');
      }
    };

    const onFsChange = () => {
      if (document.fullscreenElement) {
        enteredNativeFsRef.current = true;
      } else if (enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        const orientationApi = (typeof window !== 'undefined' ? window.screen?.orientation : undefined) as
          | (ScreenOrientation & { unlock?: () => void })
          | undefined;
        try {
          orientationApi?.unlock?.();
        } catch {
          // ignore
        }
        autoLandscapeRef.current = false;
        setFullscreenMode('none');
      }
    };

    window.addEventListener('resize', handleOrientationCheck);
    window.addEventListener('orientationchange', handleOrientationCheck);
    window.addEventListener('deviceorientation', onDeviceOrientation);
    landscapeMql?.addEventListener?.('change', handleOrientationCheck);
    try {
      window.screen?.orientation?.addEventListener?.('change', handleOrientationCheck);
    } catch {
      // ignore unsupported orientation event
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', handleOrientationCheck);
      window.removeEventListener('orientationchange', handleOrientationCheck);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      landscapeMql?.removeEventListener?.('change', handleOrientationCheck);
      try {
        window.screen?.orientation?.removeEventListener?.('change', handleOrientationCheck);
      } catch {
        // ignore
      }
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const exitFullscreenModes = async () => {
    const orientationApi = (typeof window !== 'undefined' ? window.screen?.orientation : undefined) as
      | (ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
          unlock?: () => void;
        })
      | undefined;
    autoLandscapeRef.current = false;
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

  const enterFullscreenMode = async () => {
    const wrapper = playerWrapperRef.current;
    const orientationApi = (typeof window !== 'undefined' ? window.screen?.orientation : undefined) as
      | (ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        })
      | undefined;
    setFullscreenMode(isPortraitViewport ? 'landscape' : 'straight');
    if (!document.fullscreenElement && wrapper?.requestFullscreen) {
      try {
        await wrapper.requestFullscreen();
        enteredNativeFsRef.current = true;
      } catch {
        // CSS fullscreen fallback remains active
      }
    }
    try {
      await orientationApi?.lock?.('landscape');
    } catch {
      // CSS 90deg landscape rotation fallback handles portrait devices cleanly
    }
    resetHideTimer();
  };

  // Unified Fullscreen Toggle (expands cleanly + handles landscape rotation)
  const handleToggleFullscreen = async (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    if (fullscreenMode !== 'none') {
      await exitFullscreenModes();
      resetHideTimer();
      return;
    }
    await enterFullscreenMode();
  };

  // PLAYit-style 1-Tap Manual Rotate Screen (Portrait ↔ Landscape)
  const handleManualRotate = async (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    manualRotateUntilRef.current = Date.now() + 2800;
    const wrapper = playerWrapperRef.current;
    const orientationApi = (typeof window !== 'undefined' ? window.screen?.orientation : undefined) as
      | (ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
          unlock?: () => void;
        })
      | undefined;
    const portraitNow = window.innerHeight > window.innerWidth;

    if (fullscreenMode === 'none' || (fullscreenMode === 'straight' && portraitNow)) {
      if (fullscreenMode === 'none' && !document.fullscreenElement && wrapper?.requestFullscreen) {
        try {
          await wrapper.requestFullscreen();
          enteredNativeFsRef.current = true;
        } catch {
          // CSS fullscreen fallback remains active
        }
      }
      setFullscreenMode('landscape');
      try {
        await orientationApi?.lock?.('landscape');
      } catch {
        // CSS 90deg rotation handles portrait mobile browsers cleanly
      }
      showOverlayBadge('Landscape 🔄');
      resetHideTimer();
      return;
    }

    try {
      await orientationApi?.lock?.('portrait');
    } catch {
      try {
        orientationApi?.unlock?.();
      } catch {
        // ignore
      }
    }
    if (portraitNow) {
      setFullscreenMode('straight');
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setFullscreenMode('none');
    }
    showOverlayBadge('Portrait 🔄');
    resetHideTimer();
  };

  // PLAYit-style Screen Resize Mode Cycle: Fit -> Fill / Zoom -> Crop / Stretch
  const handleCycleResizeMode = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const next: 'fit' | 'fill' | 'stretch' =
      videoResizeMode === 'fit' ? 'fill' : videoResizeMode === 'fill' ? 'stretch' : 'fit';
    setVideoResizeMode(next);
    showOverlayBadge(
      next === 'fit' ? 'Fit' : next === 'fill' ? 'Fill / Zoom' : 'Crop / Stretch'
    );
    resetHideTimer();
  };

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    resumeAudioBoostContext(el);
    applyAudioGainPercent(el, soundPercent, eqPreset);
    if (!userMutedRef.current && soundPercent > 0) {
      el.removeAttribute('muted');
      el.muted = false;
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
    const dub = dubAudioRef.current;
    const currentlySilent = isMuted || soundPercent === 0;
    const nextMuted = !currentlySilent;
    const targetPct = !nextMuted && soundPercent === 0 ? 100 : soundPercent;
    if (!nextMuted && soundPercent === 0) {
      setSoundPercent(100);
      saveBoostPercent(100);
    }
    userMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (activeDubTrackUrlRef.current && dub) {
      if (el) el.muted = true;
      resumeAudioBoostContext(dub);
      dub.muted = nextMuted;
      if (!nextMuted) {
        applyAudioGainPercent(dub, targetPct, eqPreset);
        if (el && !el.paused && dub.paused) dub.play().catch(() => {});
      }
    } else if (el) {
      resumeAudioBoostContext(el);
      if (nextMuted) {
        el.muted = true;
      } else {
        el.removeAttribute('muted');
        el.muted = false;
        applyAudioGainPercent(el, targetPct, eqPreset);
        if (el.paused) el.play().catch(() => {});
      }
    }
    showToast(nextMuted ? 'Audio Muted 🔇' : `Sound On · ${targetPct}% 🔊`);
    resetHideTimer();
  };

  const unmuteIfNeeded = () => {
    const el = videoRef.current;
    const dub = dubAudioRef.current;
    if (activeDubTrackUrlRef.current && dub) {
      if (el) el.muted = true;
      resumeAudioBoostContext(dub);
      applyAudioGainPercent(dub, soundPercent, eqPreset);
      if (!userMutedRef.current && (isMuted || dub.muted) && soundPercent > 0) {
        dub.muted = false;
        setIsMuted(false);
      }
      return;
    }
    if (el) {
      resumeAudioBoostContext(el);
      applyAudioGainPercent(el, soundPercent, eqPreset);
    }
    if (el && !userMutedRef.current && (isMuted || el.muted) && soundPercent > 0) {
      el.removeAttribute('muted');
      el.muted = false;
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

  const shouldMinimizeOnSwipe = (deltaY: number, absDeltaX: number, startTime: number): boolean => {
    if (deltaY <= absDeltaX * 1.15) return false;
    if (deltaY >= 85) return true;
    const elapsedMs = Math.max(16, Date.now() - startTime);
    const velocityY = deltaY / elapsedMs;
    return deltaY >= 40 && velocityY >= 0.45;
  };

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    didVerticalDragRef.current = false;
    if (videoRef.current) resumeAudioBoostContext(videoRef.current);
    cancelHoldTimer();
    if (!touchLocked) {
      savedRateBeforeHoldRef.current = playbackRate;
      holdTimerRef.current = window.setTimeout(() => {
        const el = videoRef.current;
        if (el && !touchLocked && !didVerticalDragRef.current) {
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
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!isHoldBoostRef.current && Math.hypot(dx, dy) > 14) {
      cancelHoldTimer();
    }
    if (
      e.pointerType !== 'touch' &&
      !isMiniMode &&
      !isAnyFullscreen &&
      !touchLocked &&
      !isDraggingProgress &&
      dy > 12 &&
      dy > Math.abs(dx) * 1.15
    ) {
      cancelHoldTimer();
      didVerticalDragRef.current = true;
      setDragOffsetY(Math.min(260, dy));
    }
  };

  const handlePlayerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMiniMode || touchLocked || isDraggingProgress || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, [role="slider"]')) return;

    mouseDragCleanupRef.current?.();
    const startX = e.clientX;
    const startY = e.clientY;
    const startTime = Date.now();
    let movedVertically = false;

    const onWindowMouseMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (dy > 12 && dy > Math.abs(dx) * 1.15) {
        movedVertically = true;
        didVerticalDragRef.current = true;
        cancelHoldTimer();
        setDragOffsetY(Math.min(260, dy));
      }
    };

    const onWindowMouseUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      mouseDragCleanupRef.current = null;
      setDragOffsetY(0);

      const dy = ev.clientY - startY;
      const absDx = Math.abs(ev.clientX - startX);
      if (movedVertically || dy > 16) {
        if (shouldMinimizeOnSwipe(dy, absDx, startTime)) {
          didVerticalDragRef.current = true;
          cancelHoldTimer();
          if (isAnyFullscreen) {
            void exitFullscreenModes();
          } else {
            onCloseToMini(videoRef.current?.currentTime ?? currentTime);
          }
        } else if (!isAnyFullscreen && dy <= -60 && Math.abs(dy) > absDx * 1.15) {
          didVerticalDragRef.current = true;
          void enterFullscreenMode();
        }
      }
      window.requestAnimationFrame(() => {
        didVerticalDragRef.current = false;
      });
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    mouseDragCleanupRef.current = () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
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
    if (didVerticalDragRef.current) {
      didVerticalDragRef.current = false;
      pointerDownPosRef.current = null;
      setDragOffsetY(0);
      releaseHoldBoost();
      return;
    }
    const start = pointerDownPosRef.current;
    if (start && e.pointerType !== 'touch' && !isMiniMode && !touchLocked) {
      const dy = e.clientY - start.y;
      const absDx = Math.abs(e.clientX - start.x);
      if (shouldMinimizeOnSwipe(dy, absDx, start.time)) {
        pointerDownPosRef.current = null;
        setDragOffsetY(0);
        if (isAnyFullscreen) {
          void exitFullscreenModes();
        } else {
          onCloseToMini(videoRef.current?.currentTime ?? currentTime);
        }
        return;
      }
      if (!isAnyFullscreen && dy <= -60 && Math.abs(dy) > absDx * 1.15) {
        pointerDownPosRef.current = null;
        setDragOffsetY(0);
        void enterFullscreenMode();
        return;
      }
    }
    setDragOffsetY(0);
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

  // Single-Tap Anywhere Else (plus Pointer Swipe-Up Fullscreen & Swipe-Down Mini-Player/Exit)
  const handleBackgroundPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (didVerticalDragRef.current) {
      didVerticalDragRef.current = false;
      pointerDownPosRef.current = null;
      setDragOffsetY(0);
      releaseHoldBoost();
      return;
    }
    const start = pointerDownPosRef.current;
    if (start && e.pointerType !== 'touch' && !isMiniMode && !touchLocked) {
      const dy = e.clientY - start.y;
      const absDx = Math.abs(e.clientX - start.x);
      if (shouldMinimizeOnSwipe(dy, absDx, start.time)) {
        pointerDownPosRef.current = null;
        setDragOffsetY(0);
        if (isAnyFullscreen) {
          void exitFullscreenModes();
        } else {
          onCloseToMini(videoRef.current?.currentTime ?? currentTime);
        }
        return;
      }
      if (!isAnyFullscreen && dy <= -60 && Math.abs(dy) > absDx * 1.15) {
        pointerDownPosRef.current = null;
        setDragOffsetY(0);
        void enterFullscreenMode();
        return;
      }
    }
    setDragOffsetY(0);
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

  // Vertical Touch Gestures: Swipe Up -> Fullscreen, Swipe Down -> Mini-Player (or Exit Fullscreen)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (touchLocked || isDraggingProgress) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[role="slider"]')) return;
    const t = e.touches[0];
    if (t) {
      swipeStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
      didVerticalDragRef.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchLocked || isDraggingProgress || !swipeStartRef.current) return;
    const t = e.touches[0];
    if (!t) return;
    const deltaY = t.clientY - swipeStartRef.current.y;
    const deltaX = Math.abs(t.clientX - swipeStartRef.current.x);
    if (deltaY > 10 && deltaY > deltaX * 1.15) {
      didVerticalDragRef.current = true;
      cancelHoldTimer();
      setDragOffsetY(Math.min(260, deltaY));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchLocked || !swipeStartRef.current) {
      setDragOffsetY(0);
      return;
    }
    const t = e.changedTouches[0];
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    setDragOffsetY(0);
    if (!t) return;
    const deltaY = t.clientY - start.y;
    const deltaX = Math.abs(t.clientX - start.x);
    if (shouldMinimizeOnSwipe(deltaY, deltaX, start.time)) {
      didVerticalDragRef.current = true;
      cancelHoldTimer();
      if (isAnyFullscreen) {
        void exitFullscreenModes();
      } else {
        onCloseToMini(videoRef.current?.currentTime ?? currentTime);
      }
    } else if (!isAnyFullscreen && deltaY < -58 && Math.abs(deltaY) > deltaX * 1.15) {
      didVerticalDragRef.current = true;
      void enterFullscreenMode();
    }
  };

  const isLiked = safeArray<string>(reactions?.likedIds).includes(video.id);
  const isDisliked = safeArray<string>(reactions?.dislikedIds).includes(video.id);
  const isFired = safeArray<string>(reactions?.firedIds).includes(video.id);
  const isVibing = safeArray<string>(reactions?.vibingChannels).includes(video.channelId);
  const isDownloaded = Boolean(
    isDownloadedOffline || safeArray<string>(reactions?.downloadedIds).includes(video.id)
  );
  const isSaved = safeArray<PlaylistItem>(playlists).some((p) =>
    safeArray<string>(p?.videoIds).includes(video.id)
  );
  const alertLevel: AlertLevel = reactions?.alertPrefs?.[video.channelId] || 'Top Picks';

  const isVideoOwner = Boolean(
    user &&
      (user.id === video.channelId ||
        user.id === video.creatorUid ||
        user.id === video.ownerId ||
        (user.handle &&
          video.channelHandle &&
          user.handle.toLowerCase() === video.channelHandle.toLowerCase()) ||
        (video.ownerEmail && user.email && user.email.toLowerCase() === video.ownerEmail.toLowerCase()))
  );

  const likeCount = video.likes + (isLiked ? 1 : 0);
  const fireCount = (video.fires || 0) + (isFired ? 1 : 0);
  const liveViberCount = (channelFollowers ?? 0) + (isVibing ? 1 : 0);
  const isVibeBoostUnlocked = liveViberCount >= MONETIZATION_TARGETS.VIBE_BOOST_VIBERS;
  const isVipMember = safeArray<string>(reactions?.vipChannels).includes(video.channelId);
  const isAdFreeVip = safeArray<string>(reactions?.vipChannels).length > 0;
  const isVipEligible = !isVideoOwner && (video.channelVerified || liveViberCount >= 100);
  const watchLaterIds = safeArray<string>(
    safeArray(playlists).find((p) => p.id === 'pl-watch-later')?.videoIds
  );
  const selectedBoostTier =
    VIBE_BOOST_TIERS.find((t) => t.id === boostTierId) || VIBE_BOOST_TIERS[1];

  const sortedComments = safeArray<CommentItem>(comments)
    .slice()
    .sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return (b.isSuperVibe ? 1 : 0) - (a.isSuperVibe ? 1 : 0);
    });

  // Dynamically rank Up Next / Related videos by category, tags, and creator
  const recommended = useMemo(() => {
    const activeTags = new Set(
      [
        ...(Array.isArray(video.tags) ? video.tags : []),
        ...(Array.isArray(video.hashtags) ? video.hashtags : []),
      ].map((t) => t.replace(/^#/, '').toLowerCase())
    );
    const hiddenIds = safeArray<string>(reactions?.hiddenVideoIds);
    const mutedCreators = safeArray<string>(reactions?.mutedCreators);
    return (Array.isArray(allVideos) ? allVideos : [])
      .filter(
        (v) =>
          v.id !== video.id &&
          v.type === 'long' &&
          !v.isShort &&
          !hiddenIds.includes(v.id) &&
          !mutedCreators.includes(v.channelId)
      )
      .map((item) => {
        let score = 0;
        if (item.category === video.category) score += 10;
        if (item.channelId === video.channelId) score += 8;
        if (item.language === video.language) score += 2;
        const itemTags = [
          ...(Array.isArray(item.tags) ? item.tags : []),
          ...(Array.isArray(item.hashtags) ? item.hashtags : []),
        ].map((t) => t.replace(/^#/, '').toLowerCase());
        itemTags.forEach((t) => {
          if (activeTags.has(t)) score += 3;
        });
        return { item, score };
      })
      .sort((a, b) => b.score - a.score || b.item.views - a.item.views)
      .map((x) => x.item)
      .slice(0, 10);
  }, [allVideos, video, reactions?.hiddenVideoIds, reactions?.mutedCreators]);

  const longVideosQueue = useMemo(
    () => safeArray<VideoItem>(allVideos).filter((v) => v.type === 'long' && !v.isShort),
    [allVideos]
  );
  const queuedItems = useMemo(
    () =>
      safeArray<string>(playQueueIds)
        .filter((id) => id !== video.id)
        .map((id) => longVideosQueue.find((v) => v.id === id))
        .filter((v): v is VideoItem => Boolean(v)),
    [playQueueIds, longVideosQueue, video.id]
  );
  const currentIdx = longVideosQueue.findIndex((v) => v.id === video.id);
  const prevVideo =
    longVideosQueue.length > 1
      ? longVideosQueue[(currentIdx - 1 + longVideosQueue.length) % longVideosQueue.length]
      : recommended[recommended.length - 1];
  const nextVideo = useMemo(() => {
    if (queuedItems.length > 0) return queuedItems[0];
    if (queueShuffle && longVideosQueue.length > 1) {
      const others = longVideosQueue.filter((v) => v.id !== video.id);
      return others[Math.floor(Math.random() * others.length)] || recommended[0];
    }
    if (longVideosQueue.length > 1) {
      return currentIdx >= 0
        ? longVideosQueue[(currentIdx + 1) % longVideosQueue.length]
        : recommended[0] || longVideosQueue[0];
    }
    return recommended[0];
  }, [queuedItems, queueShuffle, longVideosQueue, video.id, currentIdx, recommended]);
  const isShortMini = Boolean(video.isShort || video.type === 'short');
  const shortMiniQueue = useMemo(
    () =>
      safeArray<VideoItem>(allVibes).filter(
        (v) => v.type === 'short' && Boolean(v.isShort) && !v.isFullMovie
      ),
    [allVibes]
  );
  const shortMiniIdx = shortMiniQueue.findIndex((v) => v.id === video.id);
  const miniPrevVideo =
    isShortMini && shortMiniQueue.length > 1
      ? shortMiniQueue[(shortMiniIdx - 1 + shortMiniQueue.length) % shortMiniQueue.length]
      : prevVideo;
  const miniNextVideo =
    isShortMini && shortMiniQueue.length > 1
      ? shortMiniQueue[(shortMiniIdx + 1) % shortMiniQueue.length]
      : nextVideo;
  navTrackRef.current = { prev: miniPrevVideo, next: miniNextVideo };

  const dualCaption = useMemo(
    () => resolveLiveCaptionLines(video, currentTime, localCaptionLang, customCaptionTag),
    [video, currentTime, localCaptionLang, customCaptionTag]
  );

  const activeCaptionTag = useMemo(
    () => (captionsOn && localCaptionLang !== 'Off' ? getCaptionLangTag(localCaptionLang) : ''),
    [captionsOn, localCaptionLang]
  );

  const filteredCaptionOptions = useMemo(() => {
    const q = captionLangQuery.trim().toLowerCase();
    if (!q) return APP_CAPTION_LANG_OPTIONS;
    return APP_CAPTION_LANG_OPTIONS.filter(
      (o) =>
        o.group === 'off' ||
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        o.searchTerms.toLowerCase().includes(q)
    );
  }, [captionLangQuery]);

  // Strict 0%-start progress calculation
  const progressRatio =
    duration && isFinite(duration) && duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  const isCssLandscapeRotated = fullscreenMode === 'landscape' && isPortraitViewport;
  const isAnyFullscreen = fullscreenMode !== 'none';

  const seekAnchorRef = useRef<{ startCoord: number; startRatio: number } | null>(null);
  const didDragSeekRef = useRef(false);

  const seekProgressFromPointer = (clientX: number, clientY: number, isMove = false) => {
    const track = progressTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const coord = isCssLandscapeRotated ? clientY : clientX;
    const size = isCssLandscapeRotated ? rect.height : rect.width;
    const startEdge = isCssLandscapeRotated ? rect.top : rect.left;
    if (size <= 0) return;

    const el = videoRef.current;
    const targetDur = el?.duration && isFinite(el.duration) && el.duration > 0 ? el.duration : duration || 18;
    const currentRatio = Math.min(1, Math.max(0, currentTime / targetDur));

    let ratio = Math.min(1, Math.max(0, (coord - startEdge) / size));
    if (isMove && seekAnchorRef.current) {
      const delta = coord - seekAnchorRef.current.startCoord;
      if (Math.abs(delta) >= 3) {
        didDragSeekRef.current = true;
      }
      ratio = Math.min(
        1,
        Math.max(0, seekAnchorRef.current.startRatio + (delta / size) * 0.35)
      );
    } else if (!isMove && !didDragSeekRef.current) {
      ratio = Math.min(1, Math.max(0, currentRatio + (ratio - currentRatio) * 0.35));
    }

    const targetSec = ratio * targetDur;
    setCurrentTime(targetSec);
    if (el) {
      el.currentTime = targetSec;
    }
  };

  const karaokeLines = useMemo(() => {
    const rawLyrics = safeArray<{ time: number; line: string }>(video.lyrics)
      .filter((l) => Boolean(l && typeof l.line === 'string' && l.line.trim()))
      .slice()
      .sort((a, b) => a.time - b.time);
    if (rawLyrics.length > 0) {
      return rawLyrics;
    }
    const descLines = (video.description || '')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const totalDur = Math.max(12, duration || video.durationSec || 30);
    if (descLines.length > 0) {
      const step = totalDur / descLines.length;
      return descLines.map((line, idx) => ({
        time: Math.floor(idx * step),
        line,
      }));
    }
    return [{ time: 0, line: video.title }];
  }, [video.lyrics, video.description, video.title, video.durationSec, duration]);

  const activeKaraokeIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < karaokeLines.length; i++) {
      if (currentTime + 0.35 >= karaokeLines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [karaokeLines, currentTime]);

  const activeQualityObj =
    PLAYER_QUALITY_OPTIONS.find((qOpt) => qOpt.value === quality) ||
    (quality === 'Data Saver'
      ? PLAYER_QUALITY_OPTIONS[PLAYER_QUALITY_OPTIONS.length - 1]
      : PLAYER_QUALITY_OPTIONS[0]);

  const sleepStatusLabel =
    localSleepTimerMin === 'end'
      ? 'End of video'
      : sleepTimerRemainingSec && sleepTimerRemainingSec > 0
      ? formatTimeSec(sleepTimerRemainingSec)
      : typeof localSleepTimerMin === 'number'
      ? `${localSleepTimerMin} min`
      : 'Off';

  const settingsBottomSheet =
    !isMiniMode && settingsSheetView !== null ? (
      <div
        className={`${
          isAnyFullscreen ? 'absolute inset-0 z-50' : 'fixed inset-0 z-[120]'
        } flex items-end justify-center bg-black/60 backdrop-blur-[2px]`}
        role="dialog"
        aria-modal="true"
        aria-label="Video Player Settings"
        onClick={(e) => {
          e.stopPropagation();
          setSettingsSheetView(null);
        }}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div
          className={`w-full max-w-lg ${
            isAnyFullscreen ? 'max-h-[84%]' : 'max-h-[78dvh]'
          } rounded-t-2xl bg-white dark:bg-[#161B26] border-t border-slate-200 dark:border-white/10 text-slate-900 dark:text-white shadow-2xl flex flex-col overflow-hidden`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pt-2.5 pb-1.5 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25" />
          </div>

          {settingsSheetView === 'main' && (
            <div className={`overflow-y-auto px-3 ${isAnyFullscreen ? 'pb-4' : 'pb-6'} space-y-2`}>
              <div className="flex items-center justify-between px-1 pb-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Player Options
                </p>
                <span className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF]">
                  {playerMode === 'audio' ? '🎧 Audio Background Mode' : activeQualityObj.summary}
                </span>
              </div>

              {/* 1. Audio Mode (Background Play) Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={playerMode === 'audio'}
                onClick={() => toggleAudioMode()}
                className="w-full min-h-[50px] px-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Headphones className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">Audio Mode (Background Play)</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {playerMode === 'audio'
                        ? 'Plays with screen off & outside PlayVibe'
                        : 'Hide video & keep continuous audio playing'}
                    </span>
                  </span>
                </span>
                <span
                  className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    playerMode === 'audio'
                      ? 'bg-[#0284C7] dark:bg-[#00D2FF] justify-end'
                      : 'bg-slate-300 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              {/* 2. Sound / Volume & Boost (0% Mute to 200% Gain Boost) */}
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => toggleSound(e)}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                        isMuted || soundPercent === 0
                          ? 'bg-rose-500 text-white'
                          : 'bg-[#0284C7]/15 text-[#0284C7] dark:bg-[#00D2FF]/15 dark:text-[#00D2FF]'
                      }`}
                      aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                    >
                      {isMuted || soundPercent === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight">Sound / Volume &amp; Boost</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isMuted || soundPercent === 0
                          ? 'Muted · Slide right or tap speaker'
                          : soundPercent > 100
                          ? `Boosted +${soundPercent - 100}% Web Audio Gain ⚡`
                          : 'Standard Volume'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 text-xs font-mono-tabular font-extrabold shrink-0">
                    {isMuted ? '0%' : `${soundPercent}%`}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={5}
                    value={isMuted ? 0 : soundPercent}
                    onChange={(e) => handleSoundPercentChange(Number(e.target.value))}
                    aria-label="Sound volume and boost"
                    className="flex-1 h-2 accent-[#00D2FF] cursor-pointer"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    {(
                      [
                        { id: '1x' as BoostLevel, label: '100%' },
                        { id: '1.4x' as BoostLevel, label: '140%' },
                        { id: '2.0x' as BoostLevel, label: '200%' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectBoostLevel(opt.id)}
                        className={`h-6 px-2 rounded-full text-[10px] font-extrabold border transition-colors ${
                          !isMuted && boostLevel === opt.id
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#090D16]'
                            : 'bg-white dark:bg-white/10 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Playback Speed (0.5x, 1x, 1.25x, 1.5x, 2x) */}
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2.5 text-sm font-bold">
                    <Gauge className="w-4.5 h-4.5 text-slate-700 dark:text-slate-200 shrink-0" />
                    <span>Playback Speed</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsSheetView('speed')}
                    className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-0.5"
                  >
                    <span>All ({playbackRate === 1 ? '1x' : `${playbackRate}x`})</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[0.5, 1, 1.25, 1.5, 2].map((spd) => {
                    const active = Math.abs(playbackRate - spd) < 0.01;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => {
                          setPlaybackRate(spd);
                          if (videoRef.current) {
                            videoRef.current.defaultPlaybackRate = spd;
                            videoRef.current.playbackRate = spd;
                          }
                          showToast(`Playback Speed: ${spd}x`);
                        }}
                        className={`h-8 rounded-lg text-xs font-extrabold border transition-colors ${
                          active
                            ? 'bg-[#0284C7] dark:bg-[#00D2FF] border-[#0284C7] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                            : 'bg-white dark:bg-white/10 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[#00D2FF]'
                        }`}
                      >
                        {spd}x
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Video Quality (Auto, 1080p, 720p, 480p + Full Picker) */}
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2.5 text-sm font-bold">
                    <SlidersHorizontal className="w-4.5 h-4.5 text-slate-700 dark:text-slate-200 shrink-0" />
                    <span>Video Quality</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsSheetView('quality')}
                    className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-0.5"
                  >
                    <span>{activeQualityObj.summary}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Auto', '1080p', '720p', '480p'] as QualityLevel[]).map((qVal) => {
                    const active = quality === qVal;
                    return (
                      <button
                        key={qVal}
                        type="button"
                        onClick={() => {
                          setQuality(qVal);
                          onChangeQuality?.(qVal);
                          onToggleDataSaver?.(false);
                          showToast(`Video Quality: ${qVal}`);
                        }}
                        className={`h-8 rounded-lg text-xs font-extrabold border transition-colors ${
                          active
                            ? 'bg-[#0284C7] dark:bg-[#00D2FF] border-[#0284C7] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                            : 'bg-white dark:bg-white/10 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[#00D2FF]'
                        }`}
                      >
                        {qVal}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Loop Video Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={loopVideo}
                onClick={() => {
                  const next = !loopVideo;
                  setLoopVideo(next);
                  showToast(next ? 'Loop Video ON 🔁' : 'Loop Video OFF');
                }}
                className="w-full min-h-[46px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Repeat className="w-5 h-5 text-slate-700 dark:text-slate-200 shrink-0" />
                  <span className="text-sm font-semibold">Loop Video</span>
                </span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    loopVideo
                      ? 'bg-[#0284C7] dark:bg-[#00D2FF] justify-end'
                      : 'bg-slate-300 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              <hr className="border-slate-200 dark:border-white/10 my-1" />

              {/* Additional Tools (Autoplay, Captions, Lyrics, Resize, Rotate, Data Saver, Sleep Timer, Lock) */}
              <div className="grid grid-cols-4 gap-1.5 px-1 py-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoplayNext;
                    setAutoplayNext(next);
                    if (!next) setUpNextState(null);
                    onToggleAutoplay?.(next);
                    showToast(next ? 'Autoplay ON ⏯' : 'Autoplay OFF');
                  }}
                  className={`py-2 px-1 rounded-xl border text-[10.5px] font-bold flex flex-col items-center gap-1 ${
                    autoplayNext
                      ? 'bg-[#0284C7]/10 border-[#0284C7]/50 text-[#0284C7] dark:text-[#00D2FF]'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Play className="w-4 h-4" />
                  <span>Autoplay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsSheetView('captions')}
                  className={`py-2 px-1 rounded-xl border text-[10.5px] font-bold flex flex-col items-center gap-1 ${
                    captionsOn
                      ? 'bg-[#0284C7]/10 border-[#0284C7]/50 text-[#0284C7] dark:text-[#00D2FF]'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Captions className="w-4 h-4" />
                  <span>Captions</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setSettingsSheetView(null);
                    handleCycleResizeMode(e);
                  }}
                  className="py-2 px-1 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold flex flex-col items-center gap-1"
                >
                  <Scan className="w-4 h-4" />
                  <span>{videoResizeMode === 'fit' ? 'Fit' : videoResizeMode === 'fill' ? 'Zoom' : 'Stretch'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setSettingsSheetView(null);
                    void handleManualRotate(e);
                  }}
                  className="py-2 px-1 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold flex flex-col items-center gap-1"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>Rotate</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setKaraokeOpen((k) => !k);
                  setSettingsSheetView(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Mic className="w-5 h-5 text-slate-700 dark:text-slate-200 shrink-0" />
                  <span className="text-sm font-semibold">Live Karaoke Lyrics</span>
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {karaokeOpen ? 'Shown' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !ambientMode;
                  onToggleAmbientMode?.(next);
                  showToast(next ? 'Ambient Mode ON ✨' : 'Ambient Mode OFF');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Sparkles className="w-5 h-5 text-slate-700 dark:text-slate-200 shrink-0" />
                  <span className="text-sm font-semibold">Ambient mode</span>
                </span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    ambientMode
                      ? 'bg-[#0284C7] dark:bg-[#00D2FF] justify-end'
                      : 'bg-slate-300 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsSheetView(null);
                  setTouchLocked(true);
                  setControlsVisible(false);
                  showToast('Screen Locked 🔒');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Lock className="w-5 h-5 text-slate-700 dark:text-slate-200 shrink-0" />
                  <span className="text-sm font-semibold">Lock screen</span>
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tap to lock
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !dataSaver;
                  if (next) {
                    setQuality('360p');
                    onChangeQuality?.('360p');
                  } else if (quality === '360p' || quality === 'Data Saver' || quality === '144p') {
                    setQuality('Auto');
                    onChangeQuality?.('Auto');
                  }
                  onToggleDataSaver?.(next);
                  showToast(next ? '📶 Mobile Data Saver ON (360p lock)' : 'Mobile Data Saver OFF');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Wifi className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span className="text-sm font-semibold">Mobile Data Saver</span>
                </span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    dataSaver
                      ? 'bg-emerald-500 justify-end'
                      : 'bg-slate-300 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsSheetView('sleep')}
                className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Timer className="w-5 h-5 text-amber-500 shrink-0" />
                  <span className="text-sm font-semibold">Sleep timer</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  <span>{sleepStatusLabel}</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}

          {settingsSheetView === 'quality' && (
            <>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSettingsSheetView('main')}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
                    aria-label="Back to settings"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <p className="text-sm font-extrabold truncate">Quality for current video</p>
                </div>
                {dataSaver && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300 shrink-0">
                    Data Saver Active
                  </span>
                )}
              </div>
              <div className={`overflow-y-auto px-2 py-1.5 ${isAnyFullscreen ? 'pb-4' : 'pb-6'} space-y-0.5`}>
                {/* 1-Tap Smart Data-Saver Quality Lock Switch */}
                <button
                  type="button"
                  onClick={() => {
                    const nextLocked = !(dataSaver && (quality === '360p' || quality === 'Data Saver' || quality === '144p'));
                    if (nextLocked) {
                      setQuality('360p');
                      onChangeQuality?.('360p');
                      onToggleDataSaver?.(true);
                      showToast('Smart Data-Saver Lock: 360p ON 📶');
                    } else {
                      setQuality('Auto');
                      onChangeQuality?.('Auto');
                      onToggleDataSaver?.(false);
                      showToast('Auto / HD / 4K Quality Unlocked ✨');
                    }
                    setSettingsSheetView(null);
                  }}
                  className="w-full px-3 py-2.5 mb-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                      Smart Data-Saver Quality Lock (360p)
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {dataSaver ? 'Locked to 360p to save mobile data · Tap to unlock HD/4K' : 'Tap to lock playback to 360p Data Saver'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                      dataSaver
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 dark:bg-white/15 text-slate-800 dark:text-white'
                    }`}
                  >
                    {dataSaver ? '360p LOCKED' : 'AUTO / 4K'}
                  </span>
                </button>

                {PLAYER_QUALITY_OPTIONS.map((qOpt) => {
                  const isSelected =
                    quality === qOpt.value || (quality === 'Data Saver' && qOpt.value === '144p');
                  return (
                    <button
                      key={qOpt.value}
                      type="button"
                      onClick={() => {
                        setQuality(qOpt.value);
                        onChangeQuality?.(qOpt.value);
                        if (qOpt.value === 'Auto' || qOpt.value === '720p' || qOpt.value === '1080p' || qOpt.value === '2160p') {
                          onToggleDataSaver?.(false);
                        }
                        setSettingsSheetView(null);
                        showToast(`Quality: ${qOpt.summary}`);
                      }}
                      className={`w-full min-h-[46px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-white/10'
                          : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 flex items-center justify-center shrink-0">
                          {isSelected && (
                            <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold">{qOpt.label}</span>
                            {qOpt.badge && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/15 text-[10px] font-extrabold text-slate-800 dark:text-white">
                                {qOpt.badge}
                              </span>
                            )}
                          </div>
                          {qOpt.subtitle && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              {qOpt.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {settingsSheetView === 'captions' && (
            <>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCaptionLangQuery('');
                    setSettingsSheetView('main');
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Back to settings"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold truncate">Live Captions (CC)</p>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                    All {APP_CAPTION_LANG_OPTIONS.length - 1} app languages
                  </p>
                </div>
              </div>
              <div className="px-3 py-2 border-b border-slate-200/70 dark:border-white/10 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={captionLangQuery}
                    onChange={(e) => setCaptionLangQuery(e.target.value)}
                    placeholder="Search language (Odia, Hindi, Tamil...)"
                    className="w-full h-9 pl-8 pr-8 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00D2FF]/60 pv-caption-font"
                  />
                  {captionLangQuery && (
                    <button
                      type="button"
                      onClick={() => setCaptionLangQuery('')}
                      aria-label="Clear language search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className={`overflow-y-auto px-2 py-1.5 ${isAnyFullscreen ? 'pb-4' : 'pb-6'} space-y-0.5`}>
                {(['off', 'indian', 'world'] as const).map((groupKey) => {
                  const groupItems = filteredCaptionOptions.filter((o) => o.group === groupKey);
                  if (groupItems.length === 0) return null;
                  return (
                    <React.Fragment key={groupKey}>
                      {groupKey !== 'off' && (
                        <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {groupKey === 'indian' ? 'Indian Languages' : 'World Languages'}
                        </p>
                      )}
                      {groupItems.map((opt) => {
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
                              setCustomCaptionTag(null);
                              onChangeCaptionLang?.(opt.value);
                              const turnOn = opt.value !== 'Off';
                              setCaptionsOn(turnOn);
                              setCaptionLangQuery('');
                              setSettingsSheetView(null);
                              resetHideTimer();
                              showToast(
                                turnOn
                                  ? `Live Captions: ${getCaptionLangLabel(opt.value)} ✓`
                                  : 'Captions OFF'
                              );
                            }}
                            className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between gap-3 text-left transition-colors pv-caption-font ${
                              isSelected
                                ? 'bg-slate-100 dark:bg-white/10 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-white/5'
                            }`}
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <span className="w-5 flex items-center justify-center shrink-0">
                                {isSelected && (
                                  <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                                )}
                              </span>
                              <span className="text-sm font-semibold truncate">{opt.label}</span>
                            </span>
                            {opt.value !== 'Off' && (
                              <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                                {opt.shortTag}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
                {filteredCaptionOptions.length <= 1 && captionLangQuery.trim() && (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    No matching language found
                  </p>
                )}
              </div>
            </>
          )}

          {settingsSheetView === 'speed' && (
            <>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSettingsSheetView('main')}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Back to settings"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <p className="text-sm font-extrabold">Playback speed</p>
              </div>
              <div className={`overflow-y-auto px-2 py-1.5 ${isAnyFullscreen ? 'pb-4' : 'pb-6'} space-y-0.5`}>
                {SPEED_OPTIONS.map((opt) => {
                  const isSelected = Math.abs(playbackRate - opt.value) < 0.01;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setPlaybackRate(opt.value);
                        if (videoRef.current) {
                          videoRef.current.defaultPlaybackRate = opt.value;
                          videoRef.current.playbackRate = opt.value;
                        }
                        setSettingsSheetView(null);
                        showToast(`Speed: ${opt.value === 1 ? 'Normal (1x)' : `${opt.value}x`}`);
                      }}
                      className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-white/10 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="w-5 flex items-center justify-center shrink-0">
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </span>
                      <span className="text-sm font-semibold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {settingsSheetView === 'sleep' && (
            <>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSettingsSheetView('main')}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Back to settings"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <p className="text-sm font-extrabold">Sleep timer</p>
              </div>
              <div className={`overflow-y-auto px-2 py-1.5 ${isAnyFullscreen ? 'pb-4' : 'pb-6'} space-y-0.5`}>
                {SLEEP_TIMER_OPTIONS.map((opt) => {
                  const isSelected = (localSleepTimerMin ?? null) === opt.mins;
                  return (
                    <button
                      key={String(opt.mins)}
                      type="button"
                      onClick={() => {
                        setLocalSleepTimerMin(opt.mins);
                        onSelectSleepTimer?.(opt.mins);
                        setSettingsSheetView(null);
                        if (!onSelectSleepTimer) {
                          showToast(
                            opt.mins === 'end'
                              ? 'Sleep Timer: Pause at end of video ⏱️'
                              : opt.mins
                              ? `Sleep Timer set for ${opt.mins} min ⏱️`
                              : 'Sleep Timer turned off'
                          );
                        }
                      }}
                      className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-white/10 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="w-5 flex items-center justify-center shrink-0">
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </span>
                      <span className="text-sm font-semibold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    ) : null;

  return (
    <div
      style={
        isMiniMode || isAnyFullscreen
          ? undefined
          : {
              height: '100dvh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              transform:
                dragOffsetY > 0
                  ? `translate3d(0, ${dragOffsetY * 0.78}px, 0) scale(${Math.max(
                      0.88,
                      1 - dragOffsetY * 0.00058
                    )})`
                  : 'translate3d(0, 0, 0) scale(1)',
              borderRadius: dragOffsetY > 8 ? '14px' : undefined,
              boxShadow: dragOffsetY > 8 ? '0 24px 60px rgba(9, 13, 22, 0.42)' : undefined,
              transition:
                dragOffsetY > 0
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 200ms ease',
            }
      }
      className={
        isMiniMode
          ? 'contents'
          : `bg-[#FFFFFF] dark:bg-[#0D1021] text-[#0F0F0F] dark:text-white ${
              theaterEntering && !isAnyFullscreen ? 'pv-theater-3d-zoom' : ''
            }`
      }
    >
      {toastMsg && !isMiniMode && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[10060] px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/50 text-xs font-semibold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Exact YouTube 16:9 Video Player OR Modern YouTube-Style Mini-Player Bar */}
      <div
        ref={playerWrapperRef}
        onPointerDown={
          isMiniMode
            ? (e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                suppressMiniTapRef.current = false;
                miniDragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  startTime: Date.now(),
                  baseX: miniOffset.x,
                  baseY: miniOffset.y,
                  moved: false,
                };
              }
            : undefined
        }
        onPointerMove={
          isMiniMode
            ? (e) => {
                const drag = miniDragRef.current;
                if (!drag.active) return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                if (!drag.moved && Math.hypot(dx, dy) > 8) {
                  drag.moved = true;
                  suppressMiniTapRef.current = true;
                  setIsMiniDragging(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }
                if (drag.moved) {
                  const vw = typeof window !== 'undefined' ? window.innerWidth : 412;
                  const vh = typeof window !== 'undefined' ? window.innerHeight : 915;
                  const miniW = 210;
                  const miniH = Math.round((miniW * 9) / 16);
                  const bottomInset = bottomNavHidden ? 16 : 76;
                  const minX = -Math.max(0, vw - miniW - 24);
                  const maxX = 0;
                  const minY = -Math.max(0, vh - miniH - bottomInset - 16);
                  const maxY = bottomNavHidden ? 4 : 60;
                  setMiniOffset({
                    x: Math.min(maxX, Math.max(minX, drag.baseX + dx)),
                    y: Math.min(maxY, Math.max(minY, drag.baseY + dy)),
                  });
                }
              }
            : undefined
        }
        onPointerUp={
          isMiniMode
            ? (e) => {
                const drag = miniDragRef.current;
                if (!drag.active) return;
                drag.active = false;
                setIsMiniDragging(false);
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore unsupported pointer capture errors
                }
                if (drag.moved) {
                  const dx = e.clientX - drag.startX;
                  const dy = e.clientY - drag.startY;
                  const vw = typeof window !== 'undefined' ? window.innerWidth : 412;
                  const vh = typeof window !== 'undefined' ? window.innerHeight : 915;
                  const miniW = 210;
                  const miniH = Math.round((miniW * 9) / 16);
                  const bottomInset = bottomNavHidden ? 16 : 76;
                  const minX = -Math.max(0, vw - miniW - 24);
                  const maxX = 0;
                  const minY = -Math.max(0, vh - miniH - bottomInset - 16);
                  const maxY = bottomNavHidden ? 4 : 60;
                  setMiniOffset({
                    x: Math.min(maxX, Math.max(minX, drag.baseX + dx)),
                    y: Math.min(maxY, Math.max(minY, drag.baseY + dy)),
                  });
                  window.setTimeout(() => {
                    suppressMiniTapRef.current = false;
                  }, 60);
                }
              }
            : undefined
        }
        onPointerCancel={
          isMiniMode
            ? () => {
                miniDragRef.current.active = false;
                setIsMiniDragging(false);
              }
            : undefined
        }
        onClick={
          isMiniMode
            ? (e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                if (suppressMiniTapRef.current) return;
                if (miniControlsVisible) {
                  clearMiniHideTimer();
                  setMiniControlsVisible(false);
                } else {
                  resetMiniHideTimer();
                }
              }
            : undefined
        }
        style={
          isMiniMode
            ? {
                transform:
                  miniOffset.x !== 0 || miniOffset.y !== 0
                    ? `translate3d(${miniOffset.x}px, ${miniOffset.y}px, 0)`
                    : undefined,
                transition: isMiniDragging
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), bottom 280ms cubic-bezier(0.22, 1, 0.36, 1)',
                touchAction: 'none',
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
                transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : 'translateY(0)',
                transition: dragOffsetY > 0 ? 'none' : 'transform 200ms ease-out',
              }
            : {
                flexShrink: 0,
                position: 'relative',
                zIndex: 40,
                width: '100%',
                background: '#000',
              }
        }
        className={
          isMiniMode
            ? `fixed right-3 ${
                bottomNavHidden ? 'bottom-[16px]' : 'bottom-[76px]'
              } z-[80] w-[210px] aspect-video rounded-2xl shadow-[0_14px_38px_rgba(0,0,0,0.68)] border border-white/20 bg-black overflow-hidden select-none cursor-grab active:cursor-grabbing`
            : undefined
        }
      >
        <div
          style={
            isMiniMode
              ? {
                  width: '100%',
                  height: '100%',
                  position: 'relative',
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
          className={`relative ${
            isMiniMode
              ? 'w-full h-full'
              : !isAnyFullscreen && ambientMode
              ? 'overflow-visible'
              : ''
          }`}
        >
        {/* Ambient Cinema Glow Halo (projects soft color aura behind & around 16:9 frame) */}
        {!isMiniMode && !isAnyFullscreen && ambientMode && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -top-2 -bottom-6 z-0 overflow-hidden"
          >
            <img
              src={video.thumbnailUrl}
              alt=""
              className="w-full h-full object-cover blur-3xl scale-110 opacity-45 dark:opacity-60 transition-opacity duration-700"
            />
            <div
              className="absolute inset-0 transition-colors duration-1000"
              style={{
                background: `radial-gradient(ellipse at center, ${
                  ambientRgb || 'rgba(0, 210, 255, 0.34)'
                } 0%, rgba(139, 92, 246, 0.18) 45%, transparent 78%)`,
              }}
            />
          </div>
        )}
        <div
          onTouchStart={isMiniMode ? undefined : handleTouchStart}
          onTouchMove={isMiniMode ? undefined : handleTouchMove}
          onTouchEnd={isMiniMode ? undefined : handleTouchEnd}
          onMouseDown={isMiniMode ? undefined : handlePlayerMouseDown}
          style={
            isMiniMode
              ? {
                  width: '100%',
                  height: '100%',
                  background: '#000',
                }
              : isAnyFullscreen
              ? { touchAction: 'none' }
              : {
                  width: '100%',
                  aspectRatio: '16 / 9',
                  maxHeight: '65dvh',
                  background: '#000',
                  touchAction: 'none',
                }
          }
          className={`relative z-10 bg-gradient-to-br from-[#14172B] via-[#12131A] to-[#1E1638] overflow-hidden select-none ${
            isMiniMode
              ? 'w-full h-full'
              : isAnyFullscreen
              ? 'w-full flex-1 mx-auto'
              : 'w-full md:max-w-5xl mx-auto'
          }`}
        >
          {video.youtubeId ? (
            <iframe
              key={video.id}
              src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&rel=0`}
              title={video.title}
              className={`w-full h-full border-0 ${isMiniMode ? 'pointer-events-none' : ''}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <>
              <audio
                key={activeDubTrack?.audioUrl || 'orig-audio'}
                ref={dubAudioRef}
                src={activeDubTrack?.audioUrl || undefined}
                preload="auto"
                className="hidden"
              />
              <video
                key={`${video.id}:${activeVideoSrc || ''}`}
                ref={videoRef}
                src={activeVideoSrc || undefined}
                poster={video.thumbnailUrl}
                preload="auto"
                playsInline
                webkit-playsinline="true"
                loop={loopVideo || isHealedWebmRef.current || isShortMini}
                autoPlay={!initialPaused}
                style={{ transform: 'scale(1)' }}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  const d = e.currentTarget.duration || video.durationSec || 18;
                  if (!isDraggingProgress) {
                    setCurrentTime(t);
                  }
                  setDuration(d);
                  const dubEl = dubAudioRef.current;
                  if (dubEl && activeDubTrackUrlRef.current) {
                    if (!e.currentTarget.muted) e.currentTarget.muted = true;
                    if (Math.abs(dubEl.currentTime - t) > 0.18) {
                      dubEl.currentTime = t;
                    }
                    if (!e.currentTarget.paused && dubEl.paused) {
                      dubEl.play().catch(() => {});
                    }
                  }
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
                  syncVideoBufferedRanges(e.currentTarget);
                  const sec = Math.floor(t);
                  if (sec > 0 && sec % 3 === 0 && lastSavedSecRef.current !== sec) {
                    lastSavedSecRef.current = sec;
                    onSaveProgress(video.id, t, d);
                    // Periodically extend the rolling 2-minute (120s) offline buffer ahead of playback
                    if (
                      !video.isShort &&
                      video.type === 'long' &&
                      !video.youtubeId &&
                      isOnline &&
                      sec - lastRollingPrefetchSecRef.current >= 30
                    ) {
                      lastRollingPrefetchSecRef.current = sec;
                      const cleanBufUrl = resolveHealthyStreamUrl(video.videoUrl || '');
                      void preloadLongVideoOfflineBuffer(cleanBufUrl, {
                        currentTimeSec: t,
                        durationSec: d,
                        signal: bufferAbortRef.current?.signal,
                      });
                    }
                    if (
                      typeof navigator !== 'undefined' &&
                      'mediaSession' in navigator &&
                      typeof navigator.mediaSession.setPositionState === 'function' &&
                      isFinite(d) &&
                      d > 0
                    ) {
                      try {
                        navigator.mediaSession.setPositionState({
                          duration: d,
                          playbackRate: e.currentTarget.playbackRate || 1,
                          position: Math.min(d, Math.max(0, t)),
                        });
                      } catch {
                        // ignore unsupported MediaSession position state
                      }
                    }
                  }
                }}
                onProgress={(e) => {
                  syncVideoBufferedRanges(e.currentTarget);
                }}
                onWaiting={(e) => {
                  syncVideoBufferedRanges(e.currentTarget);
                  if (bufferedAheadSec >= 1 || playingFromOfflineBlob) {
                    setIsStalledWithBuffer(true);
                  }
                }}
                onStalled={(e) => {
                  syncVideoBufferedRanges(e.currentTarget);
                  if (bufferedAheadSec >= 1 || playingFromOfflineBlob) {
                    setIsStalledWithBuffer(true);
                  }
                }}
                onSeeking={(e) => {
                  const dubEl = dubAudioRef.current;
                  if (dubEl && activeDubTrackUrlRef.current) {
                    dubEl.currentTime = e.currentTarget.currentTime;
                  }
                }}
                onSeeked={(e) => {
                  const dubEl = dubAudioRef.current;
                  if (dubEl && activeDubTrackUrlRef.current) {
                    dubEl.currentTime = e.currentTarget.currentTime;
                    if (!e.currentTarget.paused && dubEl.paused) {
                      dubEl.play().catch(() => {});
                    }
                  }
                }}
                onRateChange={(e) => {
                  const dubEl = dubAudioRef.current;
                  if (dubEl && activeDubTrackUrlRef.current) {
                    dubEl.playbackRate = e.currentTarget.playbackRate || 1;
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
                  const el = e.currentTarget;
                  setIsAudioOnlyMedia(video.mediaType === 'audio' || el.videoWidth === 0);
                  if (activeDubTrackUrlRef.current) {
                    el.muted = true;
                  } else if (!userMutedRef.current) {
                    el.removeAttribute('muted');
                    el.muted = false;
                    applyAudioGainPercent(el, soundPercent, eqPreset);
                    setIsMuted(false);
                  }
                  setDuration(el.duration || video.durationSec || 18);
                  el.playbackRate = isHoldBoostRef.current ? 2.0 : playbackRate;
                  const resumeState = pendingResumeRef.current;
                  if (resumeState) {
                    pendingResumeRef.current = null;
                    if (resumeState.time > 0) {
                      const maxSeek = el.duration && isFinite(el.duration) ? Math.max(0, el.duration - 0.5) : resumeState.time;
                      el.currentTime = Math.min(resumeState.time, maxSeek);
                    }
                    if (resumeState.shouldPlay && !userPausedRef.current) {
                      el.play().catch(() => {});
                    }
                  } else if (startAtSec && startAtSec > 0 && el.currentTime < 1) {
                    el.currentTime = Math.min(startAtSec, Math.max(0, (el.duration || startAtSec) - 1));
                  }
                }}
                  onCanPlay={(e) => {
                    if (stallGuardRef.current) window.clearTimeout(stallGuardRef.current);
                    syncVideoBufferedRanges(e.currentTarget);
                    if (isOnline && !isSlowNetwork) {
                      setIsStalledWithBuffer(false);
                    }
                    const el = e.currentTarget;
                    applyAudioGainPercent(el, soundPercent, eqPreset);
                    if (activeDubTrackUrlRef.current) {
                      el.muted = true;
                    } else if (!userMutedRef.current) {
                      el.removeAttribute('muted');
                      el.muted = false;
                    }
                  }}
                  onError={() => {
                    healVideoPlayback();
                  }}
                  onPlay={(e) => {
                    userPausedRef.current = false;
                    const rate = isHoldBoostRef.current ? 2.0 : playbackRate;
                    e.currentTarget.playbackRate = rate;
                    if (activeDubTrackUrlRef.current && dubAudioRef.current) {
                      e.currentTarget.muted = true;
                      dubAudioRef.current.playbackRate = rate;
                      dubAudioRef.current.currentTime = e.currentTarget.currentTime;
                      dubAudioRef.current.muted = userMutedRef.current;
                      applyAudioGainPercent(dubAudioRef.current, soundPercent, eqPreset);
                      dubAudioRef.current.play().catch(() => {});
                    } else {
                      applyAudioGainPercent(e.currentTarget, soundPercent, eqPreset);
                    }
                    setIsPlaying(true);
                    resetHideTimer();
                  }}
                  onPlaying={(e) => {
                    userPausedRef.current = false;
                    const rate = isHoldBoostRef.current ? 2.0 : playbackRate;
                    e.currentTarget.playbackRate = rate;
                    if (activeDubTrackUrlRef.current && dubAudioRef.current) {
                      e.currentTarget.muted = true;
                      dubAudioRef.current.playbackRate = rate;
                      if (dubAudioRef.current.paused) dubAudioRef.current.play().catch(() => {});
                    }
                    setIsPlaying(true);
                    resetHideTimer();
                  }}
                  onPause={(e) => {
                    const el = e.currentTarget;
                    if (
                      !userPausedRef.current &&
                      !el.ended &&
                      document.pictureInPictureElement !== el &&
                      (playerMode === 'audio' || bgAudioMode || document.visibilityState === 'visible')
                    ) {
                      el.play().catch(() => {});
                      return;
                    }
                    if (dubAudioRef.current && !dubAudioRef.current.paused) {
                      dubAudioRef.current.pause();
                    }
                    setIsPlaying(false);
                  }}
                  onEnded={() => {
                    const el = videoRef.current;
                    if (dubAudioRef.current && !dubAudioRef.current.paused) {
                      dubAudioRef.current.pause();
                    }
                    if (localSleepTimerMin === 'end') {
                      userPausedRef.current = true;
                      setIsPlaying(false);
                      setUpNextState(null);
                      setLocalSleepTimerMin(null);
                      onSelectSleepTimer?.(null);
                      showToast('Sleep Timer: Paused at end of video 😴');
                      return;
                    }
                    if ((loopVideo || (queueLoop && (!queuedItems.length || longVideosQueue.length <= 1))) && el) {
                      el.currentTime = 0;
                      el.play().catch(() => {});
                      if (dubAudioRef.current && activeDubTrackUrlRef.current) {
                        dubAudioRef.current.currentTime = 0;
                        dubAudioRef.current.play().catch(() => {});
                      }
                      setIsPlaying(true);
                      return;
                    }
                    setIsPlaying(false);
                    if (autoplayNext && nextVideo && nextVideo.id !== video.id) {
                      setControlsVisible(false);
                      setUpNextState({ target: nextVideo, secondsLeft: 5 });
                    }
                  }}
                  className={`w-full h-full transition-opacity duration-200 ${
                    isMiniMode || videoResizeMode === 'fill'
                      ? 'object-cover'
                      : videoResizeMode === 'stretch'
                      ? 'object-fill'
                      : 'object-contain'
                  } ${playerMode === 'audio' && !isMiniMode ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                />

              {/* Crisp Cover Art Backdrop for MP3 + Cover Image Audio Uploads in Video Mode */}
              {isAudioOnlyMedia && playerMode === 'video' && (
                <div className="absolute inset-0 z-1 pointer-events-none flex items-center justify-center bg-black">
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 blur-2xl scale-110"
                  />
                  <SmartImage
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className={`relative z-10 w-full h-full ${
                      isMiniMode || videoResizeMode === 'fill'
                        ? 'object-cover'
                        : videoResizeMode === 'stretch'
                        ? 'object-fill'
                        : 'object-contain'
                    }`}
                  />
                </div>
              )}

              {/* Dedicated 🎧 Audio Mode Listening Stage + 5-Band Web Audio Equalizer + 200% Booster */}
              {!isMiniMode && playerMode === 'audio' && (
                <div
                  onClick={() => toggleControlsCleanly()}
                  className="absolute inset-0 z-25 bg-gradient-to-br from-[#090D16] via-[#131B36] to-[#1D1030] flex flex-col items-center justify-center p-3 sm:p-4 text-white overflow-y-auto pointer-events-auto"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-20 blur-2xl scale-110 pointer-events-none"
                  />
                  <div className="relative z-10 w-full max-w-lg space-y-2.5 my-auto">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="relative shrink-0">
                        <div
                          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-0.5 bg-gradient-to-tr from-[#06B6D4] via-[#8B5CF6] to-[#F59E0B] shadow-xl ${
                            isPlaying ? 'animate-[spin_9s_linear_infinite]' : ''
                          }`}
                        >
                          <SmartImage
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="w-full h-full rounded-full object-cover"
                          />
                        </div>
                        <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#090D16] border border-[#0EA5E9] flex items-center justify-center shadow">
                          <Disc3 className="w-3.5 h-3.5 text-[#0EA5E9]" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0EA5E9]/20 border border-[#0EA5E9]/45 text-[10px] font-extrabold text-[#38BDF8]">
                            <Headphones className="w-3 h-3" />
                            <span>Audio-Only · Background Play</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePlay(e);
                              }}
                              className="h-6 px-2.5 rounded-full bg-[#00D2FF] hover:bg-[#38BDF8] text-[#090D16] text-[10px] font-extrabold inline-flex items-center gap-1 shadow"
                              aria-label={isPlaying ? 'Pause Audio' : 'Play Audio'}
                            >
                              {isPlaying ? (
                                <>
                                  <Pause className="w-3 h-3 fill-current" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Play</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPlayerMode('video');
                                showToast('🎬 Switched to Video');
                              }}
                              className="h-6 px-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold text-white"
                            >
                              🎬 Video
                            </button>
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm font-extrabold truncate text-white">
                          {video.title}
                        </p>
                        <p className="text-[10px] text-slate-300 truncate">
                          {video.channelName} · {soundPercent}%{soundPercent > 100 ? ' ⚡' : ''}
                        </p>
                      </div>
                    </div>

                    {/* Interactive 5-Band Sound Equalizer & Visualizer Bars */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onPointerUp={(e) => e.stopPropagation()}
                      className="rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                          <Sliders className="w-3 h-3" />
                          <span>Audio Visualizer &amp; 5-Band EQ</span>
                        </span>
                        <span className="text-[10px] font-mono-tabular font-bold text-emerald-300">
                          {isPlaying ? '● Playing in Background' : 'Paused'}
                        </span>
                      </div>

                      {/* 5-Band Frequency Visualizer Bars */}
                      <div className="grid grid-cols-5 gap-1.5 items-end h-10 px-1 pt-1">
                        {EQ_BANDS.map((band, idx) => {
                          const dbGain = EQ_PRESETS[eqPreset].gains[idx] ?? 0;
                          const heightPct = Math.min(100, Math.max(22, Math.round(((dbGain + 6) / 16) * 100)));
                          return (
                            <div key={band.freq} className="flex flex-col items-center gap-0.5 h-full justify-end">
                              <div className="w-full max-w-[26px] h-7 rounded-md bg-white/10 flex items-end overflow-hidden p-0.5">
                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full rounded-sm bg-gradient-to-t from-[#06B6D4] via-[#38BDF8] to-[#8B5CF6] transition-all duration-300 ${
                                    isPlaying ? 'opacity-100 animate-pulse' : 'opacity-55'
                                  }`}
                                />
                              </div>
                              <span className="text-[8.5px] font-mono-tabular text-slate-300 leading-none">
                                {band.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* 4 EQ Presets */}
                      <div className="grid grid-cols-4 gap-1">
                        {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((presetKey) => {
                          const p = EQ_PRESETS[presetKey];
                          const active = eqPreset === presetKey;
                          return (
                            <button
                              key={presetKey}
                              type="button"
                              onClick={() => handleSelectEqPreset(presetKey)}
                              className={`h-7 px-1.5 rounded-lg text-[10px] font-extrabold border truncate transition-colors ${
                                active
                                  ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                                  : 'bg-white/10 border-white/15 text-slate-200 hover:border-[#00D2FF]/60'
                              }`}
                              title={p.label}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Sleek YouTube-Style "Up Next in 5s..." Overlay Card on End */}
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
                        style={{ width: `${Math.min(100, ((6 - Math.max(1, upNextState.secondsLeft)) / 5) * 100)}%` }}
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
                          onConsumeQueueItem?.(target.id);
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

              {/* Live Sleep Timer Countdown Badge + Mobile Data Saver Quick Chip */}
              {!isMiniMode && (localSleepTimerMin === 'end' || (sleepTimerRemainingSec !== null && sleepTimerRemainingSec > 0)) && (
                <div className="absolute top-3 left-3 z-30 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-amber-400/55 text-[10px] font-extrabold text-amber-300 flex items-center gap-1 shadow-lg pointer-events-none">
                  <Timer className="w-3 h-3" />
                  <span className="font-mono-tabular">
                    {localSleepTimerMin === 'end'
                      ? '⏱️ End of video'
                      : `⏱️ ${formatTimeSec(sleepTimerRemainingSec || 0)}`}
                  </span>
                </div>
              )}

              {/* Live Stream Badge Overlay */}
              {!isMiniMode && video.isLive && !controlsVisible && (
                <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full bg-rose-600/90 border border-white/25 text-[10px] font-extrabold text-white flex items-center gap-1.5 shadow-lg pointer-events-none">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>LIVE · {formatCompactCount(liveViewerCount)}</span>
                </div>
              )}

              {/* Live Karaoke Lyrics Translucent Overlay (🎤) */}
              {!isMiniMode && karaokeOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="absolute inset-x-3 top-11 bottom-11 z-35 rounded-2xl bg-[#090D16]/82 backdrop-blur-md border border-cyan-400/35 text-white flex flex-col overflow-hidden shadow-2xl pointer-events-auto"
                >
                  <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-black/30">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mic className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
                      <span className="text-xs font-extrabold truncate">🎤 Live Karaoke Lyrics</span>
                      <span className="text-[10px] text-slate-300 hidden sm:inline">· Tap line to seek</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setKaraokeOpen(false)}
                      className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
                      aria-label="Close Karaoke Lyrics"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-1.5">
                    {karaokeLines.map((item, idx) => {
                      const active = idx === activeKaraokeIndex;
                      return (
                        <button
                          key={`${item.time}-${idx}`}
                          type="button"
                          onClick={() => seekToChapterSec(item.time)}
                          className={`w-full text-left px-3 py-1.5 rounded-xl transition-all flex items-start gap-2.5 ${
                            active
                              ? 'bg-cyan-500/20 border border-[#00D2FF]/50 text-[#00D2FF] font-extrabold shadow-md'
                              : 'hover:bg-white/10 text-slate-200/85 text-xs font-medium'
                          }`}
                        >
                          <span className="text-[10px] font-mono-tabular opacity-70 pt-0.5 shrink-0">
                            {formatTimeSec(item.time)}
                          </span>
                          <span className={active ? 'text-xs sm:text-sm leading-snug' : 'text-xs leading-snug'}>
                            {item.line}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Captions (CC) Compact Translucent Overlay Bar */}
              {!isMiniMode && captionsOn && localCaptionLang !== 'Off' && (
                <div
                  data-testid="live-caption-bar"
                  className={`absolute left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3 py-1 rounded-lg font-medium text-center pointer-events-none transition-all duration-[250ms] ease-out pv-caption-font ${
                    controlsVisible ? 'bottom-12' : 'bottom-3'
                  } ${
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
                  <p className="leading-snug">{dualCaption.primary}</p>
                  {dualCaption.secondary && (
                    <p className="text-[10px] opacity-80 mt-0.5 leading-snug">{dualCaption.secondary}</p>
                  )}
                </div>
              )}

              {/* Persistent Accessibility Player Controls (when enabled in Settings -> Accessibility) */}
              {!isMiniMode && accessibilityControls && !controlsVisible && !touchLocked && (
                <div
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-3 py-1.5 rounded-full bg-black/70 border border-white/25 pointer-events-auto"
                  onPointerUp={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const el = videoRef.current;
                      if (el) el.currentTime = Math.max(0, el.currentTime - 10);
                    }}
                    className="h-7 px-2 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white"
                    aria-label="Rewind 10 seconds"
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const el = videoRef.current;
                      if (!el) return;
                      if (el.paused) {
                        el.play().catch(() => {});
                        setIsPlaying(true);
                      } else {
                        el.pause();
                        setIsPlaying(false);
                      }
                    }}
                    className="w-8 h-8 rounded-full bg-white text-[#090D16] flex items-center justify-center"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const el = videoRef.current;
                      if (el) el.currentTime = Math.min(duration || 9999, el.currentTime + 10);
                    }}
                    className="h-7 px-2 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white"
                    aria-label="Forward 10 seconds"
                  >
                    +10s
                  </button>
                </div>
              )}

              {/* Press-and-Hold 2x Fast Forward Badge */}
              {!isMiniMode && isHold2x && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-black/80 border border-[#00D2FF] text-xs font-extrabold text-white shadow-[0_0_20px_rgba(0,210,255,0.65)] flex items-center gap-1.5 pointer-events-none animate-pulse">
                  <span>2X Speed &gt;&gt; ⚡</span>
                </div>
              )}

              {/* PLAYit-Style Resize / Rotate Status Badge (Fit, Fill / Zoom, Crop / Stretch, Portrait/Landscape) */}
              {!isMiniMode && overlayBadge && (
                <div
                  key={overlayBadge.key}
                  aria-live="polite"
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 px-4 py-1.5 rounded-full bg-black/85 backdrop-blur-md border border-[#00D2FF]/55 text-xs font-extrabold tracking-wide text-white shadow-2xl pointer-events-none"
                >
                  {overlayBadge.label}
                </div>
              )}

              {/* Subtle "Playing from offline buffer" indicator on slow/offline connections or cached Blob playback */}
              {!isMiniMode && !video.isShort && playerMode !== 'audio' && (
                (() => {
                  const usingOfflineBuffer =
                    playingFromOfflineBlob ||
                    ((!isOnline || isSlowNetwork || isStalledWithBuffer) &&
                      (offlineBufferReady || bufferedAheadSec >= 1));
                  if (usingOfflineBuffer) {
                    return (
                      <div
                        className="absolute top-3 left-3 z-25 pointer-events-none px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-emerald-400/45 text-[10px] font-bold text-emerald-300 flex items-center gap-1.5 shadow-lg"
                        aria-label="Playing from offline buffer"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>Playing from offline buffer</span>
                      </div>
                    );
                  }
                  if (offlineBufferReady && controlsVisible) {
                    const displaySec = Math.min(
                      OFFLINE_BUFFER_TARGET_SECONDS,
                      Math.round(bufferedAheadSec > 0 ? bufferedAheadSec : OFFLINE_BUFFER_TARGET_SECONDS)
                    );
                    const bufLabel =
                      displaySec >= 60 ? `${Math.round(displaySec / 60)}m buffered` : `${displaySec}s buffered`;
                    return (
                      <div
                        className="absolute top-3 left-3 z-25 pointer-events-none px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-sm border border-cyan-400/35 text-[10px] font-semibold text-cyan-200 flex items-center gap-1 shadow"
                        aria-label="Offline Buffer Ready"
                      >
                        <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>{bufLabel}</span>
                      </div>
                    );
                  }
                  return null;
                })()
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

              {/* Auto-Hide Controls Overlay (2.5s smooth fade-out while playing) */}
              {!isMiniMode && (
                <div
                  aria-hidden={!controlsVisible}
                  className={`absolute inset-0 z-30 bg-black/40 flex flex-col justify-between transition-opacity duration-[250ms] ease-out ${
                    controlsVisible
                      ? 'opacity-100 pointer-events-none'
                      : 'opacity-0 pointer-events-none'
                  }`}
                >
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
                        className={`${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} px-4 py-2 rounded-full bg-black/80 border border-[#00D2FF]/40 text-xs font-bold text-white flex items-center gap-2`}
                      >
                        <Unlock className="w-4 h-4 text-[#00D2FF]" />
                        <span>Screen Locked · Tap to Unlock</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Sleek Top Gradient Overlay Bar (Supports Touch & Mouse Drag-Down to Minimize) */}
                      <div
                        className={`pt-2 pb-4 px-2.5 flex items-center justify-between gap-2 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} bg-gradient-to-b from-black/85 via-black/45 to-transparent`}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        onMouseDown={handlePlayerMouseDown}
                        onPointerUp={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isAnyFullscreen) {
                                exitFullscreenModes();
                              } else {
                                onCloseToMini(videoRef.current?.currentTime ?? currentTime);
                              }
                            }}
                            className="w-9 h-9 rounded-full bg-black/55 border border-white/20 hover:bg-black/80 active:scale-95 text-white flex items-center justify-center shrink-0 transition-all shadow-md"
                            aria-label={isAnyFullscreen ? 'Exit Fullscreen' : 'Minimize to Mini-Player'}
                            title={isAnyFullscreen ? 'Exit Fullscreen' : 'Minimize to Mini-Player'}
                          >
                            <ChevronDown className="w-5 h-5 stroke-[2.5]" />
                          </button>

                          <p className="text-xs sm:text-sm font-bold text-white truncate min-w-0 drop-shadow select-none">
                            {video.title}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Single Minimal Options Menu Button (⋮) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
                              setControlsVisible(false);
                              setSettingsSheetView('main');
                            }}
                            className="h-8 w-8 rounded-full bg-black/45 border border-white/20 text-white hover:bg-black/75 flex items-center justify-center transition-colors"
                            aria-label="Player Options"
                            title="Options"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Crisp Center Controls: Previous, Play/Pause, Next (with double-tap ripple zones) */}
                      <div
                        className={`relative flex items-center justify-center gap-6 sm:gap-9 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                        onPointerUp={(e) => e.stopPropagation()}
                      >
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
                          className="w-11 h-11 rounded-full bg-black/50 border border-white/20 text-white flex items-center justify-center disabled:opacity-35 active:scale-95 hover:bg-black/75 transition-all"
                          aria-label="Previous video"
                        >
                          <SkipBack className="w-5 h-5 fill-white" />
                        </button>

                        <button
                          type="button"
                          onClick={togglePlay}
                          className="w-14 h-14 rounded-full bg-black/65 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white active:scale-95 hover:bg-black/80 transition-transform shadow-xl"
                          aria-label={isPlaying ? 'Pause' : 'Play'}
                        >
                          {isPlaying ? (
                            <Pause className="w-7 h-7 fill-white" />
                          ) : (
                            <Play className="w-7 h-7 ml-0.5 fill-white" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (nextVideo) {
                              setUpNextState(null);
                              onConsumeQueueItem?.(nextVideo.id);
                              onSelectVideo(nextVideo);
                            }
                          }}
                          disabled={!nextVideo}
                          className="w-11 h-11 rounded-full bg-black/50 border border-white/20 text-white flex items-center justify-center disabled:opacity-35 active:scale-95 hover:bg-black/75 transition-all"
                          aria-label="Next video"
                        >
                          <SkipForward className="w-5 h-5 fill-white" />
                        </button>
                      </div>

                      {/* Clean Bottom Overlay Row: Time, Chapter & Fullscreen */}
                      <div
                        className={`relative h-[50px] px-3 pb-4 flex items-end justify-between gap-2 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} bg-gradient-to-t from-black/85 via-black/40 to-transparent`}
                        onClick={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-2 min-w-0 pb-0.5">
                          <span className="text-[11px] font-mono-tabular font-bold text-white/95 leading-none whitespace-nowrap">
                            {formatTimeSec(currentTime)} <span className="text-white/60">/ {formatTimeSec(duration)}</span>
                          </span>
                          {activeChapter && (
                            <button
                              type="button"
                              onClick={() => {
                                setSettingsSheetView(null);
                                setDescTab('chapters');
                                setDescOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-semibold text-white max-w-[165px] truncate transition-colors"
                              title="View Chapters"
                            >
                              <span className="truncate">• {activeChapter.title} ›</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!video.youtubeId && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
                                  setControlsVisible(false);
                                  setSettingsSheetView('captions');
                                }}
                                title={
                                  captionsOn && localCaptionLang !== 'Off'
                                    ? `Captions: ${getCaptionLangLabel(localCaptionLang)} (tap to switch)`
                                    : 'Live Captions & Language (CC)'
                                }
                                aria-label="Captions and language"
                                tabIndex={controlsVisible ? 0 : -1}
                                className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10.5px] font-extrabold transition-colors pv-caption-font ${
                                  captionsOn && localCaptionLang !== 'Off'
                                    ? 'bg-[#00D2FF] text-[#090D16]'
                                    : 'bg-black/45 text-white hover:bg-black/75 border border-white/15'
                                }`}
                              >
                                <Captions className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[54px]">
                                  {activeCaptionTag || 'CC'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleAudioMode();
                                }}
                                title={
                                  playerMode === 'audio'
                                    ? 'Switch back to Video Mode'
                                    : 'Convert to Audio-Only Background Play'
                                }
                                aria-label={
                                  playerMode === 'audio'
                                    ? 'Switch to Video Mode'
                                    : 'Audio Mode'
                                }
                                className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10.5px] font-extrabold transition-colors ${
                                  playerMode === 'audio'
                                    ? 'bg-[#00D2FF] text-[#090D16]'
                                    : 'bg-black/45 text-white hover:bg-black/75 border border-white/15'
                                }`}
                              >
                                <Headphones className="w-3.5 h-3.5 shrink-0" />
                                <span className="hidden sm:inline">
                                  {playerMode === 'audio' ? 'Video' : 'Audio'}
                                </span>
                              </button>
                              {/* PLAYit-Style Resize / Fit Toggle (Fit -> Fill / Zoom -> Crop / Stretch) */}
                              <button
                                type="button"
                                onClick={handleCycleResizeMode}
                                title={
                                  videoResizeMode === 'fit'
                                    ? 'Resize: Fit (tap for Fill / Zoom)'
                                    : videoResizeMode === 'fill'
                                    ? 'Resize: Fill / Zoom (tap for Crop / Stretch)'
                                    : 'Resize: Crop / Stretch (tap for Fit)'
                                }
                                aria-label="Resize video fit mode"
                                className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10.5px] font-extrabold transition-colors ${
                                  videoResizeMode !== 'fit'
                                    ? 'bg-[#00D2FF] text-[#090D16]'
                                    : 'bg-black/50 text-white hover:bg-black/80 border border-white/20'
                                }`}
                              >
                                <Scan className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {videoResizeMode === 'fit'
                                    ? 'Fit'
                                    : videoResizeMode === 'fill'
                                    ? 'Fill'
                                    : 'Crop'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const el = videoRef.current;
                                  if (!el) return;
                                  try {
                                    el.disablePictureInPicture = false;
                                  } catch {
                                    // ignore readonly disablePictureInPicture
                                  }
                                  try {
                                    if (document.pictureInPictureElement === el) {
                                      if (typeof document.exitPictureInPicture === 'function') {
                                        void document.exitPictureInPicture().catch(() => {});
                                      }
                                      setIsSystemPiP(false);
                                    } else if (typeof el.requestPictureInPicture === 'function') {
                                      const req = el.requestPictureInPicture();
                                      if (req && typeof req.then === 'function') {
                                        req
                                          .then(() => setIsSystemPiP(true))
                                          .catch(() => {
                                            showToast('PiP not supported in this browser view');
                                          });
                                      }
                                    } else {
                                      const wkEl = el as HTMLVideoElement & {
                                        webkitSupportsPresentationMode?: (mode: string) => boolean;
                                        webkitSetPresentationMode?: (mode: string) => void;
                                      };
                                      if (wkEl.webkitSupportsPresentationMode?.('picture-in-picture')) {
                                        wkEl.webkitSetPresentationMode?.('picture-in-picture');
                                        setIsSystemPiP(true);
                                      } else {
                                        showToast('PiP not supported in this browser view');
                                      }
                                    }
                                  } catch {
                                    showToast('PiP not supported in this browser view');
                                  }
                                }}
                                title={isSystemPiP ? 'Exit Picture-in-Picture' : 'Picture-in-Picture (PiP)'}
                                aria-label="Picture-in-Picture"
                                className={`h-7 px-2 rounded-full flex items-center gap-1 text-[10.5px] font-extrabold transition-colors ${
                                  isSystemPiP
                                    ? 'bg-[#00D2FF] text-[#090D16]'
                                    : 'bg-black/45 text-white hover:bg-black/75 border border-white/15'
                                }`}
                              >
                                <PictureInPicture2 className="w-3.5 h-3.5 shrink-0" />
                                <span>PiP</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={handleToggleFullscreen}
                            title={isAnyFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                            aria-label={isAnyFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                            className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                              isAnyFullscreen
                                ? 'bg-white text-[#090D16]'
                                : 'bg-black/45 text-white hover:bg-black/75'
                            }`}
                          >
                            {isAnyFullscreen ? (
                              <Minimize2 className="w-3.5 h-3.5" />
                            ) : (
                              <Maximize2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
              {/* Auto-Hiding Bottom Seek Bar + Dynamic Rainbow Neon Scrub Light Effect */}
              {!isMiniMode && !video.youtubeId && (() => {
                const seekBarVisible =
                  controlsVisible || !isPlaying || isDraggingProgress || scrubNeonActive;
                const neonHot = isDraggingProgress || scrubNeonActive;
                return (
                  <div
                    ref={progressTrackRef}
                    role="slider"
                    aria-label="Seek video progress"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration || 18)}
                    aria-valuenow={Math.round(currentTime)}
                    onTouchStart={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      unmuteIfNeeded();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore synthetic or unsupported pointer capture
                      }
                      const targetDur = duration && isFinite(duration) && duration > 0 ? duration : 18;
                      const startRatio = Math.min(1, Math.max(0, currentTime / targetDur));
                      didDragSeekRef.current = false;
                      seekAnchorRef.current = {
                        startCoord: isCssLandscapeRotated ? e.clientY : e.clientX,
                        startRatio,
                      };
                      setIsDraggingProgress(true);
                      triggerScrubNeonStart();
                    }}
                    onPointerMove={(e) => {
                      if (!isDraggingProgress) return;
                      seekProgressFromPointer(e.clientX, e.clientY, true);
                    }}
                    onPointerUp={(e) => {
                      if (!isDraggingProgress) return;
                      seekProgressFromPointer(e.clientX, e.clientY, didDragSeekRef.current);
                      seekAnchorRef.current = null;
                      didDragSeekRef.current = false;
                      setIsDraggingProgress(false);
                      scheduleScrubNeonFade();
                      try {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        // ignore
                      }
                    }}
                    onPointerCancel={() => {
                      seekAnchorRef.current = null;
                      didDragSeekRef.current = false;
                      setIsDraggingProgress(false);
                      scheduleScrubNeonFade();
                    }}
                    style={{ touchAction: 'none' }}
                    className={`absolute inset-x-0 bottom-0 z-40 h-[26px] flex items-end pb-[2px] px-0 cursor-pointer touch-none select-none transition-opacity duration-300 ${
                      seekBarVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {/* Soft Rainbow Neon Bottom Glow Strip during scrub */}
                    {neonHot && (
                      <div
                        aria-hidden="true"
                        style={{ width: `${progressRatio}%` }}
                        className="absolute bottom-0 left-0 h-[10px] pv-rainbow-neon-aura pointer-events-none transition-opacity duration-300"
                      />
                    )}

                    {/* Track Line (3px -> 6px while scrubbing) with Segmented Chapter Dividers */}
                    <div
                      style={{ height: isDraggingProgress ? '6px' : neonHot ? '4px' : '3px' }}
                      className="relative w-full bg-white/25 transition-[height] duration-150"
                    >
                      {/* Subtle 2-minute buffered range bar */}
                      {bufferedEndRatio > progressRatio && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 bg-white/35 transition-[width] duration-300 pointer-events-none"
                          style={{ width: `${bufferedEndRatio}%` }}
                        />
                      )}
                      <div
                        className={`relative z-[1] h-full transition-[box-shadow,filter] duration-200 ${
                          neonHot
                            ? 'pv-rainbow-neon-beam'
                            : 'bg-gradient-to-r from-[#FF0033] via-[#FF2A55] to-[#EC4899]'
                        }`}
                        style={{ width: `${progressRatio}%` }}
                      />

                      {/* Visual Chapter Segment Dividers */}
                      {duration > 0 &&
                        extractedChapters
                          .filter((ch) => ch.time > 1 && ch.time < duration - 1)
                          .map((ch) => (
                            <span
                              key={`chap-div-${ch.time}`}
                              aria-hidden="true"
                              style={{ left: `${Math.min(99, Math.max(1, (ch.time / duration) * 100))}%` }}
                              className="absolute top-0 bottom-0 w-[2.5px] -translate-x-1/2 bg-[#090D16] z-10 pointer-events-none"
                            />
                          ))}

                      {/* Floating Live Timestamp + Active Chapter Tooltip While Scrubbing */}
                      {isDraggingProgress && (
                        <div
                          style={{ left: `${Math.min(90, Math.max(10, progressRatio))}%` }}
                          className="absolute -top-9 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/90 border border-[#00F0FF]/80 text-[10px] font-mono-tabular font-extrabold text-white pointer-events-none whitespace-nowrap shadow-[0_0_16px_rgba(0,240,255,0.55)] z-50"
                        >
                          {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
                          {activeChapter ? ` · ${activeChapter.title}` : ''}
                        </div>
                      )}

                      {/* Scrubber Orb (Glowing Rainbow Neon while scrubbing, clean red otherwise) */}
                      <div
                        style={{
                          left: `${progressRatio}%`,
                          width: isDraggingProgress ? '18px' : neonHot ? '15px' : '13px',
                          height: isDraggingProgress ? '18px' : neonHot ? '15px' : '13px',
                        }}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full pointer-events-none transition-all duration-150 flex items-center justify-center z-20 ${
                          neonHot
                            ? 'pv-rainbow-neon-orb ring-2 ring-white'
                            : 'bg-[#FF0033] shadow-[0_0_10px_rgba(255,0,51,0.85)] ring-2 ring-white'
                        }`}
                      />
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Floating YouTube-Style Corner Mini-Player Overlays (Auto-hide buttons after 2.5s; progress bar stays visible) */}
        {isMiniMode && (
          <div className="absolute inset-0 z-20 pointer-events-none">
            <div
              className={`absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/55 transition-opacity duration-250 ease-out ${
                miniControlsVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {/* Top-Left: Expand (⤢) button to reopen full screen */}
              <button
                type="button"
                tabIndex={miniControlsVisible ? 0 : -1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  clearMiniHideTimer();
                  onExpandFromMini?.(videoRef.current?.currentTime || currentTime);
                }}
                aria-label="Expand mini player"
                title="Expand"
                className={`absolute top-1.5 left-1.5 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 flex items-center justify-center text-white active:scale-90 transition-all shadow-md ${
                  miniControlsVisible ? 'pointer-events-auto scale-100' : 'pointer-events-none scale-90'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>

              {/* Top-Right: Close (X) button to stop and dismiss */}
              <button
                type="button"
                tabIndex={miniControlsVisible ? 0 : -1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  clearMiniHideTimer();
                  userPausedRef.current = true;
                  videoRef.current?.pause();
                  if (dubAudioRef.current && !dubAudioRef.current.paused) {
                    dubAudioRef.current.pause();
                  }
                  onCloseWatch();
                }}
                aria-label="Close mini player"
                title="Close"
                className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/65 hover:bg-rose-600/90 border border-white/25 flex items-center justify-center text-white active:scale-90 transition-all shadow-md ${
                  miniControlsVisible ? 'pointer-events-auto scale-100' : 'pointer-events-none scale-90'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Center: Play / Pause (▶ / ❚❚) button */}
              <button
                type="button"
                tabIndex={miniControlsVisible ? 0 : -1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                  resetMiniHideTimer();
                }}
                aria-label={isPlaying ? 'Pause mini player' : 'Play mini player'}
                title={isPlaying ? 'Pause' : 'Play'}
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/30 flex items-center justify-center text-white active:scale-90 transition-all shadow-lg ${
                  miniControlsVisible ? 'pointer-events-auto scale-100' : 'pointer-events-none scale-90'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                )}
              </button>
            </div>

            {/* Bottom edge: Always-visible thin live playback progress bar */}
            <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/25">
              <div
                className="h-full bg-[#FF0033] transition-[width] duration-150"
                style={{ width: `${progressRatio}%` }}
              />
            </div>
          </div>
        )}

        {isAnyFullscreen && settingsBottomSheet}
        </div>
      </div>

      {/* Scrollable Lower Container (Hidden while Fullscreen or Mini-Player; Title, Channel Row, Actions, Comments & Up Next) */}
      <div
        style={{ WebkitOverflowScrolling: 'touch' }}
        className={`flex-1 overflow-y-auto overscroll-y-contain w-full ${isMiniMode || isAnyFullscreen ? 'hidden' : ''}`}
      >
        <div className="max-w-5xl mx-auto px-3 pt-2.5 pb-10 space-y-4">
          {/* Hidden Pre-Roll Ad Slot (Auto-hidden in VIP/Ad-Free mode) */}
          <AdSlotContainer slotId="ad-slot-pre-roll" ownerAds={ownerAds} label="Pre-Roll Ad" isAdFree={isAdFreeVip} />

          {/* Clean Video Title */}
          <div>
            <h1 className="text-base sm:text-xl font-extrabold leading-snug text-slate-900 dark:text-white text-balance">
              {video.title}
            </h1>

            <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              {video.isLive && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold inline-flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  <span>LIVE · {formatCompactCount(liveViewerCount)} watching</span>
                </span>
              )}
              {video.isAgeRestricted && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold inline-flex items-center">
                  18+
                </span>
              )}
              <span className="font-mono-tabular">{formatCompactCount(video.views)} {tr.viewsLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(video.uploadedAtMs, video.publishedAt)}</span>
              {activeChapter && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDescTab('chapters');
                      setDescOpen(true);
                    }}
                    className="inline-flex items-center gap-1 font-extrabold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                  >
                    <span>{tr.chaptersLabel} ({extractedChapters.length})</span>
                  </button>
                </>
              )}
              {Array.isArray(video.lyrics) && video.lyrics.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDescTab('lyrics');
                      setDescOpen(true);
                    }}
                    className="inline-flex items-center gap-1 font-extrabold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                  >
                    <Music2 className="w-3 h-3" />
                    <span>{tr.lyricsLabel}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Clean Channel Bar: Avatar, Name, Subscribers count, Bell & Subscribe */}
          <div className="flex items-center justify-between gap-2 py-0.5">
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
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                  {formatCompactCount(liveViberCount)} Vibers
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {isVipEligible && onToggleVipChannel && (
                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireSignIn('join creator VIP membership')) return;
                    setVipModalOpen(true);
                  }}
                  className={`h-9 px-3 rounded-full border text-xs font-extrabold inline-flex items-center gap-1 shrink-0 transition-all ${
                    isVipMember
                      ? 'bg-amber-400/20 border-amber-400 text-amber-600 dark:text-amber-300'
                      : 'bg-slate-200 dark:bg-[#151932] border-amber-400/50 text-amber-700 dark:text-amber-300 hover:bg-amber-400/15'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>{isVipMember ? 'VIP 👑' : 'Join VIP'}</span>
                </button>
              )}
              <VibeButtonWithSheet
                channelId={video.channelId}
                channelName={video.channelName}
                channelHandle={video.channelHandle}
                channelAvatar={video.channelAvatar}
                isVibing={isVibing}
                alertLevel={alertLevel}
                variant="watch"
                tr={tr}
                onRequireSignIn={onRequireSignIn}
                onToggleVibe={onToggleVibe}
                onChangeAlert={onChangeAlert}
                onToast={showToast}
              />
            </div>
          </div>

          {/* YouTube-Style 2-Line Preview & Smooth Expandable Dark Description Card */}
          <div
            className={`rounded-2xl border transition-all duration-300 ease-out overflow-hidden ${
              descOpen
                ? 'bg-[#F8FAFC] dark:bg-[#12131A] border-cyan-500/35 shadow-[0_10px_28px_rgba(0,0,0,0.32)]'
                : 'bg-slate-100/95 hover:bg-slate-200/80 dark:bg-[#12131A] dark:hover:bg-[#171924] border-slate-200 dark:border-white/10'
            }`}
          >
            {!descOpen ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setDescTab('desc');
                  setDescOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDescTab('desc');
                    setDescOpen(true);
                  }
                }}
                className="w-full px-3.5 py-2.5 text-left cursor-pointer space-y-1"
                aria-label="Expand video description"
              >
                <div className="flex items-center gap-1.5 flex-wrap text-xs font-bold text-slate-800 dark:text-slate-100">
                  <span className="font-mono-tabular">
                    {formatCompactCount(video.views)} {tr.viewsLabel}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span>{formatRelativeTime(video.uploadedAtMs, video.publishedAt)}</span>
                  {safeArray<string>(video.hashtags).slice(0, 2).map((h) => (
                    <span
                      key={`preview-tag-${h}`}
                      className="text-[#0284C7] dark:text-[#00D2FF] font-semibold"
                    >
                      {h}
                    </span>
                  ))}
                </div>

                <div className="flex items-end justify-between gap-2">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2 flex-1 min-w-0">
                    {video.description?.trim() || `${video.category} · ${actionLanguage}`}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDescTab('desc');
                      setDescOpen(true);
                    }}
                    className="text-xs font-extrabold text-slate-900 dark:text-white hover:text-[#00D2FF] transition-colors shrink-0 pb-[1px]"
                  >
                    {tr.moreDot || '...more'}
                  </button>
                </div>
              </div>
            ) : null}

            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                descOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
              aria-hidden={!descOpen}
            >
              <div className="overflow-hidden">
                <div className="p-3.5 sm:p-4 space-y-3.5 text-slate-900 dark:text-white">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-white/10">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setDescTab('desc')}
                        className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                          descTab === 'desc'
                            ? 'bg-[#06B6D4] text-[#0B0C10]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tr.description}
                      </button>
                      {extractedChapters.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDescTab('chapters')}
                          className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                            descTab === 'chapters'
                              ? 'bg-[#06B6D4] text-[#0B0C10]'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {tr.chaptersLabel} ({extractedChapters.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDescTab('lyrics')}
                        className={`px-3 py-1 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 transition-colors ${
                          descTab === 'lyrics'
                            ? 'bg-[#06B6D4] text-[#0B0C10]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Music2 className="w-3.5 h-3.5" />
                        <span>{tr.lyricsLabel}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDescOpen(false)}
                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 shrink-0"
                      aria-label="Collapse description"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {descTab === 'chapters' ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-extrabold">Video Chapters</p>
                        <span className="text-[11px] text-[#0284C7] dark:text-[#00D2FF] font-semibold">
                          Tap to jump ⏱️
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {extractedChapters.map((ch) => {
                          const isActive = activeChapter?.time === ch.time;
                          return (
                            <button
                              key={`inline-ch-${ch.time}-${ch.title}`}
                              type="button"
                              onClick={() => seekToChapterSec(ch.time)}
                              className={`w-full rounded-xl p-2.5 border text-left flex items-center justify-between gap-3 transition-colors ${
                                isActive
                                  ? 'bg-[#00D2FF]/15 border-[#00D2FF]'
                                  : 'bg-white dark:bg-[#0B0C10] border-slate-200 dark:border-white/10 hover:border-[#00D2FF]/50'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="px-2 py-0.5 rounded-lg bg-[#00D2FF]/15 font-mono-tabular text-[11px] font-extrabold text-[#0284C7] dark:text-[#00D2FF] shrink-0">
                                  {formatTimeSec(ch.time)}
                                </span>
                                <span className="text-xs font-bold truncate">{ch.title}</span>
                              </div>
                              {isActive && (
                                <span className="text-[10px] font-extrabold text-[#0284C7] dark:text-[#00D2FF] shrink-0">
                                  Playing
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : descTab === 'lyrics' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">{video.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {video.channelName} · {actionLanguage}
                          </p>
                        </div>
                        {Array.isArray(video.lyrics) && video.lyrics.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const text = (video.lyrics || []).map((l) => l.line).join('\n');
                              navigator.clipboard?.writeText(text).catch(() => {});
                              setLyricsCopied(true);
                              showToast('Lyrics copied! 🎵');
                              window.setTimeout(() => setLyricsCopied(false), 2000);
                            }}
                            className="h-8 px-3 rounded-full bg-white dark:bg-[#0B0C10] border border-[#00D2FF]/45 text-[11px] font-extrabold text-[#0284C7] dark:text-[#00D2FF] inline-flex items-center gap-1 shrink-0"
                          >
                            {lyricsCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{lyricsCopied ? 'Copied' : 'Copy Lyrics'}</span>
                          </button>
                        )}
                      </div>
                      {Array.isArray(video.lyrics) && video.lyrics.length > 0 ? (
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-cyan-500/20 p-3 space-y-1.5 max-h-60 overflow-y-auto">
                          {video.lyrics.map((item, idx) => {
                            const nextTime = video.lyrics?.[idx + 1]?.time ?? Infinity;
                            const isActiveLine = currentTime >= item.time && currentTime < nextTime;
                            return (
                              <button
                                key={`${item.time}-${idx}`}
                                type="button"
                                onClick={() => seekToChapterSec(item.time)}
                                className={`w-full text-left rounded-lg px-2.5 py-1.5 transition-colors flex items-start gap-2 ${
                                  isActiveLine
                                    ? 'bg-[#00D2FF]/15 border border-[#00D2FF]/50 text-slate-900 dark:text-white'
                                    : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <span className="text-[11px] font-mono-tabular font-bold text-[#0284C7] dark:text-[#00D2FF] pt-0.5 shrink-0">
                                  {formatTimeSec(item.time)}
                                </span>
                                <span className="text-xs sm:text-sm font-semibold leading-relaxed">
                                  {item.line}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-4 text-center space-y-1">
                          <Music2 className="w-6 h-6 text-slate-400 mx-auto" />
                          <p className="text-xs font-bold">No lyrics added yet</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Exact Upload Date & Time, Total Views, Plays & Click Rate */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {tr.uploadDateLabel}
                          </p>
                          <p className="text-xs font-extrabold mt-0.5 text-slate-900 dark:text-white">
                            {formatExactUploadDateTime(video.uploadedAtMs, video.publishedAt)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {tr.totalViewsLabel}
                          </p>
                          <p className="text-xs font-extrabold font-mono-tabular mt-0.5 text-[#06B6D4]">
                            {video.views.toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {tr.playsLabel}
                          </p>
                          <p className="text-xs font-extrabold font-mono-tabular mt-0.5 text-slate-900 dark:text-white">
                            {(video.plays ?? Math.round(video.views * 1.18)).toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {tr.clickRateLabel}
                          </p>
                          <p className="text-xs font-extrabold font-mono-tabular mt-0.5 text-emerald-600 dark:text-emerald-400">
                            {video.clickRate ?? '7.4%'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold">
                          {likeCount.toLocaleString()} Likes
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold">
                          {video.isAIGenerated ? 'Made with AI 🤖' : 'Real Video 🎥'}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold">
                          {video.category}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold">
                          {actionLanguage}
                        </span>
                      </div>

                      {extractedChapters.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {tr.chaptersLabel}
                          </p>
                          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                            {extractedChapters.map((ch) => {
                              const isActive = activeChapter?.time === ch.time;
                              return (
                                <button
                                  key={`inline-strip-${ch.time}-${ch.title}`}
                                  type="button"
                                  onClick={() => seekToChapterSec(ch.time)}
                                  className={`shrink-0 rounded-xl px-2.5 py-1.5 border text-left max-w-[180px] ${
                                    isActive
                                      ? 'bg-[#00D2FF]/15 border-[#00D2FF]'
                                      : 'bg-white dark:bg-[#0B0C10] border-slate-200 dark:border-white/10'
                                  }`}
                                >
                                  <p className="text-[10px] font-mono-tabular font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
                                    {formatTimeSec(ch.time)}
                                  </p>
                                  <p className="text-[11px] font-bold truncate">{ch.title}</p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="rounded-xl bg-white dark:bg-[#0B0C10] border border-slate-200 dark:border-white/10 p-3 whitespace-pre-wrap leading-relaxed text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        {video.description
                          ? video.description
                              .split(/(\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/g)
                              .map((part, idx) =>
                                /^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(part) ? (
                                  <button
                                    key={`ts-${idx}-${part}`}
                                    type="button"
                                    onClick={() => seekToChapterSec(parseTimestampToSeconds(part))}
                                    className="inline-flex items-center font-mono-tabular font-extrabold text-[#0284C7] dark:text-[#00D2FF] hover:underline bg-[#00D2FF]/10 px-1.5 py-0.5 rounded mx-0.5"
                                  >
                                    {part}
                                  </button>
                                ) : (
                                  <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>
                                )
                              )
                          : 'No description added yet.'}
                      </div>

                      {safeArray<string>(video.hashtags).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {safeArray<string>(video.hashtags).map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => {
                                setDescOpen(false);
                                onSearchHashtag(h);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#00D2FF]/10 border border-[#00D2FF]/30 text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF]"
                            >
                              {h}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  <div className="pt-1 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setDescOpen(false)}
                      className="px-3 py-1 rounded-full bg-slate-200/80 hover:bg-slate-300/80 dark:bg-white/10 dark:hover:bg-white/15 text-xs font-extrabold text-slate-900 dark:text-white transition-colors"
                    >
                      {tr.showLess || 'Show less'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full Multi-Color Horizontally Scrollable Action Pill Bar (Each Button Has Its Own Unique Neon Color) */}
          <div className="space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap flex-nowrap no-scrollbar py-2">
            {/* 1. Vibe / Like (Cyan-to-Violet neon light) + Dislike (Coral-Orange / Amber neon light) */}
            <div className="pv-3d-action-pill inline-flex items-center rounded-full bg-slate-200/85 dark:bg-[#151932]/85 border border-cyan-500/25 shrink-0 overflow-hidden h-9">
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('send a Vibe / Like reaction')) return;
                  const nextActive = !isLiked;
                  onToggleLike(video.id);
                  if (nextActive !== isFired) {
                    onToggleFire(video.id);
                  }
                }}
                className={`h-full px-3.5 flex items-center gap-1.5 text-xs font-extrabold transition-all ${
                  isLiked || isFired
                    ? 'bg-gradient-to-r from-[#06B6D4] to-[#7C3AED] text-white shadow-[0_0_16px_rgba(6,182,212,0.58)]'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-white/10'
                }`}
                aria-label="Vibe / Like"
                title="Vibe / Like"
              >
                {isLiked || isFired ? (
                  <Sparkles className="w-4 h-4 text-white fill-white/30" />
                ) : (
                  <Flame className="w-4 h-4 text-[#06B6D4]" />
                )}
                <span>Vibe</span>
                <span className="font-mono-tabular">
                  {formatCompactCount(Math.max(likeCount, fireCount))}
                </span>
              </button>
              <span className="w-px h-5 bg-slate-400/25" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  if (!onRequireSignIn('dislike this video')) return;
                  onToggleDislike(video.id);
                }}
                className={`h-full px-3 flex items-center gap-1.5 text-xs font-extrabold transition-all ${
                  isDisliked
                    ? 'bg-gradient-to-r from-[#F97316] to-[#F59E0B] text-white shadow-[0_0_16px_rgba(249,115,22,0.58)]'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-white/10'
                }`}
                aria-label={tr.dislike}
                title={tr.dislike}
              >
                <ThumbsDown className="w-4 h-4" />
                <span>{tr.dislike}</span>
              </button>
            </div>

            {/* 2. Share (Emerald-Green neon light) */}
            <button
              type="button"
              onClick={() => {
                setShareActivated(true);
                setShareSheetVideo(video);
              }}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                shareActivated
                  ? 'bg-[#10B981] border-[#34D399] text-white shadow-[0_0_16px_rgba(16,185,129,0.58)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#10B981]'
              }`}
            >
              <Share2 className="w-4 h-4" />
              <span>{tr.share}</span>
            </button>

            {/* 3. Remix (Royal Purple neon light) */}
            <button
              type="button"
              onClick={() => {
                setRemixActivated(true);
                if (!onRequireSignIn('remix this video into a Vibe Short')) return;
                if (videoRef.current && !videoRef.current.paused) {
                  userPausedRef.current = true;
                  videoRef.current.pause();
                }
                const prefillSound = video.shortSoundTitle || video.audioTitle || video.title;
                if (onRemixVideo) {
                  onRemixVideo(prefillSound, video.channelName, video.youtubeId ? undefined : activeVideoSrc);
                } else {
                  showToast(`Remix sound ready: ${prefillSound}`);
                }
              }}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                remixActivated
                  ? 'bg-[#7E22CE] border-[#A855F7] text-white shadow-[0_0_14px_rgba(126,34,206,0.52)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#A855F7]'
              }`}
            >
              <Repeat2 className="w-4 h-4" />
              <span>{tr.remix}</span>
            </button>

            {/* 4. Vibe Boost ⚡ (Golden Yellow neon light) */}
            <button
              type="button"
              onClick={() => setBoostSheetOpen(true)}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                boostSentAmount || boostSheetOpen
                  ? 'bg-[#EAB308] border-[#FDE047] text-[#090D16] shadow-[0_0_16px_rgba(234,179,8,0.58)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-purple-500/35 hover:border-[#EAB308] text-slate-900 dark:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{boostSentAmount ? `Boosted ₹${boostSentAmount} ⚡` : 'Vibe Boost ⚡'}</span>
            </button>

            {/* 5. Audio Mode (Teal neon light) */}
            <button
              type="button"
              onClick={toggleAudioMode}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                playerMode === 'audio'
                  ? 'bg-[#0D9488] border-[#2DD4BF] text-white shadow-[0_0_14px_rgba(13,148,136,0.52)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#2DD4BF]'
              }`}
            >
              <Headphones className="w-4 h-4" />
              <span>{playerMode === 'audio' ? `${tr.audio} ON` : tr.audio}</span>
            </button>

            {/* 6. Language (Indigo neon light) */}
            <button
              type="button"
              onClick={() => setLangPickerOpen(true)}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                langPickerOpen || activeDubLang || selectedLanguageBadge
                  ? 'bg-[#4F46E5] border-[#818CF8] text-white shadow-[0_0_14px_rgba(79,70,229,0.52)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#818CF8]'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>
                {selectedLanguageBadge
                  ? `Language: ${selectedLanguageBadge}`
                  : activeDubLang
                  ? `Language: ${getShortLanguageName(activeDubLang)}`
                  : 'Language'}
              </span>
            </button>

            {/* 7. Download (Electric-Blue neon light) */}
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
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                isDownloaded || downloadProgress !== null
                  ? 'bg-[#2563EB] border-[#38BDF8] text-white shadow-[0_0_16px_rgba(37,99,235,0.62)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#38BDF8]'
              }`}
            >
              {downloadProgress !== null ? (
                <>
                  <Download className="w-4 h-4 animate-bounce" />
                  <span className="font-mono-tabular">Downloading... {downloadProgress}%</span>
                </>
              ) : isDownloaded ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{tr.downloaded}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{tr.download}</span>
                </>
              )}
            </button>

            {/* 8. Clip (Crimson Rose neon light) */}
            <button
              type="button"
              onClick={() => {
                setClipActivated(true);
                const maxDur = Math.max(10, Math.floor(duration || 60));
                const startVal = Math.max(0, Math.min(Math.floor(currentTime), Math.max(0, maxDur - 5)));
                const endVal = Math.min(maxDur, startVal + 30);
                setClipStart(startVal);
                setClipEnd(endVal);
                setClipOpen(true);
              }}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                clipOpen || clipActivated
                  ? 'bg-[#E11D48] border-[#FB7185] text-white shadow-[0_0_14px_rgba(225,29,72,0.52)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#FB7185]'
              }`}
            >
              <Scissors className="w-4 h-4" />
              <span>{tr.clip}</span>
            </button>

            {/* 9. Save / Watch Later (Magenta-Pink neon light) */}
            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('save videos to playlists')) return;
                setSaveOpen(true);
              }}
              className={`pv-3d-action-pill h-9 px-3.5 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                isSaved
                  ? 'bg-gradient-to-r from-[#EC4899] to-[#D946EF] border-[#F472B6] text-white shadow-[0_0_16px_rgba(236,72,153,0.6)]'
                  : 'bg-slate-200/85 dark:bg-[#151932]/85 border-cyan-500/20 text-slate-800 dark:text-slate-200 hover:border-[#F472B6]'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>{isSaved ? tr.saved : tr.save}</span>
            </button>

            {/* 10. Report */}
            <button
              type="button"
              onClick={() => {
                if (!onRequireSignIn('report content')) return;
                setReportOpen(true);
              }}
              className="pv-3d-action-pill h-9 px-3.5 rounded-full bg-slate-200/85 dark:bg-[#151932]/85 border border-cyan-500/20 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Flag className="w-4 h-4 text-rose-400" />
              <span>{tr.report}</span>
            </button>

            {isVideoOwner && (
              <>
                {onEditVideo && (
                  <button
                    type="button"
                    onClick={() => onEditVideo(video)}
                    className="pv-3d-action-pill h-9 px-3.5 rounded-full bg-[#0F0F0F] dark:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{tr.editVideo}</span>
                  </button>
                )}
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
                  className="h-9 px-3.5 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/45 text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Edit Thumbnail</span>
                </button>
              </>
            )}
          </div>

          {/* Interactive Video Poll Card (📊) */}
          {video.videoPoll && Array.isArray(video.videoPoll.options) && video.videoPoll.options.length >= 2 && (
            <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3.5 space-y-2.5">
              {(() => {
                const poll = video.videoPoll!;
                const optionVotes = poll.options.map((opt) => ({
                  ...opt,
                  total: Number(opt.votes || 0) + Number(liveVideoPollVotes?.[opt.id] || 0),
                }));
                const totalPollVotes = optionVotes.reduce((sum, o) => sum + o.total, 0);
                const hasVoted = Boolean(votedVideoPollOptionId);

                return (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
                        <BarChart2 className="w-4 h-4" />
                        <span>Video Poll 📊</span>
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        {formatCompactCount(totalPollVotes)} votes
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F0F0F] dark:text-white leading-snug">
                      {poll.question}
                    </p>
                    <div className="space-y-2">
                      {optionVotes.map((opt) => {
                        const pct =
                          totalPollVotes > 0 ? Math.round((opt.total / totalPollVotes) * 100) : 0;
                        const isMine = votedVideoPollOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (!onRequireSignIn('vote on video polls')) return;
                              onVoteVideoPoll?.(video.id, opt.id);
                              showToast(`Vote recorded: ${opt.text} 📊`);
                            }}
                            className={`relative w-full overflow-hidden rounded-xl border text-left px-3 py-2 transition-colors ${
                              isMine
                                ? 'border-[#00D2FF] bg-[#00D2FF]/10'
                                : 'border-[#E5E7EB] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#090D16] hover:border-[#00D2FF]/60'
                            }`}
                          >
                            {hasVoted && (
                              <span
                                style={{ width: `${pct}%` }}
                                className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                                  isMine ? 'bg-[#00D2FF]/25' : 'bg-slate-300/35 dark:bg-white/10'
                                }`}
                              />
                            )}
                            <span className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-[#0F0F0F] dark:text-white">
                              <span className="flex items-center gap-1.5 truncate">
                                {isMine && <Check className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
                                <span className="truncate">{opt.text}</span>
                              </span>
                              {hasVoted && (
                                <span className="font-mono-tabular text-[11px] font-extrabold shrink-0">
                                  {pct}%
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </section>
          )}
          </div>

          {/* Non-Intrusive AdSense Banner Below Video (Auto-hidden in VIP/Ad-Free mode) */}
          <AdSlotContainer
            slotId="ad-slot-watch-below"
            ownerAds={ownerAds}
            isAdFree={isAdFreeVip}
            showPlaceholder
            onJoinVipHint={() => setVipModalOpen(true)}
          />

          {/* Real-Time Live Chat Drawer (Visible on Live / Premiere Streams) */}
          {video.isLive && (
            <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border overflow-hidden">
              <button
                type="button"
                onClick={() => setLiveChatOpen((o) => !o)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#E5E7EB] dark:border-white/10"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                    Live Chat ({liveChatMessages.length + sortedComments.filter((c) => c.isSuperVibe).length})
                  </span>
                  <span className="text-[10px] font-mono-tabular text-slate-400">
                    {formatCompactCount(liveViewerCount)} watching
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF]">
                  {liveChatOpen ? 'Hide' : 'Open Chat'}
                </span>
              </button>

              {liveChatOpen && (
                <div className="p-3 space-y-2.5">
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {safeArray(sortedComments.filter((c) => c.isSuperVibe)).map((b) => (
                      <div
                        key={`live-boost-${b.id}`}
                        className="rounded-xl px-2.5 py-1.5 bg-gradient-to-r from-cyan-500/20 via-purple-500/20 to-amber-500/20 border border-purple-400/40 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded-full pv-prism-badge text-[9px] font-extrabold text-white">
                            ⚡ ₹{b.cheerAmount || 49}
                          </span>
                          <span className="font-bold text-[#0F0F0F] dark:text-white">
                            @{b.authorHandle}
                          </span>
                        </div>
                        <p className="text-[#0F0F0F] dark:text-slate-100 mt-0.5">{b.text}</p>
                      </div>
                    ))}
                    {safeArray(liveChatMessages).map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl px-2.5 py-1.5 text-xs ${
                          msg.isBoost
                            ? 'bg-gradient-to-r from-cyan-500/15 via-purple-500/15 to-amber-500/15 border border-purple-400/40'
                            : 'bg-[#F8FAFC] dark:bg-[#0D1021]'
                        }`}
                      >
                        <span className="font-bold text-[#0284C7] dark:text-[#00D2FF] mr-1.5">
                          {msg.author}
                        </span>
                        {msg.isBoost && msg.boostAmount && (
                          <span className="px-1.5 py-0.5 rounded-full pv-prism-badge text-[9px] font-extrabold text-white mr-1.5">
                            Boost ₹{msg.boostAmount} ⚡
                          </span>
                        )}
                        <span className="text-[#0F0F0F] dark:text-slate-200">{msg.text}</span>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = liveChatInput.trim();
                      if (!clean) return;
                      if (!onRequireSignIn('chat in Live Stream')) return;
                      setLiveChatMessages((prev) => [
                        ...safeArray(prev).slice(-40),
                        {
                          id: `lc-user-${Date.now()}`,
                          author: user ? `@${user.handle}` : '@you',
                          text: clean,
                        },
                      ]);
                      setLiveChatInput('');
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={liveChatInput}
                      onChange={(e) => setLiveChatInput(e.target.value)}
                      placeholder="Say something in Live Chat..."
                      className="flex-1 h-9 px-3 rounded-full bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setBoostSheetOpen(true)}
                      className="h-9 px-2.5 rounded-full pv-prism-badge text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                      title="Send Vibe Boost in Live Chat"
                    >
                      <Zap className="w-3.5 h-3.5 fill-white" />
                    </button>
                    <button
                      type="submit"
                      className="w-9 h-9 rounded-full bg-[#00D2FF] text-[#090D16] flex items-center justify-center shrink-0"
                      aria-label="Send live chat message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}
            </section>
          )}

          {/* Compact Comments Preview Card */}
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="w-full text-left rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-3.5 hover:border-[#00D2FF]/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#00D2FF]" />
                <span>{tr.comments}</span>
                <span className="font-mono-tabular text-slate-400">({comments.length})</span>
              </span>
              <span className="text-[11px] font-semibold text-[#00D2FF]">{tr.tapToComment}</span>
            </div>

            {sortedComments[0] ? (
              <div
                className={`flex items-center gap-2.5 ${
                  sortedComments[0].isSuperVibe || sortedComments[0].cheerAmount
                    ? 'rounded-xl p-2 bg-gradient-to-r from-cyan-500/10 via-violet-500/15 to-amber-500/10 border border-purple-400/35'
                    : ''
                }`}
              >
                <SmartImage
                  src={sortedComments[0].authorAvatar}
                  alt={sortedComments[0].authorName}
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 flex items-center gap-2">
                  {sortedComments[0].pinned && (
                    <span className="px-2 py-0.5 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/40 text-[10px] font-extrabold text-[#00D2FF] shrink-0">
                      📌 Pinned
                    </span>
                  )}
                  {(sortedComments[0].isSuperVibe || sortedComments[0].cheerAmount) && (
                    <span className="px-2 py-0.5 rounded-full pv-prism-badge text-[10px] font-extrabold text-white shrink-0 inline-flex items-center gap-0.5">
                      Boosted ₹{sortedComments[0].cheerAmount || 49} ⚡
                    </span>
                  )}
                  {sortedComments[0].creatorHeart && (
                    <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />
                  )}
                  <p className="text-xs text-slate-800 dark:text-slate-200 line-clamp-1 font-medium">
                    {sortedComments[0].text}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">{tr.beFirstComment}</p>
            )}
          </button>

          {/* Dynamically Ranked Up Next / Related Feed + Queue Controls */}
          <section className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>{tr.upNext}</span>
                {queuedItems.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#00D2FF]/15 text-[#0284C7] dark:text-[#00D2FF] text-[10px] font-extrabold">
                    Queue ({queuedItems.length})
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-1.5">
                {onToggleQueueShuffle && (
                  <button
                    type="button"
                    onClick={onToggleQueueShuffle}
                    className={`h-7 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                      queueShuffle
                        ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>Shuffle</span>
                  </button>
                )}
                {onToggleQueueLoop && (
                  <button
                    type="button"
                    onClick={onToggleQueueLoop}
                    className={`h-7 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                      queueLoop
                        ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    <span>Loop</span>
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[...queuedItems, ...recommended.filter((r) => !queuedItems.some((q) => q.id === r.id))].map((item) => (
                <div
                  key={item.id}
                  className="flex gap-2.5 text-left rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] pv-card-border p-2 hover:border-[#00D2FF]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectVideo(item)}
                    className="relative w-36 sm:w-40 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#0D1021]"
                  >
                    <SmartImage src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                    <DurationPill
                      durationSec={item.durationSec}
                      label={item.durationLabel}
                      isLive={item.isLive}
                      className="absolute bottom-1 right-1"
                    />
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
                      {formatCompactCount(item.views)} {tr.viewsLabel} · {formatRelativeTime(item.uploadedAtMs, item.publishedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUpNextMoreVideo(item)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 shrink-0 self-start"
                    aria-label={`More options for ${item.title}`}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Inline description expands directly below the title via ...more */}

      {/* Full Interactive Comments & Replies Drawer */}
      <CommentsDrawer
        open={commentsOpen}
        video={video}
        comments={comments}
        user={user}
        isViewerTopViber={isViewerTopViber}
        tr={tr}
        onRequireSignIn={onRequireSignIn}
        onAddComment={onAddComment}
        onLikeComment={onLikeComment}
        onReplyComment={onReplyComment}
        onToggleHeartComment={onToggleHeartComment}
        onTogglePinComment={onTogglePinComment}
        onClose={() => setCommentsOpen(false)}
      />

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

      {/* PlayVibe Boost ⚡ Support Sheet OR 100 Vibers Milestone Gate */}
      {boostSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setBoostSheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#111827] border border-purple-500/35 p-5 text-[#0F0F0F] dark:text-white space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {!isVibeBoostUnlocked ? (
              /* 100 Vibers Milestone Card */
              <>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl pv-prism-badge flex items-center justify-center shadow-md shadow-purple-500/30 shrink-0">
                      <Zap className="w-4 h-4 text-white fill-white" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold">100 Vibers Milestone</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Vibe Boost ⚡ Fan Support
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoostSheetOpen(false)}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                    aria-label="Close Milestone Card"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#090D16] border border-slate-200 dark:border-white/10 p-3">
                  <SmartImage
                    src={video.channelAvatar}
                    alt={video.channelName}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-[#00D2FF]/60 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate flex items-center gap-1">
                      <span className="truncate">{video.channelName}</span>
                      {video.channelVerified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {liveViberCount.toLocaleString()} / {MONETIZATION_TARGETS.VIBE_BOOST_VIBERS} Vibers
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#090D16] border border-purple-500/25 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span>Progress to Unlock Vibe Boost ⚡</span>
                    <span className="font-mono-tabular text-[#0284C7] dark:text-[#00D2FF]">
                      {liveViberCount.toLocaleString()} / 100 Vibers
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full pv-prism-card transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((liveViberCount / MONETIZATION_TARGETS.VIBE_BOOST_VIBERS) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Vibe Boost fan support unlocks automatically at{' '}
                    <span className="font-bold text-[#0F0F0F] dark:text-white">100 Vibers</span>.{' '}
                    {video.channelName} needs{' '}
                    <span className="font-mono-tabular font-bold text-[#0284C7] dark:text-[#00D2FF]">
                      {Math.max(0, MONETIZATION_TARGETS.VIBE_BOOST_VIBERS - liveViberCount).toLocaleString()}
                    </span>{' '}
                    more Vibers to unlock ₹19–₹199 Boost cheers!
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireSignIn('Vibe with creators')) return;
                    if (!isVibing) {
                      onToggleVibe(video.channelId);
                      showToast(`Vibed with ${video.channelName}! Helping reach 100 Vibers ⚡`);
                    } else {
                      showToast(`Already Vibing with ${video.channelName} ✓`);
                    }
                  }}
                  className={`w-full h-11 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                    isVibing
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                      : 'pv-prism-card text-white shadow-lg shadow-purple-500/25'
                  }`}
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>
                    {isVibing
                      ? `Vibing ✓ (${liveViberCount} / 100 Vibers)`
                      : `Vibe to Help ${video.channelName} Reach 100`}
                  </span>
                </button>
              </>
            ) : (
              /* PlayVibe Boost Support Sheet (Unlocked >= 100 Vibers) */
              <>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl pv-prism-badge flex items-center justify-center shadow-md shadow-purple-500/35 shrink-0">
                      <Zap className="w-4 h-4 text-white fill-white" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold">PlayVibe Boost ⚡</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Highlight your comment &amp; support the creator
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoostSheetOpen(false)}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                    aria-label="Close PlayVibe Boost Sheet"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#090D16] border border-slate-200 dark:border-white/10 p-3">
                  <SmartImage
                    src={video.channelAvatar}
                    alt={video.channelName}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-purple-500/70 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate flex items-center gap-1">
                      <span className="truncate">{video.channelName}</span>
                      {video.channelVerified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {formatCompactCount(liveViberCount)} Vibers · Vibe Boost Unlocked ✓
                    </p>
                  </div>
                </div>

                {/* 4 Original INR Tiers */}
                <div className="grid grid-cols-2 gap-2.5">
                  {VIBE_BOOST_TIERS.map((tier) => {
                    const active = boostTierId === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setBoostTierId(tier.id)}
                        className={`rounded-2xl p-3 text-left border transition-all relative overflow-hidden ${
                          active
                            ? `${tier.cardClass} ring-2 ring-offset-2 ring-[#00D2FF] dark:ring-offset-[#111827] scale-[1.01]`
                            : 'bg-[#F8FAFC] dark:bg-[#090D16] border-slate-200 dark:border-white/15 hover:border-purple-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-base font-extrabold font-mono-tabular">
                            ₹{tier.amount}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center ${
                              active ? 'bg-white/25' : `${tier.cardClass}`
                            }`}
                          >
                            <Zap className="w-3.5 h-3.5 text-white fill-white" />
                          </span>
                        </div>
                        <p
                          className={`text-xs font-bold mt-1 ${
                            active ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {tier.name}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Cheer Message */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Highlighted Comment Message
                  </label>
                  <input
                    type="text"
                    value={boostNote}
                    onChange={(e) => setBoostNote(e.target.value)}
                    maxLength={140}
                    placeholder={`Write a cheer for ${video.channelName}...`}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-slate-200 dark:border-white/15 text-xs focus:outline-none focus:border-[#00D2FF]"
                  />
                </div>

                {/* Verified Direct Creator UPI Support Badge (Unlocked 100+ Vibers) */}
                {(() => {
                  const resolvedCreatorUpi =
                    (creatorUpiId || '').trim() ||
                    (isVideoOwner ? (user?.upiId || '').trim() : '');
                  if (!resolvedCreatorUpi) return null;
                  const upiPayHref = `upi://pay?pa=${encodeURIComponent(resolvedCreatorUpi)}&pn=${encodeURIComponent(
                    video.channelName
                  )}&am=${selectedBoostTier.amount}&cu=INR&tn=${encodeURIComponent(
                    `PlayVibe Boost - ${video.channelName}`
                  )}`;
                  return (
                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>Verified Direct Creator UPI (100+ Vibers) ✓</span>
                        </span>
                        <span className="text-[10px] font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300">
                          ₹{selectedBoostTier.amount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <code className="text-xs font-mono-tabular font-extrabold text-[#0F0F0F] dark:text-white bg-white dark:bg-[#090D16] px-2.5 py-1 rounded-lg border border-emerald-500/30">
                          {resolvedCreatorUpi}
                        </code>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                void navigator.clipboard?.writeText(resolvedCreatorUpi);
                              } catch {
                                // ignore clipboard permissions
                              }
                              showToast(`Copied UPI ID: ${resolvedCreatorUpi} ✓`);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#090D16] border border-slate-200 dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy UPI</span>
                          </button>
                          <a
                            href={upiPayHref}
                            className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                          >
                            <Smartphone className="w-3 h-3" />
                            <span>Pay App</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'UPI', label: 'UPI', icon: Smartphone },
                        { id: 'Card', label: 'Card', icon: CreditCard },
                        { id: 'Wallet', label: 'Wallet', icon: Wallet },
                      ] as const
                    ).map((pm) => {
                      const PmIcon = pm.icon;
                      const selected = boostPaymentMethod === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setBoostPaymentMethod(pm.id)}
                          className={`h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                            selected
                              ? 'bg-[#00D2FF]/15 border-[#00D2FF] text-[#0284C7] dark:text-[#00D2FF]'
                              : 'bg-[#F8FAFC] dark:bg-[#090D16] border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <PmIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{pm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!onRequireSignIn('send a Vibe Boost ⚡')) return;
                    const msg =
                      boostNote.trim() ||
                      `${selectedBoostTier.name} boost for ${video.channelName}! Keep creating awesome videos ⚡`;
                    if (onSendVibeBoost) {
                      onSendVibeBoost({
                        video,
                        amount: selectedBoostTier.amount,
                        tierId: selectedBoostTier.id,
                        tierName: selectedBoostTier.name,
                        message: msg,
                        paymentMethod: boostPaymentMethod,
                      });
                    } else {
                      onAddComment(video.id, msg, true);
                    }
                    if (!safeArray<string>(reactions?.firedIds).includes(video.id)) {
                      onToggleFire(video.id);
                    }
                    setBoostSentAmount(selectedBoostTier.amount);
                    setBoostSheetOpen(false);
                    setBoostNote('');
                    showToast(
                      `Boosted ₹${selectedBoostTier.amount} (${selectedBoostTier.name}) via ${boostPaymentMethod}! ⚡`
                    );
                  }}
                  className={`w-full h-11 rounded-xl font-extrabold text-sm text-white flex items-center justify-center gap-2 ${selectedBoostTier.cardClass}`}
                >
                  <Zap className="w-4 h-4 fill-white" />
                  <span>Send Vibe Boost (₹{selectedBoostTier.amount})</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Timeline Clip Trimmer Modal (Start + End Timestamp & Native Share) */}
      {clipOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setClipOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/30 p-5 text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Timeline Clip Trimmer ✂️</h3>
              <button
                type="button"
                onClick={() => setClipOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Trim a clip or tap <strong className="text-emerald-300">30-Sec Status Cut</strong> to prepare a crisp WhatsApp Status highlight.
            </p>

            <button
              type="button"
              onClick={() => {
                const maxDur = Math.max(10, Math.floor(duration || 30));
                const winLen = Math.min(30, maxDur);
                const startVal = Math.max(
                  0,
                  Math.min(Math.floor(currentTime), Math.max(0, maxDur - winLen))
                );
                setClipStart(startVal);
                setClipEnd(startVal + winLen);
                showToast(`30-Sec WhatsApp Status clip selected (${formatTimeSec(startVal)}–${formatTimeSec(startVal + winLen)}) 📱`);
              }}
              className="w-full h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/45 hover:bg-emerald-500/25 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>30-Sec WhatsApp Status Cut 📱</span>
            </button>

            <div
              className={`rounded-2xl bg-[#0D1021] border p-3.5 space-y-3 transition-all duration-300 ${
                clipScrubActive
                  ? 'border-[#00F0FF]/70 shadow-[0_0_24px_rgba(0,240,255,0.35),0_0_36px_rgba(236,72,153,0.22)]'
                  : 'border-white/10'
              }`}
            >
              <div className="flex justify-between text-xs font-mono-tabular">
                <span className="text-[#00D2FF] font-bold">Start: {formatTimeSec(clipStart)}</span>
                <span className="text-emerald-300 font-semibold">
                  Max 30s Ringtone / Status: {Math.min(30, Math.max(5, clipEnd - clipStart))}s
                </span>
                <span className="text-pink-400 font-bold">End: {formatTimeSec(clipEnd)}</span>
              </div>
              {(() => {
                const safeDur = Math.max(10, Math.floor(duration || 30));
                const leftPct = Math.min(100, Math.max(0, (clipStart / safeDur) * 100));
                const rightPct = Math.min(100, Math.max(leftPct, (Math.min(clipEnd, clipStart + 30) / safeDur) * 100));
                return (
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden relative">
                    <div
                      style={{ left: `${leftPct}%`, width: `${Math.max(4, rightPct - leftPct)}%` }}
                      className={`absolute inset-y-0 rounded-full transition-all duration-200 ${
                        clipScrubActive
                          ? 'pv-rainbow-neon-beam'
                          : 'bg-gradient-to-r from-[#00D2FF] to-[#EC4899]'
                      }`}
                    />
                  </div>
                );
              })()}
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Start Timestamp</label>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, Math.floor(duration) - 5)}
                  value={clipStart}
                  onPointerDown={triggerClipScrubStart}
                  onTouchStart={triggerClipScrubStart}
                  onPointerUp={scheduleClipScrubFade}
                  onTouchEnd={scheduleClipScrubFade}
                  onChange={(e) => {
                    triggerClipScrubStart();
                    const nextStart = Number(e.target.value);
                    const maxDur = Math.max(10, Math.floor(duration));
                    setClipStart(nextStart);
                    setClipEnd((prevEnd) => {
                      const minEnd = Math.min(maxDur, nextStart + 5);
                      const maxEnd = Math.min(maxDur, nextStart + 30);
                      return Math.min(maxEnd, Math.max(minEnd, prevEnd));
                    });
                    scheduleClipScrubFade();
                  }}
                  className="w-full accent-[#00D2FF]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">End Timestamp (Max 30s)</label>
                <input
                  type="range"
                  min={Math.min(Math.max(10, Math.floor(duration)), clipStart + 5)}
                  max={Math.min(Math.max(10, Math.floor(duration)), clipStart + 30)}
                  value={Math.min(clipEnd, clipStart + 30)}
                  onPointerDown={triggerClipScrubStart}
                  onTouchStart={triggerClipScrubStart}
                  onPointerUp={scheduleClipScrubFade}
                  onTouchEnd={scheduleClipScrubFade}
                  onChange={(e) => {
                    triggerClipScrubStart();
                    setClipEnd(Math.min(clipStart + 30, Number(e.target.value)));
                    scheduleClipScrubFade();
                  }}
                  className="w-full accent-pink-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setClipOpen(false);
                  const clipLen = Math.max(5, clipEnd - clipStart);
                  void triggerNativeShare({
                    title: `${video.title} (${formatTimeSec(clipStart)}–${formatTimeSec(clipEnd)})`,
                    text:
                      clipLen <= 30
                        ? `Watch this ${clipLen}s WhatsApp Status highlight (${formatTimeSec(clipStart)}–${formatTimeSec(clipEnd)}) from "${video.title}" on PlayVibe:`
                        : `Watch this clip (${formatTimeSec(clipStart)}–${formatTimeSec(clipEnd)}) from "${video.title}" on PlayVibe:`,
                    url: `${window.location.origin}/?v=${video.id}&t=${clipStart}&end=${clipEnd}`,
                    onToast: showToast,
                  });
                }}
                className="h-11 rounded-xl pv-gradient-bg font-bold text-xs text-white flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Status / Clip</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setClipOpen(false);
                  showToast(
                    `Clip (${formatTimeSec(clipStart)}–${formatTimeSec(clipEnd)}) saved ✓`
                  );
                }}
                className="h-11 rounded-xl bg-white/10 border border-white/15 hover:border-[#00D2FF] font-bold text-xs text-white"
              >
                Save Clip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Video Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setReportOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/30 p-5 text-white space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Report Video 🚩</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Select a reason to report this video for safety review:
            </p>
            <div className="space-y-1.5">
              {[
                'Adult or explicit content',
                'Violence, self-harm, or dangerous content',
                'Harassment or hateful content',
                'Copyright infringement / DMCA',
                'Spam or misleading metadata',
              ].map((r) => (
                <label
                  key={r}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0D1021] border border-white/10 text-xs cursor-pointer"
                >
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

      {!isAnyFullscreen &&
        settingsBottomSheet &&
        typeof document !== 'undefined' &&
        createPortal(settingsBottomSheet, document.body)}

      {langPickerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setLangPickerOpen(false)}
          >
            <div
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#151932] border-t sm:border border-cyan-500/35 text-slate-900 dark:text-white shadow-2xl overflow-hidden max-h-[82vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-white/10 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#F97316]/15 border border-[#F97316]/40 flex items-center justify-center text-[#F97316] shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold truncate">
                      Studio Audio Tracks &amp; Subtitles
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Original music &amp; playback timestamp preserved
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLangPickerOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center shrink-0"
                  aria-label="Close language selector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto p-3 space-y-1.5">
                {/* Original Audio Track */}
                {(() => {
                  const origLang = video.language || 'English';
                  const isOriginalActive = !activeDubLang && !selectedLanguageBadge;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDubLang(null);
                        setActionLanguage(origLang);
                        setSelectedLanguageBadge(null);
                        setCustomCaptionTag(null);
                        if (videoRef.current && !userMutedRef.current) {
                          videoRef.current.muted = false;
                        }
                        setLangPickerOpen(false);
                        showToast(`Audio switched to Original (${origLang})`);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        isOriginalActive
                          ? 'bg-[#F97316]/15 border-[#F97316] text-[#EA580C] dark:text-orange-300'
                          : 'bg-slate-50 dark:bg-[#0D1021] border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold">Original</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {origLang} · Primary Studio Audio
                        </p>
                      </div>
                      {isOriginalActive && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                    </button>
                  );
                })()}

                {/* Standard Regional & English Tracks + Studio Dub Matching */}
                {WATCH_LANGUAGE_TRACK_OPTIONS.map((opt) => {
                  const matchedTrack = safeArray(availableStudioTracks).find((t) => {
                    const langText = t.language || '';
                    const slug = getAudioTrackSlug(langText);
                    return (
                      langText === opt.label ||
                      slug === opt.slug ||
                      opt.keys.some((k) => langText.toLowerCase().includes(k))
                    );
                  });
                  const isSelected = Boolean(
                    (matchedTrack && activeDubTrack?.language === matchedTrack.language) ||
                      selectedLanguageBadge === opt.short
                  );
                  return (
                    <button
                      key={opt.slug}
                      type="button"
                      onClick={() => {
                        if (matchedTrack) {
                          setActiveDubLang(matchedTrack.language);
                          setActionLanguage(matchedTrack.language);
                        } else {
                          setActiveDubLang(null);
                          setActionLanguage(opt.label);
                          if (videoRef.current && !userMutedRef.current) {
                            videoRef.current.muted = false;
                          }
                        }
                        const mappedSub = mapTrackLabelToCaptionLang(opt.label);
                        setLocalCaptionLang(mappedSub);
                        onChangeCaptionLang?.(mappedSub);
                        setCustomCaptionTag(opt.tag);
                        setCaptionsOn(true);
                        setSelectedLanguageBadge(opt.short);
                        setLangPickerOpen(false);
                        showToast(`Audio switched to ${opt.label}`);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-[#F97316]/15 border-[#F97316] text-[#EA580C] dark:text-orange-300'
                          : 'bg-slate-50 dark:bg-[#0D1021] border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-xs font-extrabold truncate">{opt.label}</span>
                        {matchedTrack ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-600 dark:text-emerald-300 shrink-0">
                            🎙️ Studio Track
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300 shrink-0">
                            Subtitles · CC
                          </span>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                    </button>
                  );
                })}

                {/* Any Additional Creator-Uploaded Audio Tracks (e.g. Bhojpuri) */}
                {safeArray(extraStudioTracks).map((track) => {
                  const trackShort = getShortLanguageName(track.language);
                  const isActiveTrack =
                    activeDubTrack?.language === track.language ||
                    selectedLanguageBadge === trackShort;
                  return (
                    <button
                      key={`extra-dub-${track.language}`}
                      type="button"
                      onClick={() => {
                        setActiveDubLang(track.language);
                        setActionLanguage(track.language);
                        const mappedSub = mapTrackLabelToCaptionLang(track.language);
                        setLocalCaptionLang(mappedSub);
                        onChangeCaptionLang?.(mappedSub);
                        setCustomCaptionTag(trackShort);
                        setCaptionsOn(true);
                        setSelectedLanguageBadge(trackShort);
                        setLangPickerOpen(false);
                        showToast(`Audio switched to ${track.language}`);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        isActiveTrack
                          ? 'bg-[#F97316]/15 border-[#F97316] text-[#EA580C] dark:text-orange-300'
                          : 'bg-slate-50 dark:bg-[#0D1021] border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-xs font-extrabold truncate">{track.language}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-600 dark:text-emerald-300 shrink-0">
                          🎙️ Studio Track
                        </span>
                      </div>
                      {isActiveTrack && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      <VideoActionSheet
        video={upNextMoreVideo}
        onClose={() => setUpNextMoreVideo(null)}
        isInWatchLater={Boolean(upNextMoreVideo && watchLaterIds.includes(upNextMoreVideo.id))}
        isDownloaded={Boolean(
          upNextMoreVideo && safeArray<string>(reactions?.downloadedIds).includes(upNextMoreVideo.id)
        )}
        onPlayNextInQueue={onPlayNextInQueue}
        onToggleWatchLater={onToggleWatchLater}
        onOpenPlaylistPicker={(vidId) => {
          if (onOpenPlaylistPicker) onOpenPlaylistPicker(vidId);
          else setSaveOpen(true);
        }}
        onToggleDownload={onToggleDownload}
        onShare={(vid) => setShareSheetVideo(vid)}
        onNotInterested={onHideVideo ? (vid) => onHideVideo(vid.id) : undefined}
        onDontRecommendChannel={onDontRecommendChannel}
        onReportVideo={(vidId) => onReportVideo(vidId, 'Reported from Up Next')}
        onRequireSignIn={onRequireSignIn}
        onToast={showToast}
      />

      <ShareSheetModal
        open={Boolean(shareSheetVideo)}
        heading={shareSheetVideo?.isShort ? 'Share Vibe Short' : 'Share Video'}
        title={shareSheetVideo?.title || ''}
        shareUrl={
          shareSheetVideo && typeof window !== 'undefined'
            ? `${window.location.origin}/?v=${shareSheetVideo.id}`
            : ''
        }
        shareText={shareSheetVideo ? `Watch "${shareSheetVideo.title}" on PlayVibe:` : ''}
        channelTarget={{
          name: shareSheetVideo?.channelName || 'PlayVibe Studio',
          handle: shareSheetVideo?.channelHandle || 'playvibestudio',
          avatar: shareSheetVideo?.channelAvatar || '',
          verified: Boolean(shareSheetVideo?.channelVerified),
          followers: channelFollowers || 10000,
        }}
        qrTarget={
          shareSheetVideo
            ? {
                kind: shareSheetVideo.isShort ? 'short' : 'video',
                title: shareSheetVideo.title,
                handle: shareSheetVideo.channelHandle,
                channelName: shareSheetVideo.channelName,
                imageUrl: shareSheetVideo.thumbnailUrl,
                avatarUrl: shareSheetVideo.channelAvatar,
                verified: Boolean(shareSheetVideo.channelVerified),
                shareUrl:
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/?v=${shareSheetVideo.id}`
                    : `https://playvibe.app/?v=${shareSheetVideo.id}`,
                metaLabel: shareSheetVideo.durationLabel,
              }
            : undefined
        }
        onOpenQRCard={(target) => {
          setShareSheetVideo(null);
          onOpenChannelQR(target);
        }}
        onClose={() => setShareSheetVideo(null)}
        onToast={showToast}
      />

      <VipMembershipModal
        open={vipModalOpen}
        channelName={video.channelName}
        channelHandle={video.channelHandle}
        channelAvatar={video.channelAvatar}
        channelVerified={video.channelVerified}
        isVipMember={isVipMember}
        onJoinOrLeaveVip={() => {
          onToggleVipChannel?.(video.channelId, video.channelName);
        }}
        onClose={() => setVipModalOpen(false)}
      />
    </div>
  );
};
