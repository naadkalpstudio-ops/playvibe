import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  EyeOff,
  Film,
  Flame,
  Globe,
  ImagePlus,
  Lock,
  Rocket,
  Save,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { DEFAULT_TR, SUPPORTED_LANGUAGES, TranslationMap } from '../data/i18n';
import { OFFICIAL_HD_THUMBNAILS } from '../data/seed';
import {
  CategoryType,
  CREATOR_CATEGORIES,
  UserSession,
  VibeMood,
  VideoItem,
  VisibilityMode,
} from '../types';
import {
  defaultScheduleDateTime,
  formatFileSize,
  formatScheduledDateTimeLabel,
  formatTimeSec,
  saveMediaBlob,
  saveMediaBlobWithProgress,
  splitScheduleDateTime,
} from '../utils/db';
import { BrandLogo, PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';
import { SmartImage } from './SmartImage';

export type CategoryChoice = {
  label: string;
  value: Exclude<CategoryType, 'All'>;
};

export type UploadFormatType = 'video' | 'short' | 'movie';

export const CREATOR_CATEGORY_CHOICES: CategoryChoice[] = CREATOR_CATEGORIES.map((c) => ({
  label: c,
  value: c,
}));

export interface CreatorEditorProps {
  mode: 'create' | 'edit';
  isShort: boolean;
  uploadType?: UploadFormatType;
  onUploadTypeChange?: (nextType: UploadFormatType) => void;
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

const UPLOAD_TYPE_OPTIONS: {
  id: UploadFormatType;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'video', label: 'Long Video', icon: <Video className="w-3.5 h-3.5" /> },
  { id: 'short', label: 'Short / Reel', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'movie', label: 'Full Movie', icon: <Film className="w-3.5 h-3.5" /> },
];

const QUICK_CATEGORIES: Exclude<CategoryType, 'All'>[] = [
  'Vlogs',
  'Full Movie',
  'Music',
  'Comedy',
  'Gaming',
  'Tech',
  'Education',
  'News',
  'Kids & Animation',
  'Shorts',
  'Devotional',
];

const VISIBILITY_OPTIONS: {
  value: VisibilityMode;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'Public 🌐',
    title: 'Public',
    subtitle: 'Visible to everyone at top of feed',
    icon: <Globe className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />,
  },
  {
    value: 'Unlisted 🔗',
    title: 'Unlisted',
    subtitle: 'Anyone with the video link can watch',
    icon: <EyeOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    value: 'Private 🔒',
    title: 'Private',
    subtitle: 'Only you can watch this video',
    icon: <Lock className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
  },
  {
    value: 'Schedule ⏰',
    title: 'Schedule',
    subtitle: 'Pick a future date and time to publish',
    icon: <CalendarClock className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
  },
];

export const CreatorEditor: React.FC<CreatorEditorProps> = ({
  mode,
  isShort: initialIsShort,
  uploadType: controlledUploadType,
  onUploadTypeChange,
  mediaUrl = '',
  recordedBlob = null,
  initialThumbUrl = '',
  initialVideo,
  user,
  soundTitle = '',
  allowMediaSelection = true,
  backLabel,
  tr = DEFAULT_TR,
  onBack,
  onClose,
  onComplete,
}) => {
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const createdObjectUrlsRef = useRef<string[]>([]);

  const derivedInitialType: UploadFormatType = controlledUploadType
    ? controlledUploadType
    : initialVideo?.isFullMovie || initialVideo?.category === 'Full Movie'
    ? 'movie'
    : initialVideo?.isShort || initialIsShort
    ? 'short'
    : 'video';

  const [internalUploadType, setInternalUploadType] =
    useState<UploadFormatType>(derivedInitialType);

  useEffect(() => {
    if (controlledUploadType) {
      setInternalUploadType(controlledUploadType);
    }
  }, [controlledUploadType]);

  const activeType = controlledUploadType ?? internalUploadType;
  const isShort = activeType === 'short';
  const isFullMovie = activeType === 'movie';

  const [localVideoFile, setLocalVideoFile] = useState<Blob | null>(recordedBlob);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [selectedFileSizeBytes, setSelectedFileSizeBytes] = useState<number>(
    recordedBlob ? recordedBlob.size : 0
  );
  const [activeMediaUrl, setActiveMediaUrl] = useState<string>(
    initialVideo?.videoUrl || mediaUrl || ''
  );
  const [detectedDurationSec, setDetectedDurationSec] = useState<number>(
    initialVideo?.durationSec || 0
  );

  const [title, setTitle] = useState<string>(initialVideo?.title || '');
  const [description, setDescription] = useState<string>(initialVideo?.description || '');
  const [category, setCategory] = useState<Exclude<CategoryType, 'All'>>(() => {
    const found = initialVideo?.category
      ? CREATOR_CATEGORIES.find((c) => c === initialVideo.category)
      : undefined;
    if (found) return found;
    if (derivedInitialType === 'movie') return 'Full Movie';
    if (derivedInitialType === 'short') return 'Shorts';
    return 'Vlogs';
  });
  const [language, setLanguage] = useState<string>(initialVideo?.language || 'English');

  const initialVis: VisibilityMode = (() => {
    const raw = String(initialVideo?.visibility || '').trim();
    if (raw === 'Schedule ⏰') return 'Schedule ⏰';
    if (raw === 'Private 🔒' || raw.toLowerCase() === 'private') return 'Private 🔒';
    if (raw === 'Unlisted 🔗' || raw.toLowerCase() === 'unlisted') return 'Unlisted 🔗';
    return 'Public 🌐';
  })();
  const [visibility, setVisibility] = useState<VisibilityMode>(initialVis);
  const [scheduledAt, setScheduledAt] = useState<string>(
    initialVideo?.scheduledAt || defaultScheduleDateTime()
  );

  const [selectedThumbUrl, setSelectedThumbUrl] = useState<string>(
    initialVideo?.thumbnailUrl || initialThumbUrl || OFFICIAL_HD_THUMBNAILS[0].url
  );
  const [customThumbBlob, setCustomThumbBlob] = useState<Blob | null>(null);
  const [frameCapturedFlash, setFrameCapturedFlash] = useState<boolean>(false);

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Keep category aligned cleanly when toggling Long Video / Short / Full Movie in create mode
  const handleSelectType = (nextType: UploadFormatType) => {
    setInternalUploadType(nextType);
    onUploadTypeChange?.(nextType);
    if (mode === 'create') {
      if (nextType === 'movie') setCategory('Full Movie');
      else if (nextType === 'short') setCategory('Shorts');
      else if (category === 'Shorts' || category === 'Full Movie') setCategory('Vlogs');
    }
  };

  // Keep preview URL safe without revoking URLs still handed off to the feed after close
  const registerTempUrl = (url: string) => {
    createdObjectUrlsRef.current.push(url);
  };

  const handleVideoFileSelected = (file: File) => {
    // Instant preview using URL.createObjectURL (zero base64 conversion)
    const objUrl = URL.createObjectURL(file);
    registerTempUrl(objUrl);
    setLocalVideoFile(file);
    setSelectedFileName(file.name);
    setSelectedFileSizeBytes(file.size);
    setActiveMediaUrl(objUrl);
    setError('');
    if (!title.trim()) {
      setTitle(
        file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 110)
      );
    }

    // Fast metadata probe for duration
    try {
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;
      probe.playsInline = true;
      probe.onloadedmetadata = () => {
        if (probe.duration && Number.isFinite(probe.duration)) {
          setDetectedDurationSec(Math.max(1, Math.round(probe.duration)));
        }
      };
      probe.src = objUrl;
    } catch {
      // ignore metadata probe errors
    }
  };

  const handleThumbnailFileSelected = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    registerTempUrl(objUrl);
    setCustomThumbBlob(file);
    setSelectedThumbUrl(objUrl);
  };

  const handleCaptureCurrentFrame = () => {
    const vid = previewVideoRef.current;
    if (!vid || !activeMediaUrl) {
      setError('Pick a video first to capture a thumbnail frame.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth || (isShort ? 540 : 960);
      canvas.height = vid.videoHeight || (isShort ? 960 : 540);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const objUrl = URL.createObjectURL(blob);
          registerTempUrl(objUrl);
          setCustomThumbBlob(blob);
          setSelectedThumbUrl(objUrl);
          setFrameCapturedFlash(true);
          window.setTimeout(() => setFrameCapturedFlash(false), 1500);
        },
        'image/jpeg',
        0.84
      );
    } catch {
      setError('Could not capture a frame from this video format.');
    }
  };

  const categoryChoices = useMemo(() => {
    return Array.from(new Set<Exclude<CategoryType, 'All'>>([...QUICK_CATEGORIES, category]));
  }, [category]);

  const animateProgressTo = (target: number) => {
    setUploadPct((prev) => (target > prev ? target : prev));
  };

  const handlePublish = async () => {
    if (isUploading) return;
    setError('');

    if (mode === 'create' && !activeMediaUrl) {
      setError('Please select a video file before uploading.');
      return;
    }

    if (visibility === 'Schedule ⏰') {
      const schedMs = Date.parse(scheduledAt);
      if (!scheduledAt || Number.isNaN(schedMs) || schedMs <= Date.now()) {
        setError('Please choose a future date and time to schedule this video.');
        return;
      }
    }

    setIsUploading(true);
    setUploadPct(6);
    setUploadStage('Preparing upload...');

    const id =
      mode === 'edit' && initialVideo
        ? initialVideo.id
        : `${isShort ? 'vibe' : 'vid'}-user-${Date.now()}`;

    try {
      let finalVideoUrl = activeMediaUrl || initialVideo?.videoUrl || '';
      let hasLocalBlob = Boolean(initialVideo?.hasLocalBlob);

      // Save video Blob locally to IndexedDB with smooth 0% -> 85% progress
      if (localVideoFile) {
        setUploadStage('Saving video...');
        animateProgressTo(15);
        await saveMediaBlobWithProgress(`video_${id}`, localVideoFile, (p) => {
          const mapped = Math.min(84, Math.max(15, Math.round(15 + (p.pct / 100) * 69)));
          animateProgressTo(mapped);
        }).catch(() => {
          // Proceed with live object URL even if browser quota limits IndexedDB
        });
        hasLocalBlob = true;
      } else {
        animateProgressTo(65);
      }

      // Save custom thumbnail Blob to IndexedDB (never slow base64)
      let hasLocalThumbBlob = Boolean(initialVideo?.hasLocalThumbBlob);
      const finalThumbUrl =
        selectedThumbUrl || initialVideo?.thumbnailUrl || OFFICIAL_HD_THUMBNAILS[0].url;
      if (customThumbBlob) {
        setUploadStage('Saving thumbnail...');
        animateProgressTo(90);
        await saveMediaBlob(`thumb_${id}`, customThumbBlob).catch(() => {});
        hasLocalThumbBlob = true;
      } else {
        animateProgressTo(92);
      }

      const rawDur =
        previewVideoRef.current?.duration && Number.isFinite(previewVideoRef.current.duration)
          ? Math.round(previewVideoRef.current.duration)
          : detectedDurationSec > 0
          ? detectedDurationSec
          : initialVideo?.durationSec || (isShort ? 30 : 60);
      const durationSec = Math.max(1, rawDur);

      const resolvedTitle =
        title.trim() ||
        initialVideo?.title ||
        (isShort ? 'New Vibe Short' : isFullMovie ? 'New Full Movie' : 'New PlayVibe Video');

      const nowMs = mode === 'edit' ? initialVideo?.timestamp || Date.now() : Date.now();
      const effectiveCategory: Exclude<CategoryType, 'All'> = isFullMovie
        ? 'Full Movie'
        : category;

      const resultItem: VideoItem = {
        ...(initialVideo || {}),
        id,
        title: resolvedTitle,
        description:
          description.trim().slice(0, 5000) ||
          initialVideo?.description ||
          `${resolvedTitle} on PlayVibe.`,
        videoUrl: finalVideoUrl,
        hasLocalBlob,
        thumbnailUrl: finalThumbUrl,
        hasLocalThumbBlob,
        durationSec,
        duration: durationSec,
        durationLabel: formatTimeSec(durationSec),
        type: isShort ? 'short' : 'long',
        mediaType: 'video',
        isShort,
        isFullMovie,
        audioTitle: soundTitle || initialVideo?.audioTitle,
        shortSoundTitle: isShort ? soundTitle || initialVideo?.shortSoundTitle : undefined,
        category: effectiveCategory,
        language,
        channelId: initialVideo?.channelId || user?.id || 'creator-local',
        channelName: initialVideo?.channelName || user?.name || 'Creator',
        channelHandle: initialVideo?.channelHandle || user?.handle || 'creator',
        channelAvatar:
          initialVideo?.channelAvatar || user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
        channelVerified: initialVideo?.channelVerified ?? Boolean(user?.verified),
        ownerId: initialVideo?.ownerId || user?.id,
        creatorUid: initialVideo?.creatorUid || user?.id,
        creatorName: initialVideo?.creatorName || user?.name || 'Creator',
        creatorHandle: initialVideo?.creatorHandle || user?.handle || 'creator',
        creatorAvatar:
          initialVideo?.creatorAvatar || user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
        uploaderName:
          initialVideo?.uploaderName || initialVideo?.creatorName || user?.name || 'Creator',
        uploaderPhoto:
          initialVideo?.uploaderPhoto || initialVideo?.creatorAvatar || user?.avatar || '',
        ownerEmail: initialVideo?.ownerEmail || user?.email,
        visibility,
        status: 'published',
        scheduledAt: visibility === 'Schedule ⏰' ? scheduledAt : undefined,
        views: initialVideo?.views ?? 1,
        likes: initialVideo?.likes ?? 0,
        dislikes: initialVideo?.dislikes ?? 0,
        fires: initialVideo?.fires ?? 0,
        uploadedAtMs: nowMs,
        timestamp: nowMs,
        publishedAt:
          visibility === 'Schedule ⏰'
            ? formatScheduledDateTimeLabel(scheduledAt)
            : mode === 'edit' && initialVideo?.publishedAt
            ? initialVideo.publishedAt
            : 'Just now',
        hashtags: initialVideo?.hashtags?.length ? initialVideo.hashtags : ['#PlayVibe'],
        tags: initialVideo?.tags?.length ? initialVideo.tags : ['playvibe'],
        isAIGenerated: Boolean(initialVideo?.isAIGenerated),
        isUserUpload: true,
        isDraft: false,
      };

      setUploadStage('Finalizing...');
      animateProgressTo(100);

      // Brief tick so the user cleanly sees 100% completion before closing
      await new Promise((resolve) => window.setTimeout(resolve, 180));

      setIsUploading(false);
      onComplete(resultItem, false);
    } catch (err) {
      setIsUploading(false);
      setUploadPct(0);
      setUploadStage('');
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save video. Please try again.'
      );
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FFFFFF] dark:bg-[#090D16] text-[#0F0F0F] dark:text-white overflow-hidden">
      {/* Header */}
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
          <h2 className="text-sm font-extrabold truncate">
            {mode === 'edit' ? `Edit ${isShort ? 'Short' : 'Video'}` : 'Upload Video'}
          </h2>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
            aria-label="Close upload"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </header>

      {/* Unified Format Toggle: Long Video | Short / Reel | Full Movie */}
      {mode === 'create' && (
        <div className="shrink-0 border-b border-[#E5E7EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#0B0C10]">
          <div className="max-w-2xl mx-auto px-4 py-2.5">
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/10"
              role="tablist"
              aria-label="Upload format"
            >
              {UPLOAD_TYPE_OPTIONS.map((opt) => {
                const active = activeType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectType(opt.id)}
                    className={`h-9 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] text-white dark:text-[#090D16] shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#0F0F0F] dark:hover:text-white'
                    }`}
                  >
                    {opt.icon}
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Form */}
      <div className="flex-1 overflow-y-auto bg-[#F8FAFC] dark:bg-[#090D16]">
        <div className="max-w-2xl mx-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 px-3.5 py-2.5"
            >
              <p className="text-xs font-bold text-rose-700 dark:text-rose-200">{error}</p>
            </div>
          )}

          {/* 1. Video File Picker & Instant Preview */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-extrabold">Video File</label>
              {selectedFileSizeBytes > 0 && (
                <span className="text-[11px] font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                  {formatFileSize(selectedFileSizeBytes)}
                  {detectedDurationSec > 0 ? ` · ${formatTimeSec(detectedDurationSec)}` : ''}
                </span>
              )}
            </div>

            {allowMediaSelection && (
              <>
                <input
                  ref={videoFileInputRef}
                  type="file"
                  accept="video/*"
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
                  className="w-full min-h-[56px] px-4 rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-white/20 hover:border-[#00D2FF] bg-[#F8FAFC] dark:bg-[#0D1021] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                  <span className="truncate">
                    {selectedFileName || (activeMediaUrl ? 'Change Video File' : 'Select Video from Gallery / Device')}
                  </span>
                </button>
              </>
            )}

            {activeMediaUrl && (
              <div className="relative rounded-xl overflow-hidden bg-black border border-[#E5E7EB] dark:border-white/15">
                <div className={`relative mx-auto ${isShort ? 'w-48 aspect-[9/16]' : 'w-full aspect-video'}`}>
                  <video
                    ref={previewVideoRef}
                    src={activeMediaUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain bg-black"
                  />
                </div>

                {isUploading && (
                  <div className="absolute inset-0 z-10 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-white">
                    <div className="w-full max-w-xs space-y-2">
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span className="text-cyan-300">{uploadStage || 'Uploading...'}</span>
                        <span className="font-mono-tabular">{uploadPct}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full pv-gradient-bg transition-all duration-150"
                          style={{ width: `${uploadPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isUploading && !activeMediaUrl && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-[#0284C7] dark:text-[#00D2FF]">{uploadStage || 'Uploading...'}</span>
                  <span className="font-mono-tabular">{uploadPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full pv-gradient-bg transition-all duration-150"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 2. Title & Description */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3.5">
            <div>
              <label htmlFor="pv-upload-title" className="block text-xs font-extrabold mb-1.5">
                Title
              </label>
              <input
                id="pv-upload-title"
                type="text"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isShort
                    ? 'Add a title for your Short / Reel...'
                    : isFullMovie
                    ? 'Add your full movie title...'
                    : 'Add a title that describes your video...'
                }
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3.5 text-sm font-semibold text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="pv-upload-desc" className="text-xs font-extrabold">
                  Description
                </label>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {description.length}/5000
                </span>
              </div>
              <textarea
                id="pv-upload-desc"
                rows={3}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell viewers about your video..."
                className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 p-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>
          </section>

          {/* 3. Category & Language */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="pv-upload-category" className="block text-xs font-extrabold mb-1.5">
                Category
              </label>
              <select
                id="pv-upload-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<CategoryType, 'All'>)}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 px-3 text-xs font-bold text-[#0F0F0F] dark:text-white focus:outline-none focus:border-[#00D2FF]"
              >
                {categoryChoices.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pv-upload-language" className="block text-xs font-extrabold mb-1.5">
                {tr.language || 'Language'}
              </label>
              <select
                id="pv-upload-language"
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
          </section>

          {/* 4. Thumbnail */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3">
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) handleThumbnailFileSelected(f);
              }}
            />

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold">Thumbnail</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isShort ? '9:16 vertical cover' : '16:9 video thumbnail'}
                </p>
              </div>
              <div
                className={`rounded-lg overflow-hidden border border-[#E5E7EB] dark:border-white/15 bg-slate-100 shrink-0 ${
                  isShort ? 'w-12 aspect-[9/16]' : 'w-24 aspect-video'
                }`}
              >
                <SmartImage
                  src={selectedThumbUrl}
                  alt="Selected thumbnail"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 hover:border-[#00D2FF] text-[11px] font-extrabold inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                <span>Upload Thumbnail</span>
              </button>

              {activeMediaUrl && (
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
                  <span>{frameCapturedFlash ? 'Captured ✓' : 'Use Current Frame'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {OFFICIAL_HD_THUMBNAILS.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedThumbUrl(t.url);
                    setCustomThumbBlob(null);
                  }}
                  className={`w-20 aspect-video rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
                    selectedThumbUrl === t.url
                      ? 'border-[#00D2FF]'
                      : 'border-[#E5E7EB] dark:border-white/15 opacity-75'
                  }`}
                >
                  <SmartImage src={t.url} alt={t.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </section>

          {/* 5. Visibility: Public, Unlisted, Private, Schedule */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold">Visibility</h3>
            <div className="space-y-2" role="radiogroup" aria-label="Visibility">
              {VISIBILITY_OPTIONS.map((opt) => {
                const selected = visibility === opt.value;
                return (
                  <div
                    key={opt.value}
                    className={`rounded-xl border transition-all ${
                      selected
                        ? 'bg-[#F8FAFC] dark:bg-[#090D16] border-[#0F0F0F] dark:border-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setVisibility(opt.value);
                        if (opt.value === 'Schedule ⏰' && !scheduledAt) {
                          setScheduledAt(defaultScheduleDateTime());
                        }
                      }}
                      className="w-full min-h-[52px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-[#F8FAFC] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center shrink-0">
                          {opt.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                            {opt.title}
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

                    {opt.value === 'Schedule ⏰' && selected && (() => {
                      const { date, time } = splitScheduleDateTime(scheduledAt);
                      const nowDt = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      const todayDate = `${nowDt.getFullYear()}-${pad(nowDt.getMonth() + 1)}-${pad(nowDt.getDate())}`;
                      return (
                        <div className="px-3.5 pb-3 pt-2 border-t border-[#E5E7EB] dark:border-white/10 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                Date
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
                                Time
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
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Publish Bar with Progress */}
      <div className="shrink-0 bg-[#FFFFFF] dark:bg-[#090D16] border-t border-[#E5E7EB] dark:border-white/10 px-4 py-3">
        <div className="max-w-2xl mx-auto space-y-2">
          {isUploading && (
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full pv-gradient-bg transition-all duration-150"
                style={{ width: `${uploadPct}%` }}
              />
            </div>
          )}
          <button
            type="button"
            disabled={isUploading}
            onClick={() => void handlePublish()}
            className="w-full h-12 rounded-xl pv-gradient-bg text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-70"
          >
            {mode === 'edit' ? (
              <>
                <Save className="w-4 h-4" />
                <span>{isUploading ? `Saving ${uploadPct}%...` : 'Save Changes'}</span>
              </>
            ) : (
              <>
                <Rocket className="w-4 h-4" />
                <span>
                  {isUploading ? `Uploading ${uploadPct}%...` : 'Upload Video'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
