import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Film,
  FolderHeart,
  Globe,
  ImagePlus,
  Link2,
  Lock,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Radio,
  Rocket,
  Scissors,
  Sparkles,
  Upload,
  Video,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../data/i18n';
import { OFFICIAL_HD_THUMBNAILS, TRENDING_SOUNDS } from '../data/seed';
import { CategoryType, UserSession, VibeMood, VibePostItem, VideoItem, VisibilityMode } from '../types';
import { formatTimeSec, saveMediaBlob } from '../utils/db';
import { PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';
import { CATEGORIES } from './HomeFeed';
import { LiveBroadcastModal } from './LiveBroadcastModal';
import { ShortCameraStudio } from './ShortCameraStudio';
import { SmartImage } from './SmartImage';
import { VibePostModal } from './VibePostModal';

export type CreateStudioMode = 'chooser' | 'video' | 'short' | 'live' | 'post';

interface UploadModalProps {
  open: boolean;
  mode: CreateStudioMode;
  user: UserSession | null;
  allVibes?: VideoItem[];
  prefillAudio?: string;
  duetWith?: string;
  onSelectMode: (m: 'video' | 'short' | 'live' | 'post') => void;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
  onPublishLive?: (video: VideoItem) => void;
  onPublishPost?: (post: VibePostItem) => void;
  onToast?: (msg: string) => void;
}

function parseYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function getSpeechLocale(lang: string): string {
  const map: Record<string, string> = {
    English: 'en-US',
    'हिन्दी': 'hi-IN',
    'ଓଡ଼ିଆ': 'or-IN',
    'বাংলা': 'bn-IN',
    'తెలుగు': 'te-IN',
    'தமிழ்': 'ta-IN',
    'मराठी': 'mr-IN',
    'ગુજરાતી': 'gu-IN',
    'ಕನ್ನಡ': 'kn-IN',
    'മലയാളം': 'ml-IN',
    'ਪੰਜਾਬੀ': 'pa-IN',
    'اردو': 'ur-IN',
    'नेपाली': 'ne-NP',
  };
  return map[lang] || 'en-US';
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VISIBILITY_OPTIONS: VisibilityMode[] = ['Public 🌐', 'Private 🔒', 'Unlisted 🔗', 'Schedule ⏰'];

type CategoryChoice = {
  label: string;
  value: Exclude<CategoryType, 'All'>;
};

const UPLOAD_CATEGORY_CHOICES: CategoryChoice[] = [
  { label: 'All', value: 'Entertainment 🎭' },
  { label: 'Full Movie 🎬', value: 'Full Movies 🎬' },
  { label: 'Comedy 😂', value: 'Comedy 😂' },
  { label: 'Cartoon 🎨', value: 'Cartoon 🎨' },
  { label: 'Music 🎵', value: 'Music 🎵' },
  { label: 'Action 🔥', value: 'Action 🔥' },
  { label: 'Tech 💻', value: 'AI & Tech 🤖' },
  ...CATEGORIES.filter(
    (c): c is Exclude<CategoryType, 'All'> =>
      c !== 'All' &&
      c !== 'Full Movies 🎬' &&
      c !== 'Comedy 😂' &&
      c !== 'Music 🎵' &&
      c !== 'AI & Tech 🤖' &&
      c !== 'Entertainment 🎭'
  ).map((c) => ({ label: c, value: c })),
];

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  mode,
  user,
  allVibes = [],
  prefillAudio,
  duetWith,
  onSelectMode,
  onClose,
  onPublish,
  onPublishLive,
  onPublishPost,
  onToast,
}) => {
  const videoInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const phoneAudioInputRef = useRef<HTMLInputElement>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement>(null);
  const soundPreviewAudioRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [sourceTab, setSourceTab] = useState<'gallery' | 'link'>('gallery');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [linkUrl, setLinkUrl] = useState<string>('');
  const [detectedDurationSec, setDetectedDurationSec] = useState<number>(0);

  const [title, setTitle] = useState(duetWith ? `Duet with @${duetWith}` : '');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('#PlayVibe, #Trending');
  const [selectedCategoryLabel, setSelectedCategoryLabel] = useState<string>('All');
  const [language, setLanguage] = useState<string>('English');
  const [mood, setMood] = useState<Exclude<VibeMood, 'All'>>('DJ Beat 💃');
  const [isAIGenerated, setIsAIGenerated] = useState(false);

  const [visibility, setVisibility] = useState<VisibilityMode>('Public 🌐');
  const [scheduledAt, setScheduledAt] = useState('');

  const [selectedThumbUrl, setSelectedThumbUrl] = useState<string>(OFFICIAL_HD_THUMBNAILS[0].url);
  const [customThumbBlob, setCustomThumbBlob] = useState<Blob | null>(null);
  const [filmstripFrames, setFilmstripFrames] = useState<{ timeSec: number; dataUrl: string }[]>([]);
  const [extractingFrames, setExtractingFrames] = useState(false);
  const [channelLogoUrl, setChannelLogoUrl] = useState<string>(user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG);
  const [policyAccepted, setPolicyAccepted] = useState(true);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Shorts Clip Duration, Trim & Sound Mixer State
  const [clipDurationSec, setClipDurationSec] = useState<15 | 30 | 60>(15);
  const [trimStartSec, setTrimStartSec] = useState<number>(0);
  const [trimEndSec, setTrimEndSec] = useState<number>(15);

  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);
  const [soundDrawerTab, setSoundDrawerTab] = useState<'trending' | 'saved' | 'phone'>('trending');
  const [selectedSoundTitle, setSelectedSoundTitle] = useState<string>(prefillAudio || '');
  const [selectedSoundUrl, setSelectedSoundUrl] = useState<string>('');
  const [localSoundFile, setLocalSoundFile] = useState<File | null>(null);
  const [shortMusicVol, setShortMusicVol] = useState<number>(85);
  const [shortVideoVol, setShortVideoVol] = useState<number>(40);
  const [previewingSoundId, setPreviewingSoundId] = useState<string | null>(null);

  const [listeningField, setListeningField] = useState<'title' | 'description' | null>(null);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [voiceNote, setVoiceNote] = useState('');

  const category: Exclude<CategoryType, 'All'> =
    UPLOAD_CATEGORY_CHOICES.find((c) => c.label === selectedCategoryLabel)?.value || 'Entertainment 🎭';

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

  const stopVoiceDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListeningField(null);
    setInterimSpeech('');
  };

  const stopSoundPreview = () => {
    const el = soundPreviewAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPreviewingSoundId(null);
  };

  useEffect(() => {
    if (open) {
      setSourceTab('gallery');
      setSelectedFile(null);
      setPreviewVideoUrl('');
      setUploadProgress(0);
      setLinkUrl('');
      setDetectedDurationSec(0);
      setTitle(duetWith ? `Duet with @${duetWith}` : '');
      setDescription('');
      setTagsInput('#PlayVibe, #Trending');
      setSelectedCategoryLabel('All');
      setVisibility('Public 🌐');
      setScheduledAt('');
      setFilmstripFrames([]);
      setCustomThumbBlob(null);
      setSelectedThumbUrl(OFFICIAL_HD_THUMBNAILS[0].url);
      setChannelLogoUrl(user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG);
      setPolicyAccepted(true);
      setError('');
      setVoiceNote('');
      setPublishing(false);
      setClipDurationSec(15);
      setTrimStartSec(0);
      setTrimEndSec(15);
      setSoundDrawerOpen(false);
      setSelectedSoundTitle(prefillAudio || '');
      setSelectedSoundUrl('');
      setLocalSoundFile(null);
      setShortMusicVol(85);
      setShortVideoVol(40);
      stopVoiceDictation();
      stopSoundPreview();
    }
    return () => {
      stopVoiceDictation();
      stopSoundPreview();
    };
  }, [open, duetWith, prefillAudio, user?.avatar]);

  const extractFilmstripFromVideo = async (videoUrl: string) => {
    if (!videoUrl) return;
    setExtractingFrames(true);
    try {
      const probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      probe.src = videoUrl;

      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('timeout')), 5000);
        probe.onloadedmetadata = () => {
          window.clearTimeout(timer);
          resolve();
        };
        probe.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error('load error'));
        };
      });

      const dur = probe.duration && isFinite(probe.duration) ? probe.duration : 15;
      setDetectedDurationSec(Math.round(dur));
      setTrimStartSec(0);
      setTrimEndSec(Math.min(clipDurationSec, Math.max(3, Math.round(dur))));

      const fractions = [0.05, 0.22, 0.4, 0.58, 0.76, 0.92];
      const frames: { timeSec: number; dataUrl: string }[] = [];
      const canvas = document.createElement('canvas');
      canvas.width = probe.videoWidth ? Math.min(360, probe.videoWidth) : 240;
      const ratio = probe.videoHeight && probe.videoWidth ? probe.videoHeight / probe.videoWidth : 9 / 16;
      canvas.height = Math.round(canvas.width * ratio);
      const ctx = canvas.getContext('2d');

      if (ctx) {
        for (const frac of fractions) {
          const targetT = Math.max(0.1, Math.min(dur - 0.1, dur * frac));
          await new Promise<void>((resolve) => {
            const timeout = window.setTimeout(() => resolve(), 700);
            probe.onseeked = () => {
              window.clearTimeout(timeout);
              resolve();
            };
            try {
              probe.currentTime = targetT;
            } catch {
              window.clearTimeout(timeout);
              resolve();
            }
          });
          try {
            ctx.drawImage(probe, 0, 0, canvas.width, canvas.height);
            frames.push({
              timeSec: Math.round(targetT),
              dataUrl: canvas.toDataURL('image/jpeg', 0.78),
            });
          } catch {
            // ignore frame capture failure
          }
        }
      }
      if (frames.length > 0) {
        setFilmstripFrames(frames);
        setSelectedThumbUrl(frames[0].dataUrl);
      }
    } catch {
      // ignore if format doesn't support seeking
    } finally {
      setExtractingFrames(false);
    }
  };

  const dataUrlToBlob = async (dataUrl: string): Promise<Blob | null> => {
    try {
      const res = await fetch(dataUrl);
      return await res.blob();
    } catch {
      return null;
    }
  };

  const toggleVoiceDictation = (field: 'title' | 'description') => {
    if (listeningField === field) {
      stopVoiceDictation();
      return;
    }
    stopVoiceDictation();
    setVoiceNote('');

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote('Voice Dictation requires Chrome, Edge, or Safari SpeechRecognition support.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = getSpeechLocale(language);

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }
        setInterimSpeech(interimChunk.trim());
        if (finalChunk.trim()) {
          const clean = finalChunk.trim();
          if (field === 'title') {
            setTitle((prev) => (prev ? `${prev.trim()} ${clean}` : clean).slice(0, 120));
          } else {
            setDescription((prev) => (prev ? `${prev.trim()} ${clean}` : clean).slice(0, 5000));
          }
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setVoiceNote('Microphone permission denied. Enable mic access in browser settings.');
        } else if (ev.error !== 'aborted') {
          setVoiceNote(`Voice dictation stopped (${ev.error}).`);
        }
        setListeningField(null);
        setInterimSpeech('');
      };

      rec.onend = () => {
        setListeningField(null);
        setInterimSpeech('');
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      setListeningField(field);
      rec.start();
    } catch {
      setVoiceNote('Could not start microphone dictation on this device.');
      setListeningField(null);
    }
  };

  if (!open) return null;

  const activeStudioMode: 'video' | 'short' | 'live' | 'post' =
    mode === 'chooser' ? 'short' : mode;

  const renderBottomModeBar = (variant: 'dark' | 'light') => {
    const items: { id: 'video' | 'short' | 'live' | 'post'; label: string }[] = [
      { id: 'video', label: 'Video' },
      { id: 'short', label: 'Short' },
      { id: 'live', label: 'Live' },
      { id: 'post', label: 'Post' },
    ];
    return (
      <nav
        aria-label="Create Studio Mode Switcher"
        className={`shrink-0 px-3 py-2.5 flex items-center justify-center gap-2 ${
          variant === 'dark'
            ? 'bg-black/95 border-t border-white/10'
            : 'bg-[#FFFFFF] border-t border-[#E2E8F0]'
        }`}
      >
        {items.map((item) => {
          const active = activeStudioMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMode(item.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold tracking-wide transition-all ${
                variant === 'dark'
                  ? active
                    ? 'bg-white text-[#090D16] shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                  : active
                  ? 'bg-[#090D16] text-[#00E5FF] border border-[#00E5FF] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    );
  };

  // Mode 2: Full-Screen 9:16 Short Camera Studio
  if (activeStudioMode === 'short') {
    return (
      <div className="fixed inset-0 z-[90] flex flex-col bg-black overflow-hidden">
        <ShortCameraStudio
          user={user}
          allVibes={allVibes}
          prefillAudio={prefillAudio}
          duetWith={duetWith}
          bottomModeBar={renderBottomModeBar('dark')}
          onClose={onClose}
          onPublish={onPublish}
        />
      </div>
    );
  }

  // Mode 3: Full-Screen Live Studio
  if (activeStudioMode === 'live') {
    return (
      <LiveBroadcastModal
        open={true}
        user={user}
        embeddedBottomBar={renderBottomModeBar('light')}
        onClose={onClose}
        onPublishLive={onPublishLive || onPublish}
        onToast={onToast}
      />
    );
  }

  // Mode 4: Full-Screen Share Vibe Post
  if (activeStudioMode === 'post') {
    return (
      <div className="fixed inset-0 z-[90] flex flex-col bg-[#FFFFFF] overflow-hidden">
        <VibePostModal
          open={true}
          user={user}
          embeddedBottomBar={renderBottomModeBar('light')}
          onClose={onClose}
          onPublishPost={(post) => {
            onPublishPost?.(post);
            onClose();
          }}
        />
      </div>
    );
  }

  const isShort = false;

  const handleGalleryFile = (file: File) => {
    setSelectedFile(file);
    setSourceTab('gallery');
    setError('');
    const objUrl = URL.createObjectURL(file);
    setPreviewVideoUrl(objUrl);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
    setUploadProgress(15);
    let pct = 15;
    const iv = window.setInterval(() => {
      pct = Math.min(100, pct + 35);
      setUploadProgress(pct);
      if (pct >= 100) window.clearInterval(iv);
    }, 60);

    if (file.type.startsWith('video/')) {
      void extractFilmstripFromVideo(objUrl);
    }
  };

  const handleCaptureFrame = () => {
    const vid = hiddenVideoRef.current;
    if (!vid || !previewVideoUrl) {
      setError('Select a video file first to capture a frame.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth || 1280;
      canvas.height = vid.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setSelectedThumbUrl(dataUrl);
      canvas.toBlob((blob) => {
        if (blob) setCustomThumbBlob(blob);
      }, 'image/jpeg', 0.85);
    } catch {
      setError('Could not capture frame from this video format.');
    }
  };

  const handleAutoFill = () => {
    const catClean = category.replace(/[^\w\s&]/g, '').trim();
    if (!title.trim()) {
      setTitle(
        isShort
          ? `${catClean} Quick Highlight — Trending Vibe`
          : category === 'Full Movies 🎬'
          ? `Full Movie Premiere — Official PlayVibe Cinema`
          : `New ${catClean} Showcase — Official PlayVibe Release`
      );
    }
    if (!description.trim()) {
      setDescription(
        `Watch this ${catClean} premiere on PlayVibe in ${language}.\n\nCreated for instant mobile playback with crisp studio audio and full community support. Drop a Like and Vibe ⚡ if you enjoyed it!`
      );
    }
    if (!tagsInput.trim()) {
      setTagsInput(`#PlayVibe, #${catClean.replace(/\s+/g, '')}, #Trending, #${language}`);
    }
  };

  const handleClipDurationChange = (sec: 15 | 30 | 60) => {
    setClipDurationSec(sec);
    const maxAvail = detectedDurationSec > 0 ? detectedDurationSec : sec;
    const nextEnd = Math.min(maxAvail, trimStartSec + sec);
    setTrimEndSec(Math.max(trimStartSec + 3, nextEnd));
  };

  const handleToggleSoundPreview = (id: string, url: string) => {
    const el = soundPreviewAudioRef.current;
    if (!el) return;
    if (previewingSoundId === id) {
      stopSoundPreview();
      return;
    }
    el.src = url;
    el.volume = 0.9;
    el.muted = false;
    el.play().catch(() => {});
    setPreviewingSoundId(id);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    stopVoiceDictation();
    stopSoundPreview();
    setError('');

    if (sourceTab === 'gallery' && !selectedFile) {
      setError('Please select a video file (or record with camera) first.');
      return;
    }
    if (sourceTab === 'link' && !linkUrl.trim()) {
      setError('Please paste a valid MP4 or YouTube video link.');
      return;
    }
    if (visibility === 'Schedule ⏰' && !scheduledAt) {
      setError('Please pick a Date & Time for your scheduled premiere.');
      return;
    }
    if (!policyAccepted) {
      setError('Please confirm the Safety & Copyright agreement before publishing.');
      return;
    }

    setPublishing(true);
    const id = `${isShort ? 'vibe' : 'vid'}-user-${Date.now()}`;

    let finalVideoUrl = linkUrl.trim();
    let youtubeId: string | undefined;
    let hasLocalBlob = false;

    if (sourceTab === 'gallery' && selectedFile) {
      await saveMediaBlob(`video_${id}`, selectedFile);
      finalVideoUrl = previewVideoUrl;
      hasLocalBlob = true;
    } else if (sourceTab === 'link') {
      const yt = parseYouTubeId(finalVideoUrl);
      if (yt) youtubeId = yt;
    }

    let hasLocalThumbBlob = false;
    if (customThumbBlob) {
      await saveMediaBlob(`thumb_${id}`, customThumbBlob);
      hasLocalThumbBlob = true;
    } else if (selectedThumbUrl.startsWith('data:image/')) {
      const converted = await dataUrlToBlob(selectedThumbUrl);
      if (converted) {
        await saveMediaBlob(`thumb_${id}`, converted);
        hasLocalThumbBlob = true;
      }
    }

    let hasLocalSoundBlob = false;
    if (isShort && localSoundFile) {
      await saveMediaBlob(`sound_${id}`, localSoundFile);
      hasLocalSoundBlob = true;
    }

    const parsedTokens = tagsInput
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const hashtags = parsedTokens
      .filter((t) => t.startsWith('#'))
      .concat(parsedTokens.filter((t) => !t.startsWith('#')).slice(0, 3).map((t) => `#${t}`))
      .slice(0, 5);

    const tags = parsedTokens.map((t) => t.replace(/^#/, ''));
    const rawDur =
      hiddenVideoRef.current?.duration && isFinite(hiddenVideoRef.current.duration)
        ? Math.round(hiddenVideoRef.current.duration)
        : detectedDurationSec > 0
        ? detectedDurationSec
        : isShort
        ? clipDurationSec
        : 45;

    const trimmedSpan = Math.max(3, Math.round(trimEndSec - trimStartSec));
    const durationSec = isShort ? Math.min(60, Math.min(clipDurationSec, trimmedSpan || rawDur)) : rawDur;

    const mins = Math.floor(durationSec / 60);
    const secs = durationSec % 60;
    const isFullMovie = !isShort && category === 'Full Movies 🎬';
    const resolvedTitle =
      title.trim() ||
      (selectedFile ? selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') : '') ||
      (isShort ? 'New Vibes Short 🔥' : 'New PlayVibe Video 🎬');

    const newItem: VideoItem = {
      id,
      title: resolvedTitle,
      description: description.trim().slice(0, 5000) || `Published on PlayVibe under ${selectedCategoryLabel}.`,
      videoUrl: finalVideoUrl,
      youtubeId,
      hasLocalBlob,
      thumbnailUrl: youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : selectedThumbUrl,
      hasLocalThumbBlob,
      durationSec,
      durationLabel: `${mins}:${secs.toString().padStart(2, '0')}`,
      type: isShort ? 'short' : 'long',
      isShort,
      isFullMovie,
      mood: isShort ? mood : undefined,
      audioTitle: selectedSoundTitle || prefillAudio || (isShort ? `Original Sound — ${user?.name || 'Creator'}` : undefined),
      shortSoundTitle: isShort ? selectedSoundTitle || prefillAudio || `Original Sound — ${user?.name || 'Creator'}` : undefined,
      shortSoundUrl: isShort && selectedSoundUrl ? selectedSoundUrl : undefined,
      hasLocalSoundBlob: isShort ? hasLocalSoundBlob : false,
      shortMusicVol: isShort ? shortMusicVol : undefined,
      shortVideoVol: isShort ? shortVideoVol : undefined,
      clipDurationSec: isShort ? clipDurationSec : undefined,
      trimStartSec: isShort ? trimStartSec : undefined,
      trimEndSec: isShort ? trimEndSec : undefined,
      category,
      language,
      channelId: user?.id || 'ch-playvibe-studio',
      channelName: user?.name || 'PlayVibe Studio',
      channelHandle: user?.handle || 'playvibestudio',
      channelAvatar: channelLogoUrl,
      channelVerified: Boolean(user?.verified),
      ownerEmail: user?.email,
      visibility,
      scheduledAt: visibility === 'Schedule ⏰' ? scheduledAt : undefined,
      views: 1,
      likes: 0,
      dislikes: 0,
      fires: 0,
      publishedAt: visibility === 'Schedule ⏰' ? `Scheduled (${scheduledAt.replace('T', ' ')})` : 'Just now',
      hashtags: hashtags.length ? hashtags : ['#PlayVibe'],
      tags: tags.length ? tags : ['playvibe'],
      isAIGenerated,
      isUserUpload: true,
    };

    setPublishing(false);
    onPublish(newItem);
    onClose();
  };

  const maxTrimCeiling = Math.max(clipDurationSec, detectedDurationSec || clipDurationSec);

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#FFFFFF] text-[#0F172A] overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden max-w-2xl w-full mx-auto bg-[#FFFFFF]">
        {/* Clean White Header */}
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#FFFFFF] border-b border-[#E2E8F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] hover:bg-slate-100"
              aria-label="Close upload studio"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
              <Film className="w-5 h-5 text-[#0284C7]" />
              <span>Upload Video 🎬 (16:9)</span>
            </h2>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-[#0284C7]">
            16:9 HD
          </span>
        </div>

        {/* Hidden preview audio/video element for Sound Drawer */}
        <video
          ref={soundPreviewAudioRef}
          className="hidden"
          playsInline
          webkit-playsinline="true"
          onEnded={() => setPreviewingSoundId(null)}
        />

        <form onSubmit={handlePublish} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFC]">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {voiceNote && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-semibold text-amber-800">
                {voiceNote}
              </div>
            )}

            {/* Source Switcher: Phone File / Camera vs Link */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setSourceTab('gallery')}
                className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  sourceTab === 'gallery' ? 'bg-cyan-50 border border-cyan-200 text-[#0284C7]' : 'text-[#475569]'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Select Video File 📁</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('link')}
                className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  sourceTab === 'link' ? 'bg-cyan-50 border border-cyan-200 text-[#0284C7]' : 'text-[#475569]'
                }`}
              >
                <Link2 className="w-4 h-4" />
                <span>Video / MP4 Link 🔗</span>
              </button>
            </div>

            {sourceTab === 'gallery' ? (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 shadow-xs">
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleGalleryFile(file);
                  }}
                />
                <input
                  ref={cameraCaptureInputRef}
                  type="file"
                  accept="video/*"
                  capture={isShort ? 'user' : 'environment'}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleGalleryFile(file);
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="h-12 px-4 rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#00D2FF] bg-[#F8FAFC] text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4 text-[#0284C7]" />
                    <span className="truncate">{selectedFile ? selectedFile.name : 'Select Video File'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => cameraCaptureInputRef.current?.click()}
                    className="h-12 px-4 rounded-xl border border-[#E2E8F0] hover:border-[#00D2FF] bg-[#FFFFFF] text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Video className="w-4 h-4 text-rose-500" />
                    <span>Record with Camera 📹</span>
                  </button>
                </div>

                {/* Instant Live Video Preview */}
                {previewVideoUrl && (
                  <div className="space-y-2">
                    <div className={`overflow-hidden rounded-xl bg-black border border-[#E2E8F0] mx-auto ${isShort ? 'max-w-[210px] aspect-[9/16]' : 'w-full aspect-video'}`}>
                      <video
                        ref={hiddenVideoRef}
                        src={previewVideoUrl}
                        controls
                        muted
                        playsInline
                        webkit-playsinline="true"
                        preload="auto"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#0284C7] font-bold">Ready to Publish ✓</span>
                      <span className="font-mono-tabular text-[#475569]">{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#00D2FF] transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 shadow-xs">
                <label className="block text-xs font-extrabold text-[#0F172A] mb-1.5">
                  Paste MP4 or YouTube Link 🔗
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://.../video.mp4 or https://youtube.com/watch?v=..."
                  className="w-full h-11 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            )}

            {/* Title & Hashtags White Card */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 shadow-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="text-xs font-extrabold text-[#0F172A]">Video Title</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleVoiceDictation('title')}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 transition-all ${
                        listeningField === 'title'
                          ? 'bg-rose-50 border-rose-300 text-rose-600 animate-pulse'
                          : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0284C7]'
                      }`}
                    >
                      {listeningField === 'title' ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                      <span>{listeningField === 'title' ? 'Listening...' : 'Speak Title 🎤'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoFill}
                      className="px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-[11px] font-bold text-[#0284C7] flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Auto-Fill ✨</span>
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter your video title..."
                    className="w-full h-11 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] pl-3.5 pr-11 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#0284C7]"
                  />
                  <button
                    type="button"
                    onClick={() => toggleVoiceDictation('title')}
                    aria-label="Voice dictate title"
                    className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center ${
                      listeningField === 'title' ? 'bg-rose-500 text-white' : 'text-[#0284C7] hover:bg-slate-100'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
                {listeningField === 'title' && interimSpeech && (
                  <p className="text-[11px] text-[#0284C7] mt-1 italic">Hearing: &quot;{interimSpeech}&quot;</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#0F172A] mb-1.5">Hashtags &amp; Tags</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="#PlayVibe, #Trending, #Music"
                  className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              {/* Category & Language */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0F172A] mb-1.5">Category</label>
                  <select
                    value={selectedCategoryLabel}
                    onChange={(e) => setSelectedCategoryLabel(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                  >
                    {UPLOAD_CATEGORY_CHOICES.map((c) => (
                      <option key={c.label} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#0F172A] mb-1.5">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isShort && (
                <div>
                  <label className="block text-xs font-extrabold text-[#0F172A] mb-1.5">Vibe Mood</label>
                  <select
                    value={mood}
                    onChange={(e) => setMood(e.target.value as Exclude<VibeMood, 'All'>)}
                    className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                  >
                    {(['Sad 💔', 'Romantic ❤️', 'DJ Beat 💃', 'Magic ✨', 'Comedy 😂'] as Exclude<VibeMood, 'All'>[]).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Select Thumbnail Image (Optional, auto-generates if skipped) */}
            <div className="space-y-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="block text-xs font-extrabold text-[#0F172A]">
                    {isShort ? 'Cover Thumbnail (Optional)' : 'Thumbnail Image (Optional)'}
                  </span>
                  <span className="block text-[11px] text-[#475569]">
                    Auto-selected from your video if skipped
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {previewVideoUrl && (
                    <button
                      type="button"
                      onClick={handleCaptureFrame}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-50 border border-cyan-200 text-[#0284C7] text-[11px] font-bold flex items-center gap-1"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Capture Frame</span>
                    </button>
                  )}
                  <input
                    ref={thumbInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setCustomThumbBlob(f);
                        setSelectedThumbUrl(URL.createObjectURL(f));
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => thumbInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] text-[11px] font-bold flex items-center gap-1"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Select Thumbnail</span>
                  </button>
                </div>
              </div>

              {extractingFrames && (
                <p className="text-[11px] text-[#0284C7] font-semibold">Extracting cover frames from your video...</p>
              )}

              {filmstripFrames.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {filmstripFrames.map((fr, idx) => (
                    <button
                      key={`${fr.timeSec}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedThumbUrl(fr.dataUrl);
                        setCustomThumbBlob(null);
                      }}
                      className={`relative ${
                        isShort ? 'w-16 aspect-[9/16]' : 'w-24 aspect-video'
                      } rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                        selectedThumbUrl === fr.dataUrl ? 'border-[#0284C7] ring-2 ring-cyan-200' : 'border-[#E2E8F0] opacity-80'
                      }`}
                    >
                      <img src={fr.dataUrl} alt={`Frame ${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/75 text-[9px] font-mono-tabular text-white">
                        {formatTimeSec(fr.timeSec)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {OFFICIAL_HD_THUMBNAILS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedThumbUrl(t.url);
                      setCustomThumbBlob(null);
                    }}
                    className={`relative w-28 aspect-video rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                      selectedThumbUrl === t.url ? 'border-[#0284C7]' : 'border-[#E2E8F0] opacity-80'
                    }`}
                  >
                    <SmartImage src={t.url} alt={t.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <SmartImage src={channelLogoUrl} alt="Channel Logo" className="w-9 h-9 rounded-full object-cover ring-2 ring-cyan-200" />
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Channel Logo</p>
                    <p className="text-[10px] text-[#475569]">Active creator logo selected</p>
                  </div>
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setChannelLogoUrl(URL.createObjectURL(f));
                  }}
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[11px] font-bold text-[#0F172A]"
                >
                  Upload Logo
                </button>
              </div>
            </div>

            {/* SHORTS STUDIO CONTROLS: 15s / 30s / 60s Clip Selector + Trim + Add Music / Sound 🎵 */}
            {isShort && (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-orange-500" />
                    <span>Short Clip Length &amp; Trim</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {([15, 30, 60] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleClipDurationChange(sec)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors ${
                          clipDurationSec === sec
                            ? 'pv-fire-grad text-white shadow-xs'
                            : 'bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start / End Trim Range */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#475569] font-mono-tabular">
                    <span>Start: {formatTimeSec(trimStartSec)}</span>
                    <span className="text-orange-600 font-bold">
                      Clip: {Math.max(1, trimEndSec - trimStartSec)}s (max {clipDurationSec}s)
                    </span>
                    <span>End: {formatTimeSec(trimEndSec)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, maxTrimCeiling - 2)}
                      value={trimStartSec}
                      onChange={(e) => {
                        const nextStart = Number(e.target.value);
                        setTrimStartSec(nextStart);
                        if (trimEndSec <= nextStart + 1) {
                          setTrimEndSec(Math.min(maxTrimCeiling, nextStart + clipDurationSec));
                        } else if (trimEndSec - nextStart > clipDurationSec) {
                          setTrimEndSec(nextStart + clipDurationSec);
                        }
                      }}
                      className="w-full accent-orange-500"
                      aria-label="Trim start time"
                    />
                    <input
                      type="range"
                      min={Math.min(maxTrimCeiling, trimStartSec + 2)}
                      max={Math.min(maxTrimCeiling, trimStartSec + clipDurationSec)}
                      value={trimEndSec}
                      onChange={(e) => setTrimEndSec(Number(e.target.value))}
                      className="w-full accent-[#0284C7]"
                      aria-label="Trim end time"
                    />
                  </div>
                </div>

                {/* Add Music / Sound 🎵 Button + Volume Balance */}
                <div className="pt-2 border-t border-[#E2E8F0] space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setSoundDrawerOpen((o) => !o)}
                    className="w-full h-10 rounded-xl bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-[#0F172A] flex items-center justify-center gap-2 hover:border-[#00D2FF]"
                  >
                    <Music2 className="w-4 h-4 text-[#0284C7]" />
                    <span>{selectedSoundTitle ? 'Change Music / Sound 🎵' : 'Add Music / Sound 🎵'}</span>
                  </button>

                  {soundDrawerOpen && (
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2.5">
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0]">
                        <button
                          type="button"
                          onClick={() => setSoundDrawerTab('trending')}
                          className={`py-1.5 rounded-md text-[11px] font-bold ${
                            soundDrawerTab === 'trending' ? 'bg-[#00D2FF] text-[#0F172A]' : 'text-[#475569]'
                          }`}
                        >
                          Trending 🔥
                        </button>
                        <button
                          type="button"
                          onClick={() => setSoundDrawerTab('saved')}
                          className={`py-1.5 rounded-md text-[11px] font-bold ${
                            soundDrawerTab === 'saved' ? 'bg-[#00D2FF] text-[#0F172A]' : 'text-[#475569]'
                          }`}
                        >
                          Saved 💾
                        </button>
                        <button
                          type="button"
                          onClick={() => setSoundDrawerTab('phone')}
                          className={`py-1.5 rounded-md text-[11px] font-bold ${
                            soundDrawerTab === 'phone' ? 'bg-[#00D2FF] text-[#0F172A]' : 'text-[#475569]'
                          }`}
                        >
                          Phone Audio 📁
                        </button>
                      </div>

                      {soundDrawerTab === 'trending' && (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {TRENDING_SOUNDS.map((snd) => {
                            const isSelected = selectedSoundTitle === snd.title;
                            const isPlaying = previewingSoundId === snd.id;
                            return (
                              <div
                                key={snd.id}
                                className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                                  isSelected ? 'bg-cyan-50 border-[#00D2FF]' : 'bg-[#FFFFFF] border-[#E2E8F0]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleSoundPreview(snd.id, snd.url)}
                                  className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-[#0284C7]"
                                >
                                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[11px] font-bold text-[#0F172A] truncate">{snd.title}</p>
                                  <p className="text-[10px] text-[#475569]">
                                    {snd.creator} · {snd.durationLabel} · {snd.usesCount} Vibes
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSoundTitle(snd.title);
                                    setSelectedSoundUrl(snd.url);
                                    setLocalSoundFile(null);
                                    stopSoundPreview();
                                    setSoundDrawerOpen(false);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#00D2FF] text-[10px] font-extrabold text-[#0F172A] shrink-0"
                                >
                                  {isSelected ? 'Selected' : 'Use'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {soundDrawerTab === 'saved' && (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {savedSoundsList.length === 0 ? (
                            <p className="text-[11px] text-[#475569] text-center py-3">No saved Vibe tracks yet.</p>
                          ) : (
                            savedSoundsList.map((snd) => (
                              <div
                                key={snd.id}
                                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleSoundPreview(snd.id, snd.url)}
                                  className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-[#0284C7]"
                                >
                                  {previewingSoundId === snd.id ? (
                                    <Pause className="w-3.5 h-3.5" />
                                  ) : (
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                  )}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[11px] font-bold text-[#0F172A] truncate">{snd.title}</p>
                                  <p className="text-[10px] text-[#475569]">{snd.creator} · {snd.durationLabel}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSoundTitle(snd.title);
                                    setSelectedSoundUrl(snd.url);
                                    setLocalSoundFile(null);
                                    stopSoundPreview();
                                    setSoundDrawerOpen(false);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#00D2FF] text-[10px] font-extrabold text-[#0F172A] shrink-0"
                                >
                                  Use
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {soundDrawerTab === 'phone' && (
                        <div className="space-y-2">
                          <input
                            ref={phoneAudioInputRef}
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                setLocalSoundFile(f);
                                setSelectedSoundTitle(f.name.replace(/\.[^/.]+$/, ''));
                                setSelectedSoundUrl(URL.createObjectURL(f));
                                setSoundDrawerOpen(false);
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => phoneAudioInputRef.current?.click()}
                            className="w-full p-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] text-center space-y-1"
                          >
                            <FolderHeart className="w-5 h-5 mx-auto text-[#0284C7]" />
                            <p className="text-xs font-bold text-[#0F172A]">
                              {localSoundFile ? localSoundFile.name : 'Pick Song / MP3 from Phone Storage'}
                            </p>
                            <p className="text-[10px] text-[#475569]">Saved locally in IndexedDB with your Short</p>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Volume Balance Sliders */}
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div>
                      <div className="flex items-center justify-between text-[#475569] mb-0.5">
                        <span className="flex items-center gap-1"><Volume2 className="w-3 h-3 text-[#0284C7]" /> Video Audio</span>
                        <span className="font-mono-tabular">{shortVideoVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={shortVideoVol}
                        onChange={(e) => setShortVideoVol(Number(e.target.value))}
                        className="w-full accent-[#0284C7]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[#475569] mb-0.5">
                        <span className="flex items-center gap-1"><Music2 className="w-3 h-3 text-pink-500" /> Added Music</span>
                        <span className="font-mono-tabular">{shortMusicVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={shortMusicVol}
                        onChange={(e) => setShortMusicVol(Number(e.target.value))}
                        className="w-full accent-pink-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Description + Voice Dictation 🎤 */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-2 shadow-xs">
              <div className="flex items-center justify-between text-xs gap-2">
                <label className="font-extrabold text-[#0F172A]">Description (Optional)</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleVoiceDictation('description')}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 transition-all ${
                      listeningField === 'description'
                        ? 'bg-rose-50 border-rose-300 text-rose-600 animate-pulse'
                        : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0284C7]'
                    }`}
                  >
                    {listeningField === 'description' ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    <span>{listeningField === 'description' ? 'Listening...' : 'Speak Description 🎤'}</span>
                  </button>
                  <span className="font-mono-tabular text-[#64748B]">{description.length}/5000</span>
                </div>
              </div>
              <textarea
                rows={2}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your video (optional)..."
                className="w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            {/* 4 Visibility & Schedule Modes */}
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-2.5 shadow-xs">
              <label className="block text-xs font-extrabold text-[#0F172A]">Visibility &amp; Timing</label>
              <div className="grid grid-cols-2 gap-2">
                {VISIBILITY_OPTIONS.map((vis) => {
                  const active = visibility === vis;
                  return (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => setVisibility(vis)}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        active
                          ? 'border-[#0284C7] bg-cyan-50 text-[#0F172A]'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569]'
                      }`}
                    >
                      {vis === 'Public 🌐' && <Globe className="w-3.5 h-3.5 text-[#0284C7]" />}
                      {vis === 'Private 🔒' && <Lock className="w-3.5 h-3.5 text-[#0284C7]" />}
                      {vis === 'Unlisted 🔗' && <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />}
                      {vis === 'Schedule ⏰' && <Clock className="w-3.5 h-3.5 text-[#0284C7]" />}
                      <span>{vis}</span>
                    </button>
                  );
                })}
              </div>
              {visibility === 'Schedule ⏰' && (
                <div>
                  <label className="block text-[11px] text-[#475569] mb-1">
                    Auto-Publish Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs text-[#0F172A]"
                  />
                </div>
              )}
            </div>

            {/* Real Video vs AI Generated */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsAIGenerated(false)}
                className={`h-10 rounded-xl border text-xs font-bold ${
                  !isAIGenerated
                    ? 'border-[#0284C7] bg-cyan-50 text-[#0F172A]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569]'
                }`}
              >
                Real Video 🎥
              </button>
              <button
                type="button"
                onClick={() => setIsAIGenerated(true)}
                className={`h-10 rounded-xl border text-xs font-bold ${
                  isAIGenerated
                    ? 'border-purple-400 bg-purple-50 text-purple-800'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569]'
                }`}
              >
                AI Generated 🤖
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs text-[#475569] cursor-pointer">
              <input
                type="checkbox"
                checked={policyAccepted}
                onChange={(e) => setPolicyAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0284C7] shrink-0"
              />
              <span>
                I confirm this upload obeys PlayVibe Community Safety &amp; Copyright Policies.
              </span>
            </label>
          </div>

          {/* Always-Visible Clean White Bottom Publish Bar */}
          <div className="shrink-0 bg-[#FFFFFF] border-t border-[#E2E8F0] p-4">
            <button
              type="submit"
              disabled={publishing}
              className="w-full h-12 rounded-xl bg-[#00D2FF] hover:bg-[#00BAE5] text-[#0F172A] font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-colors"
            >
              {publishing ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Publishing...</span>
                </>
              ) : visibility === 'Schedule ⏰' ? (
                <>
                  <Clock className="w-4 h-4" />
                  <span>Schedule Upload ⏰</span>
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4" />
                  <span>Post / Publish Now 🚀</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      {renderBottomModeBar('light')}
    </div>
  );
};
