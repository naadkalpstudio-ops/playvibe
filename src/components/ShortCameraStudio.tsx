import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  FolderHeart,
  ImagePlus,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Timer,
  Trash2,
  UserCheck,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import { OFFICIAL_HD_THUMBNAILS, TRENDING_SOUNDS } from '../data/seed';
import { UserSession, VibeMood, VideoItem } from '../types';
import { formatTimeSec, saveMediaBlob } from '../utils/db';

interface ShortCameraStudioProps {
  user: UserSession | null;
  allVibes?: VideoItem[];
  prefillAudio?: string;
  duetWith?: string;
  bottomModeBar?: React.ReactNode;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
}

type ShortFilterId =
  | 'normal'
  | 'golden'
  | 'cyber'
  | 'vivid'
  | 'bhajan'
  | 'sadrain'
  | 'roselove'
  | 'odia'
  | 'emerald'
  | 'mono';

type ShortEffectId = 'Original' | 'Neon Aura' | 'Starlight ✨' | 'Vintage Film' | 'Color Blast';
type SoundLangCategory = 'All' | 'Hindi' | 'Odia' | 'Bhajan' | 'Sad' | 'Romantic' | 'English';

const FILTER_PRESETS: { id: ShortFilterId; label: string; css: string; swatch: string }[] = [
  { id: 'normal', label: 'Original', css: 'none', swatch: 'linear-gradient(135deg,#ffffff,#cbd5e1)' },
  { id: 'golden', label: 'Golden Hour', css: 'sepia(0.28) saturate(1.4) brightness(1.06)', swatch: 'linear-gradient(135deg,#f59e0b,#fde047)' },
  { id: 'cyber', label: 'Cyber Neon', css: 'hue-rotate(185deg) saturate(1.55) contrast(1.1)', swatch: 'linear-gradient(135deg,#00E5FF,#8B5CF6)' },
  { id: 'vivid', label: 'Vivid Pop', css: 'saturate(1.75) contrast(1.12)', swatch: 'linear-gradient(135deg,#ec4899,#f97316)' },
  { id: 'bhajan', label: 'Bhajan Glow', css: 'sepia(0.22) brightness(1.12) saturate(1.35)', swatch: 'linear-gradient(135deg,#fb923c,#fef08a)' },
  { id: 'sadrain', label: 'Sad Rain', css: 'hue-rotate(205deg) saturate(0.75) contrast(1.15) brightness(0.92)', swatch: 'linear-gradient(135deg,#38bdf8,#1e293b)' },
  { id: 'roselove', label: 'Rose Love', css: 'hue-rotate(325deg) saturate(1.45) brightness(1.05)', swatch: 'linear-gradient(135deg,#f43f5e,#f472b6)' },
  { id: 'odia', label: 'Royal Odia', css: 'saturate(1.5) contrast(1.08) brightness(1.04)', swatch: 'linear-gradient(135deg,#ef4444,#eab308)' },
  { id: 'emerald', label: 'Emerald Vibe', css: 'hue-rotate(115deg) saturate(1.4) contrast(1.06)', swatch: 'linear-gradient(135deg,#10b981,#06b6d4)' },
  { id: 'mono', label: 'Noir Cinema', css: 'grayscale(1) contrast(1.2)', swatch: 'linear-gradient(135deg,#94a3b8,#0f172a)' },
];

const EFFECT_PRESETS: ShortEffectId[] = ['Original', 'Neon Aura', 'Starlight ✨', 'Vintage Film', 'Color Blast'];

const MULTI_LANG_LIBRARY: {
  id: string;
  title: string;
  creator: string;
  lang: Exclude<SoundLangCategory, 'All'>;
  durationSec: 15 | 30 | 60;
  url: string;
}[] = [
  { id: 'ml-hi-1', title: 'Dil Ki Dhadkan — Romantic Lo-Fi (Hindi)', creator: 'PlayVibe Studio', lang: 'Hindi', durationSec: 30, url: TRENDING_SOUNDS[0]?.url || '' },
  { id: 'ml-hi-2', title: 'Tanha Raatein — Soulful Sad Flute (Hindi)', creator: 'PlayVibe Beats', lang: 'Hindi', durationSec: 60, url: TRENDING_SOUNDS[1]?.url || '' },
  { id: 'ml-od-1', title: 'Mo Mana Jhure — Odia Romantic Melody', creator: 'Jhili Home Vlogs', lang: 'Odia', durationSec: 30, url: TRENDING_SOUNDS[0]?.url || '' },
  { id: 'ml-od-2', title: 'To Bina Jibana — Odia Heartbreak Acoustic', creator: 'Odisha Tunes', lang: 'Odia', durationSec: 60, url: TRENDING_SOUNDS[2]?.url || '' },
  { id: 'ml-bh-1', title: 'Jay Jagannath — Morning Temple Bhajan', creator: 'Bhakti Dhun', lang: 'Bhajan', durationSec: 60, url: TRENDING_SOUNDS[1]?.url || '' },
  { id: 'ml-bh-2', title: 'Radhe Krishna — Peaceful Bansuri Dhun', creator: 'Divya Sangeet', lang: 'Bhajan', durationSec: 15, url: TRENDING_SOUNDS[0]?.url || '' },
  { id: 'ml-sd-1', title: 'Bheegi Aankhein — Emotional Piano (Sad)', creator: 'Night Moods', lang: 'Sad', durationSec: 30, url: TRENDING_SOUNDS[2]?.url || '' },
  { id: 'ml-rm-1', title: 'Pehla Pyaar — Sunset Guitar Love', creator: 'Vibe Romance', lang: 'Romantic', durationSec: 15, url: TRENDING_SOUNDS[0]?.url || '' },
  { id: 'ml-en-1', title: 'Neon Horizon — Upbeat Vlog Pop (English)', creator: 'Global Pulse', lang: 'English', durationSec: 30, url: TRENDING_SOUNDS[1]?.url || '' },
  { id: 'ml-en-2', title: 'Midnight Drive — Chill English Synth (1 Min)', creator: 'Skyline Audio', lang: 'English', durationSec: 60, url: TRENDING_SOUNDS[2]?.url || '' },
];

const DRAFT_STORAGE_KEY = 'playvibe_short_studio_draft_v1';

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const t of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {
      // continue
    }
  }
  return '';
}

export const ShortCameraStudio: React.FC<ShortCameraStudioProps> = ({
  user,
  allVibes = [],
  prefillAudio,
  duetWith,
  bottomModeBar,
  onClose,
  onPublish,
}) => {
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const soundAudioRef = useRef<HTMLVideoElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const phoneAudioInputRef = useRef<HTMLInputElement>(null);
  const coverImageInputRef = useRef<HTMLInputElement>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const fallbackRafRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const recordTickRef = useRef<number | null>(null);
  const isStudioFallbackRef = useRef(false);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [studioModeActive, setStudioModeActive] = useState(false);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const [clipDurationSec, setClipDurationSec] = useState<15 | 30 | 60>(15);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [retouchOn, setRetouchOn] = useState(true);
  const [activeFilter, setActiveFilter] = useState<ShortFilterId>('normal');
  const [activeEffect, setActiveEffect] = useState<ShortEffectId>('Original');
  const [effectsBarOpen, setEffectsBarOpen] = useState(false);
  const [filterBarOpen, setFilterBarOpen] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);

  // Sound Drawer
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);
  const [soundTab, setSoundTab] = useState<'library' | 'saved' | 'phone'>('library');
  const [soundLangFilter, setSoundLangFilter] = useState<SoundLangCategory>('All');
  const [selectedSoundTitle, setSelectedSoundTitle] = useState(prefillAudio || '');
  const [selectedSoundUrl, setSelectedSoundUrl] = useState('');
  const [localSoundFile, setLocalSoundFile] = useState<File | null>(null);
  const [previewingSoundId, setPreviewingSoundId] = useState<string | null>(null);

  // Recorded / Picked Clip Review & Cover State
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [reviewUrl, setReviewUrl] = useState('');
  const [coverDataUrl, setCoverDataUrl] = useState('');
  const [title, setTitle] = useState(duetWith ? `Duet with @${duetWith}` : '');
  const [mood, setMood] = useState<Exclude<VibeMood, 'All'>>('DJ Beat 💃');
  const [offlinePreviewReady, setOfflinePreviewReady] = useState(true);
  const [publishing, setPublishing] = useState(false);

  // Mobile Back Button Exit / Draft Sheet
  const [exitPromptOpen, setExitPromptOpen] = useState(false);
  const [draftSavedBanner, setDraftSavedBanner] = useState(false);

  // Intercept mobile hardware/browser Back button while inside Vibe Studio
  useEffect(() => {
    window.history.pushState({ playvibeStudio: true }, '');
    const handlePopState = () => {
      if (soundDrawerOpen) {
        setSoundDrawerOpen(false);
        window.history.pushState({ playvibeStudio: true }, '');
        return;
      }
      if (reviewUrl || title.trim() || selectedSoundTitle) {
        setExitPromptOpen(true);
        window.history.pushState({ playvibeStudio: true }, '');
      } else {
        onClose();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [soundDrawerOpen, reviewUrl, title, selectedSoundTitle, onClose]);

  const savedSoundsList = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string; title: string; creator: string; url: string; durationLabel: string }[] = [];
    for (const v of allVibes) {
      const sTitle = v.shortSoundTitle || v.audioTitle;
      const sUrl = v.shortSoundUrl || v.videoUrl;
      if (sTitle && sUrl && !seen.has(sTitle.toLowerCase())) {
        seen.add(sTitle.toLowerCase());
        list.push({
          id: `saved-${v.id}`,
          title: sTitle,
          creator: `@${v.channelHandle}`,
          url: sUrl,
          durationLabel: v.durationLabel,
        });
      }
    }
    return list;
  }, [allVibes]);

  const filteredLibrarySounds = useMemo(() => {
    return MULTI_LANG_LIBRARY.filter((item) => {
      if (soundLangFilter !== 'All' && item.lang !== soundLangFilter) return false;
      return true;
    });
  }, [soundLangFilter]);

  const stopSoundPreview = useCallback(() => {
    const el = soundAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPreviewingSoundId(null);
  }, []);

  const stopCameraAndTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (fallbackRafRef.current !== null) {
      cancelAnimationFrame(fallbackRafRef.current);
      fallbackRafRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recordTickRef.current !== null) {
      window.clearInterval(recordTickRef.current);
      recordTickRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  }, []);

  const activateStudioCameraFallback = useCallback(() => {
    isStudioFallbackRef.current = true;
    setStudioModeActive(true);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (fallbackRafRef.current !== null) {
      cancelAnimationFrame(fallbackRafRef.current);
      fallbackRafRef.current = null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    let tick = 0;

    const draw = () => {
      if (ctx) {
        tick += 0.035;
        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, '#0D1021');
        grad.addColorStop(0.5, '#1E1B4B');
        grad.addColorStop(1, '#311042');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const cx = canvas.width / 2 + Math.cos(tick) * 80;
        const cy = canvas.height / 2 + Math.sin(tick * 0.9) * 120;
        const glow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 360);
        glow.addColorStop(0, 'rgba(0, 210, 255, 0.5)');
        glow.addColorStop(0.5, 'rgba(236, 72, 153, 0.35)');
        glow.addColorStop(1, 'rgba(13, 16, 33, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PlayVibe Creator Studio', canvas.width / 2, canvas.height / 2 - 14);
        ctx.fillStyle = '#38BDF8';
        ctx.font = '22px sans-serif';
        ctx.fillText('Tap Record or Gallery to Create ✨', canvas.width / 2, canvas.height / 2 + 28);
      }
      fallbackRafRef.current = requestAnimationFrame(draw);
    };
    draw();

    const capFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof capFn === 'function') {
      const stream = capFn.call(canvas, 24);
      streamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => {});
      }
    }
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'user' | 'environment') => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (fallbackRafRef.current !== null) {
        cancelAnimationFrame(fallbackRafRef.current);
        fallbackRafRef.current = null;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        activateStudioCameraFallback();
        return;
      }

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: requestedFacing },
          audio: true,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: requestedFacing } },
            audio: false,
          });
        } catch {
          activateStudioCameraFallback();
          return;
        }
      }

      isStudioFallbackRef.current = false;
      setStudioModeActive(false);
      streamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        try {
          await liveVideoRef.current.play();
        } catch {
          // autoplay fallback
        }
      }
    },
    [activateStudioCameraFallback]
  );

  useEffect(() => {
    if (!reviewUrl) {
      void startCamera(facingMode);
    }
    return () => {
      stopCameraAndTimers();
      stopSoundPreview();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const combinedFilterCss = useMemo(() => {
    const parts: string[] = [];
    const preset = FILTER_PRESETS.find((f) => f.id === activeFilter);
    if (preset && preset.css !== 'none') parts.push(preset.css);
    if (retouchOn) parts.push('brightness(1.07) contrast(1.03) saturate(1.08)');
    if (activeEffect === 'Vintage Film') parts.push('sepia(0.35) contrast(1.12)');
    if (activeEffect === 'Color Blast') parts.push('saturate(1.8) contrast(1.1)');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }, [activeFilter, retouchOn, activeEffect]);

  const captureFrameFromVideoEl = useCallback(
    (videoEl: HTMLVideoElement | null) => {
      if (!videoEl || videoEl.readyState < 2) return '';
      try {
        const snap = document.createElement('canvas');
        snap.width = videoEl.videoWidth || 720;
        snap.height = videoEl.videoHeight || 1280;
        const sctx = snap.getContext('2d');
        if (!sctx) return '';
        sctx.filter = combinedFilterCss;
        sctx.drawImage(videoEl, 0, 0, snap.width, snap.height);
        return snap.toDataURL('image/jpeg', 0.85);
      } catch {
        return '';
      }
    },
    [combinedFilterCss]
  );

  const finishAndOpenReview = useCallback(
    (blob: Blob | null, url: string) => {
      if (recordTickRef.current !== null) {
        window.clearInterval(recordTickRef.current);
        recordTickRef.current = null;
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setIsRecording(false);
      stopCameraAndTimers();
      if (blob) setRecordedBlob(blob);
      setReviewUrl(url);
    },
    [stopCameraAndTimers]
  );

  const stopRecording = useCallback(() => {
    if (recordTickRef.current !== null) {
      window.clearInterval(recordTickRef.current);
      recordTickRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        setIsRecording(false);
      }
    } else {
      setIsRecording(false);
    }
  }, []);

  const beginActualRecording = useCallback(async () => {
    if (!streamRef.current) {
      await startCamera(facingMode);
    }

    const initialCover = captureFrameFromVideoEl(liveVideoRef.current);
    if (initialCover) setCoverDataUrl(initialCover);

    chunksRef.current = [];
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');

    const renderFrame = () => {
      if (ctx && liveVideoRef.current && liveVideoRef.current.readyState >= 2) {
        ctx.save();
        ctx.filter = combinedFilterCss;
        const vEl = liveVideoRef.current;
        const vw = vEl.videoWidth || 720;
        const vh = vEl.videoHeight || 1280;
        const scale = Math.max(canvas.width / vw, canvas.height / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (canvas.width - dw) / 2;
        const dy = (canvas.height - dh) / 2;
        if (facingMode === 'user' && !isStudioFallbackRef.current) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        try {
          ctx.drawImage(vEl, dx, dy, dw, dh);
        } catch {
          // ignore draw error
        }
        ctx.restore();
      }
      rafRef.current = requestAnimationFrame(renderFrame);
    };
    renderFrame();

    let recStream: MediaStream | null = null;
    const capFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof capFn === 'function') {
      recStream = capFn.call(canvas, 24);
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((tr) => recStream?.addTrack(tr));
      }
    } else if (streamRef.current) {
      recStream = streamRef.current;
    }

    if (selectedSoundUrl && soundAudioRef.current) {
      soundAudioRef.current.src = selectedSoundUrl;
      soundAudioRef.current.playbackRate = speed;
      soundAudioRef.current.play().catch(() => {});
    }

    if (recStream && typeof MediaRecorder !== 'undefined') {
      try {
        const mime = pickSupportedMimeType();
        const rec = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        rec.onstop = () => {
          stopSoundPreview();
          const finalMime = rec.mimeType || 'video/webm';
          const blob = chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: finalMime }) : null;
          if (blob && blob.size > 0) {
            const url = URL.createObjectURL(blob);
            finishAndOpenReview(blob, url);
          } else {
            setIsRecording(false);
          }
        };
        mediaRecorderRef.current = rec;
        rec.start(250);
      } catch {
        setIsRecording(false);
        return;
      }
    }

    setRecordElapsed(0);
    setIsRecording(true);
    const startMs = Date.now();
    recordTickRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - star
