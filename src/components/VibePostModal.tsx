import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  BarChart2,
  Camera,
  ExternalLink,
  Globe,
  ImagePlus,
  Link2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { OFFICIAL_HD_THUMBNAILS } from '../data/seed';
import { CategoryType, UserSession, VibePollOption, VibePostItem } from '../types';
import { uploadFileToCloudinary } from '../utils/cloudinary';
import { uploadMediaBlobToCloudStorage } from '../utils/firebase';
import { saveMediaBlob } from '../utils/db';
import { PLAYVIBE_COMPANY_LOGO_SVG } from './BrandLogo';
import { SmartImage } from './SmartImage';

interface VibePostModalProps {
  open: boolean;
  user: UserSession | null;
  embedded?: boolean;
  onClose: () => void;
  onPublishPost: (post: VibePostItem) => void;
}

function normalizeLinkUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const VibePostModal: React.FC<VibePostModalProps> = ({
  open,
  user,
  embedded = false,
  onClose,
  onPublishPost,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<'Public 🌐' | 'Vibers Only 🔒'>('Public 🌐');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [showPollBox, setShowPollBox] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [audience, setAudience] = useState<'kids' | 'general'>('general');
  const [contentType, setContentType] = useState<'ai' | 'real'>('real');
  const [category, setCategory] = useState<Exclude<CategoryType, 'All'>>('Vlogs');

  useEffect(() => {
    if (open) {
      setText('');
      setVisibility('Public 🌐');
      setPhotoFile(null);
      setPhotoPreviewUrl('');
      setShowLinkBox(false);
      setLinkUrl('');
      setLinkTitle('');
      setShowPollBox(false);
      setPollOptions(['', '']);
      setError('');
      setPublishing(false);
      setUploadPct(null);
      setAudience('general');
      setContentType('real');
      setCategory('Vlogs');
    }
  }, [open]);

  if (!open) return null;

  const normalizedPreviewUrl = normalizeLinkUrl(linkUrl);
  const hasValidPreviewUrl = /^https?:\/\/\S+/i.test(normalizedPreviewUrl);
  const validPollEntries = showPollBox
    ? pollOptions.map((o) => o.trim()).filter(Boolean)
    : [];
  const hasAnyContent =
    Boolean(text.trim()) ||
    Boolean(photoPreviewUrl) ||
    Boolean(linkUrl.trim()) ||
    validPollEntries.length >= 2;

  const handlePhotoSelect = (file: File) => {
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setError('');
  };

  const handleStripPhotoSelect = (url: string) => {
    setPhotoFile(null);
    setPhotoPreviewUrl(url);
    setError('');
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreviewUrl('');
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  };

  const handlePublish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    const cleanText = text.trim();
    const cleanLink = normalizeLinkUrl(linkUrl);

    if (!cleanText && !photoPreviewUrl && !cleanLink && validPollEntries.length < 2) {
      setError("Write what's on your mind, add a photo, create a poll, or attach a link before publishing.");
      return;
    }

    if (cleanLink && !/^https?:\/\/\S+/i.test(cleanLink)) {
      setError('Please enter a valid link starting with https:// or http://');
      return;
    }

    setPublishing(true);
    setUploadPct(null);
    const id = `vpost-${Date.now()}`;
    let hasLocalImageBlob = false;
    let finalImageUrl = photoPreviewUrl || undefined;

    if (photoFile) {
      try {
        const res = await uploadFileToCloudinary(photoFile, {
          fileName: photoFile.name || `${id}.jpg`,
          onProgress: (p) => setUploadPct(p.pct),
        });
        finalImageUrl = res.secureUrl;
        hasLocalImageBlob = false;
      } catch {
        const fbPhotoUrl = await uploadMediaBlobToCloudStorage(
          `posts/${id}/${photoFile.name || `${id}.jpg`}`,
          photoFile
        ).catch(() => null);
        if (fbPhotoUrl) {
          finalImageUrl = fbPhotoUrl;
          hasLocalImageBlob = false;
        } else {
          await saveMediaBlob(`vibepost_${id}`, photoFile).catch(() => {});
          hasLocalImageBlob = true;
        }
      }
    }

    const formattedPoll: VibePollOption[] | undefined =
      validPollEntries.length >= 2
        ? validPollEntries.map((opt, idx) => ({
            id: `poll-${id}-${idx}`,
            text: opt,
            votes: 0,
          }))
        : undefined;

    const displayName = user?.name || 'Sharat Kumar';

    const newPost: VibePostItem = {
      id,
      channelId: user?.id || 'ch-playvibe-studio',
      channelName: displayName,
      channelHandle: user?.handle || 'sharatkumar',
      channelAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
      channelVerified: Boolean(user?.verified),
      creatorUid: user?.id,
      creatorName: displayName,
      creatorHandle: user?.handle || 'sharatkumar',
      creatorAvatar: user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG,
      ownerEmail: user?.email,
      visibility: visibility === 'Vibers Only 🔒' ? 'Vibers Only 🔒' : 'public',
      status: 'published',
      category,
      audience,
      contentType,
      text: cleanText,
      imageUrl: finalImageUrl,
      hasLocalImageBlob,
      linkUrl: cleanLink || undefined,
      linkTitle: linkTitle.trim() || (cleanLink ? safeHostname(cleanLink) : undefined),
      pollOptions: formattedPoll,
      vibesCount: 0,
      cheersCount: 0,
      replies: [],
      createdAt: 'Just now',
      timestampMs: Date.now(),
    };

    setPublishing(false);
    setUploadPct(null);
    onPublishPost(newPost);
    onClose();
  };

  const displayName = user?.name || 'Sharat Kumar';

  return (
    <div
      className={
        embedded
          ? 'flex-1 flex flex-col bg-[#FFFFFF] text-[#0F172A] overflow-hidden'
          : 'fixed inset-0 z-[90] flex flex-col bg-[#FFFFFF] text-[#0F172A] overflow-hidden'
      }
    >
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handlePhotoSelect(f);
        }}
      />

      {/* Top Bar: Close (✕), Share Vibe Post header, top-right Publish button */}
      <header className="h-14 px-4 bg-[#FFFFFF] border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-[#0F172A] shrink-0"
            aria-label="Close Share Vibe Post"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-extrabold text-[#0F172A] truncate">Share Vibe Post</h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#090D16] text-[#00E5FF] text-[10px] font-extrabold">
              <Sparkles className="w-3 h-3" />
              <span>PlayVibe</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={publishing || !hasAnyContent}
          onClick={() => void handlePublish()}
          className={`h-9 px-4 rounded-full text-xs font-extrabold transition-colors shrink-0 ${
            hasAnyContent
              ? 'bg-[#090D16] border border-[#00E5FF] text-[#00E5FF] hover:bg-[#111827] shadow-sm'
              : 'bg-slate-100 border border-[#E2E8F0] text-[#64748B]'
          } disabled:opacity-60`}
        >
          {publishing ? (uploadPct !== null ? `Uploading ${uploadPct}%...` : 'Publishing...') : 'Publish'}
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto bg-[#FFFFFF]">
        <div className="max-w-xl mx-auto p-4 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Channel Avatar & Name (Sharat Kumar) + Public 🌐 Pill */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SmartImage
                src={user?.avatar || PLAYVIBE_COMPANY_LOGO_SVG}
                alt={displayName}
                className="w-11 h-11 rounded-full object-cover ring-2 ring-[#00E5FF] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0F172A] flex items-center gap-1 truncate">
                  <span className="truncate">{displayName}</span>
                  {user?.verified && <BadgeCheck className="w-4 h-4 text-[#0284C7] shrink-0" />}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setVisibility((v) => (v === 'Public 🌐' ? 'Vibers Only 🔒' : 'Public 🌐'))
                  }
                  className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#00E5FF] text-[11px] font-bold text-[#0F172A]"
                >
                  {visibility === 'Public 🌐' ? (
                    <Globe className="w-3 h-3 text-[#0284C7]" />
                  ) : (
                    <Lock className="w-3 h-3 text-amber-600" />
                  )}
                  <span>{visibility}</span>
                </button>
              </div>
            </div>
          </div>

          {/* "What's on your mind?" text box */}
          <textarea
            rows={5}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's on your mind?"
            className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#00E5FF] resize-none"
          />

          {/* YouTube-Style Audience, Content Disclosure & Category Pills */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-[#475569] mr-1">Audience:</span>
              <button
                type="button"
                onClick={() => setAudience('kids')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  audience === 'kids'
                    ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                }`}
              >
                Made for Kids
              </button>
              <button
                type="button"
                onClick={() => setAudience('general')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  audience === 'general'
                    ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                }`}
              >
                Not Made for Kids
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-[#475569] mr-1">Content:</span>
              <button
                type="button"
                onClick={() => setContentType('ai')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  contentType === 'ai'
                    ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                }`}
              >
                AI Generated
              </button>
              <button
                type="button"
                onClick={() => setContentType('real')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  contentType === 'real'
                    ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                }`}
              >
                Real / Original
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              {(
                [
                  'Vlogs',
                  'Odia Songs',
                  'Comedy',
                  'Full Movie',
                  'Kids & Animation',
                  'Music',
                  'Gaming',
                  'Tech',
                  'Education',
                ] as const
              ).map((catOpt) => (
                <button
                  key={catOpt}
                  type="button"
                  onClick={() => setCategory(catOpt)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                    category === catOpt
                      ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                      : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {catOpt}
                </button>
              ))}
            </div>
          </div>

          {/* Selected Photo Preview */}
          {photoPreviewUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] bg-slate-100">
              <img
                src={photoPreviewUrl}
                alt="Vibe Post photo preview"
                className="w-full max-h-72 object-cover"
              />
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#090D16]/85 border border-[#00E5FF]/60 text-white flex items-center justify-center"
                aria-label="Remove attached photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Optional Poll Builder (📊) */}
          {showPollBox && (
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-[#0284C7]" />
                  <span>Poll Options 📊</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPollBox(false);
                    setPollOptions(['', '']);
                  }}
                  className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={opt}
                  maxLength={60}
                  onChange={(e) => {
                    const next = [...(Array.isArray(pollOptions) ? pollOptions : [])];
                    next[idx] = e.target.value;
                    setPollOptions(next);
                  }}
                  placeholder={`Option ${idx + 1}`}
                  className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs font-semibold text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#00E5FF]"
                />
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...(Array.isArray(prev) ? prev : []), ''])}
                  className="h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00E5FF] text-xs font-bold text-[#0284C7] inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Option</span>
                </button>
              )}
            </div>
          )}

          {/* Optional Attach Link Box (🔗) */}
          {(showLinkBox || Boolean(linkUrl.trim())) && (
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-[#0284C7]" />
                  <span>Attach Link 🔗</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowLinkBox(false);
                    setLinkUrl('');
                    setLinkTitle('');
                  }}
                  className="text-xs font-bold text-[#64748B] hover:text-[#0F172A]"
                >
                  Close
                </button>
              </div>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#00E5FF]"
              />
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                maxLength={80}
                placeholder="Optional Link Title (e.g., Watch Full Release)"
                className="w-full h-10 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#00E5FF]"
              />
              {hasValidPreviewUrl && (
                <div className="rounded-xl bg-[#090D16] border border-[#00E5FF]/60 p-3 flex items-center justify-between gap-3 text-white">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
                      PlayVibe Link Card 🔗
                    </p>
                    <p className="text-xs font-extrabold text-white truncate mt-0.5">
                      {linkTitle.trim() || safeHostname(normalizedPreviewUrl)}
                    </p>
                    <p className="text-[11px] text-slate-300 truncate">{normalizedPreviewUrl}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#00E5FF] shrink-0" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Gallery Photo Strip + Toolbar Icons (Poll 📊, Photo 🖼️, Attach Link 🔗) */}
      <div className="shrink-0 bg-[#FFFFFF] border-t border-[#E2E8F0] px-4 py-2.5 space-y-2.5">
        <div className="max-w-xl mx-auto space-y-2.5">
          {/* Horizontal Gallery Photo Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="w-16 h-16 rounded-xl bg-[#F8FAFC] border-2 border-dashed border-[#CBD5E1] hover:border-[#00E5FF] flex flex-col items-center justify-center gap-1 text-[#0284C7] shrink-0"
            >
              <Camera className="w-5 h-5" />
              <span className="text-[10px] font-extrabold text-[#0F172A]">Gallery</span>
            </button>
            {OFFICIAL_HD_THUMBNAILS.map((item) => {
              const selected = photoPreviewUrl === item.url;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStripPhotoSelect(item.url)}
                  className={`relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                    selected ? 'border-[#00E5FF] ring-2 ring-[#00E5FF]/30' : 'border-[#E2E8F0]'
                  }`}
                >
                  <SmartImage src={item.url} alt={item.label} className="w-full h-full object-cover" />
                </button>
              );
            })}
          </div>

          {/* Toolbar Icons Row: Poll (📊), Photo (🖼️), Attach Link (🔗) */}
          <div className="flex items-center gap-2 pt-1 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={() => setShowPollBox((v) => !v)}
              className={`h-9 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                showPollBox
                  ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:border-[#00E5FF]'
              }`}
              aria-label="Add Poll"
            >
              <BarChart2 className="w-4 h-4 text-[#0284C7]" />
              <span>Poll 📊</span>
            </button>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className={`h-9 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                photoPreviewUrl
                  ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:border-[#00E5FF]'
              }`}
              aria-label="Add Photo"
            >
              <ImagePlus className="w-4 h-4 text-emerald-600" />
              <span>Photo 🖼️</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLinkBox((v) => !v)}
              className={`h-9 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                showLinkBox || Boolean(linkUrl.trim())
                  ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:border-[#00E5FF]'
              }`}
              aria-label="Attach Link"
            >
              <Link2 className="w-4 h-4 text-violet-600" />
              <span>Link 🔗</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
