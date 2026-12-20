import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  FileText,
  FolderHeart,
  Globe,
  ImagePlus,
  Languages,
  Link2,
  Lock,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_TR, SUPPORTED_LANGUAGES, TranslationMap } from '../data/i18n';
import { OFFICIAL_HD_THUMBNAILS, TRENDING_SOUNDS } from '../data/seed';
import {
  CategoryType,
  CREATOR_CATEGORIES,
  STUDIO_AUDIO_LANGUAGES,
  UserSession,
  VibeMood,
  VideoAudioTrack,
  VideoItem,
  VideoPoll,
  VisibilityMode,
} from '../types';
import {
  defaultScheduleDateTime,
  deleteMediaBlob,
  formatFileSize,
  formatLyricsForEdit,
  formatScheduledDateTimeLabel,
  formatTimeSec,
  getAudioTrackBlobKey,
  parseLyricsText,
  saveMediaBlob,
  saveMediaBlobWithProgress,
  splitScheduleDateTime,
  TurboUploadProgress,
} from '../utils/db';
import {
  applyCloudinaryTrimUrl,
  captureAutoThumbnailBlob,
  CloudinaryUploadProgress,
  formatUploadEta,
  isCloudinaryPresetUnavailable,
  uploadFileToCloudinary,
} from '../utils/cloudinary';
import {
  browserLocalPersistence,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  auth,
  ensureFirebaseAuthForPublish,
  isRemoteHostedMediaUrl,
  pushCloudVideoSDK,
  syncUserProfileToCloud,
  uploadMediaBlobToCloudStorage,
} from '../utils/firebase';
import { BrandLogo, makeChannelAvatar, PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';
import { SmartImage } from './SmartImage';

export type CategoryChoice = {
  label: string;
  value: Exclude<CategoryType, 'All'>;
};

export const CREATOR_CATEGORY_CHOICES: CategoryChoice[] = CREATOR_CATEGORIES.map((c) => ({
  label: c,
  value: c,
}));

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

function parseYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const res = await fetch(dataUrl);
    return await res.blob();
  } catch {
    return null;
  }
}

function generateSmartMetadata(params: {
  seedTitle: string;
  categoryLabel: string;
  categoryValue: string;
  language: string;
  isShort: boolean;
  mood: Exclude<VibeMood, 'All'>;
  soundTitle?: string;
  channelName?: string;
}): { title: string; description: string; hashtags: string } {
  const { seedTitle, categoryLabel, categoryValue, language, isShort, mood, soundTitle, channelName } = params;
  const cleanCat = (categoryLabel === 'All' ? categoryValue : categoryLabel)
    .replace(/[^\w\s&]/g, '')
    .trim() || 'Vibe';
  const cleanCatTag = cleanCat.replace(/[^a-zA-Z0-9]/g, '');
  const cleanMood = mood.replace(/[^\w\s]/g, '').trim();
  const baseTopic = seedTitle
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  const generatedTitle = baseTopic
    ? isShort
      ? `${baseTopic} | ${cleanMood} Vibe`
      : `${baseTopic} — Official ${cleanCat} Release`
    : isShort
    ? `${cleanMood} ${cleanCat} Moment — Watch Till End`
    : categoryValue === 'Full Movie'
    ? `Full Feature Premiere: ${cleanCat} Cinema in HD`
    : `${cleanCat} Showcase — Exclusive PlayVibe Premiere`;

  const creatorLine = channelName ? `Created by ${channelName}` : 'Created for PlayVibe';
  const soundLine = soundTitle ? `\nTrack: ${soundTitle}` : '';
  const generatedDescription = isShort
    ? `${generatedTitle}\n\n${creatorLine} in ${language}.${soundLine}\nTap Like, Drop a Vibe, and share with friends! #PlayVibe #Vibes`
    : `${generatedTitle}\n\nWatch this ${cleanCat} release in crisp HD (${language}) on PlayVibe.${soundLine}\n\nHighlights:\n• Instant mobile & desktop playback\n• ${creatorLine}\n• Drop a comment below with your favorite moment!`;

  const topicWords = baseTopic
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter((w) => w.length >= 3)
    .slice(0, 2)
    .map((w) => `#${w}`);

  const tagsSet = new Set<string>([
    '#PlayVibe',
    isShort ? '#Vibes' : '#PlayVibeOriginals',
    cleanCatTag ? `#${cleanCatTag}` : '#Trending',
    language && /^[a-zA-Z0-9]+$/.test(language) ? `#${language}` : '#TrendingNow',
    ...topicWords,
  ]);

  return {
    title: generatedTitle.slice(0, 110),
    description: generatedDescription.slice(0, 4800),
    hashtags: Array.from(tagsSet).slice(0, 6).join(', '),
  };
}

type PromptLabLang = 'Odia' | 'Hindi' | 'English';

function generateVibeLyricsLab(opts: {
  lang: PromptLabLang;
  topicPrompt: string;
  seedTitle: string;
  channelName?: string;
}): {
  lyrics: string;
  descriptionCredits: string;
  suggestedTitle: string;
  suggestedTags: string;
} {
  const creator = (opts.channelName || 'PlayVibe Creator').trim();
  const rawTheme = (opts.topicPrompt || opts.seedTitle || '').trim();
  const cleanTheme = rawTheme
    ? rawTheme.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ')
    : opts.lang === 'Odia'
    ? 'ସ୍ମୃତି ର ବର୍ଷା (Monsoon Melody)'
    : opts.lang === 'Hindi'
    ? 'Dil Ki Dhadkan (Midnight Vibe)'
    : 'Neon Horizon (Night Drive)';

  if (opts.lang === 'Odia') {
    const lyrics = [
      `0:00 [Intro] (${cleanTheme} — ଶୀତଳ ପବନ, ସୁମଧୁର ବଂଶୀ ସ୍ୱର)`,
      `0:08 🎵 ମୃଦୁ ତାଳ ଆଉ ମନର ସ୍ପନ୍ଦନ, ଆରମ୍ଭ ହେଉଛି ନୂଆ ଗୀତ...`,
      `0:16 [Mukhda] ସାଥିରେ ତୁମେ ଥିଲେ ସବୁ ଦିନ ନୂଆ ଲାଗେ`,
      `0:26 ଝିରିଝିରି ବର୍ଷା ରେ ମନର ଭାବନା ଜାଗେ`,
      `0:36 [Antara 1] ତୁମ ହସ ର ଆଲୋକେ ଝଲସି ଉଠେ ସକାଳ`,
      `0:48 ହୃଦୟର ସୁର ସବୁ ଆଜି ଗାଇ ଉଠେ ତାଳ`,
      `1:00 [Bridge] ସମୟ ର ସ୍ରୋତ ରେ ବି ଅଟକି ଯିବ ଏଇ କ୍ଷଣ`,
      `1:12 [Antara 2] ଆକାଶର ତାରା ଗଣି ଲେଖିବା ଆମ କାହାଣୀ`,
      `1:24 [Outro] ${cleanTheme} — ସବୁ ଦିନ ମନେ ରହିବ ଏଇ ସୁର... 🎶`,
    ].join('\n');

    const descriptionCredits = [
      `🎵 ${cleanTheme} — Official PlayVibe Audio/Video Release`,
      ``,
      `📌 Credits & Studio Info:`,
      `• Song / Concept: ${cleanTheme}`,
      `• Singer & Creator: ${creator}`,
      `• Lyrics & Composition: ${creator} (PlayVibe Prompt Lab)`,
      `• Language: Odia (ଓଡ଼ିଆ)`,
      `• Audio Mastering: PlayVibe Studio 5-Band Hi-Fi`,
      ``,
      `🎤 Tap "Lyrics" on the player to sing along in real time!`,
      `#PlayVibe #OdiaSong #OdiaMusic #NewOdiaSong #OdishaVibes`,
    ].join('\n');

    return {
      lyrics,
      descriptionCredits,
      suggestedTitle: `${cleanTheme} | Official Odia Song — ${creator}`.slice(0, 110),
      suggestedTags: '#PlayVibe, #OdiaSong, #OdiaMusic, #NewOdiaSong, #OdishaVibes',
    };
  }

  if (opts.lang === 'Hindi') {
    const lyrics = [
      `0:00 [Intro] (${cleanTheme} — Acoustic Guitar & Soft Synth Pad)`,
      `0:08 🎵 धीमी सी धुन में, ख्वाबों का कारवाँ...`,
      `0:16 [Mukhda] तेरी यादों की बारिश में भीग जाएँ हम`,
      `0:26 हर धड़कन कहे बस तेरा ही नाम सनम`,
      `0:36 [Antara 1] तारों की छांव में लिखा है ये फ़साना`,
      `0:48 मिल के ना बिछड़े कभी ये दिल दीवाना`,
      `1:00 [Bridge] ख़ामोश रातों में भी गूँजे यही सदा`,
      `1:12 [Antara 2] सुबह की रोशनी सा तू हर पल पास रहे`,
      `1:24 [Outro] ${cleanTheme} — दिल में बसी रहे ये धुन सदा... 🎶`,
    ].join('\n');

    const descriptionCredits = [
      `🎵 ${cleanTheme} — Official PlayVibe Hindi Release`,
      ``,
      `📌 Song Credits:`,
      `• Track Title: ${cleanTheme}`,
      `• Vocals & Channel: ${creator}`,
      `• Lyrics & Arrangement: ${creator} (PlayVibe Prompt Lab)`,
      `• Language: Hindi (हिन्दी)`,
      `• Audio Quality: PlayVibe 5-Band Studio Mix`,
      ``,
      `🎤 Tap "Lyrics" on the player for live karaoke sing-along!`,
      `#PlayVibe #HindiSong #BollywoodVibe #NewHindiMusic #DesiLoFi`,
    ].join('\n');

    return {
      lyrics,
      descriptionCredits,
      suggestedTitle: `${cleanTheme} | Official Hindi Track — ${creator}`.slice(0, 110),
      suggestedTags: '#PlayVibe, #HindiSong, #NewHindiMusic, #DesiLoFi, #Trending',
    };
  }

  const lyrics = [
    `0:00 [Intro] (${cleanTheme} — Warm analog synth & crisp 808 pulse)`,
    `0:08 🎵 City lights flicker as the night comes alive...`,
    `0:16 [Mukhda / Chorus] Riding through the skyline, chasing golden sound`,
    `0:26 Turn the bass up higher till we leave the ground`,
    `0:36 [Antara / Verse 1] Every late-night memory glowing in the frame`,
    `0:48 Echoes in the rhythm calling out your name`,
    `1:00 [Bridge] Hold this moment steady before the sunrise fades`,
    `1:12 [Antara / Verse 2] Frequencies colliding in a brand new wave`,
    `1:24 [Outro] ${cleanTheme} — let the melody play on... 🎶`,
  ].join('\n');

  const descriptionCredits = [
    `🎵 ${cleanTheme} — Official PlayVibe Release`,
    ``,
    `📌 Release Credits:`,
    `• Track: ${cleanTheme}`,
    `• Artist / Channel: ${creator}`,
    `• Lyrics & Production: ${creator} (PlayVibe Prompt Lab)`,
    `• Language: English`,
    `• Sound: PlayVibe Hi-Fi 5-Band EQ Ready`,
    ``,
    `🎤 Tap "Lyrics" in the player overlay to sing along live!`,
    `#PlayVibe #NewMusic #MusicVideo #VibeCheck #PlayVibeOriginals`,
  ].join('\n');

  return {
    lyrics,
    descriptionCredits,
    suggestedTitle: `${cleanTheme} — Official Audio & Visuals | ${creator}`.slice(0, 110),
    suggestedTags: '#PlayVibe, #NewMusic, #MusicVideo, #VibeCheck, #PlayVibeOriginals',
  };
}

export interface CreatorEditorProps {
  mode: 'create' | 'edit';
  isShort: boolean;
  mediaUrl?: string;
  recordedBlob?: Blob | null;
  initialThumbUrl?: string;
  initialVideo?: VideoItem;
  user: UserSession | null;
  clipDurationSec?: 15 | 30 | 60;
  speed?: number;
  activeEffect?: string;
  filterCss?: string;
  soundTitle?: string;
  soundUrl?: string;
  localSoundFile?: File | null;
  mood?: Exclude<VibeMood, 'All'>;
  allowMediaSelection?: boolean;
  backLabel?: string;
  tr?: TranslationMap;
  onBack?: () => void;
  onClose?: () => void;
  onComplete: (item: VideoItem, isDraft: boolean) => void;
  onAuthSuccess?: (session: UserSession) => void;
  onToast?: (msg: string) => void;
}

const EDITOR_SHORT_EFFECTS = ['Normal', 'Neon Glow', 'Sparkles ✨', 'Retro', 'Color Pop'] as const;

const SHORT_DURATION_PRESETS = [15, 30, 60] as const;

function computeSnappedShortTarget(rawDurationSec: number): {
  preset: 15 | 30 | 60;
  targetDuration: number;
  wasAdjusted: boolean;
} {
  const rounded = Math.max(1, Math.round(rawDurationSec));
  if (rounded > 60) {
    return { preset: 60, targetDuration: 60, wasAdjusted: true };
  }
  if (rounded > 30) {
    return { preset: 30, targetDuration: 30, wasAdjusted: true };
  }
  if (rounded > 15) {
    return { preset: 15, targetDuration: 15, wasAdjusted: true };
  }
  return { preset: 15, targetDuration: rounded, wasAdjusted: false };
}

const VISIBILITY_LINES: {
  value: Exclude<VisibilityMode, 'Schedule ⏰'>;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'Public 🌐',
    title: 'Public',
    subtitle: 'Visible to everyone immediately',
    icon: <Globe className="w-4 h-4 text-[#0F0F0F] dark:text-[#00D2FF]" />,
  },
  {
    value: 'Unlisted 🔗',
    title: 'Unlisted',
    subtitle: 'Anyone with the video link can watch',
    icon: <EyeOff className="w-4 h-4 text-[#0F0F0F] dark:text-[#00D2FF]" />,
  },
  {
    value: 'Private 🔒',
    title: 'Private',
    subtitle: 'Only you can watch',
    icon: <Lock className="w-4 h-4 text-[#0F0F0F] dark:text-[#00D2FF]" />,
  },
];

export const CreatorEditor: React.FC<CreatorEditorProps> = ({
  mode,
  isShort,
  mediaUrl = '',
  recordedBlob = null,
  initialThumbUrl = '',
  initialVideo,
  user,
  clipDurationSec = 15,
  speed = 1,
  activeEffect = 'Normal',
  filterCss = 'none',
  soundTitle = '',
  soundUrl = '',
  localSoundFile = null,
  mood: initialMood = 'DJ Beat 💃',
  allowMediaSelection = false,
  backLabel,
  tr = DEFAULT_TR,
  onBack,
  onClose,
  onComplete,
  onAuthSuccess,
  onToast,
}) => {
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const soundPreviewAudioRef = useRef<HTMLAudioElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const audioCoverInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const phoneSoundInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const resolvedInitialCatLabel = useMemo(() => {
    if (!initialVideo) return isShort ? 'Shorts' : 'Vlogs';
    const found = CREATOR_CATEGORY_CHOICES.find((c) => c.value === initialVideo.category);
    return found ? found.label : isShort ? 'Shorts' : 'Vlogs';
  }, [initialVideo, isShort]);

  const [sourceTab, setSourceTab] = useState<'gallery' | 'audioCover' | 'link'>(() =>
    initialVideo?.mediaType === 'audio' ? 'audioCover' : 'gallery'
  );
  const [localVideoFile, setLocalVideoFile] = useState<Blob | null>(recordedBlob);
  const [audioCoverFileName, setAudioCoverFileName] = useState<string>(
    initialVideo?.mediaType === 'audio' ? initialVideo.audioTitle || initialVideo.title : ''
  );
  const [activeMediaUrl, setActiveMediaUrl] = useState<string>(
    initialVideo?.videoUrl || mediaUrl || ''
  );
  const [linkUrl, setLinkUrl] = useState<string>(
    initialVideo && !initialVideo.hasLocalBlob ? initialVideo.videoUrl : ''
  );
  const [detectedDurationSec, setDetectedDurationSec] = useState<number>(
    initialVideo?.durationSec || 0
  );

  const [title, setTitle] = useState<string>(initialVideo?.title || '');
  const [description, setDescription] = useState<string>(initialVideo?.description || '');
  const [lyricsInput, setLyricsInput] = useState<string>(() =>
    formatLyricsForEdit(initialVideo?.lyrics)
  );
  const [tagsInput, setTagsInput] = useState<string>(
    Array.isArray(initialVideo?.hashtags) && initialVideo.hashtags.length
      ? initialVideo.hashtags.join(', ')
      : '#PlayVibe, #Trending'
  );
  const [selectedCategoryLabel, setSelectedCategoryLabel] = useState<string>(resolvedInitialCatLabel);
  const [language, setLanguage] = useState<string>(initialVideo?.language || 'English');
  const [mood, setMood] = useState<Exclude<VibeMood, 'All'>>(initialVideo?.mood || initialMood);

  // Short Audio/Music & Effects state
  const [selectedSoundTitle, setSelectedSoundTitle] = useState<string>(
    soundTitle || initialVideo?.shortSoundTitle || initialVideo?.audioTitle || ''
  );
  const [selectedSoundUrl, setSelectedSoundUrl] = useState<string>(
    soundUrl || initialVideo?.shortSoundUrl || ''
  );
  const [selectedLocalSoundFile, setSelectedLocalSoundFile] = useState<File | null>(localSoundFile);
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [previewingSoundId, setPreviewingSoundId] = useState<string | null>(null);
  const [selectedEffect, setSelectedEffect] = useState<string>(activeEffect || 'Normal');

  const initialVis: VisibilityMode =
    initialVideo?.visibility === 'Schedule ⏰'
      ? 'Schedule ⏰'
      : initialVideo?.visibility === 'Private 🔒'
      ? 'Private 🔒'
      : initialVideo?.visibility === 'Unlisted 🔗'
      ? 'Unlisted 🔗'
      : 'Public 🌐';
  const [visibility, setVisibility] = useState<VisibilityMode>(initialVis);
  const [scheduledAt, setScheduledAt] = useState<string>(
    initialVideo?.scheduledAt || defaultScheduleDateTime()
  );

  const [selectedThumbUrl, setSelectedThumbUrl] = useState<string>(
    initialVideo?.thumbnailUrl || initialThumbUrl || OFFICIAL_HD_THUMBNAILS[0].url
  );
  const [customThumbBlob, setCustomThumbBlob] = useState<Blob | null>(null);
  const [filmstripFrames, setFilmstripFrames] = useState<{ timeSec: number; dataUrl: string }[]>([]);
  const [extractingFrames, setExtractingFrames] = useState(false);

  const [listeningField, setListeningField] = useState<'title' | 'description' | null>(null);
  const [aiFlash, setAiFlash] = useState(false);
  const [promptLabLang, setPromptLabLang] = useState<PromptLabLang>(() => {
    if (initialVideo?.language?.includes('ଓଡ଼ିଆ') || initialVideo?.language === 'Odia') return 'Odia';
    if (initialVideo?.language?.includes('हिन्दी') || initialVideo?.language === 'Hindi') return 'Hindi';
    return 'Odia';
  });
  const [promptLabTheme, setPromptLabTheme] = useState<string>('');
  const [promptLabFlash, setPromptLabFlash] = useState<boolean>(false);
  const [error, setError] = useState('');
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState('');
  const [previewCurrentTime, setPreviewCurrentTime] = useState<number>(0);
  const [previewDuration, setPreviewDuration] = useState<number>(initialVideo?.durationSec || 0);
  const [shortTargetPreset, setShortTargetPreset] = useState<15 | 30 | 60>(() =>
    initialVideo?.clipDurationSec === 15 ||
    initialVideo?.clipDurationSec === 30 ||
    initialVideo?.clipDurationSec === 60
      ? initialVideo.clipDurationSec
      : clipDurationSec
  );
  const [shortPresetOverridden, setShortPresetOverridden] = useState<boolean>(false);
  const [shortAutoSnappedFrom, setShortAutoSnappedFrom] = useState<number | null>(null);
  const autoSnappedUrlRef = useRef<string>('');
  const [frameCapturedFlash, setFrameCapturedFlash] = useState<boolean>(false);
  const [savingKind, setSavingKind] = useState<'draft' | 'publish' | null>(null);
  const [selectedFileSizeBytes, setSelectedFileSizeBytes] = useState<number>(
    recordedBlob ? recordedBlob.size : 0
  );
  const [turboProgress, setTurboProgress] = useState<TurboUploadProgress | null>(null);

  // Studio-Original Multi-Language Audio Folder state (zero TTS — dedicated mixed audio per language)
  const [audioFolderOpen, setAudioFolderOpen] = useState<boolean>(
    Array.isArray(initialVideo?.audioTracks) && initialVideo.audioTracks.length > 0
  );
  const [checkedAudioLangs, setCheckedAudioLangs] = useState<string[]>(() =>
    Array.isArray(initialVideo?.audioTracks)
      ? initialVideo.audioTracks.map((t) => t.language)
      : []
  );
  const [studioAudioFiles, setStudioAudioFiles] = useState<Record<string, File>>({});
  const [existingStudioTracks, setExistingStudioTracks] = useState<Record<string, VideoAudioTrack>>(() => {
    const map: Record<string, VideoAudioTrack> = {};
    if (Array.isArray(initialVideo?.audioTracks)) {
      initialVideo.audioTracks.forEach((t) => {
        if (t?.language) map[t.language] = t;
      });
    }
    return map;
  });

  // Interactive Video Poll builder state
  const [pollOpen, setPollOpen] = useState<boolean>(Boolean(initialVideo?.videoPoll));
  const [pollEnabled, setPollEnabled] = useState<boolean>(Boolean(initialVideo?.videoPoll));
  const [pollQuestion, setPollQuestion] = useState<string>(initialVideo?.videoPoll?.question || '');
  const [pollOptionsInput, setPollOptionsInput] = useState<string[]>(() => {
    if (initialVideo?.videoPoll?.options?.length) {
      return initialVideo.videoPoll.options.map((o) => o.text);
    }
    return ['', ''];
  });

  // Audience, Content Disclosure, Age Restriction & Cloudinary Upload Progress
  const [audience, setAudience] = useState<'kids' | 'general'>(() =>
    initialVideo?.audience === 'kids' || initialVideo?.isKidsSafe ? 'kids' : 'general'
  );
  const [contentType, setContentType] = useState<'ai' | 'real'>(() =>
    initialVideo?.contentType === 'ai' || initialVideo?.isAIGenerated ? 'ai' : 'real'
  );
  const [cloudProgress, setCloudProgress] = useState<CloudinaryUploadProgress | null>(null);
  const [uploadStageLabel, setUploadStageLabel] = useState<string>('');
  const [cloudinaryPublicId, setCloudinaryPublicId] = useState<string | undefined>(
    initialVideo?.cloudinaryPublicId
  );

  // Age Restriction selector state
  const [isAgeRestricted, setIsAgeRestricted] = useState<boolean>(
    Boolean(initialVideo?.isAgeRestricted)
  );
  const [ageSectionOpen, setAgeSectionOpen] = useState<boolean>(
    Boolean(initialVideo?.isAgeRestricted)
  );

  const effectivePreviewFilter = useMemo(() => {
    const parts: string[] = [];
    if (filterCss && filterCss !== 'none') parts.push(filterCss);
    if (selectedEffect === 'Neon Glow') parts.push('saturate(1.4) contrast(1.15)');
    if (selectedEffect === 'Retro') parts.push('sepia(0.38) contrast(1.12)');
    if (selectedEffect === 'Color Pop') parts.push('saturate(1.75) contrast(1.1)');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }, [filterCss, selectedEffect]);

  const categoryValue: Exclude<CategoryType, 'All'> =
    CREATOR_CATEGORY_CHOICES.find((c) => c.label === selectedCategoryLabel)?.value ||
    (isShort ? 'Shorts' : 'Vlogs');

  const extractFilmstrip = async (videoSrc: string) => {
    if (!videoSrc || parseYouTubeId(videoSrc)) return;
    setExtractingFrames(true);
    try {
      const probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      probe.crossOrigin = 'anonymous';
      probe.src = videoSrc;

      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('timeout')), 4500);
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

      const fractions = [0.05, 0.22, 0.4, 0.58, 0.76, 0.92];
      const frames: { timeSec: number; dataUrl: string }[] = [];
      const canvas = document.createElement('canvas');
      canvas.width = probe.videoWidth ? Math.min(360, probe.videoWidth) : isShort ? 240 : 320;
      const ratio =
        probe.videoHeight && probe.videoWidth
          ? probe.videoHeight / probe.videoWidth
          : isShort
          ? 16 / 9
          : 9 / 16;
      canvas.height = Math.round(canvas.width * ratio);
      const ctx = canvas.getContext('2d');

      if (ctx) {
        for (const frac of fractions) {
          const targetT = Math.max(0.1, Math.min(dur - 0.1, dur * frac));
          await new Promise<void>((resolve) => {
            const t = window.setTimeout(() => resolve(), 650);
            probe.onseeked = () => {
              window.clearTimeout(t);
              resolve();
            };
            try {
              probe.currentTime = targetT;
            } catch {
              window.clearTimeout(t);
              resolve();
            }
          });
          try {
            ctx.drawImage(probe, 0, 0, canvas.width, canvas.height);
            frames.push({
              timeSec: Math.round(targetT),
              dataUrl: canvas.toDataURL('image/jpeg', 0.8),
            });
          } catch {
            // cross-origin canvas taint fallback
          }
        }
      }

      if (frames.length > 0) {
        setFilmstripFrames(frames);
        if (!initialVideo && !initialThumbUrl && !customThumbBlob) {
          setSelectedThumbUrl(frames[0].dataUrl);
        }
      }
    } catch {
      // ignore extraction issues for streaming URLs
    } finally {
      setExtractingFrames(false);
    }
  };

  useEffect(() => {
    if (activeMediaUrl && sourceTab === 'gallery') {
      void extractFilmstrip(activeMediaUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMediaUrl, sourceTab]);

  useEffect(() => {
    if (previewVideoRef.current && activeMediaUrl && speed !== 1) {
      previewVideoRef.current.playbackRate = speed;
    }
  }, [activeMediaUrl, speed]);

  const stopVoice = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListeningField(null);
  };

  useEffect(() => () => stopVoice(), []);

  const toggleVoice = (field: 'title' | 'description') => {
    if (listeningField === field) {
      stopVoice();
      return;
    }
    stopVoice();
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = getSpeechLocale(language);
      rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i]?.[0]?.transcript?.trim();
          if (text && event.results[i].isFinal) {
            if (field === 'title') {
              setTitle((prev) => (prev ? `${prev.trim()} ${text}` : text).slice(0, 120));
            } else {
              setDescription((prev) => (prev ? `${prev.trim()} ${text}` : text).slice(0, 5000));
            }
          }
        }
      };
      rec.onerror = () => setListeningField(null);
      rec.onend = () => {
        setListeningField(null);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setListeningField(field);
      rec.start();
    } catch {
      setListeningField(null);
    }
  };

  const handleVideoFileSelected = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    setLocalVideoFile(file);
    setAudioCoverFileName('');
    setSelectedFileSizeBytes(file.size);
    setTurboProgress(null);
    setActiveMediaUrl(objUrl);
    setSourceTab('gallery');
    setPreviewCurrentTime(0);
    setPreviewDuration(0);
    setShortPresetOverridden(false);
    setShortAutoSnappedFrom(null);
    autoSnappedUrlRef.current = '';
    setError('');
    setGoogleAuthError('');
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
    try {
      const metaProbe = document.createElement('video');
      metaProbe.preload = 'metadata';
      metaProbe.muted = true;
      metaProbe.playsInline = true;
      metaProbe.onloadedmetadata = () => {
        if (metaProbe.duration && Number.isFinite(metaProbe.duration)) {
          const rounded = Math.max(1, Math.round(metaProbe.duration));
          setDetectedDurationSec(rounded);
          setPreviewDuration(metaProbe.duration);
          if (isShort && autoSnappedUrlRef.current !== objUrl) {
            autoSnappedUrlRef.current = objUrl;
            const snapped = computeSnappedShortTarget(metaProbe.duration);
            setShortTargetPreset(snapped.preset);
            setShortPresetOverridden(false);
            setShortAutoSnappedFrom(snapped.wasAdjusted ? rounded : null);
          }
        }
      };
      metaProbe.src = objUrl;
    } catch {
      // ignore metadata preload failure
    }
  };

  const handleAudioCoverFileSelected = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
    setLocalVideoFile(file);
    setAudioCoverFileName(file.name);
    setSelectedFileSizeBytes(file.size);
    setTurboProgress(null);
    setActiveMediaUrl(objUrl);
    setSourceTab('audioCover');
    setError('');
    if (!title.trim()) {
      setTitle(cleanName);
    }
    if (!selectedSoundTitle.trim()) {
      setSelectedSoundTitle(cleanName);
    }
    if (selectedCategoryLabel !== 'Music') {
      setSelectedCategoryLabel('Music');
    }
    try {
      const audioProbe = document.createElement('audio');
      audioProbe.preload = 'metadata';
      audioProbe.onloadedmetadata = () => {
        if (audioProbe.duration && Number.isFinite(audioProbe.duration)) {
          setDetectedDurationSec(Math.max(3, Math.round(audioProbe.duration)));
        }
      };
      audioProbe.src = objUrl;
    } catch {
      // ignore metadata probe failure
    }
  };

  const toggleSoundPreview = (id: string, url: string) => {
    const el = soundPreviewAudioRef.current;
    if (!el) return;
    if (previewingSoundId === id) {
      el.pause();
      el.currentTime = 0;
      setPreviewingSoundId(null);
      return;
    }
    el.src = url;
    el.volume = 0.85;
    el.play().catch(() => {});
    setPreviewingSoundId(id);
  };

  const handleCaptureCurrentFrame = () => {
    const vid = previewVideoRef.current;
    if (!vid || !activeMediaUrl) {
      setError('Load a video first to capture a cover frame.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth || (isShort ? 720 : 1280);
      canvas.height = vid.videoHeight || (isShort ? 1280 : 720);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = effectivePreviewFilter;
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      setSelectedThumbUrl(dataUrl);
      canvas.toBlob((blob) => {
        if (blob) setCustomThumbBlob(blob);
      }, 'image/jpeg', 0.86);
      setFrameCapturedFlash(true);
      window.setTimeout(() => setFrameCapturedFlash(false), 1500);
    } catch {
      setError('Could not capture a frame from this video format.');
    }
  };

  const handleDirectGoogleSignIn = async () => {
    setGoogleAuthError('');
    setGoogleSigningIn(true);

    const googleProvider = new GoogleAuthProvider();
    googleProvider.addScope('email');
    googleProvider.addScope('profile');
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    const redirectGuardKey = 'playvibe_google_redirect_attempted';
    const isMobile =
      typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    if (isMobile) {
      try {
        sessionStorage.setItem(redirectGuardKey, '1');
      } catch {
        // ignore
      }
      try {
        await setPersistence(auth, browserLocalPersistence);
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectErr: unknown) {
        const rCode =
          typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
            ? String((redirectErr as { code?: string }).code)
            : 'auth/redirect-failed';
        const rMsg =
          typeof redirectErr === 'object' && redirectErr !== null && 'message' in redirectErr
            ? String((redirectErr as { message?: string }).message)
            : String(redirectErr);
        setGoogleAuthError(`${rCode}: ${rMsg}`);
        onToast?.(`Google Sign-In error: ${rCode}`);
        setGoogleSigningIn(false);
        return;
      }
    }

    try {
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, googleProvider);
      try {
        sessionStorage.removeItem(redirectGuardKey);
      } catch {
        // ignore
      }
      const fbUser = result.user;
      const cleanEmail = fbUser.email ? fbUser.email.trim().toLowerCase() : undefined;
      const cleanName =
        fbUser.displayName?.trim() ||
        (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
      const rawHandle =
        cleanName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const session: UserSession = {
        id: fbUser.uid,
        name: cleanName,
        handle: rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`,
        email: cleanEmail,
        avatar: fbUser.photoURL || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
        channelBio: `Official PlayVibe channel for ${cleanName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem('playvibe_user', JSON.stringify(session));
      } catch {
        // ignore
      }
      void syncUserProfileToCloud(session).catch(() => {});
      onAuthSuccess?.(session);
      setError('');
      setGoogleAuthError('');
      setGoogleSigningIn(false);
      onToast?.(`Signed in as ${cleanName} ✓`);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : 'auth/unknown';
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Google Sign-In failed.');

      const shouldRedirect = code === 'auth/popup-blocked';

      let isTopWindow = false;
      try {
        isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      } catch {
        isTopWindow = false;
      }

      let alreadyTriedRedirect = false;
      try {
        alreadyTriedRedirect = sessionStorage.getItem(redirectGuardKey) === '1';
      } catch {
        alreadyTriedRedirect = false;
      }

      if (shouldRedirect && isTopWindow && !alreadyTriedRedirect) {
        try {
          sessionStorage.setItem(redirectGuardKey, '1');
        } catch {
          // ignore
        }
        try {
          await setPersistence(auth, browserLocalPersistence);
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          const rCode =
            typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
              ? String((redirectErr as { code?: string }).code)
              : 'auth/redirect-failed';
          const rMsg =
            typeof redirectErr === 'object' && redirectErr !== null && 'message' in redirectErr
              ? String((redirectErr as { message?: string }).message)
              : String(redirectErr);
          setGoogleAuthError(`${rCode}: ${rMsg}`);
          onToast?.(`Google Sign-In error: ${rCode}`);
          setGoogleSigningIn(false);
          return;
        }
      }

      setGoogleAuthError(`${code}: ${message}`);
      onToast?.(`Google Sign-In error: ${code}`);
      setGoogleSigningIn(false);
    }
  };

  const handleOneClickAI = () => {
    const generated = generateSmartMetadata({
      seedTitle: title || initialVideo?.title || selectedSoundTitle,
      categoryLabel: selectedCategoryLabel,
      categoryValue,
      language,
      isShort,
      mood,
      soundTitle: selectedSoundTitle || initialVideo?.shortSoundTitle,
      channelName: user?.name,
    });
    setTitle(generated.title);
    setDescription(generated.description);
    setTagsInput(generated.hashtags);
    setAiFlash(true);
    window.setTimeout(() => setAiFlash(false), 1200);
  };

  const handleGenerateLyricsLab = () => {
    const out = generateVibeLyricsLab({
      lang: promptLabLang,
      topicPrompt: promptLabTheme,
      seedTitle: title || audioCoverFileName || initialVideo?.title || '',
      channelName: user?.name,
    });
    setLyricsInput(out.lyrics);
    setDescription((prev) =>
      prev.trim()
        ? `${prev.trim()}\n\n${out.descriptionCredits}`.slice(0, 4950)
        : out.descriptionCredits.slice(0, 4950)
    );
    if (!title.trim()) {
      setTitle(out.suggestedTitle);
    }
    if (!tagsInput.trim() || tagsInput === '#PlayVibe, #Trending') {
      setTagsInput(out.suggestedTags);
    }
    setPromptLabFlash(true);
    window.setTimeout(() => setPromptLabFlash(false), 1600);
  };

  const handleSaveOrPublish = async (asDraft: boolean) => {
    if (savingKind) return;
    stopVoice();
    setError('');

    const usingLink = allowMediaSelection && sourceTab === 'link';
    const resolvedVideoSrc = usingLink ? linkUrl.trim() : activeMediaUrl;
    if (!resolvedVideoSrc && mode === 'create') {
      setError(
        usingLink
          ? 'Please paste a valid MP4 or YouTube link before publishing.'
          : sourceTab === 'audioCover'
          ? 'Please select an MP3 / Audio file first.'
          : 'Please select or record a video first.'
      );
      return;
    }

    if (!asDraft && visibility === 'Schedule ⏰') {
      const schedMs = Date.parse(scheduledAt);
      if (!scheduledAt || Number.isNaN(schedMs) || schedMs <= Date.now()) {
        setError('Please pick a future Date & Time to schedule your upload.');
        return;
      }
    }

    setSavingKind(asDraft ? 'draft' : 'publish');
    setCloudProgress(null);
    setUploadStageLabel('');

    const id =
      mode === 'edit' && initialVideo
        ? initialVideo.id
        : `${isShort ? 'vibe' : 'vid'}-user-${Date.now()}`;

    let finalVideoUrl = resolvedVideoSrc || initialVideo?.videoUrl || '';
    let youtubeId = initialVideo?.youtubeId;
    let hasLocalBlob = Boolean(initialVideo?.hasLocalBlob);
    let resolvedPublicId = cloudinaryPublicId;
    let uploadedDuration = detectedDurationSec;
    let usedLocalFallback = false;
    let cloudFallbackReason = '';

    const isPublicPublish = !asDraft && visibility !== 'Private 🔒';

    try {
      if (isPublicPublish) {
        const fbUidCheck = await ensureFirebaseAuthForPublish();
        if (!fbUidCheck) {
          throw new Error('Please sign in with Google first to publish videos live for everyone.');
        }
      }

      if (usingLink) {
        const yt = parseYouTubeId(finalVideoUrl);
        youtubeId = yt || undefined;
        hasLocalBlob = false;
      } else if (localVideoFile) {
        if (!asDraft) {
          setUploadStageLabel(
            sourceTab === 'audioCover' ? 'Uploading audio to cloud...' : 'Uploading video to cloud...'
          );
          const mediaFileName =
            localVideoFile instanceof File
              ? localVideoFile.name
              : `${id}.${sourceTab === 'audioCover' ? 'mp3' : 'mp4'}`;
          try {
            if (isCloudinaryPresetUnavailable()) {
              throw new Error(
                'Cloudinary preset "playvibe_upload" must be set to Unsigned in Cloudinary settings.'
              );
            }
            const cloudRes = await uploadFileToCloudinary(localVideoFile, {
              fileName: mediaFileName,
              onProgress: (p) => {
                setCloudProgress(p);
                setTurboProgress({
                  pct: p.pct,
                  loadedBytes: p.loadedBytes,
                  totalBytes: p.totalBytes,
                  speedMBps: p.speedMBps,
                });
              },
            });
            finalVideoUrl = cloudRes.secureUrl;
            resolvedPublicId = cloudRes.publicId || resolvedPublicId;
            if (!uploadedDuration && cloudRes.duration && Number.isFinite(cloudRes.duration)) {
              uploadedDuration = Math.max(1, Math.round(cloudRes.duration));
            }
            hasLocalBlob = false;
          } catch (cloudErr) {
            cloudFallbackReason =
              cloudErr instanceof Error && cloudErr.message ? cloudErr.message : '';
            setUploadStageLabel('Uploading video to Firebase Storage...');
            const fbStorageUrl = await uploadMediaBlobToCloudStorage(
              `videos/${id}/${mediaFileName}`,
              localVideoFile,
              {
                onProgress: (p) => {
                  setCloudProgress(p);
                  setTurboProgress({
                    pct: p.pct,
                    loadedBytes: p.loadedBytes,
                    totalBytes: p.totalBytes,
                    speedMBps: p.speedMBps,
                  });
                },
              }
            ).catch(() => null);
            if (fbStorageUrl && isRemoteHostedMediaUrl(fbStorageUrl)) {
              finalVideoUrl = fbStorageUrl;
              hasLocalBlob = false;
            } else if (isPublicPublish) {
              throw new Error(
                cloudFallbackReason
                  ? `${cloudFallbackReason} Enable Firebase Storage or paste a direct video/YouTube link.`
                  : 'Cloud upload failed. Please check your internet connection and tap Publish again.'
              );
            } else {
              await saveMediaBlobWithProgress(`video_${id}`, localVideoFile, (p) => {
                setTurboProgress(p);
              });
              finalVideoUrl = activeMediaUrl || URL.createObjectURL(localVideoFile);
              hasLocalBlob = true;
              usedLocalFallback = true;
            }
          }
        } else {
          await saveMediaBlobWithProgress(`video_${id}`, localVideoFile, (p) => {
            setTurboProgress(p);
          });
          hasLocalBlob = true;
        }
      }

      if (isPublicPublish && !isRemoteHostedMediaUrl(finalVideoUrl)) {
        throw new Error(
          'A public video requires a valid cloud URL. Please re-select the video and try again.'
        );
      }

      let hasLocalThumbBlob = Boolean(initialVideo?.hasLocalThumbBlob);
      let finalThumbUrl =
        selectedThumbUrl || initialVideo?.thumbnailUrl || OFFICIAL_HD_THUMBNAILS[0].url;
      if (youtubeId && !customThumbBlob && !selectedThumbUrl.startsWith('data:image/')) {
        finalThumbUrl = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
      }

      let thumbBlobToUpload: Blob | null = customThumbBlob;
      if (!thumbBlobToUpload && finalThumbUrl.startsWith('data:image/')) {
        thumbBlobToUpload = await dataUrlToBlob(finalThumbUrl);
      } else if (
        !asDraft &&
        !thumbBlobToUpload &&
        !youtubeId &&
        sourceTab === 'gallery' &&
        !initialVideo?.thumbnailUrl &&
        finalThumbUrl === OFFICIAL_HD_THUMBNAILS[0].url &&
        (activeMediaUrl || finalVideoUrl)
      ) {
        thumbBlobToUpload = await captureAutoThumbnailBlob(activeMediaUrl || finalVideoUrl);
      }

      if (thumbBlobToUpload) {
        if (!asDraft) {
          setUploadStageLabel('Uploading cover thumbnail...');
          try {
            if (isCloudinaryPresetUnavailable()) {
              throw new Error('Cloudinary preset unavailable');
            }
            const thumbRes = await uploadFileToCloudinary(thumbBlobToUpload, {
              fileName: `${id}_cover.jpg`,
              onProgress: (p) => setCloudProgress(p),
            });
            finalThumbUrl = thumbRes.secureUrl;
            hasLocalThumbBlob = false;
          } catch {
            const fbThumbUrl = await uploadMediaBlobToCloudStorage(
              `videos/${id}/${id}_cover.jpg`,
              thumbBlobToUpload,
              {
                onProgress: (p) => setCloudProgress(p),
              }
            ).catch(() => null);
            if (fbThumbUrl && isRemoteHostedMediaUrl(fbThumbUrl)) {
              finalThumbUrl = fbThumbUrl;
              hasLocalThumbBlob = false;
            } else if (isPublicPublish) {
              // Never store blob:/data: thumbnail URLs on public global documents
              finalThumbUrl = isRemoteHostedMediaUrl(initialVideo?.thumbnailUrl)
                ? initialVideo!.thumbnailUrl
                : OFFICIAL_HD_THUMBNAILS[0].url;
              hasLocalThumbBlob = false;
            } else {
              await saveMediaBlob(`thumb_${id}`, thumbBlobToUpload).catch(() => {});
              if (!finalThumbUrl.startsWith('data:')) {
                finalThumbUrl = URL.createObjectURL(thumbBlobToUpload);
              }
              hasLocalThumbBlob = true;
            }
          }
        } else {
          await saveMediaBlob(`thumb_${id}`, thumbBlobToUpload).catch(() => {});
          hasLocalThumbBlob = true;
        }
      }

      let finalShortSoundUrl = selectedSoundUrl || initialVideo?.shortSoundUrl;
      let hasLocalSoundBlob = Boolean(initialVideo?.hasLocalSoundBlob);
      if (selectedLocalSoundFile) {
        if (!asDraft) {
          setUploadStageLabel('Uploading short sound...');
          try {
            if (isCloudinaryPresetUnavailable()) {
              throw new Error('Cloudinary preset unavailable');
            }
            const soundRes = await uploadFileToCloudinary(selectedLocalSoundFile, {
              fileName: selectedLocalSoundFile.name || `${id}_sound.mp3`,
              onProgress: (p) => setCloudProgress(p),
            });
            finalShortSoundUrl = soundRes.secureUrl;
            hasLocalSoundBlob = false;
          } catch {
            const fbSoundUrl = await uploadMediaBlobToCloudStorage(
              `videos/${id}/${selectedLocalSoundFile.name || `${id}_sound.mp3`}`,
              selectedLocalSoundFile,
              {
                onProgress: (p) => setCloudProgress(p),
              }
            ).catch(() => null);
            if (fbSoundUrl) {
              finalShortSoundUrl = fbSoundUrl;
              hasLocalSoundBlob = false;
            } else if (!isPublicPublish) {
              await saveMediaBlob(`sound_${id}`, selectedLocalSoundFile).catch(() => {});
              finalShortSoundUrl = URL.createObjectURL(selectedLocalSoundFile);
              hasLocalSoundBlob = true;
            }
          }
        } else {
          await saveMediaBlob(`sound_${id}`, selectedLocalSoundFile).catch(() => {});
          hasLocalSoundBlob = true;
        }
      }

      // Upload or store checked studio-mixed audio tracks
      const finalAudioTracks: VideoAudioTrack[] = [];
      for (const langLabel of checkedAudioLangs) {
        const pickedFile = studioAudioFiles[langLabel];
        const prevTrack = existingStudioTracks[langLabel];
        if (pickedFile) {
          if (!asDraft) {
            setUploadStageLabel(`Uploading ${langLabel} track...`);
            try {
              if (isCloudinaryPresetUnavailable()) {
                throw new Error('Cloudinary preset unavailable');
              }
              const trRes = await uploadFileToCloudinary(pickedFile, {
                fileName: pickedFile.name || `${id}_${langLabel}.mp3`,
              });
              finalAudioTracks.push({
                language: langLabel,
                hasLocalBlob: false,
                fileName: pickedFile.name,
                audioUrl: trRes.secureUrl,
              });
            } catch {
              const fbTrackUrl = await uploadMediaBlobToCloudStorage(
                `videos/${id}/${pickedFile.name || `${id}_${langLabel}.mp3`}`,
                pickedFile
              ).catch(() => null);
              if (fbTrackUrl) {
                finalAudioTracks.push({
                  language: langLabel,
                  hasLocalBlob: false,
                  fileName: pickedFile.name,
                  audioUrl: fbTrackUrl,
                });
              } else {
                await saveMediaBlobWithProgress(getAudioTrackBlobKey(id, langLabel), pickedFile).catch(() => {});
                finalAudioTracks.push({
                  language: langLabel,
                  hasLocalBlob: true,
                  fileName: pickedFile.name,
                  audioUrl: URL.createObjectURL(pickedFile),
                });
              }
            }
          } else {
            await saveMediaBlobWithProgress(getAudioTrackBlobKey(id, langLabel), pickedFile).catch(() => {});
            finalAudioTracks.push({
              language: langLabel,
              hasLocalBlob: true,
              fileName: pickedFile.name,
              audioUrl: URL.createObjectURL(pickedFile),
            });
          }
        } else if (prevTrack && (prevTrack.hasLocalBlob || prevTrack.audioUrl)) {
          finalAudioTracks.push(prevTrack);
        }
      }

      // Remove deleted studio tracks cleanly when editing
      if (Array.isArray(initialVideo?.audioTracks)) {
        for (const oldTrack of initialVideo.audioTracks) {
          const stillAttached = finalAudioTracks.some((t) => t.language === oldTrack.language);
          if (!stillAttached && oldTrack.hasLocalBlob) {
            void deleteMediaBlob(getAudioTrackBlobKey(id, oldTrack.language));
          }
        }
      }

      const cleanedPollOpts = pollOptionsInput
        .map((opt) => opt.trim())
        .filter(Boolean)
        .slice(0, 4);
      const builtVideoPoll: VideoPoll | undefined =
        pollEnabled && pollQuestion.trim() && cleanedPollOpts.length >= 2
          ? {
              question: pollQuestion.trim(),
              options: cleanedPollOpts.map((text, idx) => {
                const existingOpt = initialVideo?.videoPoll?.options?.[idx];
                return {
                  id: existingOpt?.id || `vpoll-${id}-${idx + 1}`,
                  text,
                  votes: existingOpt?.votes ?? 0,
                };
              }),
            }
          : undefined;

      const parsedTokens = tagsInput
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const hashtags = parsedTokens
        .filter((t) => t.startsWith('#'))
        .concat(
          parsedTokens
            .filter((t) => !t.startsWith('#'))
            .slice(0, 4)
            .map((t) => `#${t}`)
        )
        .slice(0, 6);
      const tags = parsedTokens.map((t) => t.replace(/^#/, ''));

      const rawDur =
        previewVideoRef.current?.duration && isFinite(previewVideoRef.current.duration)
          ? Math.round(previewVideoRef.current.duration)
          : uploadedDuration > 0
          ? uploadedDuration
          : detectedDurationSec > 0
          ? detectedDurationSec
          : initialVideo?.durationSec || (isShort ? shortTargetPreset : 45);
      const safeRawDur = Math.max(1, rawDur);
      const shortTargetDuration = isShort
        ? Math.max(1, Math.min(safeRawDur, shortTargetPreset))
        : Math.max(3, safeRawDur);
      const durationSec = isShort ? shortTargetDuration : Math.max(3, safeRawDur);
      const publishedVideoUrl =
        isShort && finalVideoUrl
          ? applyCloudinaryTrimUrl(finalVideoUrl, shortTargetDuration)
          : finalVideoUrl;
      const isFullMovie = !isShort && categoryValue === 'Full Movie';
      const resolvedTitle =
        title.trim() ||
        initialVideo?.title ||
        (isShort ? 'New Vibe Reel 🔥' : 'New PlayVibe Video 🎬');

      const isExplicitPrivate = visibility === 'Private 🔒';
      const resolvedVisibility: VisibilityMode =
        !asDraft && !isExplicitPrivate ? 'public' : visibility;
      const nowMs = initialVideo?.timestamp || initialVideo?.uploadedAtMs || Date.now();

      const resultItem: VideoItem = {
        ...(initialVideo || {}),
        id,
        title: resolvedTitle,
        description:
          description.trim().slice(0, 5000) ||
          initialVideo?.description ||
          `${resolvedTitle} on PlayVibe.`,
        videoUrl: publishedVideoUrl,
        youtubeId,
        hasLocalBlob,
        thumbnailUrl: finalThumbUrl,
        hasLocalThumbBlob,
        durationSec,
        duration: durationSec,
        durationLabel: formatTimeSec(durationSec),
        type: isShort ? 'short' : 'long',
        mediaType:
          sourceTab === 'audioCover'
            ? 'audio'
            : sourceTab === 'gallery'
            ? 'video'
            : initialVideo?.mediaType || 'video',
        isShort,
        isFullMovie,
        mood: isShort ? mood : undefined,
        audioTitle:
          selectedSoundTitle ||
          initialVideo?.audioTitle ||
          (isShort ? `Original Sound — ${user?.name || 'Creator'}` : undefined),
        shortSoundTitle: isShort
          ? selectedSoundTitle ||
            initialVideo?.shortSoundTitle ||
            `Original Sound — ${user?.name || 'Creator'}`
          : undefined,
        shortSoundUrl: isShort ? finalShortSoundUrl : undefined,
        hasLocalSoundBlob,
        clipDurationSec: isShort ? shortTargetPreset : initialVideo?.clipDurationSec,
        trimStart: isShort ? 0 : initialVideo?.trimStart,
        trimEnd: isShort ? shortTargetDuration : initialVideo?.trimEnd,
        trimStartSec: isShort ? 0 : initialVideo?.trimStartSec,
        trimEndSec: isShort ? shortTargetDuration : initialVideo?.trimEndSec,
        category: categoryValue,
        language,
        audience,
        contentType,
        cloudinaryPublicId: resolvedPublicId,
        channelId: initialVideo?.channelId || user?.id || 'creator-local',
        channelName: initialVideo?.channelName || user?.name || 'Creator',
        channelHandle: initialVideo?.channelHandle || user?.handle || 'creator',
        channelAvatar: initialVideo?.channelAvatar || user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
        channelVerified: initialVideo?.channelVerified ?? Boolean(user?.verified),
        ownerId: initialVideo?.ownerId || user?.id,
        creatorUid: initialVideo?.creatorUid || user?.id,
        creatorName: initialVideo?.creatorName || user?.name || 'Creator',
        creatorHandle: initialVideo?.creatorHandle || user?.handle || 'creator',
        creatorAvatar: initialVideo?.creatorAvatar || user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
        uploaderName: initialVideo?.uploaderName || initialVideo?.creatorName || user?.name || 'Creator',
        uploaderPhoto:
          initialVideo?.uploaderPhoto || initialVideo?.creatorAvatar || user?.avatar || '',
        ownerEmail: initialVideo?.ownerEmail || user?.email,
        visibility: resolvedVisibility,
        status: asDraft ? 'draft' : 'published',
        scheduledAt: visibility === 'Schedule ⏰' ? scheduledAt : undefined,
        views: initialVideo?.views ?? (asDraft ? 0 : 1),
        likes: initialVideo?.likes ?? 0,
        dislikes: initialVideo?.dislikes ?? 0,
        fires: initialVideo?.fires ?? 0,
        uploadedAtMs: nowMs,
        timestamp: nowMs,
        publishedAt: asDraft
          ? 'Draft'
          : visibility === 'Schedule ⏰'
          ? formatScheduledDateTimeLabel(scheduledAt)
          : mode === 'edit' &&
            initialVideo?.publishedAt &&
            initialVideo.publishedAt !== 'Draft' &&
            !initialVideo.publishedAt.startsWith('Scheduled')
          ? initialVideo.publishedAt
          : 'Just now',
        hashtags: hashtags.length ? hashtags : ['#PlayVibe'],
        tags: tags.length ? tags : ['playvibe'],
        lyrics: lyricsInput.trim()
          ? parseLyricsText(lyricsInput, durationSec)
          : undefined,
        audioTracks: finalAudioTracks.length > 0 ? finalAudioTracks : undefined,
        videoPoll: builtVideoPoll,
        isAgeRestricted,
        isKidsSafe: audience === 'kids',
        isAIGenerated: contentType === 'ai',
        isUserUpload: true,
        isDraft: asDraft,
      };

      if (isPublicPublish) {
        setUploadStageLabel('Publishing to global feed...');
        const fbUid = await ensureFirebaseAuthForPublish();
        if (!fbUid) {
          throw new Error(
            'Could not connect to PlayVibe server. Please check your internet and try again.'
          );
        }
        const savedItem: VideoItem = {
          ...resultItem,
          ownerId: resultItem.ownerId || fbUid,
          creatorUid: resultItem.creatorUid || fbUid,
          hasLocalBlob: false,
          hasLocalThumbBlob: false,
        };
        const publishedToFirestore = await pushCloudVideoSDK(savedItem);
        if (!publishedToFirestore) {
          throw new Error('Could not save video to the public database. Please try again.');
        }
        resultItem.ownerId = savedItem.ownerId;
        resultItem.creatorUid = savedItem.creatorUid;
        resultItem.hasLocalBlob = false;
        resultItem.hasLocalThumbBlob = false;
        onToast?.('Published live for everyone ✓');
      }

      soundPreviewAudioRef.current?.pause();
      setSavingKind(null);
      setTurboProgress(null);
      setCloudProgress(null);
      setUploadStageLabel('');
      if (usedLocalFallback) {
        onToast?.(
          cloudFallbackReason
            ? `Saved privately · ${cloudFallbackReason}`
            : 'Saved & playing from your device vault'
        );
      }
      onComplete(resultItem, asDraft);
    } catch (err) {
      setSavingKind(null);
      setTurboProgress(null);
      setCloudProgress(null);
      setUploadStageLabel('');
      setError(
        err instanceof Error && err.message
          ? `Upload error: ${err.message}`
          : 'Upload failed. Please check your internet connection and try again.'
      );
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FFFFFF] dark:bg-[#090D16] text-[#0F0F0F] dark:text-white overflow-hidden">
      <audio
        ref={soundPreviewAudioRef}
        className="hidden"
        onEnded={() => setPreviewingSoundId(null)}
      />
      {/* Top Header Bar */}
      <header className="shrink-0 h-[54px] px-3 sm:px-4 bg-[#FFFFFF] dark:bg-[#090D16] border-b border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-2 max-w-2xl w-full mx-auto">
        <div className="flex items-center gap-2 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="h-9 px-3 rounded-full bg-[#F8FAFC] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 text-xs font-extrabold text-[#0F0F0F] dark:text-white inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel || tr.back}</span>
            </button>
          ) : (
            <BrandLogo size="header" />
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold truncate">
              {mode === 'edit'
                ? `${tr.edit} ${isShort ? 'Short / Reel' : 'Video'}`
                : `${tr.upload} · ${isShort ? 'Reel' : 'Video'}`}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#F8FAFC] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 text-[11px] font-bold text-[#0F0F0F] dark:text-cyan-300">
            {isShort ? '9:16 Reel' : '16:9 HD'}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center"
              aria-label="Close editor"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Editor Body */}
      <div className="flex-1 overflow-y-auto bg-[#F8FAFC] dark:bg-[#090D16]">
        <div className="max-w-2xl mx-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/50 px-3.5 py-3 space-y-2.5"
            >
              <p className="text-xs font-bold text-rose-700 dark:text-rose-200 leading-snug">
                {error}
              </p>
              {googleAuthError && (
                <p className="rounded-lg bg-rose-100/80 dark:bg-rose-950/60 border border-rose-300/70 dark:border-rose-500/40 px-2.5 py-1.5 text-[11px] font-mono text-rose-800 dark:text-rose-200 break-words">
                  {googleAuthError}
                </p>
              )}
              {(!auth.currentUser || Boolean(googleAuthError) || /sign in|google|auth/i.test(error)) && (
                <button
                  type="button"
                  disabled={googleSigningIn}
                  onClick={() => void handleDirectGoogleSignIn()}
                  className="w-full h-10 rounded-xl bg-white hover:bg-slate-50 text-[#1F1F1F] border border-slate-200 shadow-sm text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99] transition-transform"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>{googleSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
                </button>
              )}
            </div>
          )}

          {/* Video Source & Live Preview Card */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3">
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) {
                  setCustomThumbBlob(f);
                  setSelectedThumbUrl(URL.createObjectURL(f));
                }
              }}
            />

            {allowMediaSelection && (
              <>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setSourceTab('gallery')}
                    className={`h-10 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors px-1 ${
                      sourceTab === 'gallery'
                        ? 'bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-cyan-500/40 text-[#0F0F0F] dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Upload Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceTab('audioCover')}
                    className={`h-10 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors px-1 ${
                      sourceTab === 'audioCover'
                        ? 'bg-[#FFFFFF] dark:bg-[#151932] border border-cyan-500/50 text-[#0284C7] dark:text-[#00D2FF] shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Music2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">MP3 + Cover</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceTab('link')}
                    className={`h-10 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors px-1 ${
                      sourceTab === 'link'
                        ? 'bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-cyan-500/40 text-[#0F0F0F] dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">URL Link</span>
                  </button>
                </div>

                {sourceTab === 'gallery' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      ref={videoFileInputRef}
                      type="file"
                      accept="video/*,.mkv,.mov,.webm,.mp4"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleVideoFileSelected(f);
                      }}
                    />
                    <input
                      ref={cameraCaptureInputRef}
                      type="file"
                      accept="video/*"
                      capture={isShort ? 'user' : 'environment'}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleVideoFileSelected(f);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => videoFileInputRef.current?.click()}
                      className="h-11 px-3 rounded-xl border-2 border-dashed border-[#E5E7EB] dark:border-white/20 hover:border-[#00D2FF] bg-[#F8FAFC] dark:bg-[#0D1021] text-xs font-extrabold flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                      <span>{activeMediaUrl ? 'Change Video File' : 'Select Video File'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraCaptureInputRef.current?.click()}
                      className="h-11 px-3 rounded-xl border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] bg-[#FFFFFF] dark:bg-[#0D1021] text-xs font-extrabold flex items-center justify-center gap-2"
                    >
                      <Video className="w-4 h-4 text-rose-500" />
                      <span>Record Camera</span>
                    </button>
                  </div>
                ) : sourceTab === 'audioCover' ? (
                  <div className="space-y-3">
                    <input
                      ref={audioCoverInputRef}
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) handleAudioCoverFileSelected(f);
                      }}
                    />
                    <div className="rounded-xl bg-gradient-to-br from-cyan-500/10 via-indigo-500/10 to-purple-500/10 border border-cyan-500/25 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-lg pv-gradient-bg text-white flex items-center justify-center shrink-0">
                            <Music2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white truncate">
                              1-Click MP3 + Cover to Video Studio
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              Pairs your MP3 song with HD album cover &amp; 5-Band EQ
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-[#0284C7] dark:text-[#00D2FF] text-[10px] font-extrabold shrink-0">
                          Audio Ready
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => audioCoverInputRef.current?.click()}
                          className="h-11 px-3 rounded-xl border-2 border-dashed border-cyan-500/40 hover:border-[#00D2FF] bg-[#FFFFFF] dark:bg-[#0D1021] text-xs font-extrabold flex items-center justify-center gap-2"
                        >
                          <Music2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                          <span className="truncate">
                            {audioCoverFileName ? `MP3: ${audioCoverFileName}` : 'Select MP3 / Audio File'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => coverInputRef.current?.click()}
                          className="h-11 px-3 rounded-xl border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] bg-[#FFFFFF] dark:bg-[#0D1021] text-xs font-extrabold flex items-center justify-center gap-2"
                        >
                          <ImagePlus className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>{customThumbBlob ? 'Change Cover Image' : 'Select Cover Photo'}</span>
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 items-center pt-1">
                        <div
                          className={`relative rounded-xl overflow-hidden border border-[#E5E7EB] dark:border-white/15 bg-black shrink-0 ${
                            isShort ? 'w-24 aspect-[9/16]' : 'w-full sm:w-44 aspect-video'
                          }`}
                        >
                          <SmartImage
                            src={selectedThumbUrl}
                            alt="Music Cover Preview"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 flex flex-col justify-between p-2">
                            <span className="self-start px-2 py-0.5 rounded-full bg-black/70 text-[9px] font-extrabold text-[#00D2FF]">
                              🎧 MP3 + Cover
                            </span>
                            <span className="text-[10px] font-bold text-white truncate">
                              {title || audioCoverFileName || 'Your Track'}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 w-full space-y-2">
                          {activeMediaUrl ? (
                            <audio
                              src={activeMediaUrl}
                              controls
                              className="w-full h-9"
                            />
                          ) : (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Pick an MP3/WAV/M4A file from your phone or computer to preview it live with your cover art.
                            </p>
                          )}
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                            {OFFICIAL_HD_THUMBNAILS.slice(0, 4).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  setSelectedThumbUrl(t.url);
                                  setCustomThumbBlob(null);
                                }}
                                className={`w-14 aspect-video rounded-lg overflow-hidden border-2 shrink-0 ${
                                  selectedThumbUrl === t.url
                                    ? 'border-[#00D2FF]'
                                    : 'border-white/15 opacity-75'
                                }`}
                                title={t.label}
                              >
                                <img src={t.url} alt={t.label} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-extrabold mb-1.5">
                      Paste MP4 or YouTube URL
                    </label>
                    <input
                      type="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://.../video.mp4 or https://youtube.com/watch?v=..."
                      className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3 text-xs focus:outline-none focus:border-[#00D2FF]"
                    />
                  </div>
                )}
              </>
            )}

            {/* High-Speed Cloudinary + Vault Upload Progress */}
            {(selectedFileSizeBytes > 0 || detectedDurationSec > 0 || turboProgress || cloudProgress) && sourceTab !== 'link' && (
              <div className="rounded-xl bg-gradient-to-r from-cyan-500/10 via-violet-500/10 to-rose-500/10 border border-cyan-500/30 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                  <span className="flex items-center gap-1.5 text-[#0284C7] dark:text-[#00D2FF]">
                    <Zap className="w-3.5 h-3.5" />
                    <span>{uploadStageLabel || 'High-Speed Cloud Upload · Ready'}</span>
                  </span>
                  <span className="font-mono-tabular text-slate-700 dark:text-slate-200">
                    {selectedFileSizeBytes > 0 ? formatFileSize(selectedFileSizeBytes) : 'Ready'}
                    {detectedDurationSec > 0 ? ` · ${formatTimeSec(detectedDurationSec)}` : ''}
                  </span>
                </div>
                {(cloudProgress || turboProgress) && (
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-black/15 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full pv-gradient-bg transition-all duration-150"
                        style={{ width: `${Math.min(100, (cloudProgress || turboProgress)!.pct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-600 dark:text-slate-300">
                      <span>{(cloudProgress || turboProgress)!.pct}% uploaded</span>
                      <span>
                        {(cloudProgress || turboProgress)!.speedMBps > 0
                          ? `${(cloudProgress || turboProgress)!.speedMBps.toFixed(2)} MB/s`
                          : 'Uploading...'}
                        {cloudProgress && cloudProgress.etaSeconds > 0
                          ? ` · ${formatUploadEta(cloudProgress.etaSeconds)}`
                          : ''}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Video + Cover Side-by-Side Preview + Full-Width Timeline Seek Slider */}
            {activeMediaUrl && sourceTab === 'gallery' && (() => {
              const activeProg = cloudProgress || turboProgress;
              const pct = activeProg ? Math.min(100, Math.max(0, Math.round(activeProg.pct))) : 0;
              const loadedMB = ((activeProg?.loadedBytes || 0) / (1024 * 1024)).toFixed(1);
              const totalMB = (
                (activeProg?.totalBytes || selectedFileSizeBytes || 0) /
                (1024 * 1024)
              ).toFixed(1);
              const computedEtaSec = cloudProgress
                ? cloudProgress.etaSeconds
                : activeProg && activeProg.speedMBps > 0 && activeProg.totalBytes > activeProg.loadedBytes
                ? (activeProg.totalBytes - activeProg.loadedBytes) / (activeProg.speedMBps * 1024 * 1024)
                : 0;
              const maxDur = Math.max(0.1, previewDuration || detectedDurationSec || 1);
              const clampedCur = Math.min(previewCurrentTime, maxDur);
              const rawShortSec = Math.max(0, Math.round(previewDuration || detectedDurationSec || 0));
              const effectiveShortTarget =
                rawShortSec > 0 ? Math.max(1, Math.min(rawShortSec, shortTargetPreset)) : shortTargetPreset;
              const shortRangeLabel =
                shortAutoSnappedFrom && !shortPresetOverridden && rawShortSec > effectiveShortTarget
                  ? `Auto-adjusted from ${shortAutoSnappedFrom}s → ${effectiveShortTarget}s`
                  : rawShortSec > effectiveShortTarget
                  ? `Trimmed to ${formatTimeSec(0)} – ${formatTimeSec(effectiveShortTarget)} (from ${rawShortSec}s)`
                  : rawShortSec > 0
                  ? `Original length: ${rawShortSec}s (${formatTimeSec(0)} – ${formatTimeSec(effectiveShortTarget)})`
                  : `Target limit: ${effectiveShortTarget}s`;
              return (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-black border border-[#E5E7EB] dark:border-white/15 w-full">
                    <div
                      className={`relative mx-auto ${
                        isShort ? 'w-48 aspect-[9/16]' : 'w-full aspect-video'
                      }`}
                    >
                      <video
                        ref={previewVideoRef}
                        src={activeMediaUrl}
                        controls
                        playsInline
                        webkit-playsinline="true"
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration;
                          if (d && Number.isFinite(d)) {
                            const rounded = Math.max(1, Math.round(d));
                            setPreviewDuration(d);
                            setDetectedDurationSec((prev) => prev || rounded);
                            if (isShort && autoSnappedUrlRef.current !== activeMediaUrl) {
                              autoSnappedUrlRef.current = activeMediaUrl;
                              const snapped = computeSnappedShortTarget(d);
                              setShortTargetPreset(snapped.preset);
                              setShortPresetOverridden(false);
                              setShortAutoSnappedFrom(snapped.wasAdjusted ? rounded : null);
                            }
                          }
                        }}
                        onDurationChange={(e) => {
                          const d = e.currentTarget.duration;
                          if (d && Number.isFinite(d)) {
                            const rounded = Math.max(1, Math.round(d));
                            setPreviewDuration(d);
                            if (isShort && autoSnappedUrlRef.current !== activeMediaUrl) {
                              autoSnappedUrlRef.current = activeMediaUrl;
                              const snapped = computeSnappedShortTarget(d);
                              setShortTargetPreset(snapped.preset);
                              setShortPresetOverridden(false);
                              setShortAutoSnappedFrom(snapped.wasAdjusted ? rounded : null);
                            }
                          }
                        }}
                        onTimeUpdate={(e) => {
                          const cur = e.currentTarget.currentTime || 0;
                          if (
                            isShort &&
                            !e.currentTarget.paused &&
                            effectiveShortTarget > 0 &&
                            cur >= effectiveShortTarget - 0.08
                          ) {
                            e.currentTarget.currentTime = 0;
                            setPreviewCurrentTime(0);
                            return;
                          }
                          setPreviewCurrentTime(cur);
                        }}
                        onSeeked={(e) => {
                          setPreviewCurrentTime(e.currentTarget.currentTime || 0);
                        }}
                        className="w-full h-full object-contain bg-black"
                        style={{ filter: effectivePreviewFilter }}
                      />
                      {selectedEffect === 'Neon Glow' && (
                        <div className="pointer-events-none absolute inset-0 ring-4 ring-inset ring-[#00E5FF]/60 shadow-[inset_0_0_40px_rgba(0,229,255,0.35)]" />
                      )}
                      {selectedEffect === 'Sparkles ✨' && (
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(255,255,255,0.35)_0,transparent_12%),radial-gradient(circle_at_80%_20%,rgba(0,229,255,0.4)_0,transparent_14%),radial-gradient(circle_at_70%_75%,rgba(255,255,255,0.28)_0,transparent_11%)]" />
                      )}
                      {selectedEffect !== 'Normal' && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-bold text-[#00E5FF]">
                          {selectedEffect}
                        </span>
                      )}
                    </div>

                    {/* Real-Time Upload Progress Overlay Directly Over Video Card */}
                    {savingKind === 'publish' && (
                      <div className="absolute inset-0 z-20 bg-black/78 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-white">
                        <div className="w-full max-w-sm space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-cyan-300 truncate">
                              {uploadStageLabel || 'Uploading video...'}
                            </span>
                            <span className="text-lg font-black font-mono-tabular text-white shrink-0">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                            <div
                              className="h-full pv-gradient-bg transition-all duration-150"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-200">
                            <span>
                              {loadedMB} MB / {totalMB} MB
                            </span>
                            <span>
                              {computedEtaSec > 0
                                ? formatUploadEta(computedEtaSec)
                                : activeProg && activeProg.speedMBps > 0
                                ? `${activeProg.speedMBps.toFixed(1)} MB/s`
                                : pct >= 100
                                ? 'Finalizing...'
                                : 'Starting...'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Short / Reel Duration Auto-Snap & Manual Override Pill Selector */}
                  {isShort && (
                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-cyan-500/30 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1.5">
                          <span>Short Duration Limit</span>
                          <span className="font-mono-tabular text-[#0284C7] dark:text-[#00D2FF]">
                            0:00 – {formatTimeSec(effectiveShortTarget)}
                          </span>
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                          {shortRangeLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0" role="radiogroup" aria-label="Short duration limit">
                        {SHORT_DURATION_PRESETS.map((opt) => {
                          const active = shortTargetPreset === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => {
                                setShortTargetPreset(opt);
                                setShortPresetOverridden(true);
                                const vid = previewVideoRef.current;
                                if (vid && vid.currentTime > opt) {
                                  try {
                                    vid.currentTime = 0;
                                    setPreviewCurrentTime(0);
                                  } catch {
                                    // ignore
                                  }
                                }
                              }}
                              className={`h-8 px-3 rounded-full text-xs font-extrabold border transition-colors ${
                                active
                                  ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16] shadow-xs'
                                  : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300 hover:border-[#00D2FF]'
                              }`}
                            >
                              {opt}s
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Full-Width Video Timeline Seek Slider to Pick Exact Thumbnail Frame */}
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold text-[#0F0F0F] dark:text-white">
                        Thumbnail Frame Scrubber
                      </span>
                      <span className="font-mono-tabular font-bold text-[#0284C7] dark:text-[#00D2FF]">
                        {formatTimeSec(Math.floor(clampedCur))} / {formatTimeSec(Math.floor(maxDur))}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={maxDur}
                      step={0.1}
                      value={clampedCur}
                      aria-label="Seek video timeline to pick thumbnail frame"
                      onChange={(e) => {
                        const nextTime = Number(e.target.value);
                        setPreviewCurrentTime(nextTime);
                        const vid = previewVideoRef.current;
                        if (vid && Number.isFinite(nextTime)) {
                          try {
                            vid.pause();
                            vid.currentTime = nextTime;
                          } catch {
                            // ignore seek issues while loading
                          }
                        }
                      }}
                      className="w-full h-2 rounded-full accent-[#00D2FF] cursor-pointer"
                    />
                  </div>

                  {/* Cover Preview + Quick Capture */}
                  <div className="w-full space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold">Custom Cover / Thumbnail</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isShort ? '9:16 Reel Cover' : '16:9 Video Thumbnail'}
                        </p>
                      </div>
                      <div
                        className={`rounded-xl overflow-hidden border border-[#E5E7EB] dark:border-white/15 bg-slate-100 shrink-0 ${
                          isShort ? 'w-12 aspect-[9/16]' : 'w-20 aspect-video'
                        }`}
                      >
                        <SmartImage
                          src={selectedThumbUrl}
                          alt="Selected cover"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCaptureCurrentFrame}
                        className="h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] text-[11px] font-extrabold inline-flex items-center gap-1.5"
                      >
                        {frameCapturedFlash ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                        <span>{frameCapturedFlash ? 'Frame Captured ✓' : 'Use Current Frame'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] text-[11px] font-extrabold inline-flex items-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>Upload Cover Image</span>
                      </button>
                    </div>

                    {extractingFrames && (
                      <p className="text-[11px] text-[#0284C7] dark:text-[#00D2FF] font-semibold">
                        Extracting frames from video...
                      </p>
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
                            className={`relative shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                              isShort ? 'w-12 aspect-[9/16]' : 'w-20 aspect-video'
                            } ${
                              selectedThumbUrl === fr.dataUrl
                                ? 'border-[#00D2FF] ring-2 ring-[#00D2FF]/30'
                                : 'border-[#E5E7EB] dark:border-white/15 opacity-80'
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
                  </div>
                </div>
              );
            })()}

            {/* Cover picker even when editing link video or before selecting video */}
            {(!activeMediaUrl || sourceTab === 'link') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold">Custom Cover / Thumbnail</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pick an HD cover or upload from device
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-[11px] font-extrabold inline-flex items-center gap-1.5"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Upload Cover</span>
                  </button>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {OFFICIAL_HD_THUMBNAILS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedThumbUrl(t.url);
                        setCustomThumbBlob(null);
                      }}
                      className={`w-24 aspect-video rounded-xl overflow-hidden shrink-0 border-2 ${
                        selectedThumbUrl === t.url
                          ? 'border-[#00D2FF]'
                          : 'border-[#E5E7EB] dark:border-white/15 opacity-80'
                      }`}
                    >
                      <SmartImage src={t.url} alt={t.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Short Audio/Music Selector & Effects Preview (Shorts Review Screen) */}
          {isShort && (
            <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold">Audio &amp; Music Track</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {selectedSoundTitle || 'Original Sound'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {selectedSoundTitle && (
                      <button
                        type="button"
                        onClick={() => {
                          soundPreviewAudioRef.current?.pause();
                          setPreviewingSoundId(null);
                          setSelectedSoundTitle('');
                          setSelectedSoundUrl('');
                          setSelectedLocalSoundFile(null);
                        }}
                        className="h-8 px-2.5 rounded-full bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E5E7EB] dark:border-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSoundPickerOpen((prev) => !prev)}
                      className="h-8 px-3 rounded-full bg-[#0F0F0F] dark:bg-[#00D2FF] text-white dark:text-[#090D16] text-[11px] font-extrabold inline-flex items-center gap-1"
                    >
                      <Music2 className="w-3.5 h-3.5" />
                      <span>{soundPickerOpen ? 'Hide' : selectedSoundTitle ? 'Change Sound' : 'Add Sound'}</span>
                    </button>
                  </div>
                </div>

                {soundPickerOpen && (
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E5E7EB] dark:border-white/15 p-2.5 space-y-2">
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {TRENDING_SOUNDS.length === 0 ? (
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-center py-3 px-2">
                          No built-in tracks listed yet. Pick any MP3 or audio file from your device below.
                        </p>
                      ) : (
                        TRENDING_SOUNDS.map((snd) => {
                          const isSel = selectedSoundTitle === snd.title;
                          const isPlay = previewingSoundId === snd.id;
                          return (
                            <div
                              key={snd.id}
                              className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                                isSel
                                  ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 border-[#00D2FF]'
                                  : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleSoundPreview(snd.id, snd.url)}
                                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[#0284C7] dark:text-[#00D2FF] shrink-0"
                              >
                                {isPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold truncate">{snd.title}</p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {snd.creator} · {snd.durationLabel}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  soundPreviewAudioRef.current?.pause();
                                  setPreviewingSoundId(null);
                                  setSelectedSoundTitle(snd.title);
                                  setSelectedSoundUrl(snd.url);
                                  setSelectedLocalSoundFile(null);
                                  setSoundPickerOpen(false);
                                }}
                                className="px-2.5 py-1 rounded-full bg-[#0F0F0F] dark:bg-[#00D2FF] text-white dark:text-[#090D16] text-[10px] font-extrabold shrink-0"
                              >
                                {isSel ? 'Selected' : 'Use'}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <input
                      ref={phoneSoundInputRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) {
                          setSelectedLocalSoundFile(f);
                          setSelectedSoundTitle(f.name.replace(/\.[^/.]+$/, ''));
                          setSelectedSoundUrl(URL.createObjectURL(f));
                          setSoundPickerOpen(false);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => phoneSoundInputRef.current?.click()}
                      className="w-full h-9 rounded-xl border border-dashed border-[#CBD5E1] dark:border-white/20 bg-[#FFFFFF] dark:bg-[#111827] text-[11px] font-bold flex items-center justify-center gap-1.5"
                    >
                      <FolderHeart className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                      <span>Pick Audio / MP3 from Device</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-extrabold">Effects Preview ✨</p>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {EDITOR_SHORT_EFFECTS.map((eff) => {
                    const active = selectedEffect === eff;
                    return (
                      <button
                        key={eff}
                        type="button"
                        onClick={() => setSelectedEffect(eff)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 border transition-colors ${
                          active
                            ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                            : 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-200'
                        }`}
                      >
                        {eff}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 1-Click AI Title/Caption, Description & Tags Generator + Inputs */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3.5">
            <button
              type="button"
              onClick={handleOneClickAI}
              className="w-full h-11 rounded-xl pv-gradient-bg text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
            >
              {aiFlash ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isShort
                      ? 'AI Caption & Hashtags Generated ✓'
                      : 'AI Title, Description & Tags Generated ✓'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isShort
                      ? '1-Click AI Caption & Hashtags Generator'
                      : '1-Click AI Title, Description & Tags Generator'}
                  </span>
                </>
              )}
            </button>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold">{isShort ? 'Caption / Title' : 'Title'}</label>
                <button
                  type="button"
                  onClick={() => toggleVoice('title')}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                    listeningField === 'title'
                      ? 'bg-rose-50 border-rose-300 text-rose-600'
                      : 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#E5E7EB] dark:border-white/15 text-[#0284C7] dark:text-[#00D2FF]'
                  }`}
                >
                  {listeningField === 'title' ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                  <span>{listeningField === 'title' ? 'Stop' : 'Speak'}</span>
                </button>
              </div>
              <input
                type="text"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isShort ? 'Add an eye-catching Reel caption or title...' : 'Add your video title...'}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E5E7EB] dark:border-white/15 px-3.5 text-sm font-semibold text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold">Description</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleVoice('description')}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${
                      listeningField === 'description'
                        ? 'bg-rose-50 border-rose-300 text-rose-600'
                        : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15 text-[#0284C7] dark:text-[#00D2FF]'
                    }`}
                  >
                    {listeningField === 'description' ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    <span>{listeningField === 'description' ? 'Stop' : 'Speak'}</span>
                  </button>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {description.length}/5000
                  </span>
                </div>
              </div>
              <textarea
                rows={3}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell viewers about your video or Reel..."
                className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 p-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            {/* YouTube-Style Quick Category Selection Pills */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-extrabold">Category</label>
                <span className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF]">
                  {selectedCategoryLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {([
                  'Vlogs',
                  'News',
                  'Comedy',
                  'Full Movie',
                  'Kids & Animation',
                  'Music',
                  'Gaming',
                  'Tech',
                  'Education',
                  'Shorts',
                  'Live',
                  'Devotional',
                ] as const).map((catOpt) => {
                  const active = selectedCategoryLabel === catOpt;
                  return (
                    <button
                      key={catOpt}
                      type="button"
                      onClick={() => setSelectedCategoryLabel(catOpt)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        active
                          ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                          : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300 hover:border-[#00D2FF]'
                      }`}
                    >
                      {catOpt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold mb-1.5">{tr.language}</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3 text-xs font-bold text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* YouTube-Style Audience & Content Disclosure Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 p-3 space-y-2">
                <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">Audience</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setAudience('kids')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      audience === 'kids'
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                    }`}
                  >
                    Made for Kids
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudience('general')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      audience === 'general'
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                    }`}
                  >
                    Not Made for Kids
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 p-3 space-y-2">
                <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">Content Disclosure</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setContentType('ai')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      contentType === 'ai'
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                    }`}
                  >
                    AI Generated
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentType('real')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      contentType === 'real'
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#090D16]'
                        : 'bg-[#FFFFFF] dark:bg-[#151932] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                    }`}
                  >
                    Real / Original
                  </button>
                </div>
              </div>
            </div>

            {isShort && (
              <div>
                <label className="block text-xs font-extrabold mb-1.5">Vibe Mood</label>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(['DJ Beat 💃', 'Magic ✨', 'Comedy 😂', 'Romantic ❤️', 'Sad 💔'] as Exclude<VibeMood, 'All'>[]).map(
                    (m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMood(m)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
                          mood === m
                            ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] border-[#0F0F0F] dark:border-[#00D2FF] text-white dark:text-[#0F0F0F]'
                            : 'bg-[#F8FAFC] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-300'
                        }`}
                      >
                        {m}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold mb-1.5">Hashtags &amp; Tags</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="#PlayVibe, #Vibes, #Trending"
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3.5 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            {/* Vibe Lyrics & Music Prompt Lab (Built-in Studio Template Generator) */}
            <div className="rounded-xl bg-gradient-to-br from-fuchsia-500/10 via-violet-500/10 to-cyan-500/10 border border-fuchsia-400/30 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-fuchsia-500 shrink-0" />
                  <span className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                    Vibe Lyrics &amp; Music Prompt Lab
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {([
                    { id: 'Odia', label: 'Odia (ଓଡ଼ିଆ)' },
                    { id: 'Hindi', label: 'Hindi (हिन्दी)' },
                    { id: 'English', label: 'English' },
                  ] as const).map((langOpt) => (
                    <button
                      key={langOpt.id}
                      type="button"
                      onClick={() => setPromptLabLang(langOpt.id)}
                      className={`px-2 py-1 rounded-full text-[10px] font-extrabold border transition-colors ${
                        promptLabLang === langOpt.id
                          ? 'bg-fuchsia-600 border-fuchsia-500 text-white'
                          : 'bg-[#FFFFFF]/80 dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/15 text-[#4B5563] dark:text-slate-300'
                      }`}
                    >
                      {langOpt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={promptLabTheme}
                  onChange={(e) => setPromptLabTheme(e.target.value)}
                  placeholder="Theme / Mood (e.g., Monsoon Romance, Sambalpuri Beat, Lo-Fi)"
                  className="flex-1 h-9 rounded-xl bg-[#FFFFFF] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-fuchsia-400"
                />
                <button
                  type="button"
                  onClick={handleGenerateLyricsLab}
                  className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 shadow-sm active:scale-[0.98] transition-transform"
                >
                  {promptLabFlash ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Lyrics &amp; Credits Ready ✓</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Lyrics &amp; Credits</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Expandable Audio Languages Folder (🎙️ Studio-Mixed Audio per Language) */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setAudioFolderOpen((o) => !o)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-center shrink-0">
                  <Languages className="w-4 h-4 text-[#F97316]" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1.5 flex-wrap">
                    <span>Audio Languages Folder 🎙️</span>
                    {(Object.keys(studioAudioFiles).length > 0 ||
                      Object.keys(existingStudioTracks).length > 0) && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                        {
                          checkedAudioLangs.filter(
                            (l) => Boolean(studioAudioFiles[l]) || Boolean(existingStudioTracks[l])
                          ).length
                        }{' '}
                        track(s) ready
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Attach studio-mixed dubbed audio files (keeps original music &amp; beat timing)
                  </p>
                </div>
              </div>
              {audioFolderOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>

            {audioFolderOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-[#E5E7EB] dark:border-white/10 space-y-2.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tick any language below to attach a dedicated studio-mixed <code className="text-[10px]">.mp3 / .m4a / .wav</code> audio track stored offline-safe in PlayVibe Media Vault.
                </p>

                <div className="space-y-2">
                  {STUDIO_AUDIO_LANGUAGES.map((langEntry) => {
                    const isChecked = checkedAudioLangs.includes(langEntry.label);
                    const pickedFile = studioAudioFiles[langEntry.label];
                    const existingTrack = existingStudioTracks[langEntry.label];
                    const attachedName = pickedFile?.name || existingTrack?.fileName;
                    const hasAttached = Boolean(pickedFile || existingTrack?.hasLocalBlob || existingTrack?.audioUrl);

                    return (
                      <div
                        key={langEntry.slug}
                        className={`rounded-xl border p-2.5 transition-colors ${
                          isChecked
                            ? 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#F97316]/55'
                            : 'bg-[#FFFFFF] dark:bg-[#0D1021] border-[#E5E7EB] dark:border-white/10'
                        }`}
                      >
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                          <span className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setCheckedAudioLangs((prev) => {
                                  const list = Array.isArray(prev) ? prev : [];
                                  return checked
                                    ? Array.from(new Set([...list, langEntry.label]))
                                    : list.filter((item) => item !== langEntry.label);
                                });
                                if (!checked) {
                                  setStudioAudioFiles((prev) => {
                                    const next = { ...prev };
                                    delete next[langEntry.label];
                                    return next;
                                  });
                                  setExistingStudioTracks((prev) => {
                                    const next = { ...prev };
                                    delete next[langEntry.label];
                                    return next;
                                  });
                                }
                              }}
                              className="w-4 h-4 accent-[#F97316] rounded"
                            />
                            <span className="text-xs font-bold text-[#0F0F0F] dark:text-white">
                              {langEntry.label}
                            </span>
                          </span>
                          {hasAttached && (
                            <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                              🎙️ Studio Mixed ✓
                            </span>
                          )}
                        </label>

                        {isChecked && (
                          <div className="mt-2 pt-2 border-t border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                            <label className="h-8 px-3 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-[11px] font-extrabold text-orange-700 dark:text-orange-300 inline-flex items-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{hasAttached ? 'Replace Audio File' : 'Attach Studio Audio'}</span>
                              <input
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setStudioAudioFiles((prev) => ({ ...prev, [langEntry.label]: file }));
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                                {attachedName || 'No audio selected yet'}
                              </span>
                              {hasAttached && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStudioAudioFiles((prev) => {
                                      const next = { ...prev };
                                      delete next[langEntry.label];
                                      return next;
                                    });
                                    setExistingStudioTracks((prev) => {
                                      const next = { ...prev };
                                      delete next[langEntry.label];
                                      return next;
                                    });
                                  }}
                                  className="p-1 rounded-full text-rose-500 hover:bg-rose-500/10"
                                  aria-label={`Remove ${langEntry.label} audio track`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Optional Interactive Video Poll (📊) */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setPollOpen((o) => !o);
                if (!pollOpen) setPollEnabled(true);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
                  <BarChart2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1.5">
                    <span>Interactive Video Poll 📊</span>
                    {pollEnabled && pollQuestion.trim() && (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-[#0284C7] dark:text-[#00D2FF] text-[10px] font-extrabold">
                        Active
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Let viewers vote on a question directly below your video
                  </p>
                </div>
              </div>
              {pollOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>

            {pollOpen && (
              <div className="px-4 pb-4 pt-2 border-t border-[#E5E7EB] dark:border-white/10 space-y-2.5">
                <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                  <span>Include Interactive Poll on Watch Page</span>
                  <input
                    type="checkbox"
                    checked={pollEnabled}
                    onChange={(e) => setPollEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#00D2FF]"
                  />
                </label>

                {pollEnabled && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      maxLength={140}
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="Ask your viewers a question (e.g. Which scene was best?)..."
                      className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-xs focus:outline-none focus:border-[#00D2FF]"
                    />
                    {pollOptionsInput.map((optVal, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={60}
                          value={optVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPollOptionsInput((prev) => prev.map((p, i) => (i === idx ? val : p)));
                          }}
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-xs focus:outline-none focus:border-[#00D2FF]"
                        />
                        {pollOptionsInput.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPollOptionsInput((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-500/10"
                            aria-label="Remove poll option"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptionsInput.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setPollOptionsInput((prev) => [...(Array.isArray(prev) ? prev : []), ''])}
                        className="h-8 px-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1 hover:border-[#00D2FF]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Option</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Age Restriction Card */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3">
            <div>
              <button
                type="button"
                onClick={() => setAgeSectionOpen((o) => !o)}
                className="w-full py-1 flex items-center justify-between gap-2 text-left"
              >
                <span className="text-xs font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1.5">
                  <span>Age restriction</span>
                  {isAgeRestricted && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold">
                      18+
                    </span>
                  )}
                </span>
                {ageSectionOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {ageSectionOpen && (
                <div className="mt-2 space-y-2" role="radiogroup" aria-label="Age restriction">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isAgeRestricted}
                    onClick={() => setIsAgeRestricted(true)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                      isAgeRestricted
                        ? 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-500'
                        : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                        Yes, restrict my video to viewers over 18
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Shows a subtle 18+ badge &amp; hides in Restricted Mode
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isAgeRestricted
                          ? 'border-rose-600 dark:border-rose-400 bg-rose-600 dark:bg-rose-400'
                          : 'border-[#CBD5E1] dark:border-white/25'
                      }`}
                    >
                      {isAgeRestricted && <Check className="w-3 h-3 text-white dark:text-[#090D16]" />}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={!isAgeRestricted}
                    onClick={() => setIsAgeRestricted(false)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                      !isAgeRestricted
                        ? 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#0F0F0F] dark:border-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                        No, don&apos;t restrict my video to viewers over 18
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Suitable for general viewers (default)
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        !isAgeRestricted
                          ? 'border-[#0F0F0F] dark:border-[#00D2FF] bg-[#0F0F0F] dark:bg-[#00D2FF]'
                          : 'border-[#CBD5E1] dark:border-white/25'
                      }`}
                    >
                      {!isAgeRestricted && <Check className="w-3 h-3 text-white dark:text-[#090D16]" />}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Exact 3-Line Visibility Selector (+ Schedule for Long Videos) */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold">Visibility</h3>
            <div className="space-y-2" role="radiogroup" aria-label="Visibility">
              {VISIBILITY_LINES.map((opt) => {
                const selected = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setVisibility(opt.value)}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                      selected
                        ? 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#0F0F0F] dark:border-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#F8FAFC] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center shrink-0">
                        {opt.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                          {opt.value === 'Public 🌐'
                            ? tr.publicLabel
                            : opt.value === 'Unlisted 🔗'
                            ? tr.unlistedLabel
                            : opt.value === 'Private 🔒'
                            ? tr.privateLabel
                            : opt.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {opt.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected
                          ? 'border-[#0F0F0F] dark:border-[#00D2FF] bg-[#0F0F0F] dark:bg-[#00D2FF]'
                          : 'border-[#CBD5E1] dark:border-white/25'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 text-white dark:text-[#090D16]" />}
                    </span>
                  </button>
                );
              })}

              <div
                className={`rounded-xl border transition-all ${
                  visibility === 'Schedule ⏰'
                    ? 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#0F0F0F] dark:border-[#00D2FF]'
                    : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10'
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={visibility === 'Schedule ⏰'}
                  onClick={() => {
                    setVisibility('Schedule ⏰');
                    if (!scheduledAt) setScheduledAt(defaultScheduleDateTime());
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#F8FAFC] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center shrink-0">
                      <CalendarClock className="w-4 h-4 text-[#0F0F0F] dark:text-[#00D2FF]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                        {tr.scheduleLabel}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Pick a future Date &amp; Time to automatically publish later
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      visibility === 'Schedule ⏰'
                        ? 'border-[#0F0F0F] dark:border-[#00D2FF] bg-[#0F0F0F] dark:bg-[#00D2FF]'
                        : 'border-[#CBD5E1] dark:border-white/25'
                    }`}
                  >
                    {visibility === 'Schedule ⏰' && (
                      <Check className="w-3 h-3 text-white dark:text-[#090D16]" />
                    )}
                  </span>
                </button>

                {visibility === 'Schedule ⏰' && (() => {
                  const { date, time } = splitScheduleDateTime(scheduledAt);
                  const nowDt = new Date();
                  const pad = (n: number) => String(n).padStart(2, '0');
                  const todayDate = `${nowDt.getFullYear()}-${pad(nowDt.getMonth() + 1)}-${pad(nowDt.getDate())}`;
                  return (
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#E5E7EB] dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Publish Date
                          </label>
                          <input
                            type="date"
                            min={todayDate}
                            value={date}
                            onChange={(e) => {
                              const nextDate = e.target.value || todayDate;
                              setScheduledAt(`${nextDate}T${time}`);
                              setError('');
                            }}
                            className="w-full h-10 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/15 px-2.5 text-xs font-semibold text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Publish Time
                          </label>
                          <input
                            type="time"
                            value={time}
                            onChange={(e) => {
                              const nextTime = e.target.value || time;
                              setScheduledAt(`${date}T${nextTime}`);
                              setError('');
                            }}
                            className="w-full h-10 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/15 px-2.5 text-xs font-semibold text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF]">
                        {formatScheduledDateTimeLabel(scheduledAt)}
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Sticky Action Bar: Save Draft + Publish */}
      <div className="shrink-0 bg-[#FFFFFF] dark:bg-[#090D16] border-t border-[#E5E7EB] dark:border-white/10 px-4 py-3">
        <div className="max-w-2xl mx-auto grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={Boolean(savingKind)}
            onClick={() => void handleSaveOrPublish(true)}
            className="h-12 rounded-xl bg-[#F8FAFC] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 hover:border-[#0F0F0F] dark:hover:border-[#00D2FF] text-xs font-extrabold text-[#0F0F0F] dark:text-white flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>{savingKind === 'draft' ? 'Saving Draft...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(savingKind)}
            onClick={() => void handleSaveOrPublish(false)}
            className="h-12 rounded-xl pv-gradient-bg text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-50 whitespace-nowrap"
          >
            {mode === 'edit' ? (
              <>
                <Save className="w-4 h-4" />
                <span>
                  {savingKind === 'publish'
                    ? cloudProgress || turboProgress
                      ? `Saving ${(cloudProgress || turboProgress)!.pct}%...`
                      : 'Saving...'
                    : 'Save & Publish'}
                </span>
              </>
            ) : (
              <>
                <Rocket className="w-4 h-4" />
                <span>
                  {savingKind === 'publish'
                    ? cloudProgress || turboProgress
                      ? `Uploading ${(cloudProgress || turboProgress)!.pct}%...`
                      : 'Publishing...'
                    : 'Publish'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
