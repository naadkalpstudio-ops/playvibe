import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Globe,
  ImagePlus,
  Link2,
  Lock,
  MessageCircle,
  MessageSquareOff,
  Mic,
  MicOff,
  Pin,
  Radio,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { OFFICIAL_HD_THUMBNAILS } from '../data/seed';
import {
  CreatorCategory,
  UserSession,
  VideoItem,
  VisibilityMode,
} from '../types';
import { formatCompactCount, formatTimeSec, saveMediaBlob } from '../utils/db';
import { PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';

export interface LiveBroadcastModalProps {
  open: boolean;
  user: UserSession | null;
  embedded?: boolean;
  onBroadcastStateChange?: (locked: boolean) => void;
  onClose: () => void;
  onPublishLive: (video: VideoItem, options?: { stayInSummary?: boolean }) => void;
  onToast?: (msg: string) => void;
}

type LiveCategory = Exclude<CreatorCategory, 'Shorts'>;
type PermissionStatus = 'checking' | 'granted' | 'camera_only' | 'denied' | 'unavailable';

interface LiveChatMessage {
  id: string;
  author: string;
  text: string;
  isCreator?: boolean;
}

interface FloatingReaction {
  id: string;
  label: string;
  offsetPct: number;
}

interface StreamSummaryStats {
  durationSec: number;
  totalViews: number;
  peakViewers: number;
  newVibes: number;
  savedItemId: string;
}

const LIVE_CATEGORIES: LiveCategory[] = [
  'Odia Songs',
  'Comedy',
  'Full Movie',
  'Music',
  'Vlogs',
  'Live',
  'Tech',
  'Gaming',
  'Education',
  'Devotional',
];

const VISIBILITY_CHOICES: {
  value: VisibilityMode;
  label: string;
  hint: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { value: 'Public 🌐', label: 'Public', hint: 'Anyone can watch', Icon: Globe },
  { value: 'Unlisted 🔗', label: 'Unlisted', hint: 'Via live link', Icon: Link2 },
  { value: 'Private 🔒', label: 'Private', hint: 'Only you', Icon: Lock },
];

const QUICK_EMOJIS = ['🔥', '❤️', '👏', '😂'] as const;

const SAMPLE_VIEWER_CHAT: { author: string; text: string }[] = [
  { author: '@arjun_vibes', text: 'Crystal clear video & mic! 🔥' },
  { author: '@meera_plays', text: 'Hey everyone joining the stream!' },
  { author: '@rohan_tech', text: 'Loving the live energy right now ⚡' },
  { author: '@zoya_beats', text: 'Sending vibes from Bengaluru ❤️' },
  { author: '@kabir_live', text: 'Keep going, audio sounds crisp!' },
  { author: '@ananya_vlog', text: 'Just tuned in — awesome setup 👏' },
];

function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

export const LiveBroadcastModal: React.FC<LiveBroadcastModalProps> = ({
  open,
  user,
  embedded = false,
  onBroadcastStateChange,
  onClose,
  onPublishLive,
  onToast,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const thumbFileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordRafRef = useRef<number | null>(null);
  const fallbackAnimRef = useRef<number | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const postedRef = useRef(false);
  const recordedUrlRef = useRef('');
  const liveSessionIdRef = useRef(`pv-live-${Date.now()}`);

  // Continuous audio pipeline for MediaRecorder so flipping cameras mid-stream retains audio
  const recordMixCtxRef = useRef<AudioContext | null>(null);
  const recordMixDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const recordMixGainRef = useRef<GainNode | null>(null);
  const recordMixSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const [phase, setPhase] = useState<'setup' | 'live' | 'summary'>('setup');
  const [title, setTitle] = useState('PlayVibe Live Stream');
  const [category, setCategory] = useState<LiveCategory>('Live');
  const [visibility, setVisibility] = useState<VisibilityMode>('Public 🌐');
  const [customThumbUrl, setCustomThumbUrl] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(18);
  const [permStatus, setPermStatus] = useState<PermissionStatus>('checking');
  const [permMessage, setPermMessage] = useState('Checking camera & microphone access...');
  const [studioModeActive, setStudioModeActive] = useState(false);

  // Live broadcast runtime telemetry & overlays
  const [elapsedSec, setElapsedSec] = useState(0);
  const [viewerCount, setViewerCount] = useState(12);
  const [totalViews, setTotalViews] = useState(12);
  const [peakViewers, setPeakViewers] = useState(12);
  const [newVibesCount, setNewVibesCount] = useState(0);
  const [chatVisible, setChatVisible] = useState(true);
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  const [pinnedComment, setPinnedComment] = useState<LiveChatMessage | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [hudNotice, setHudNotice] = useState('');
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [endingLive, setEndingLive] = useState(false);

  // Summary VOD replay state
  const [recordedUrl, setRecordedUrl] = useState('');
  const [summaryStats, setSummaryStats] = useState<StreamSummaryStats | null>(null);

  const micMutedRef = useRef(micMuted);
  micMutedRef.current = micMuted;

  const showHudNotice = useCallback((msg: string) => {
    setHudNotice(msg);
    window.setTimeout(() => {
      setHudNotice((prev) => (prev === msg ? '' : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    onBroadcastStateChange?.(open && (phase === 'live' || phase === 'summary'));
  }, [open, phase, onBroadcastStateChange]);

  const closeAudioMix = useCallback(() => {
    if (recordMixSourceRef.current) {
      try {
        recordMixSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      recordMixSourceRef.current = null;
    }
    recordMixGainRef.current = null;
    recordMixDestRef.current = null;
    if (recordMixCtxRef.current) {
      void recordMixCtxRef.current.close().catch(() => {});
      recordMixCtxRef.current = null;
    }
  }, []);

  const connectStreamAudioToMix = useCallback((stream: MediaStream | null, muted: boolean) => {
    const ctx = recordMixCtxRef.current;
    const gain = recordMixGainRef.current;
    if (!ctx || !gain) return;

    if (recordMixSourceRef.current) {
      try {
        recordMixSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      recordMixSourceRef.current = null;
    }

    if (stream && stream.getAudioTracks().length > 0) {
      try {
        const src = ctx.createMediaStreamSource(stream);
        src.connect(gain);
        recordMixSourceRef.current = src;
        gain.gain.value = muted ? 0 : 1;
      } catch {
        // ignore audio source wiring error
      }
    }
  }, []);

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
    closeAudioMix();
  }, [closeAudioMix]);

  const captureSnapshotDataUrl = useCallback((): string => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2) return '';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth || 1280;
      canvas.height = vid.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.88);
    } catch {
      return '';
    }
  }, []);

  const activateStudioViewfinder = useCallback(() => {
    setStudioModeActive(true);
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
    if (fallbackAnimRef.current !== null) {
      cancelAnimationFrame(fallbackAnimRef.current);
      fallbackAnimRef.current = null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    let tick = 0;

    const drawFrame = () => {
      if (ctx) {
        tick += 0.03;
        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, '#090D16');
        grad.addColorStop(0.5, '#171C36');
        grad.addColorStop(1, '#083344');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const cx = canvas.width / 2 + Math.cos(tick) * 48;
        const cy = canvas.height / 2 + Math.sin(tick * 0.85) * 64;
        const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 280);
        glow.addColorStop(0, 'rgba(6, 182, 212, 0.36)');
        glow.addColorStop(0.55, 'rgba(124, 58, 237, 0.24)');
        glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PlayVibe Studio Viewfinder', canvas.width / 2, canvas.height / 2 - 12);
        ctx.fillStyle = 'rgba(165, 243, 252, 0.9)';
        ctx.font = '20px sans-serif';
        ctx.fillText('Camera fallback preview active', canvas.width / 2, canvas.height / 2 + 26);
      }
      fallbackAnimRef.current = requestAnimationFrame(drawFrame);
    };
    drawFrame();

    const captureFn = (
      canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }
    ).captureStream;
    if (typeof captureFn === 'function') {
      const stream = captureFn.call(canvas, 24);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }
  }, []);

  const startCameraAndMic = useCallback(
    async (requestedFacing: 'user' | 'environment', keepMicMuted: boolean): Promise<boolean> => {
      setPermStatus('checking');
      setPermMessage('Requesting camera & microphone permission...');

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
      if (fallbackAnimRef.current !== null) {
        cancelAnimationFrame(fallbackAnimRef.current);
        fallbackAnimRef.current = null;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setPermStatus('unavailable');
        setPermMessage('Browser camera API unavailable — using Studio preview.');
        activateStudioViewfinder();
        return false;
      }

      let stream: MediaStream | null = null;
      let hasAudio = true;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
      } catch (primaryErr) {
        const errName = (primaryErr as { name?: string } | null)?.name || '';
        // Fallback: try video-only if microphone is denied/missing
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: requestedFacing } },
            audio: false,
          });
          hasAudio = false;
        } catch {
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            setPermStatus('denied');
            setPermMessage('Camera/Mic access blocked. Allow access in browser settings or retry.');
          } else {
            setPermStatus('unavailable');
            setPermMessage('No camera detected — using PlayVibe Studio Viewfinder.');
          }
          activateStudioViewfinder();
          return false;
        }
      }

      stream.getAudioTracks().forEach((track) => {
        track.enabled = !keepMicMuted;
      });

      streamRef.current = stream;
      setStudioModeActive(false);
      connectStreamAudioToMix(stream, keepMicMuted);

      if (hasAudio && stream.getAudioTracks().length > 0) {
        setPermStatus('granted');
        setPermMessage('Camera & Microphone connected');
      } else {
        setPermStatus('camera_only');
        setPermMessage('Camera ready · Microphone unavailable or muted');
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // autoplay policy handled by muted attribute
        }
      }
      return true;
    },
    [activateStudioViewfinder, connectStreamAudioToMix]
  );

  // Initialize setup modal & live WebRTC camera/mic permissions on open
  useEffect(() => {
    if (!open) {
      stopAllMedia();
      if (recordedUrlRef.current && !postedRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
      recordedUrlRef.current = '';
      setRecordedUrl('');
      setSummaryStats(null);
      return;
    }

    postedRef.current = false;
    recordedUrlRef.current = '';
    liveSessionIdRef.current = `pv-live-${Date.now()}`;
    setPhase('setup');
    setTitle(user?.name ? `${user.name} Live` : 'PlayVibe Live Stream');
    setCategory('Live');
    setVisibility('Public 🌐');
    setCustomThumbUrl('');
    setFacingMode('user');
    setMicMuted(false);
    setChatVisible(true);
    setConfirmEndOpen(false);
    setEndingLive(false);
    setElapsedSec(0);
    setViewerCount(12);
    setTotalViews(12);
    setPeakViewers(12);
    setNewVibesCount(0);
    setPinnedComment(null);
    setChatInput('');
    setFloatingReactions([]);
    setSummaryStats(null);
    setRecordedUrl('');
    setChatMessages([
      {
        id: 'welcome-live',
        author: 'PlayVibe Live',
        text: 'Stream chat is live! Tap any message to pin it.',
      },
    ]);

    void startCameraAndMic('user', false);

    return () => {
      stopAllMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep <video> bound when transitioning between setup and live phases
  useEffect(() => {
    if (open && phase !== 'summary' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [open, phase]);

  // Real microphone level analyser (with quiet idle fallback)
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
            setMicLevel(Math.min(100, Math.max(10, Math.round((avg / 128) * 100))));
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
      setMicLevel(studioModeActive ? 16 : Math.floor(20 + Math.random() * 44));
    }, 280);
    return () => window.clearInterval(iv);
  }, [open, phase, micMuted, studioModeActive, permStatus]);

  // Live timer (00:00:00), concurrent viewer updates & live chat while streaming
  useEffect(() => {
    if (!open || phase !== 'live') return;

    const timerIv = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    const viewerIv = window.setInterval(() => {
      const joinDelta = Math.random() > 0.35 ? Math.floor(Math.random() * 3) + 1 : 0;
      const leaveDelta = Math.random() > 0.55 ? Math.floor(Math.random() * 2) : 0;
      if (joinDelta > 0) {
        setTotalViews((prev) => prev + joinDelta);
      }
      setViewerCount((prev) => {
        const next = Math.max(4, prev + joinDelta - leaveDelta);
        setPeakViewers((pk) => Math.max(pk, next));
        return next;
      });
    }, 3000);

    let chatIdx = 0;
    const chatIv = window.setInterval(() => {
      const sample = SAMPLE_VIEWER_CHAT[chatIdx % SAMPLE_VIEWER_CHAT.length];
      chatIdx += 1;
      setChatMessages((prev) => [
        ...(Array.isArray(prev) ? prev : []).slice(-45),
        {
          id: `sim-${Date.now()}-${chatIdx}`,
          author: sample.author,
          text: sample.text,
        },
      ]);
    }, 5500);

    return () => {
      window.clearInterval(timerIv);
      window.clearInterval(viewerIv);
      window.clearInterval(chatIv);
    };
  }, [open, phase]);

  // Auto-scroll live chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatVisible]);

  const handleFlipCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    const ok = await startCameraAndMic(nextFacing, micMuted);
    if (ok) {
      showHudNotice(nextFacing === 'user' ? 'Front camera active' : 'Rear camera active');
    } else {
      showHudNotice('Studio preview active');
    }
  };

  const handleToggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
    if (recordMixGainRef.current) {
      recordMixGainRef.current.gain.value = nextMuted ? 0 : 1;
    }
    showHudNotice(nextMuted ? 'Microphone muted' : 'Microphone live');
  };

  const handleSnapThumbnail = () => {
    const dataUrl = captureSnapshotDataUrl();
    if (!dataUrl) {
      onToast?.('Wait for camera preview to load before snapping.');
      return;
    }
    setCustomThumbUrl(dataUrl);
    onToast?.('Custom thumbnail snapped from camera!');
  };

  const handleUploadThumbnailFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomThumbUrl(reader.result);
        onToast?.('Custom thumbnail selected!');
      }
    };
    reader.readAsDataURL(file);
  };

  const spawnFloatingReaction = (label: string, isVibe = false) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetPct = 8 + Math.floor(Math.random() * 72);
    setFloatingReactions((prev) => [...(Array.isArray(prev) ? prev : []).slice(-18), { id, label, offsetPct }]);
    if (isVibe) {
      setNewVibesCount((prev) => prev + 1);
    }
    window.setTimeout(() => {
      setFloatingReactions((prev) => (Array.isArray(prev) ? prev : []).filter((item) => item.id !== id));
    }, 1600);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    setChatMessages((prev) => [
      ...(Array.isArray(prev) ? prev : []).slice(-45),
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
      showHudNotice(`Pinned ${msg.author}`);
    }
  };

  const handleShareLiveLink = async () => {
    const shareTitle = title.trim() || 'PlayVibe Live';
    const liveUrl = `${window.location.origin}/?live=${encodeURIComponent(liveSessionIdRef.current)}`;
    const shareText = `Watch "${shareTitle}" live on PlayVibe!`;

    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url: liveUrl });
        showHudNotice('Live link shared!');
        return;
      }
    } catch (err) {
      const errName = (err as { name?: string } | null)?.name;
      if (errName === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(liveUrl);
    } catch {
      // ignore clipboard errors
    }
    showHudNotice('Live link copied!');
    onToast?.('Live stream link copied to clipboard!');
  };

  const handleStartBroadcast = async () => {
    if (!streamRef.current) {
      await startCameraAndMic(facingMode, micMuted);
    }

    // Auto-capture initial thumbnail if creator didn't pick one yet
    if (!customThumbUrl) {
      const snap = captureSnapshotDataUrl();
      if (snap) setCustomThumbUrl(snap);
    }

    chunksRef.current = [];

    // Prepare canvas video stream so camera flips mid-live keep recording uninterrupted
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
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
          ctx.drawImage(vEl, dx, dy, dw, dh);
        } catch {
          // ignore draw errors
        }
      }
      recordRafRef.current = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    // Prepare persistent AudioContext mixer so flipping cameras retains continuous mic audio
    closeAudioMix();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const mixCtx = new AudioCtx();
        const dest = mixCtx.createMediaStreamDestination();
        const gain = mixCtx.createGain();
        gain.gain.value = micMutedRef.current ? 0 : 1;
        gain.connect(dest);
        recordMixCtxRef.current = mixCtx;
        recordMixDestRef.current = dest;
        recordMixGainRef.current = gain;
        connectStreamAudioToMix(streamRef.current, micMutedRef.current);
      }
    } catch {
      // continue without Web Audio mix if unavailable
    }

    let recordStream: MediaStream | null = null;
    const captureFn = (
      canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }
    ).captureStream;

    if (typeof captureFn === 'function') {
      recordStream = captureFn.call(canvas, 24);
      const mixedAudio = recordMixDestRef.current?.stream.getAudioTracks() || [];
      if (mixedAudio.length > 0) {
        mixedAudio.forEach((t) => recordStream?.addTrack(t));
      } else if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((t) => recordStream?.addTrack(t));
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
    setViewerCount(12);
    setTotalViews(12);
    setPeakViewers(12);
    setNewVibesCount(0);
    setConfirmEndOpen(false);
    setPhase('live');
  };

  const handleConfirmEndLive = async () => {
    if (endingLive) return;
    setEndingLive(true);
    setConfirmEndOpen(false);

    const fallbackSnap = customThumbUrl || captureSnapshotDataUrl();

    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    let finalBlob: Blob | null = null;

    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 1500);
        recorder.onstop = () => {
          window.clearTimeout(timer);
          resolve();
        };
        try {
          recorder.stop();
        } catch {
          window.clearTimeout(timer);
          resolve();
        }
      });
      const mimeType = recorder.mimeType || 'video/webm';
      if (chunksRef.current.length > 0) {
        finalBlob = new Blob(chunksRef.current, { type: mimeType });
      }
    }
    mediaRecorderRef.current = null;

    // Cleanly stop all camera & microphone tracks
    stopAllMedia();

    const id = `live-replay-${Date.now()}`;
    let hasLocalBlob = false;
    let finalVideoUrl = '';

    if (finalBlob && finalBlob.size > 0) {
      finalVideoUrl = URL.createObjectURL(finalBlob);
      recordedUrlRef.current = finalVideoUrl;
      try {
        await saveMediaBlob(`video_${id}`, finalBlob);
        hasLocalBlob = true;
      } catch {
        hasLocalBlob = false;
      }
    } else {
      finalVideoUrl = '';
    }

    let hasLocalThumbBlob = false;
    let finalThumbUrl = OFFICIAL_HD_THUMBNAILS[0].url;
    if (fallbackSnap && fallbackSnap.startsWith('data:image/')) {
      finalThumbUrl = fallbackSnap;
      try {
        const res = await fetch(fallbackSnap);
        const thumbBlob = await res.blob();
        await saveMediaBlob(`thumb_${id}`, thumbBlob);
        hasLocalThumbBlob = true;
      } catch {
        // ignore thumbnail blob write failure
      }
    }

    const finalDuration = Math.max(1, elapsedSec);
    const cleanTitle = title.trim() || 'PlayVibe Live Replay';

    const replayItem: VideoItem = {
      id,
      title: cleanTitle,
      description: `Live stream replay · ${category} · ${formatHMS(finalDuration)} · ${peakViewers} peak viewers · ${newVibesCount} new vibes.`,
      videoUrl: finalVideoUrl,
      hasLocalBlob,
      thumbnailUrl: finalThumbUrl,
      hasLocalThumbBlob,
      durationSec: finalDuration,
      duration: finalDuration,
      durationLabel: formatTimeSec(finalDuration),
      type: 'long',
      isShort: false,
      isLive: false,
      category,
      language: 'English',
      channelId: user?.id || 'creator-local',
      channelName: user?.name || 'Creator',
      channelHandle: user?.handle || 'creator',
      channelAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
      channelVerified: Boolean(user?.verified),
      ownerId: user?.id,
      creatorUid: user?.id,
      creatorName: user?.name || 'PlayVibe Creator',
      creatorHandle: user?.handle || 'playvibecreator',
      creatorAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
      ownerEmail: user?.email,
      visibility: visibility === 'Private 🔒' ? 'Private 🔒' : 'public',
      status: 'published',
      views: Math.max(1, totalViews),
      likes: newVibesCount,
      dislikes: 0,
      fires: newVibesCount,
      uploadedAtMs: Date.now(),
      timestamp: Date.now(),
      publishedAt: 'Just now',
      hashtags: ['#PlayVibeLive', '#LiveReplay', `#${category.replace(/\s+/g, '')}`],
      tags: ['live', 'replay', category.toLowerCase()],
      isAIGenerated: false,
      isUserUpload: true,
      isDraft: false,
    };

    postedRef.current = true;
    if (finalVideoUrl) {
      onPublishLive(replayItem, { stayInSummary: true });
    }

    setRecordedUrl(finalVideoUrl);
    setSummaryStats({
      durationSec: finalDuration,
      totalViews,
      peakViewers,
      newVibes: newVibesCount,
      savedItemId: finalVideoUrl ? id : '',
    });
    setEndingLive(false);
    setPhase('summary');
    onToast?.(
      finalVideoUrl
        ? 'Live stream ended and VOD replay auto-saved to Your Videos!'
        : 'Live stream ended.'
    );
  };

  const handleCloseSetup = () => {
    stopAllMedia();
    if (recordedUrlRef.current && !postedRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = '';
    }
    onClose();
  };

  const handleDoneSummary = () => {
    stopAllMedia();
    onClose();
  };

  if (!open) return null;

  const isMirrored = facingMode === 'user' && !studioModeActive;
  const creatorAvatar = user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG;
  const creatorName = user?.name || 'PlayVibe Creator';

  return (
    <div
      className={`${
        embedded
          ? 'relative w-full flex-1 min-h-0 flex flex-col bg-[#090D16] text-white overflow-hidden'
          : 'fixed inset-0 z-[95] flex flex-col bg-[#090D16] text-white overflow-hidden'
      }`}
    >
      {/* Hidden image upload input for custom thumbnail */}
      <input
        ref={thumbFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadThumbnailFile}
      />

      {/* ======================= PHASE 1: PRE-LIVE SETUP ======================= */}
      {phase === 'setup' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
          {/* Top Bar */}
          <header className="shrink-0 px-4 py-3 border-b border-white/10 bg-[#0B101D] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#06B6D4] to-[#7C3AED] flex items-center justify-center shrink-0">
                <Radio className="w-4 h-4 text-white" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Go Live Setup
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  {creatorName} · Camera & Mic Pre-Check
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseSetup}
              aria-label="Close Live Setup"
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          {/* Responsive 2-Column Setup Grid */}
          <div className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Live Camera Preview & Permission Status */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="relative aspect-[9/16] max-h-[380px] sm:max-h-[460px] w-full rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${isMirrored ? '-scale-x-100' : ''}`}
                />

                {/* Top gradient scrim */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/75 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />

                {/* Camera / Mic Permission Pill */}
                <div className="absolute top-3 left-3 right-16 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md border ${
                      permStatus === 'granted'
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : permStatus === 'camera_only'
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : permStatus === 'checking'
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                        : 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                    }`}
                  >
                    {permStatus === 'granted' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : permStatus === 'checking' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {permStatus === 'granted'
                        ? 'Cam & Mic Ready'
                        : permStatus === 'camera_only'
                        ? 'Cam Ready (No Mic)'
                        : permStatus === 'checking'
                        ? 'Checking Hardware...'
                        : permStatus === 'denied'
                        ? 'Permission Denied'
                        : 'Studio Preview'}
                    </span>
                  </span>
                </div>

                {/* Top-Right Quick Flip & Mic Toggle */}
                <div className="absolute top-3 right-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => void handleFlipCamera()}
                    aria-label="Flip Camera"
                    title="Flip Camera"
                    className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-all active:scale-95"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    aria-label={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                    title={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                    className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-all active:scale-95 ${
                      micMuted
                        ? 'bg-rose-600/85 border-rose-300/60 text-white'
                        : 'bg-black/55 hover:bg-black/75 border-white/20 text-white'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                </div>

                {/* Bottom Overlay: Mic Level Meter & Retry Permission */}
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/15">
                    {micMuted ? (
                      <MicOff className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#06B6D4]" />
                    )}
                    <div className="flex items-end gap-0.5 h-3.5">
                      {[0.25, 0.45, 0.7, 0.9, 0.6].map((factor, idx) => (
                        <span
                          key={idx}
                          className={`w-1 rounded-full transition-all duration-150 ${
                            micMuted ? 'bg-slate-600' : 'bg-[#06B6D4]'
                          }`}
                          style={{
                            height: micMuted
                              ? '3px'
                              : `${Math.max(3, Math.round((micLevel / 100) * 14 * factor))}px`,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {(permStatus === 'denied' ||
                    permStatus === 'unavailable' ||
                    permStatus === 'camera_only') && (
                    <button
                      type="button"
                      onClick={() => void startCameraAndMic(facingMode, micMuted)}
                      className="px-3 py-1.5 min-h-[36px] rounded-full bg-white text-[#090D16] text-xs font-extrabold hover:bg-cyan-100 transition-colors flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Retry Access
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-400 px-1 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                <span>{permMessage}</span>
              </p>
            </div>

            {/* Right Column: Title, Category, Visibility, Thumbnail & Go Live */}
            <div className="lg:col-span-7 bg-[#111827]/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              {/* Stream Title */}
              <div>
                <label
                  htmlFor="live-stream-title"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Live Stream Title
                </label>
                <input
                  id="live-stream-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Add a title that describes your live stream..."
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/15 focus:border-[#06B6D4] focus:outline-none text-sm font-medium text-white placeholder:text-slate-500"
                />
              </div>

              {/* Category Selector */}
              <div>
                <label
                  htmlFor="live-stream-category"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Category
                </label>
                <select
                  id="live-stream-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LiveCategory)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/15 focus:border-[#06B6D4] focus:outline-none text-sm font-semibold text-white"
                >
                  {LIVE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#090D16] text-white">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Visibility Selector */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Visibility
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {VISIBILITY_CHOICES.map(({ value, label, hint, Icon }) => {
                    const active = visibility === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setVisibility(value)}
                        className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-all flex flex-col justify-center ${
                          active
                            ? 'bg-gradient-to-br from-[#06B6D4]/20 to-[#7C3AED]/20 border-[#06B6D4] text-white shadow-sm'
                            : 'bg-[#090D16] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active ? 'text-[#06B6D4]' : 'text-slate-400'
                            }`}
                          />
                          <span>{label}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 truncate w-full">
                          {hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Thumbnail (Snap or Upload) */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Custom Thumbnail
                </span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3 rounded-xl bg-[#090D16] border border-white/10">
                  <div className="relative w-full sm:w-32 aspect-video rounded-lg overflow-hidden bg-slate-900 border border-white/10 shrink-0 flex items-center justify-center">
                    {customThumbUrl ? (
                      <>
                        <img
                          src={customThumbUrl}
                          alt="Live stream thumbnail"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setCustomThumbUrl('')}
                          aria-label="Remove Thumbnail"
                          className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-medium px-2 text-center">
                        Auto camera frame
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 flex-1">
                    <button
                      type="button"
                      onClick={handleSnapThumbnail}
                      className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Camera className="w-4 h-4 text-[#06B6D4]" />
                      Snap Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => thumbFileInputRef.current?.click()}
                      className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ImagePlus className="w-4 h-4 text-violet-400" />
                      Upload Image
                    </button>
                  </div>
                </div>
              </div>

              {/* Glowing Go Live CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => void handleStartBroadcast()}
                  className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#7C3AED] hover:brightness-110 active:scale-[0.99] text-white font-extrabold text-sm sm:text-base tracking-wide shadow-[0_0_28px_rgba(6,182,212,0.45)] flex items-center justify-center gap-2.5 transition-all"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping" />
                  <Radio className="w-5 h-5" />
                  <span>Go Live</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= PHASE 2: ACTIVE LIVE HUD ======================= */}
      {phase === 'live' && (
        <div className="relative flex-1 w-full h-full bg-black overflow-hidden select-none">
          {/* Live WebRTC Camera Video */}
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${isMirrored ? '-scale-x-100' : ''}`}
          />

          {/* Subtle Top & Bottom Scrims for HUD legibility */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/35 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />

          {/* Floating HUD Notice Toast */}
          {hudNotice && (
            <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-xs font-bold text-white shadow-lg whitespace-nowrap">
              {hudNotice}
            </div>
          )}

          {/* TOP-LEFT PILL: Pulsing LIVE badge + 00:00:00 timer + concurrent viewers */}
          <div className="absolute top-3 left-3 z-20 flex items-center gap-2 max-w-[60%]">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 shadow-lg">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-600 to-[#7C3AED] text-[11px] font-black tracking-wider text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
              <span className="font-mono-tabular text-xs font-bold text-white">
                {formatHMS(elapsedSec)}
              </span>
              <span className="w-px h-3.5 bg-white/20" />
              <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-slate-100">
                <Eye className="w-3.5 h-3.5 text-[#06B6D4]" />
                {formatCompactCount(viewerCount)}
              </span>
            </div>
          </div>

          {/* TOP-RIGHT FLOATING CONTROLS: Flip Camera, Mute Mic, Share Live Link, End Stream */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleFlipCamera()}
              aria-label="Flip Camera"
              title="Flip Camera"
              className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 flex items-center justify-center text-white active:scale-95 transition-all"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
              title={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
              className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-95 transition-all ${
                micMuted
                  ? 'bg-rose-600/85 border-rose-300/60 text-white'
                  : 'bg-black/55 hover:bg-black/75 border-white/20 text-white'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void handleShareLiveLink()}
              aria-label="Share Live Link"
              title="Share Live Link"
              className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 flex items-center justify-center text-white active:scale-95 transition-all"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmEndOpen(true)}
              aria-label="End Stream"
              title="End Stream"
              className="h-11 px-3.5 rounded-full bg-rose-600 hover:bg-rose-500 border border-rose-300/40 text-xs font-extrabold text-white flex items-center gap-1 shadow-lg active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
              <span>End</span>
            </button>
          </div>

          {/* Floating Emoji & Vibe Reactions */}
          <div className="pointer-events-none absolute right-3 bottom-24 w-36 h-48 z-20 overflow-visible">
            {floatingReactions.map((r) => (
              <span
                key={r.id}
                className="pv-float-up absolute bottom-0 text-lg font-extrabold drop-shadow-md whitespace-nowrap"
                style={{ left: `${r.offsetPct}%` }}
              >
                {r.label}
              </span>
            ))}
          </div>

          {/* BOTTOM FLOATING OVERLAY: Live Chat Stream + Controls */}
          <div className="absolute inset-x-0 bottom-0 z-20 p-3 sm:p-4 flex flex-col gap-2.5 max-w-2xl">
            {/* Pinned Comment */}
            {chatVisible && pinnedComment && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4]/85 to-[#7C3AED]/85 backdrop-blur-md border border-white/25 text-xs text-white shadow-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <Pin className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-extrabold shrink-0">{pinnedComment.author}</span>
                  <span className="truncate">{pinnedComment.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPinnedComment(null)}
                  aria-label="Unpin comment"
                  className="p-1 rounded-full hover:bg-white/20 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Live Chat Stream */}
            {chatVisible && (
              <div
                ref={chatScrollRef}
                className="max-h-44 overflow-y-auto no-scrollbar space-y-1.5 pr-16"
              >
                {chatMessages.map((msg) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => handlePinComment(msg)}
                    className="block w-fit max-w-full text-left px-3 py-1.5 rounded-2xl bg-black/50 hover:bg-black/65 backdrop-blur-md border border-white/10 text-xs leading-snug transition-colors"
                  >
                    <span
                      className={`font-extrabold mr-1.5 ${
                        msg.isCreator ? 'text-[#06B6D4]' : 'text-violet-300'
                      }`}
                    >
                      {msg.author}
                    </span>
                    <span className="text-white/95 break-words">{msg.text}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Quick Reactions + Vibe Reaction Row */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => spawnFloatingReaction(emoji, false)}
                  className="min-w-[44px] h-10 px-2.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-base flex items-center justify-center active:scale-90 transition-transform"
                  aria-label={`Send ${emoji} reaction`}
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => spawnFloatingReaction('⚡ Vibe', true)}
                className="h-10 px-3.5 rounded-full bg-gradient-to-r from-[#06B6D4] to-[#7C3AED] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md active:scale-95 transition-transform shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Vibe</span>
                <span className="font-mono-tabular text-[11px] opacity-90">
                  {newVibesCount > 0 ? newVibesCount : ''}
                </span>
              </button>
            </div>

            {/* Bottom Action Bar: Toggle Chat + Chat Input */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setChatVisible((prev) => !prev)}
                aria-label={chatVisible ? 'Hide Live Chat' : 'Show Live Chat'}
                title={chatVisible ? 'Hide Live Chat' : 'Show Live Chat'}
                className="w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shrink-0"
              >
                {chatVisible ? (
                  <MessageCircle className="w-5 h-5 text-[#06B6D4]" />
                ) : (
                  <MessageSquareOff className="w-5 h-5 text-slate-400" />
                )}
              </button>

              {chatVisible ? (
                <form onSubmit={handleSendChat} className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Chat as creator..."
                    maxLength={200}
                    className="flex-1 min-h-[44px] px-4 rounded-full bg-black/60 backdrop-blur-md border border-white/20 focus:border-[#06B6D4] focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    aria-label="Send chat message"
                    className="w-11 h-11 rounded-full bg-[#06B6D4] hover:bg-cyan-400 text-[#090D16] flex items-center justify-center shrink-0 active:scale-95 transition-all"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <span className="text-xs text-slate-300 bg-black/50 backdrop-blur-md px-3 py-2 rounded-full border border-white/10">
                  Chat hidden · Tap icon to show
                </span>
              )}
            </div>
          </div>

          {/* END STREAM CONFIRMATION DIALOG */}
          {confirmEndOpen && (
            <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-white/15 p-5 shadow-2xl space-y-4">
                <div className="space-y-1.5">
                  <h3 className="text-base font-extrabold text-white">End Live Stream?</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Are you sure you want to stop broadcasting? Your stream replay will be
                    automatically saved to your channel videos.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmEndOpen(false)}
                    className="flex-1 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors"
                  >
                    Keep Streaming
                  </button>
                  <button
                    type="button"
                    disabled={endingLive}
                    onClick={() => void handleConfirmEndLive()}
                    className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white transition-colors disabled:opacity-60"
                  >
                    {endingLive ? 'Saving Replay...' : 'End Stream'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================= PHASE 3: STREAM FINISHED SUMMARY ======================= */}
      {phase === 'summary' && summaryStats && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex items-center justify-center bg-[#090D16]">
          <div className="w-full max-w-lg rounded-3xl bg-[#111827] border border-white/15 p-5 sm:p-6 shadow-2xl space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold mb-2 ${
                    recordedUrl
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-slate-500/15 border-slate-400/35 text-slate-300'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {recordedUrl
                      ? 'Auto-saved to Your Videos'
                      : 'Stream ended · No replay captured'}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  Stream Finished
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                  {title.trim() || 'PlayVibe Live Replay'} · {category} · {visibility}
                </p>
              </div>
              <img
                src={creatorAvatar}
                alt={creatorName}
                className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
              />
            </div>

            {/* VOD Replay Preview */}
            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/10">
              {recordedUrl ? (
                <video
                  src={recordedUrl}
                  poster={customThumbUrl || undefined}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <img
                  src={customThumbUrl || OFFICIAL_HD_THUMBNAILS[0].url}
                  alt="Stream replay thumbnail"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* 4 Key Live Performance Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#090D16] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Duration</span>
                </div>
                <p className="font-mono-tabular text-lg font-extrabold text-white mt-1">
                  {formatHMS(summaryStats.durationSec)}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#090D16] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Eye className="w-3.5 h-3.5 text-violet-400" />
                  <span>Total Views</span>
                </div>
                <p className="font-mono-tabular text-lg font-extrabold text-white mt-1">
                  {formatCompactCount(summaryStats.totalViews)}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#090D16] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Peak Viewers</span>
                </div>
                <p className="font-mono-tabular text-lg font-extrabold text-white mt-1">
                  {formatCompactCount(summaryStats.peakViewers)}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#090D16] border border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>New Vibes</span>
                </div>
                <p className="font-mono-tabular text-lg font-extrabold text-white mt-1">
                  {formatCompactCount(summaryStats.newVibes)}
                </p>
              </div>
            </div>

            {/* Done Button */}
            <button
              type="button"
              onClick={handleDoneSummary}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#06B6D4] to-[#7C3AED] hover:brightness-110 text-white text-sm font-extrabold tracking-wide shadow-lg transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
