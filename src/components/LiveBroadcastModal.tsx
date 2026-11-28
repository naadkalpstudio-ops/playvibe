import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  Camera,
  Check,
  Edit3,
  Eye,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  MessageSquareOff,
  Mic,
  MicOff,
  Music,
  Pin,
  Radio,
  RefreshCw,
  Rocket,
  RotateCw,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import { OFFICIAL_HD_THUMBNAILS } from '../data/seed';
import { UserSession, VideoItem } from '../types';
import { formatCompactCount, formatTimeSec, saveMediaBlob } from '../utils/db';
import { PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';

interface LiveBroadcastModalProps {
  open: boolean;
  user: UserSession | null;
  embeddedBottomBar?: React.ReactNode;
  onClose: () => void;
  onPublishLive: (video: VideoItem) => void;
  onToast?: (msg: string) => void;
}

interface LiveChatMessage {
  id: string;
  author: string;
  text: string;
  isCreator?: boolean;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  offsetPct: number;
}

interface ActiveLivePoll {
  question: string;
  optionA: string;
  optionB: string;
  votesA: number;
  votesB: number;
  userChoice: 'A' | 'B' | null;
}

type SoundEffectId = 'applause' | 'beat' | 'horn' | 'sparkle';

const SAMPLE_LIVE_CHAT: { author: string; text: string }[] = [
  { author: '@arjun_vibes', text: 'Crystal clear stream! 🔥' },
  { author: '@meera_plays', text: 'Hello everyone watching live! 👋' },
  { author: '@rohan_tech', text: 'Audio and camera quality look super sharp!' },
  { author: '@zoya_beats', text: 'Sending love to the channel ❤️' },
  { author: '@kabir_live', text: 'Watching from Mumbai, keep going! 🚀' },
  { author: '@ananya_vlog', text: 'Just joined the live stream!' },
];

const SOUNDBOARD_EFFECTS: {
  id: SoundEffectId;
  label: string;
  emoji: string;
}[] = [
  { id: 'applause', label: 'Applause', emoji: '👏' },
  { id: 'beat', label: 'Vibe Beat', emoji: '🔥' },
  { id: 'horn', label: 'Cheer Horn', emoji: '📣' },
  { id: 'sparkle', label: 'Glow Chime', emoji: '✨' },
];

const AUDIENCE_OPTIONS = [
  'Public · All Audiences',
  'Channel Subscribers',
  '18+ Mature Audience',
] as const;

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // continue checking
    }
  }
  return '';
}

function playSynthesizedSoundboardEffect(
  effect: SoundEffectId,
  ctxRef: React.MutableRefObject<AudioContext | null>
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;

    if (effect === 'applause') {
      // Layered filtered noise bursts mimicking applause claps
      const duration = 0.85;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        const burst = Math.sin((i / ctx.sampleRate) * 48) > 0 ? 1 : 0.45;
        data[i] = (Math.random() * 2 - 1) * env * burst * 0.45;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.Q.setValueAtTime(0.8, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      return;
    }

    if (effect === 'beat') {
      // Punchy 3-hit vibe bass & synth groove
      [0, 0.18, 0.36].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(idx === 2 ? 220 : 135, now + offset);
        osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.16);
        gain.gain.setValueAtTime(0.32, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.005, now + offset + 0.17);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
      return;
    }

    if (effect === 'horn') {
      // Bright stadium cheer horn chord
      [349.23, 440, 523.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.56);
      });
      return;
    }

    // Sparkle chime arpeggio
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  } catch {
    // Web Audio API unavailable or blocked
  }
}

export const LiveBroadcastModal: React.FC<LiveBroadcastModalProps> = ({
  open,
  user,
  embeddedBottomBar,
  onClose,
  onPublishLive,
  onToast,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordRafRef = useRef<number | null>(null);
  const fallbackAnimRef = useRef<number | null>(null);
  const capturedThumbDataUrlRef = useRef<string>('');
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const postedRef = useRef(false);
  const recordedUrlRef = useRef('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const lowLightGlowRef = useRef(false);

  const [phase, setPhase] = useState<'setup' | 'rehearsal' | 'live' | 'summary'>('setup');
  const [title, setTitle] = useState('PlayVibe Live Session');
  const [locationTag, setLocationTag] = useState('');
  const [audience, setAudience] = useState<(typeof AUDIENCE_OPTIONS)[number]>('Public · All Audiences');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [liveOrientation, setLiveOrientation] = useState<'portrait' | 'landscape'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(orientation: landscape)').matches
      ? 'landscape'
      : 'portrait'
  );
  const liveOrientationRef = useRef<'portrait' | 'landscape'>(liveOrientation);

  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(28);
  const [lowLightGlow, setLowLightGlow] = useState(false);
  const [chatVisible, setChatVisible] = useState(true);
  const [studioModeActive, setStudioModeActive] = useState(false);

  // Pre-broadcast sheets & tools
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);
  const [scheduledSlot, setScheduledSlot] = useState('');
  const [scheduledTimeInput, setScheduledTimeInput] = useState('Tonight · 8:00 PM');

  // Interactive creator tools: Live Quick Poll & Soundboard
  const [pollDrawerOpen, setPollDrawerOpen] = useState(false);
  const [pollQuestionInput, setPollQuestionInput] = useState('Which vibe next?');
  const [pollOptAInput, setPollOptAInput] = useState('Live Q&A');
  const [pollOptBInput, setPollOptBInput] = useState('Behind the Scenes');
  const [activePoll, setActivePoll] = useState<ActiveLivePoll | null>(null);
  const [soundboardOpen, setSoundboardOpen] = useState(false);

  // Active live broadcast telemetry & chat
  const [elapsedSec, setElapsedSec] = useState(0);
  const [viewerCount, setViewerCount] = useState(14);
  const [peakViewers, setPeakViewers] = useState(14);
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  const [pinnedComment, setPinnedComment] = useState<LiveChatMessage | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [hudNotice, setHudNotice] = useState('');

  // Network health indicator for Rehearsal Room
  const [networkSignal, setNetworkSignal] = useState<'Strong · HD Ready' | 'Good · 720p'>('Strong · HD Ready');

  // Post-broadcast replay state
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState('');
  const [posting, setPosting] = useState(false);
  const [endingLive, setEndingLive] = useState(false);

  const showHudNotice = useCallback((msg: string) => {
    setHudNotice(msg);
    window.setTimeout(() => {
      setHudNotice((prev) => (prev === msg ? '' : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    lowLightGlowRef.current = lowLightGlow;
  }, [lowLightGlow]);

  const stopAllMedia = useCallback(() => {
    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
    if (fallbackAnimRef.current !== null) {
      cancelAnimationFrame(fallbackAnimRef.current);
      fallbackAnimRef.current = null;
    }
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const captureSnapshotFromPreview = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const isLand = liveOrientationRef.current === 'landscape';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth || (isLand ? 1280 : 720);
      canvas.height = vid.videoHeight || (isLand ? 720 : 1280);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (lowLightGlowRef.current) {
        ctx.filter = 'brightness(1.25) contrast(1.08) saturate(1.12)';
      }
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      capturedThumbDataUrlRef.current = canvas.toDataURL('image/jpeg', 0.85);
    } catch {
      // ignore snapshot failure
    }
  }, []);

  const activateStudioBroadcastStream = useCallback((orientationOverride?: 'portrait' | 'landscape') => {
    setStudioModeActive(true);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (fallbackAnimRef.current !== null) {
      cancelAnimationFrame(fallbackAnimRef.current);
      fallbackAnimRef.current = null;
    }

    const activeOri = orientationOverride || liveOrientationRef.current;
    const isLand = activeOri === 'landscape';
    const canvas = document.createElement('canvas');
    canvas.width = isLand ? 1280 : 720;
    canvas.height = isLand ? 720 : 1280;
    const ctx = canvas.getContext('2d');
    let tick = 0;

    const drawFrame = () => {
      if (ctx) {
        tick += 0.03;
        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, '#090D16');
        grad.addColorStop(0.5, '#13203A');
        grad.addColorStop(1, '#083344');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const cx = canvas.width / 2 + Math.cos(tick) * 44;
        const cy = canvas.height / 2 + Math.sin(tick * 0.8) * 58;
        const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 270);
        glow.addColorStop(0, 'rgba(0, 229, 255, 0.36)');
        glow.addColorStop(0.6, 'rgba(255, 59, 92, 0.14)');
        glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PlayVibe Live Viewfinder', canvas.width / 2, canvas.height / 2 - 14);
        ctx.fillStyle = 'rgba(186,230,253,0.92)';
        ctx.font = '20px sans-serif';
        ctx.fillText(
          isLand ? '16:9 Widescreen Studio Stream' : '9:16 Vertical Studio Stream',
          canvas.width / 2,
          canvas.height / 2 + 26
        );
      }
      fallbackAnimRef.current = requestAnimationFrame(drawFrame);
    };
    drawFrame();

    const captureFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof captureFn === 'function') {
      const stream = captureFn.call(canvas, 24);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }
  }, []);

  const startCameraOrStudioStream = useCallback(
    async (requestedFacing: 'user' | 'environment', keepMicMuted: boolean): Promise<boolean> => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (fallbackAnimRef.current !== null) {
        cancelAnimationFrame(fallbackAnimRef.current);
        fallbackAnimRef.current = null;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        activateStudioBroadcastStream();
        return false;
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
          activateStudioBroadcastStream();
          return false;
        }
      }

      stream.getAudioTracks().forEach((track) => {
        track.enabled = !keepMicMuted;
      });

      streamRef.current = stream;
      setStudioModeActive(false);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // autoplay fallback
        }
      }
      return true;
    },
    [activateStudioBroadcastStream]
  );

  // Initialize camera / Studio preview on open & clean up on close
  useEffect(() => {
    if (!open) {
      stopAllMedia();
      if (recordedUrlRef.current && !postedRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
      recordedUrlRef.current = '';
      setRecordedUrl('');
      setRecordedBlob(null);
      return;
    }

    postedRef.current = false;
    recordedUrlRef.current = '';
    setPhase('setup');
    setTitle(`${user?.name ? `${user.name} Live` : 'PlayVibe Live Session'}`);
    setLocationTag('');
    setAudience('Public · All Audiences');
    const initialOrientation: 'portrait' | 'landscape' =
      typeof window !== 'undefined' && window.matchMedia('(orientation: landscape)').matches
        ? 'landscape'
        : 'portrait';
    liveOrientationRef.current = initialOrientation;
    setLiveOrientation(initialOrientation);
    setFacingMode('environment');
    setMicMuted(false);
    setLowLightGlow(false);
    setChatVisible(true);
    setEditDetailsOpen(false);
    setScheduleSheetOpen(false);
    setScheduledSlot('');
    setPollDrawerOpen(false);
    setActivePoll(null);
    setSoundboardOpen(false);
    setPinnedComment(null);
    setElapsedSec(0);
    setViewerCount(14);
    setPeakViewers(14);
    setChatMessages([
      {
        id: 'welcome-live',
        author: 'PlayVibe Live',
        text: 'Welcome! Tap any chat message to pin it to the top.',
      },
    ]);
    setChatInput('');
    setFloatingReactions([]);
    setRecordedBlob(null);
    setRecordedUrl('');
    setPosting(false);
    setEndingLive(false);
    capturedThumbDataUrlRef.current = '';

    const conn = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } })
      .connection;
    if (conn && typeof conn.downlink === 'number' && conn.downlink < 4) {
      setNetworkSignal('Good · 720p');
    } else {
      setNetworkSignal('Strong · HD Ready');
    }

    void startCameraOrStudioStream('environment', false);

    return () => {
      stopAllMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep orientation ref synced & listen to physical device rotation
  useEffect(() => {
    liveOrientationRef.current = liveOrientation;
  }, [liveOrientation]);

  useEffect(() => {
    if (!open || phase === 'summary') return;
    const mql = window.matchMedia('(orientation: landscape)');

    const syncPhysicalOrientation = () => {
      const isLand =
        mql.matches ||
        (typeof window.screen?.orientation?.type === 'string' &&
          window.screen.orientation.type.startsWith('landscape'));
      const next: 'portrait' | 'landscape' = isLand ? 'landscape' : 'portrait';
      liveOrientationRef.current = next;
      setLiveOrientation(next);
      if (studioModeActive) {
        activateStudioBroadcastStream(next);
      }
    };

    const handleScreenOriChange = () => syncPhysicalOrientation();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', syncPhysicalOrientation);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(syncPhysicalOrientation);
    }
    window.screen?.orientation?.addEventListener?.('change', handleScreenOriChange);

    return () => {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', syncPhysicalOrientation);
      } else if (typeof mql.removeListener === 'function') {
        mql.removeListener(syncPhysicalOrientation);
      }
      window.screen?.orientation?.removeEventListener?.('change', handleScreenOriChange);
    };
  }, [open, phase, studioModeActive, activateStudioBroadcastStream]);

  // Attach active stream to <video> whenever phase changes
  useEffect(() => {
    if (open && phase !== 'summary' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [open, phase]);

  // Real/reactive mic level meter for voice-wave indicator & Rehearsal Room
  useEffect(() => {
    if (!open || phase === 'summary') return;
    if (micMuted) {
      setMicLevel(0);
      return;
    }

    const audioTracks = streamRef.current?.getAudioTracks() || [];
    if (audioTracks.length > 0 && !studioModeActive) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(streamRef.current!);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
            const avg = sum / dataArray.length;
            setMicLevel(Math.min(100, Math.max(12, Math.round((avg / 128) * 100))));
            analyserRafRef.current = requestAnimationFrame(updateLevel);
          };
          updateLevel();

          return () => {
            if (analyserRafRef.current !== null) {
              cancelAnimationFrame(analyserRafRef.current);
              analyserRafRef.current = null;
            }
            source.disconnect();
            void ctx.close().catch(() => {});
          };
        }
      } catch {
        // fallback below
      }
    }

    const iv = window.setInterval(() => {
      setMicLevel(Math.floor(24 + Math.random() * 58));
    }, 240);
    return () => window.clearInterval(iv);
  }, [open, phase, micMuted, studioModeActive]);

  // Live duration timer, viewer updates, chat, and simulated live poll votes while live
  useEffect(() => {
    if (!open || phase !== 'live') return;
    const timerIv = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    const viewerIv = window.setInterval(() => {
      setViewerCount((prev) => {
        const delta = Math.floor(Math.random() * 5) - 1;
        const next = Math.max(8, prev + delta);
        setPeakViewers((pk) => Math.max(pk, next));
        return next;
      });
      setActivePoll((prev) => {
        if (!prev) return null;
        const bumpA = Math.random() > 0.45 ? Math.floor(Math.random() * 2) : 0;
        const bumpB = Math.random() > 0.45 ? Math.floor(Math.random() * 2) : 0;
        if (!bumpA && !bumpB) return prev;
        return {
          ...prev,
          votesA: prev.votesA + bumpA,
          votesB: prev.votesB + bumpB,
        };
      });
    }, 3200);

    let chatIdx = 0;
    const chatIv = window.setInterval(() => {
      const sample = SAMPLE_LIVE_CHAT[chatIdx % SAMPLE_LIVE_CHAT.length];
      chatIdx += 1;
      setChatMessages((prev) => [
        ...prev.slice(-40),
        {
          id: `sim-${Date.now()}-${chatIdx}`,
          author: sample.author,
          text: sample.text,
        },
      ]);
    }, 6500);

    return () => {
      window.clearInterval(timerIv);
      window.clearInterval(viewerIv);
      window.clearInterval(chatIv);
    };
  }, [open, phase]);

  // Auto-scroll live chat to newest message
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatVisible]);

  const handleFlipCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    const hasCam = await startCameraOrStudioStream(nextFacing, micMuted);
    if (hasCam) {
      showHudNotice(
        nextFacing === 'environment' ? 'Switched to Rear Camera 🔄' : 'Switched to Front Camera 🔄'
      );
    } else {
      showHudNotice('Studio Viewfinder Active');
    }
  };

  const handleToggleOrientation = () => {
    const next: 'portrait' | 'landscape' = liveOrientation === 'portrait' ? 'landscape' : 'portrait';
    liveOrientationRef.current = next;
    setLiveOrientation(next);
    if (studioModeActive) {
      activateStudioBroadcastStream(next);
    }
    showHudNotice(
      next === 'landscape' ? 'Landscape 16:9 Widescreen 🔄' : 'Portrait 9:16 Vertical 📱'
    );
  };

  const handleToggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
    showHudNotice(nextMuted ? 'Microphone Muted' : 'Microphone Live 🎙️');
  };

  const handleToggleLowLightGlow = () => {
    const next = !lowLightGlow;
    setLowLightGlow(next);
    showHudNotice(next ? 'Low-Light Glow Enhanced ✨' : 'Low-Light Glow Off');
  };

  const spawnReaction = (emoji: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetPct = 10 + Math.floor(Math.random() * 55);
    setFloatingReactions((prev) => [...prev.slice(-16), { id, emoji, offsetPct }]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
    }, 1500);
  };

  const handleTriggerSoundEffect = (effect: SoundEffectId, emoji: string, label: string) => {
    playSynthesizedSoundboardEffect(effect, audioCtxRef);
    spawnReaction(emoji);
    spawnReaction(emoji);
    showHudNotice(`Played ${label} ${emoji}`);
  };

  const handleLaunchPoll = (e: React.FormEvent) => {
    e.preventDefault();
    const q = pollQuestionInput.trim() || 'Which vibe next?';
    const a = pollOptAInput.trim() || 'Option A';
    const b = pollOptBInput.trim() || 'Option B';
    setActivePoll({
      question: q,
      optionA: a,
      optionB: b,
      votesA: 3,
      votesB: 2,
      userChoice: null,
    });
    setPollDrawerOpen(false);
    showHudNotice('Live Quick Poll launched 📊');
  };

  const handleVotePoll = (choice: 'A' | 'B') => {
    setActivePoll((prev) => {
      if (!prev) return null;
      if (prev.userChoice === choice) return prev;
      let votesA = prev.votesA;
      let votesB = prev.votesB;
      if (prev.userChoice === 'A') votesA = Math.max(0, votesA - 1);
      if (prev.userChoice === 'B') votesB = Math.max(0, votesB - 1);
      if (choice === 'A') votesA += 1;
      if (choice === 'B') votesB += 1;
      return { ...prev, votesA, votesB, userChoice: choice };
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    setChatMessages((prev) => [
      ...prev.slice(-45),
      {
        id: `msg-${Date.now()}`,
        author: user ? `@${user.handle}` : 'You (Host)',
        text: clean,
        isCreator: true,
      },
    ]);
    setChatInput('');
  };

  const handlePinComment = (msg: LiveChatMessage) => {
    if (pinnedComment?.id === msg.id) {
      setPinnedComment(null);
      showHudNotice('Comment unpinned');
    } else {
      setPinnedComment(msg);
      showHudNotice(`Pinned comment from ${msg.author} 📌`);
    }
  };

  const handleShareInvite = async () => {
    const shareTitle = title.trim() || 'PlayVibe Live';
    const shareUrl = window.location.href;
    const shareText = `Join me live on PlayVibe: "${shareTitle}"`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        showHudNotice('Live invite shared 📲');
        return;
      }
    } catch {
      // fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
    } catch {
      // ignore clipboard errors
    }
    showHudNotice('Live invite link copied 📲');
    onToast?.('PlayVibe Live invite link copied! 📲');
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlot = scheduledTimeInput.trim() || 'Tonight · 8:00 PM';
    setScheduledSlot(cleanSlot);
    setScheduleSheetOpen(false);
    showHudNotice(`Scheduled for ${cleanSlot} 📅`);
    onToast?.(`Vibe Live scheduled for ${cleanSlot} 📅`);
  };

  const handleStartLiveCamera = async () => {
    setEditDetailsOpen(false);
    setScheduleSheetOpen(false);

    if (!streamRef.current) {
      await startCameraOrStudioStream(facingMode, micMuted);
    }

    captureSnapshotFromPreview();
    chunksRef.current = [];

    const isLand = liveOrientationRef.current === 'landscape';
    const canvas = document.createElement('canvas');
    canvas.width = isLand ? 1280 : 720;
    canvas.height = isLand ? 720 : 1280;
    recordCanvasRef.current = canvas;
    const ctx = canvas.getContext('2d');

    const renderLoop = () => {
      if (ctx && videoRef.current && videoRef.current.readyState >= 2) {
        const vEl = videoRef.current;
        const vw = vEl.videoWidth || canvas.width;
        const vh = vEl.videoHeight || canvas.height;
        const scale = Math.max(canvas.width / vw, canvas.height / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (canvas.width - dw) / 2;
        const dy = (canvas.height - dh) / 2;
        try {
          ctx.filter = lowLightGlowRef.current
            ? 'brightness(1.25) contrast(1.08) saturate(1.12)'
            : 'none';
          ctx.drawImage(vEl, dx, dy, dw, dh);
        } catch {
          // ignore frame draw failure
        }
      }
      recordRafRef.current = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    let recordStream: MediaStream | null = null;
    const captureFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof captureFn === 'function') {
      recordStream = captureFn.call(canvas, 24);
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((audioTrack) => {
          recordStream?.addTrack(audioTrack);
        });
      }
    } else if (streamRef.current) {
      recordStream = streamRef.current;
    }

    if (recordStream && typeof MediaRecorder !== 'undefined') {
      try {
        const mime = pickSupportedMimeType();
        const recorder = mime
          ? new MediaRecorder(recordStream, { mimeType: mime })
          : new MediaRecorder(recordStream);
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start(500);
      } catch {
        mediaRecorderRef.current = null;
      }
    }

    setElapsedSec(0);
    setViewerCount(14);
    setPeakViewers(14);
    setPhase('live');
  };

  const handleNativeCameraRecorded = async (file: File) => {
    stopAllMedia();
    const objUrl = URL.createObjectURL(file);
    recordedUrlRef.current = objUrl;
    setRecordedBlob(file);
    setRecordedUrl(objUrl);

    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') || 'PlayVibe Live Replay');
    }

    try {
      const probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      probe.src = objUrl;
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(() => resolve(), 2500);
        probe.onloadedmetadata = () => {
          window.clearTimeout(t);
          resolve();
        };
        probe.onerror = () => {
          window.clearTimeout(t);
          resolve();
        };
      });
      if (probe.videoWidth && probe.videoHeight) {
        const detectedOri: 'portrait' | 'landscape' =
          probe.videoWidth >= probe.videoHeight ? 'landscape' : 'portrait';
        liveOrientationRef.current = detectedOri;
        setLiveOrientation(detectedOri);
      }
      if (probe.duration && isFinite(probe.duration)) {
        setElapsedSec(Math.max(3, Math.round(probe.duration)));
      } else {
        setElapsedSec(15);
      }
      const c = document.createElement('canvas');
      c.width = probe.videoWidth || 720;
      c.height = probe.videoHeight || 1280;
      const ctx = c.getContext('2d');
      if (ctx) {
        try {
          probe.currentTime = Math.min(0.5, (probe.duration || 1) * 0.2);
        } catch {
          // ignore
        }
        ctx.drawImage(probe, 0, 0, c.width, c.height);
        capturedThumbDataUrlRef.current = c.toDataURL('image/jpeg', 0.85);
      }
    } catch {
      setElapsedSec(15);
    }

    setPhase('summary');
  };

  const handleEndLive = async () => {
    if (endingLive) return;
    setEndingLive(true);
    captureSnapshotFromPreview();

    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    let finalBlob: Blob | null = null;

    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        const safetyTimer = window.setTimeout(() => resolve(), 1500);
        recorder.onstop = () => {
          window.clearTimeout(safetyTimer);
          resolve();
        };
        try {
          recorder.stop();
        } catch {
          window.clearTimeout(safetyTimer);
          resolve();
        }
      });
      const mimeType = recorder.mimeType || 'video/webm';
      if (chunksRef.current.length > 0) {
        finalBlob = new Blob(chunksRef.current, { type: mimeType });
      }
    }
    mediaRecorderRef.current = null;

    stopAllMedia();

    if (finalBlob && finalBlob.size > 0) {
      const url = URL.createObjectURL(finalBlob);
      recordedUrlRef.current = url;
      setRecordedBlob(finalBlob);
      setRecordedUrl(url);
    } else {
      recordedUrlRef.current = '';
      setRecordedBlob(null);
      setRecordedUrl('');
    }

    setEndingLive(false);
    setPhase('summary');
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationTag('Dubai, UAE');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(2);
        const lng = pos.coords.longitude.toFixed(2);
        setLocationTag(`Live (${lat}, ${lng})`);
      },
      () => {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        const city = tz.includes('/') ? tz.split('/').pop()?.replace(/_/g, ' ') : '';
        setLocationTag(city || 'Dubai, UAE');
      },
      { timeout: 3000 }
    );
  };

  const handlePostLiveVideo = async () => {
    if (posting) return;
    setPosting(true);

    const id = `live-user-${Date.now()}`;
    let hasLocalBlob = false;
    let finalVideoUrl = recordedUrl;

    if (recordedBlob && recordedBlob.size > 0) {
      await saveMediaBlob(`video_${id}`, recordedBlob);
      hasLocalBlob = true;
    } else {
      finalVideoUrl =
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
    }

    let hasLocalThumbBlob = false;
    let finalThumbUrl = OFFICIAL_HD_THUMBNAILS[0].url;
    if (capturedThumbDataUrlRef.current.startsWith('data:image/')) {
      finalThumbUrl = capturedThumbDataUrlRef.current;
      try {
        const res = await fetch(capturedThumbDataUrlRef.current);
        const thumbBlob = await res.blob();
        await saveMediaBlob(`thumb_${id}`, thumbBlob);
        hasLocalThumbBlob = true;
      } catch {
        // ignore
      }
    }

    const durationSec = Math.max(3, elapsedSec);
    const cleanTitle = title.trim() || 'PlayVibe Live Replay';
    const cleanLocation = locationTag.trim();
    const isLand = liveOrientationRef.current === 'landscape';

    const newItem: VideoItem = {
      id,
      title: cleanTitle,
      description: `${cleanLocation ? `${cleanLocation} · ` : ''}${
        isLand ? '16:9 Widescreen' : '9:16 Vertical'
      } · Recorded live on PlayVibe (${formatTimeSec(durationSec)} duration, ${peakViewers} peak viewers, ${chatMessages.length} chat messages).`,
      videoUrl: finalVideoUrl,
      hasLocalBlob,
      thumbnailUrl: finalThumbUrl,
      hasLocalThumbBlob,
      durationSec,
      durationLabel: formatTimeSec(durationSec),
      type: 'long',
      isShort: false,
      isLive: true,
      category: 'Vlogs 📹',
      language: 'English',
      channelId: user?.id || 'ch-playvibe-studio',
      channelName: user?.name || 'PlayVibe Studio',
      channelHandle: user?.handle || 'playvibestudio',
      channelAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
      channelVerified: Boolean(user?.verified),
      ownerEmail: user?.email,
      visibility: audience.startsWith('Public') ? 'Public 🌐' : 'Unlisted 🔗',
      views: Math.max(1, peakViewers),
      likes: 0,
      dislikes: 0,
      fires: 0,
      publishedAt: 'Live Replay · Just now',
      hashtags: ['#PlayVibeLive', '#LiveReplay', isLand ? '#WidescreenLive' : '#VerticalLive'],
      tags: ['live', 'replay', 'playvibe', isLand ? '16:9' : '9:16'],
      isAIGenerated: false,
      location: cleanLocation || undefined,
      isUserUpload: true,
    };

    postedRef.current = true;
    setPosting(false);
    onPublishLive(newItem);
    onToast?.('Live Video posted to Vibing, Home & Your Videos! ✓');
  };

  const handleDiscardLive = () => {
    stopAllMedia();
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = '';
    }
    setRecordedUrl('');
    setRecordedBlob(null);
    onClose();
  };

  if (!open) return null;

  const isLandscape = liveOrientation === 'landscape';
  const creatorAvatar = user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG;
  const creatorName = user?.name || 'PlayVibe Creator';

  const renderRightSideToolDock = () => (
    <div
      className={`absolute right-3 z-20 flex flex-col items-center ${
        isLandscape
          ? 'top-14 gap-1.5 max-h-[calc(100%-7.5rem)] overflow-y-auto no-scrollbar'
          : 'top-16 gap-2'
      }`}
    >
      {/* 1. Flip Camera */}
      <button
        type="button"
        onClick={() => void handleFlipCamera()}
        className={`${
          isLandscape ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-full bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/70 active:scale-95 transition-all shadow-lg`}
        title="Flip Camera"
        aria-label="Flip Camera"
      >
        <RefreshCw className="w-4 h-4" />
      </button>

      {/* 2. Mic Toggle with Live Voice-Wave Indicator */}
      <button
        type="button"
        onClick={handleToggleMic}
        className={`relative ${
          isLandscape ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          micMuted
            ? 'bg-rose-600/80 border-rose-300/60 text-white'
            : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
        }`}
        title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
        aria-label={micMuted ? 'Unmute Mic' : 'Mute Mic'}
      >
        {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        {!micMuted && (
          <span
            aria-hidden="true"
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-end gap-[2px] px-1.5 py-[2px] rounded-full bg-[#090D16]/90 border border-[#00E5FF]/50"
          >
            <span
              className="w-[2px] rounded-full bg-[#00E5FF] transition-all duration-150"
              style={{ height: `${Math.max(3, Math.round(micLevel * 0.08))}px` }}
            />
            <span
              className="w-[2px] rounded-full bg-[#00E5FF] transition-all duration-150"
              style={{ height: `${Math.max(4, Math.round(micLevel * 0.11))}px` }}
            />
            <span
              className="w-[2px] rounded-full bg-[#00E5FF] transition-all duration-150"
              style={{ height: `${Math.max(3, Math.round(micLevel * 0.07))}px` }}
            />
          </span>
        )}
      </button>

      {/* 3. Rotate Orientation (9:16 / 16:9) */}
      <button
        type="button"
        onClick={handleToggleOrientation}
        className={`${
          isLandscape ? 'w-9 h-9 text-[9px]' : 'w-11 h-11 text-[10px]'
        } rounded-full bg-black/55 backdrop-blur-md border border-[#00E5FF]/60 flex flex-col items-center justify-center text-[#00E5FF] font-extrabold hover:bg-black/75 active:scale-95 transition-all shadow-lg leading-none gap-0.5`}
        title="Rotate Orientation (9:16 / 16:9)"
        aria-label="Rotate Orientation"
      >
        <RotateCw className="w-3.5 h-3.5" />
        <span>{isLandscape ? '16:9' : '9:16'}</span>
      </button>

      {/* 4. Low-Light Glow Filter */}
      <button
        type="button"
        onClick={handleToggleLowLightGlow}
        className={`${
          isLandscape ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          lowLightGlow
            ? 'bg-[#00E5FF] border-white text-[#090D16]'
            : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
        }`}
        title="Low-Light Glow Filter"
        aria-label="Toggle Low-Light Glow Filter"
      >
        <Sparkles className="w-4 h-4" />
      </button>

      {/* 5. Live Quick Poll */}
      <button
        type="button"
        onClick={() => {
          setSoundboardOpen(false);
          setPollDrawerOpen((v) => !v);
        }}
        className={`${
          isLandscape ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          pollDrawerOpen || activePoll
            ? 'bg-gradient-to-br from-[#00E5FF] to-sky-500 border-white text-[#090D16]'
            : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
        }`}
        title="Live Quick Poll"
        aria-label="Live Quick Poll"
      >
        <BarChart3 className="w-4 h-4" />
      </button>

      {/* 6. Soundboard / Cheer Horn */}
      <button
        type="button"
        onClick={() => {
          setPollDrawerOpen(false);
          setSoundboardOpen((v) => !v);
        }}
        className={`${
          isLandscape ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          soundboardOpen
            ? 'bg-rose-500 border-rose-200 text-white'
            : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
        }`}
        title="Soundboard & Cheer Horn"
        aria-label="Soundboard & Cheer Horn"
      >
        <Music className="w-4 h-4" />
      </button>

      {/* Chat Visibility toggle during active Live */}
      {phase === 'live' && (
        <button
          type="button"
          onClick={() => setChatVisible((v) => !v)}
          className={`${
            isLandscape ? 'w-9 h-9' : 'w-11 h-11'
          } rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
            chatVisible
              ? 'bg-black/50 border-white/20 text-[#00E5FF]'
              : 'bg-black/50 border-white/20 text-slate-400'
          }`}
          title="Toggle Live Chat"
          aria-label="Toggle Live Chat"
        >
          {chatVisible ? <MessageCircle className="w-4 h-4" /> : <MessageSquareOff className="w-4 h-4" />}
        </button>
      )}
    </div>
  );

  const renderInteractiveOverlays = () => (
    <>
      {/* Active Live Poll Card */}
      {activePoll && (
        <div className="absolute left-3 right-16 top-16 z-[25] max-w-xs rounded-2xl bg-[#090D16]/85 backdrop-blur-md border border-[#00E5FF]/50 p-3 text-white shadow-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#00E5FF] flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Live Poll · {activePoll.votesA + activePoll.votesB} votes</span>
            </span>
            <button
              type="button"
              onClick={() => setActivePoll(null)}
              className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300"
              aria-label="End Live Poll"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs font-extrabold text-white leading-snug">{activePoll.question}</p>
          <div className="space-y-1.5">
            {(['A', 'B'] as const).map((opt) => {
              const total = Math.max(1, activePoll.votesA + activePoll.votesB);
              const count = opt === 'A' ? activePoll.votesA : activePoll.votesB;
              const pct = Math.round((count / total) * 100);
              const label = opt === 'A' ? activePoll.optionA : activePoll.optionB;
              const selected = activePoll.userChoice === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleVotePoll(opt)}
                  className={`relative w-full h-8 rounded-xl overflow-hidden border text-left px-2.5 flex items-center justify-between text-[11px] font-bold transition-colors ${
                    selected
                      ? 'border-[#00E5FF] bg-white/10'
                      : 'border-white/20 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="absolute inset-y-0 left-0 bg-[#00E5FF]/25 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative z-10 truncate pr-2">{label}</span>
                  <span className="relative z-10 font-mono-tabular text-[#00E5FF] shrink-0">
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Poll Composer Popover */}
      {pollDrawerOpen && (
        <form
          onSubmit={handleLaunchPoll}
          className="absolute left-3 right-16 top-16 z-30 max-w-xs rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 text-[#0F172A] shadow-2xl space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#0284C7]" />
              <span>Launch Live Poll 📊</span>
            </h3>
            <button
              type="button"
              onClick={() => setPollDrawerOpen(false)}
              className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#475569]"
              aria-label="Close Poll Builder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            type="text"
            value={pollQuestionInput}
            onChange={(e) => setPollQuestionInput(e.target.value)}
            maxLength={80}
            placeholder="Ask viewers a live question..."
            className="w-full h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={pollOptAInput}
              onChange={(e) => setPollOptAInput(e.target.value)}
              maxLength={32}
              placeholder="Option 1"
              className="h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2 text-[11px] font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
            <input
              type="text"
              value={pollOptBInput}
              onChange={(e) => setPollOptBInput(e.target.value)}
              maxLength={32}
              placeholder="Option 2"
              className="h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2 text-[11px] font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <button
            type="submit"
            className="w-full h-9 rounded-xl bg-[#090D16] hover:bg-slate-800 text-[#00E5FF] text-xs font-extrabold transition-colors"
          >
            Go Live With Poll 📊
          </button>
        </form>
      )}

      {/* Soundboard / Cheer Horn Tray */}
      {soundboardOpen && (
        <div className="absolute right-16 bottom-36 z-30 rounded-2xl bg-[#090D16]/88 backdrop-blur-md border border-white/20 p-2.5 text-white shadow-2xl w-52 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold text-[#00E5FF] flex items-center gap-1">
              <Music className="w-3.5 h-3.5" />
              <span>Soundboard 🎵</span>
            </span>
            <button
              type="button"
              onClick={() => setSoundboardOpen(false)}
              className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300"
              aria-label="Close Soundboard"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SOUNDBOARD_EFFECTS.map((sfx) => (
              <button
                key={sfx.id}
                type="button"
                onClick={() => handleTriggerSoundEffect(sfx.id, sfx.emoji, sfx.label)}
                className="h-9 px-2 rounded-xl bg-white/10 hover:bg-[#00E5FF]/25 border border-white/15 text-[11px] font-bold text-white flex items-center justify-center gap-1 active:scale-95 transition-transform"
              >
                <span>{sfx.emoji}</span>
                <span className="truncate">{sfx.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Rising Floating Emoji & Soundboard Bursts */}
      <div className="pointer-events-none absolute right-14 bottom-24 z-20 w-28 h-40 overflow-hidden">
        {floatingReactions.map((r) => (
          <span
            key={r.id}
            className="absolute bottom-0 text-2xl animate-bounce"
            style={{ left: `${r.offsetPct}%`, transform: 'translateY(-36px)' }}
          >
            {r.emoji}
          </span>
        ))}
      </div>
    </>
  );

  const renderViewfinderStage = (children: React.ReactNode) => (
    <div className="relative flex-1 w-full bg-[#090D16] text-white overflow-hidden flex items-center justify-center">
      <div
        className={`relative overflow-hidden bg-black transition-all ${
          isLandscape
            ? 'w-full h-full max-w-5xl aspect-video max-h-full'
            : 'w-full max-w-[440px] h-full'
        }`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            filter: lowLightGlow
              ? 'brightness(1.28) contrast(1.08) saturate(1.12)'
              : 'none',
          }}
          className={`absolute inset-0 w-full h-full object-cover transition-[filter] duration-200 ${
            facingMode === 'user' && !studioModeActive ? '-scale-x-100' : ''
          }`}
        />

        {/* Subtle Top & Bottom Scrims for Crisp Contrast */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-28"
          style={{ background: 'linear-gradient(to bottom, rgba(9,13,22,0.75), transparent)' }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-60"
          style={{ background: 'linear-gradient(to top, rgba(9,13,22,0.92), transparent)' }}
        />

        {children}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#090D16]"
      role="dialog"
      aria-modal="true"
      aria-label="PlayVibe Live Studio"
    >
      {/* Hidden native phone camera input for direct Android/iPhone capture */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="video/*"
        capture={facingMode === 'user' ? 'user' : 'environment'}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleNativeCameraRecorded(f);
        }}
      />

      {/* 1. DISTINCTIVE PLAYVIBE PRE-BROADCAST & REHEARSAL ROOM OVER FULL-SCREEN CAMERA */}
      {(phase === 'setup' || phase === 'rehearsal') && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {renderViewfinderStage(
            <>
              {/* Top-Left Close (✕) + Top-Right Schedule Live (📅) & Share Invite (📲) */}
              <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-3">
                <button
                  type="button"
                  onClick={handleDiscardLive}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/70 active:scale-95 transition-all shadow-md"
                  aria-label="Close Live Studio"
                >
                  <X className="w-5 h-5" />
                </button>

                {phase === 'rehearsal' ? (
                  <div className="flex items-center gap-2">
                    <span className="h-9 px-3 rounded-full bg-amber-400/20 backdrop-blur-md border border-amber-300/60 text-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5" />
                      <span>Rehearsal Room · Private</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhase('setup')}
                      className="h-9 px-3 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white text-xs font-extrabold hover:bg-black/75"
                    >
                      Exit
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditDetailsOpen(false);
                        setScheduleSheetOpen((v) => !v);
                      }}
                      className="h-10 px-3 rounded-full bg-black/50 backdrop-blur-md border border-white/20 hover:border-[#00E5FF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span>{scheduledSlot ? 'Scheduled' : 'Schedule 📅'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShareInvite()}
                      className="h-10 px-3 rounded-full bg-black/50 backdrop-blur-md border border-white/20 hover:border-[#00E5FF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span>Invite 📲</span>
                    </button>
                  </div>
                )}
              </div>

              {/* HUD Notice / Scheduled Banner */}
              {(hudNotice || (scheduledSlot && phase === 'setup')) && (
                <div className="relative z-20 flex flex-col items-center gap-1 mt-2 px-4 pointer-events-none">
                  {hudNotice && (
                    <span className="px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-bold text-white shadow">
                      {hudNotice}
                    </span>
                  )}
                  {scheduledSlot && phase === 'setup' && !hudNotice && (
                    <span className="px-3 py-1 rounded-full bg-[#090D16]/80 border border-[#00E5FF]/40 text-[11px] font-bold text-[#00E5FF] shadow">
                      📅 Scheduled: {scheduledSlot}
                    </span>
                  )}
                </div>
              )}

              {/* Studio Fallback Camera Launcher (only when iframe blocks getUserMedia) */}
              {studioModeActive && !pollDrawerOpen && !editDetailsOpen && !scheduleSheetOpen && (
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-[15] flex flex-col items-center justify-center px-16 pointer-events-none">
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="pointer-events-auto h-11 px-4 rounded-2xl bg-[#00E5FF] hover:bg-[#00BAE5] text-[#090D16] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-transform"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Open Phone Camera 📷</span>
                  </button>
                </div>
              )}

              {/* Right-Side Frosted Glass Vertical Tool Dock */}
              {renderRightSideToolDock()}

              {/* Quick Poll, Soundboard & Reactions */}
              {renderInteractiveOverlays()}

              {/* Rehearsal Room Diagnostics Overlay (Private Mic Bar + Signal Test) */}
              {phase === 'rehearsal' && (
                <div
                  className={`absolute inset-x-3 bottom-3 z-[25] pr-14 ${
                    isLandscape ? 'space-y-1.5' : 'space-y-2.5'
                  }`}
                >
                  <div
                    className={`rounded-2xl bg-[#090D16]/85 backdrop-blur-md border border-white/20 shadow-2xl ${
                      isLandscape ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2.5'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-amber-300 flex items-center gap-1.5">
                        <Activity className="w-4 h-4" />
                        <span>Private Audio &amp; Signal Check</span>
                      </span>
                      <span className="text-[#00E5FF] flex items-center gap-1 text-[11px]">
                        <Wifi className="w-3.5 h-3.5" />
                        <span>{networkSignal}</span>
                      </span>
                    </div>

                    {/* Real-Time Mic Audio Level Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                        <span>{micMuted ? 'Mic Muted' : 'Mic Input Level'}</span>
                        <span className="font-mono-tabular text-white">{micMuted ? '0%' : `${micLevel}%`}</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            micMuted
                              ? 'bg-rose-500'
                              : micLevel > 75
                              ? 'bg-amber-400'
                              : 'bg-gradient-to-r from-[#00E5FF] to-emerald-400'
                          }`}
                          style={{ width: `${micMuted ? 0 : micLevel}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-300 pt-0.5">
                      <span>Orientation: {isLandscape ? '16:9 Widescreen' : '9:16 Vertical'}</span>
                      <span>Glow Filter: {lowLightGlow ? 'On ✨' : 'Standard'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPhase('setup')}
                      className={`${
                        isLandscape ? 'h-10' : 'h-12'
                      } rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-white/20`}
                    >
                      <span>Back to Setup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartLiveCamera()}
                      className={`${
                        isLandscape ? 'h-10' : 'h-12'
                      } rounded-2xl bg-gradient-to-r from-[#00E5FF] via-sky-400 to-rose-500 text-[#090D16] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xl active:scale-[0.99] transition-transform`}
                    >
                      <Radio className="w-4 h-4" />
                      <span>Start Vibe Live 🔴</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Pre-Broadcast Bottom Creator Info Row + PlayVibe Action Buttons */}
              {phase === 'setup' && (
                <div className="absolute inset-x-3 bottom-3 z-20 space-y-2.5 pr-14">
                  {/* Stream Title & Optional Location Summary Line */}
                  <div className="px-1">
                    <p className="text-sm font-extrabold text-white truncate drop-shadow-sm">
                      {title.trim() || 'PlayVibe Live Session'}
                    </p>
                    {locationTag.trim() && (
                      <p className="text-[11px] font-semibold text-cyan-200 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                        <span className="truncate">{locationTag.trim()}</span>
                      </p>
                    )}
                  </div>

                  {/* Bottom Creator Info Row */}
                  <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 px-3 py-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={creatorAvatar}
                        alt={creatorName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-[#00E5FF]/60 shrink-0 bg-slate-800"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">{creatorName}</p>
                        <p className="text-[11px] font-semibold text-cyan-200 truncate">{audience}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleSheetOpen(false);
                        setEditDetailsOpen(true);
                      }}
                      className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span>Edit ✏️</span>
                    </button>
                  </div>

                  {/* Distinctive PlayVibe Action Row: Start Vibe Live 🔴 + Rehearsal Room 🧪 */}
                  <div className="grid grid-cols-12 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartLiveCamera()}
                      className="col-span-7 h-12 rounded-full bg-gradient-to-r from-[#00E5FF] via-sky-400 to-rose-500 hover:brightness-105 text-[#090D16] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 shadow-xl active:scale-[0.99] transition-all whitespace-nowrap px-3"
                    >
                      <Radio className="w-4 h-4 shrink-0" />
                      <span>Start Vibe Live 🔴</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPhase('rehearsal')}
                      className="col-span-5 h-12 rounded-full bg-white/15 backdrop-blur-md border border-white/25 hover:bg-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.99] transition-all whitespace-nowrap px-2.5"
                    >
                      <span>Rehearsal 🧪</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Edit Title, Location & Audience Sheet */}
              {editDetailsOpen && (
                <div className="absolute inset-x-3 bottom-3 z-[35] rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 text-[#0F172A] shadow-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                      <Edit3 className="w-4 h-4 text-[#0284C7]" />
                      <span>Live Stream Details</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditDetailsOpen(false)}
                      className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#475569]"
                      aria-label="Close Live Details Editor"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-[#475569] mb-1">
                      Live Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={120}
                      placeholder="Give your Vibe Live a title..."
                      className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-extrabold text-[#475569]">
                        Location Tag (Optional)
                      </label>
                      <button
                        type="button"
                        onClick={handleDetectLocation}
                        className="text-[11px] font-bold text-[#0284C7] hover:underline"
                      >
                        Detect City 📍
                      </button>
                    </div>
                    <input
                      type="text"
                      value={locationTag}
                      onChange={(e) => setLocationTag(e.target.value)}
                      maxLength={60}
                      placeholder="e.g., Dubai, UAE"
                      className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-[#475569] mb-1">
                      Audience
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {AUDIENCE_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAudience(opt)}
                          className={`h-9 px-2 rounded-xl border text-[10px] font-extrabold transition-colors truncate ${
                            audience === opt
                              ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                              : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#475569] hover:border-[#0284C7]'
                          }`}
                        >
                          {opt.split(' · ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditDetailsOpen(false)}
                    className="w-full h-10 rounded-xl bg-[#00E5FF] hover:bg-[#00BAE5] text-[#090D16] text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Details</span>
                  </button>
                </div>
              )}

              {/* Schedule Live Sheet */}
              {scheduleSheetOpen && (
                <form
                  onSubmit={handleSaveSchedule}
                  className="absolute inset-x-3 top-16 z-[35] rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 text-[#0F172A] shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#0284C7]" />
                      <span>Schedule Vibe Live 📅</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setScheduleSheetOpen(false)}
                      className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#475569]"
                      aria-label="Close Schedule Sheet"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {['In 1 Hour', 'Tonight · 8:00 PM', 'Tomorrow · 7:00 PM'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setScheduledTimeInput(preset)}
                        className={`h-9 px-2 rounded-xl border text-[11px] font-bold transition-colors truncate ${
                          scheduledTimeInput === preset
                            ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={scheduledTimeInput}
                    onChange={(e) => setScheduledTimeInput(e.target.value)}
                    placeholder="Custom date & time..."
                    className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                  />

                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-[#090D16] text-[#00E5FF] text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Confirm Schedule</span>
                  </button>
                </form>
              )}
            </>
          )}
          {embeddedBottomBar}
        </div>
      )}

      {/* 2. ACTIVE PLAYVIBE LIVE BROADCAST HUD */}
      {phase === 'live' &&
        renderViewfinderStage(
          <>
            {/* Top-Left VIBE LIVE 🔴 Timer + Viewers + Location | Top-Right End & Post Live 📤 */}
            <div className="relative z-20 flex items-start justify-between gap-2 px-3 pt-3">
              <div className="flex flex-wrap items-center gap-1.5 max-w-[65%]">
                <span className="h-8 px-2.5 rounded-full bg-gradient-to-r from-rose-600 to-red-500 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>VIBE LIVE 🔴</span>
                </span>

                <span className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-extrabold font-mono-tabular inline-flex items-center">
                  {formatTimeSec(elapsedSec)}
                </span>

                <span className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-extrabold font-mono-tabular inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span>{formatCompactCount(viewerCount)}</span>
                </span>

                {locationTag.trim() && (
                  <span className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 max-w-full truncate">
                    <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                    <span className="truncate">{locationTag.trim()}</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleEndLive()}
                disabled={endingLive}
                className="h-9 px-3.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg shrink-0 whitespace-nowrap"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>{endingLive ? 'Saving...' : 'End & Post Live 📤'}</span>
              </button>
            </div>

            {hudNotice && (
              <div className="relative z-20 flex justify-center mt-2 px-4 pointer-events-none">
                <span className="px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-bold text-white shadow">
                  {hudNotice}
                </span>
              </div>
            )}

            {/* Right-Side Interactive Dock */}
            {renderRightSideToolDock()}

            {/* Live Poll, Soundboard & Reactions */}
            {renderInteractiveOverlays()}

            {/* Bottom Pinned Comment + Tap-to-Pin Live Chat + Input */}
            <div className="absolute inset-x-0 bottom-0 z-20 p-3 space-y-2">
              {pinnedComment && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#090D16]/85 backdrop-blur-md border border-[#00E5FF]/60 px-3 py-2 text-xs shadow-lg mr-12">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Pin className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                    <span className="font-extrabold text-[#00E5FF] shrink-0">
                      {pinnedComment.author}:
                    </span>
                    <span className="text-white truncate">{pinnedComment.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinnedComment(null)}
                    className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300 shrink-0"
                    aria-label="Unpin comment"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {chatVisible && (
                <div
                  ref={chatScrollRef}
                  className={`${
                    isLandscape ? 'max-h-24' : 'max-h-40'
                  } overflow-y-auto space-y-1.5 pr-14 no-scrollbar flex flex-col items-start`}
                >
                  {chatMessages.map((msg) => {
                    const isPinned = pinnedComment?.id === msg.id;
                    return (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => handlePinComment(msg)}
                        title="Tap to pin comment"
                        className={`group inline-flex max-w-full items-center gap-1.5 rounded-2xl px-3 py-1.5 text-left text-xs transition-colors ${
                          isPinned
                            ? 'bg-[#00E5FF]/25 border border-[#00E5FF]/60'
                            : 'bg-black/45 backdrop-blur-xs hover:bg-black/65'
                        }`}
                      >
                        <span
                          className={`font-extrabold shrink-0 ${
                            msg.isCreator ? 'text-[#00E5FF]' : 'text-amber-300'
                          }`}
                        >
                          {msg.author}:
                        </span>
                        <span className="text-white/95 break-words">{msg.text}</span>
                        <Pin
                          className={`w-3 h-3 shrink-0 transition-opacity ${
                            isPinned
                              ? 'text-[#00E5FF] opacity-100'
                              : 'text-slate-300 opacity-50 group-hover:opacity-100'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2">
                <form onSubmit={handleSendChat} className="flex-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Say something live... (tap chat to pin 📌)"
                    className="flex-1 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/20 px-4 text-xs text-white placeholder:text-slate-300 focus:outline-none focus:border-[#00E5FF]"
                  />
                  <button
                    type="submit"
                    className="w-10 h-10 rounded-full bg-[#00E5FF] text-[#090D16] flex items-center justify-center shrink-0 hover:bg-[#00BAE5]"
                    aria-label="Send live chat message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => spawnReaction('❤️')}
                  className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-rose-400 hover:scale-105 active:scale-95 transition-transform shrink-0"
                  aria-label="Send Heart Reaction"
                >
                  <Heart className="w-4 h-4 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={() => spawnReaction('🔥')}
                  className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-orange-400 hover:scale-105 active:scale-95 transition-transform shrink-0"
                  aria-label="Send Fire Reaction"
                >
                  <Flame className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>
          </>
        )}

      {/* 3. CLEAN WHITE LIVE SUMMARY & ONE-TAP POST LIVE VIDEO */}
      {phase === 'summary' && (
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-rose-600" />
                <h2 className="text-base font-extrabold text-[#0F172A]">Post Live Video 📤</h2>
                <span className="text-[11px] font-bold text-[#0284C7]">
                  {isLandscape ? '· 16:9 Widescreen' : '· 9:16 Vertical'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDiscardLive}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#0F172A]"
                aria-label="Close Live Summary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recordedUrl ? (
              <video
                src={recordedUrl}
                autoPlay
                controls
                playsInline
                className={`rounded-2xl bg-black object-cover ${
                  isLandscape ? 'w-full aspect-video' : 'aspect-[9/16] max-w-[220px] mx-auto w-full'
                }`}
              />
            ) : (
              <div
                className={`rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col items-center justify-center text-xs font-bold text-[#475569] gap-1.5 ${
                  isLandscape ? 'w-full aspect-video' : 'aspect-[9/16] max-w-[220px] mx-auto w-full'
                }`}
              >
                <Radio className="w-6 h-6 text-rose-500" />
                <span>PlayVibe Live Replay Ready</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-center">
                <p className="text-[11px] font-semibold text-[#475569]">Duration</p>
                <p className="text-sm font-extrabold font-mono-tabular text-[#0F172A] mt-0.5">
                  {formatTimeSec(elapsedSec)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-center">
                <p className="text-[11px] font-semibold text-[#475569]">Peak Viewers</p>
                <p className="text-sm font-extrabold font-mono-tabular text-[#0F172A] mt-0.5">
                  {formatCompactCount(peakViewers)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-center">
                <p className="text-[11px] font-semibold text-[#475569]">Chat Messages</p>
                <p className="text-sm font-extrabold font-mono-tabular text-[#0F172A] mt-0.5">
                  {chatMessages.length}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-extrabold text-[#475569] mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                />
              </div>
              {locationTag.trim() && (
                <p className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500" />
                  <span>Location: {locationTag.trim()}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDiscardLive}
                className="h-11 px-4 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-rose-300 text-rose-600 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Discard 🗑️</span>
              </button>
              <button
                type="button"
                disabled={posting}
                onClick={() => void handlePostLiveVideo()}
                className="flex-1 h-11 rounded-xl bg-[#00E5FF] hover:bg-[#00BAE5] text-[#090D16] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {posting ? <Upload className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
                <span>{posting ? 'Posting...' : 'Post Live Video 🚀'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
