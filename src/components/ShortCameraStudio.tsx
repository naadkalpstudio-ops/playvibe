import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Aperture,
  ArrowLeft,
  Camera,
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

type SoundLangCategory = 'All' | 'Hindi' | 'Odia' | 'Bhajan' | 'Sad' | 'Romantic' | 'English';

const WORLD_FILTERS: { id: string; label: string; css: string; swatch: string }[] = [
  { id: 'normal', label: 'Original', css: 'none', swatch: 'linear-gradient(135deg,#ffffff,#cbd5e1)' },
  { id: 'iphone_vivid', label: 'iPhone Vivid', css: 'saturate(1.42) contrast(1.08) brightness(1.04)', swatch: 'linear-gradient(135deg,#38bdf8,#f43f5e)' },
  { id: 'pixel_hdr', label: 'Pixel HDR+', css: 'contrast(1.18) saturate(1.32) brightness(1.05)', swatch: 'linear-gradient(135deg,#34d399,#3b82f6)' },
  { id: 'iphone_dramatic', label: 'iPhone Drama', css: 'contrast(1.32) saturate(0.88) brightness(0.95)', swatch: 'linear-gradient(135deg,#f59e0b,#1e293b)' },
  { id: 'paris_glow', label: 'Paris Glow', css: 'sepia(0.18) brightness(1.1) saturate(1.25)', swatch: 'linear-gradient(135deg,#fbcfe8,#fde68a)' },
  { id: 'tokyo_neon', label: 'Tokyo Neon', css: 'hue-rotate(190deg) saturate(1.65) contrast(1.12)', swatch: 'linear-gradient(135deg,#00E5FF,#8B5CF6)' },
  { id: 'bollywood', label: 'Bollywood', css: 'saturate(1.6) contrast(1.12) sepia(0.15)', swatch: 'linear-gradient(135deg,#ec4899,#f59e0b)' },
  { id: 'odia_festive', label: 'Odia Festive', css: 'saturate(1.55) brightness(1.06) contrast(1.08)', swatch: 'linear-gradient(135deg,#ef4444,#eab308)' },
  { id: 'bhajan_divine', label: 'Bhajan Glow', css: 'sepia(0.24) brightness(1.14) saturate(1.38)', swatch: 'linear-gradient(135deg,#fb923c,#fef08a)' },
  { id: 'sad_rain', label: 'Sad Rain', css: 'hue-rotate(205deg) saturate(0.72) contrast(1.16) brightness(0.92)', swatch: 'linear-gradient(135deg,#38bdf8,#1e293b)' },
  { id: 'rose_love', label: 'Rose Love', css: 'hue-rotate(325deg) saturate(1.48) brightness(1.06)', swatch: 'linear-gradient(135deg,#f43f5e,#f472b6)' },
  { id: 'golden_hour', label: 'Golden Sunset', css: 'sepia(0.32) saturate(1.45) brightness(1.07)', swatch: 'linear-gradient(135deg,#f97316,#fde047)' },
  { id: 'emerald', label: 'Emerald Vibe', css: 'hue-rotate(115deg) saturate(1.42) contrast(1.06)', swatch: 'linear-gradient(135deg,#10b981,#06b6d4)' },
  { id: 'kodak_gold', label: 'Kodak 400', css: 'sepia(0.35) contrast(1.14) saturate(1.28)', swatch: 'linear-gradient(135deg,#d97706,#fef3c7)' },
  { id: 'la_sunny', label: 'LA Sunny', css: 'brightness(1.1) saturate(1.38) hue-rotate(8deg)', swatch: 'linear-gradient(135deg,#facc15,#fb7185)' },
  { id: 'nordic_cool', label: 'Nordic Ice', css: 'hue-rotate(175deg) brightness(1.06) saturate(1.15)', swatch: 'linear-gradient(135deg,#bae6fd,#e0e7ff)' },
  { id: 'velvet_night', label: 'Velvet Night', css: 'hue-rotate(265deg) saturate(1.5) contrast(1.15)', swatch: 'linear-gradient(135deg,#7c3aed,#ec4899)' },
  { id: 'mint_fresh', label: 'Mint Fresh', css: 'hue-rotate(140deg) brightness(1.08) saturate(1.3)', swatch: 'linear-gradient(135deg,#2dd4bf,#a7f3d0)' },
  { id: 'peach_skin', label: 'Peach Skin', css: 'sepia(0.16) brightness(1.12) saturate(1.32)', swatch: 'linear-gradient(135deg,#fda4af,#fed7aa)' },
  { id: 'cinema_teal', label: 'Teal & Orange', css: 'contrast(1.2) saturate(1.45) hue-rotate(-12deg)', swatch: 'linear-gradient(135deg,#0d9488,#f97316)' },
  { id: 'silvertone', label: 'iPhone Silver', css: 'grayscale(1) contrast(1.24) brightness(1.04)', swatch: 'linear-gradient(135deg,#e2e8f0,#334155)' },
  { id: 'noir_cinema', label: 'Noir 35mm', css: 'grayscale(1) contrast(1.35) brightness(0.94)', swatch: 'linear-gradient(135deg,#64748b,#020617)' },
];

const PRO_EFFECTS = [
  'Original',
  'Neon Aura 🌈',
  'Starlight ✨',
  'Soft Dream 🌸',
  'Color Blast 🎨',
  'Cinema Vignette 🎬',
  'Heart Bokeh ❤️',
  'Pixel Pro Glow 💎',
] as const;

type ProEffectId = (typeof PRO_EFFECTS)[number];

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

  // iPhone Portrait Blur + Google Face Clean + 25+ World Filters
  const [faceCleanLevel, setFaceCleanLevel] = useState<0 | 1 | 2>(1); // 0=Off, 1=Google Clean, 2=Pro Glow
  const [portraitBlurLevel, setPortraitBlurLevel] = useState<0 | 1 | 2>(0); // 0=Off, 1=Soft Bokeh, 2=iPhone Pro DSLR
  const [activeFilter, setActiveFilter] = useState<string>('normal');
  const [activeEffect, setActiveEffect] = useState<ProEffectId>('Original');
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

  // Review & Direct Public Publish State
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
    return MULTI_LANG_LIBRARY.filter((item) => soundLangFilter === 'All' || item.lang === soundLangFilter);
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
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (fallbackRafRef.current !== null) cancelAnimationFrame(fallbackRafRef.current);
    if (countdownTimerRef.current !== null) window.clearInterval(countdownTimerRef.current);
    if (recordTickRef.current !== null) window.clearInterval(recordTickRef.current);
    rafRef.current = null;
    fallbackRafRef.current = null;
    countdownTimerRef.current = null;
    recordTickRef.current = null;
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
    if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
  }, []);

  const activateStudioCameraFallback = useCallback(() => {
    isStudioFallbackRef.current = true;
    setStudioModeActive(true);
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
        ctx.fillText('PlayVibe Pro Creator Studio', canvas.width / 2, canvas.height / 2 - 14);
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
          // ignore
        }
      }
    },
    [activateStudioCameraFallback]
  );

  useEffect(() => {
    if (!reviewUrl) void startCamera(facingMode);
    return () => {
      stopCameraAndTimers();
      stopSoundPreview();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const combinedFilterCss = useMemo(() => {
    const parts: string[] = [];
    const preset = WORLD_FILTERS.find((f) => f.id === activeFilter);
    if (preset && preset.css !== 'none') parts.push(preset.css);
    // Google Pixel Face Clean / Skin Smooth simulation
    if (faceCleanLevel === 1) parts.push('brightness(1.06) contrast(0.97) saturate(1.06)');
    if (faceCleanLevel === 2) parts.push('brightness(1.12) contrast(0.95) saturate(1.12) sepia(0.08)');
    // Pro Effects
    if (activeEffect === 'Color Blast 🎨') parts.push('saturate(1.85) contrast(1.12)');
    if (activeEffect === 'Soft Dream 🌸') parts.push('brightness(1.1) contrast(0.94) saturate(1.2)');
    if (activeEffect === 'Pixel Pro Glow 💎') parts.push('brightness(1.08) contrast(1.14) saturate(1.28)');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }, [activeFilter, faceCleanLevel, activeEffect]);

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
      if (recordTickRef.current !== null) window.clearInterval(recordTickRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      setIsRecording(false);
      stopCameraAndTimers();
      if (blob) setRecordedBlob(blob);
      setReviewUrl(url);
    },
    [stopCameraAndTimers]
  );

  const stopRecording = useCallback(() => {
    if (recordTickRef.current !== null) window.clearInterval(recordTickRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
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
    if (!streamRef.current) await startCamera(facingMode);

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
          // ignore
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
        streamRef.current.getAudioTracks().forEach((tr) => recStream?.addTra
