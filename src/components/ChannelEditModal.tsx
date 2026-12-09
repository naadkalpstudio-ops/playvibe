import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  Globe,
  Link2,
  Mail,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { UserSession } from '../types';
import { validateChannelHandle } from '../utils/db';
import { copyTextSafely } from './ShareSheetModal';
import { SmartImage } from './SmartImage';

interface ChannelEditModalProps {
  open: boolean;
  user: UserSession | null;
  existingHandles: string[];
  onSave: (updated: UserSession) => void;
  onClose: () => void;
  onOpenChannelQR?: () => void;
}

const COUNTRY_OPTIONS = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Singapore',
  'United Arab Emirates',
  'Germany',
  'Japan',
  'Global',
];

async function compressImageFile(file: File, maxWidth: number, maxHeight: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function normalizeUrlInput(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

export const ChannelEditModal: React.FC<ChannelEditModalProps> = ({
  open,
  user,
  existingHandles,
  onSave,
  onClose,
  onOpenChannelQR,
}) => {
  const avatarRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const [bannerUrl, setBannerUrl] = useState('/src/assets/images/thumb_vlog_travel_1795574919273.jpg');
  const [businessEmail, setBusinessEmail] = useState('');
  const [country, setCountry] = useState('India');
  const [links, setLinks] = useState<{ label: string; url: string }[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [vibeCircleOpen, setVibeCircleOpen] = useState(true);
  const [vibingListPrivate, setVibingListPrivate] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQrPreview, setShowQrPreview] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && user) {
      setName(user.name || '');
      setHandle(user.handle || '');
      setBio(user.channelBio || '');
      setAvatar(user.avatar || '');
      setBannerUrl(user.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg');
      setBusinessEmail(user.businessEmail || '');
      setCountry(user.country || 'India');
      setLinks(
        Array.isArray(user.channelLinks)
          ? user.channelLinks.map((l) => ({ label: l.label || 'Link', url: l.url || '' }))
          : []
      );
      setNewLinkLabel('');
      setNewLinkUrl('');
      setVibeCircleOpen(user.vibeCircleOpen ?? true);
      setVibingListPrivate(user.vibingListPrivate ?? false);
      setCopied(false);
      setShowQrPreview(false);
      setError('');
    }
  }, [open, user]);

  const handleCheck = validateChannelHandle(handle, existingHandles, user?.handle);
  const previewHandle = handleCheck.clean || (user?.handle || 'creator').replace(/^@+/, '');
  const shareableChannelUrl = `https://playvibe.app/@${previewHandle}`;

  const qrMatrix = useMemo(() => {
    if (!open) return null;
    try {
      const qr = QRCode.create(shareableChannelUrl, { errorCorrectionLevel: 'M' });
      return { size: qr.modules.size, data: qr.modules.data };
    } catch {
      return null;
    }
  }, [open, shareableChannelUrl]);

  if (!open || !user) return null;

  const handleCopyUrl = () => {
    copyTextSafely(shareableChannelUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleAddLink = () => {
    const cleanUrl = normalizeUrlInput(newLinkUrl);
    if (!cleanUrl || !/^https?:\/\/\S+\.\S+/i.test(cleanUrl)) {
      setError('Enter a valid URL (e.g., instagram.com/yourhandle or https://youtube.com/...)');
      return;
    }
    const cleanLabel = newLinkLabel.trim() || 'Website';
    setLinks((prev) => [...(Array.isArray(prev) ? prev : []), { label: cleanLabel, url: cleanUrl }]);
    setNewLinkLabel('');
    setNewLinkUrl('');
    setError('');
  };

  const handleMoveLink = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= links.length) return;
    setLinks((prev) => {
      const next = [...(Array.isArray(prev) ? prev : [])];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Channel Name cannot be empty.');
      return;
    }
    if (!handleCheck.valid) {
      setError(handleCheck.message);
      return;
    }
    const cleanBiz = businessEmail.trim();
    if (cleanBiz && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanBiz)) {
      setError('Enter a valid public Business Contact Email or leave it blank.');
      return;
    }

    const sanitizedLinks = links
      .map((l) => ({
        label: (l.label || 'Link').trim(),
        url: normalizeUrlInput(l.url),
      }))
      .filter((l) => /^https?:\/\/\S+/i.test(l.url));

    onSave({
      ...user,
      name: name.trim(),
      handle: handleCheck.clean,
      channelBio: bio.trim(),
      avatar: avatar || user.avatar,
      bannerUrl: bannerUrl || user.bannerUrl,
      businessEmail: cleanBiz || undefined,
      country: country || 'India',
      channelLinks: sanitizedLinks,
      vibeCircleOpen,
      vibingListPrivate,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Channel"
    >
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-20 h-14 px-3.5 bg-[#FFFFFF]/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
            <h1 className="text-base font-extrabold truncate">Customize Channel</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!handleCheck.valid}
          className="h-9 px-4 rounded-full pv-gradient-bg disabled:opacity-50 text-xs font-extrabold text-white shadow-md shrink-0"
        >
          Save Changes
        </button>
      </header>

      {/* Scrollable Glass Cards Editor */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 pb-24">
        <div className="max-w-2xl mx-auto space-y-4">
          {error && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}

          {/* 1. Visual Identity Card */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827]/90 border border-cyan-500/25 dark:border-cyan-400/25 p-4 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#00D2FF]">
                Visual Identity
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Banner &amp; Avatar
              </span>
            </div>

            {/* Cover Banner with Camera Badge */}
            <div className="relative aspect-[16/5] min-h-[108px] rounded-2xl overflow-hidden bg-[#0D1021] border border-[#E2E8F0] dark:border-white/10">
              <SmartImage src={bannerUrl} alt="Channel Cover Banner" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              <input
                ref={bannerRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const dataUrl = await compressImageFile(f, 1280, 480);
                    setBannerUrl(dataUrl);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => bannerRef.current?.click()}
                className="absolute bottom-3 right-3 px-3 h-8 rounded-full bg-black/75 hover:bg-black border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-sm"
              >
                <Camera className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Change Banner</span>
              </button>
            </div>

            {/* Avatar with Camera Overlay */}
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <SmartImage
                  src={avatar}
                  alt={name}
                  className="w-20 h-20 rounded-full object-cover ring-2 ring-[#00D2FF] bg-[#0D1021]"
                />
                <input
                  ref={avatarRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const dataUrl = await compressImageFile(f, 400, 400);
                      setAvatar(dataUrl);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full pv-gradient-bg border-2 border-white dark:border-[#090D16] flex items-center justify-center shadow"
                  aria-label="Upload Profile Avatar"
                >
                  <Camera className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1 truncate">
                  <span className="truncate">{name || user.name}</span>
                  {user.verified && <BadgeCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tap camera badges to upload your Channel Cover Banner and Profile Avatar from your device.
                </p>
              </div>
            </div>
          </section>

          {/* 2. Channel Name, Handle & Shareable PlayVibe Link + QR Card */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827]/90 border border-violet-500/25 dark:border-violet-400/25 p-4 shadow-sm space-y-3.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Channel Identity &amp; Link
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Channel Name
              </label>
              <input
                type="text"
                value={name}
                maxLength={50}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Your channel name"
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 px-3.5 text-sm font-semibold focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Unique @Handle
                </label>
                <span
                  className={`text-[11px] font-bold flex items-center gap-1 ${
                    handleCheck.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                  }`}
                >
                  {handleCheck.valid ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Available</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{handleCheck.status === 'taken' ? 'Already taken' : 'Invalid'}</span>
                    </>
                  )}
                </span>
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-sm font-bold text-slate-400">@</span>
                <input
                  type="text"
                  value={handle.replace(/^@+/, '')}
                  maxLength={30}
                  onChange={(e) => {
                    setHandle(e.target.value.replace(/\s+/g, '').toLowerCase());
                    setError('');
                  }}
                  className={`w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border pl-8 pr-3.5 text-sm font-mono-tabular focus:outline-none ${
                    handleCheck.valid
                      ? 'border-emerald-500/60 focus:border-[#00D2FF]'
                      : 'border-rose-500/70'
                  }`}
                />
              </div>
              <p
                className={`text-[11px] mt-1 ${
                  handleCheck.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                }`}
              >
                {handleCheck.message}
              </p>
            </div>

            {/* PlayVibe Channel Link + Copy + QR Preview */}
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    PlayVibe Channel Link
                  </p>
                  <p className="text-xs font-mono-tabular font-bold text-[#0284C7] dark:text-[#00D2FF] truncate mt-0.5">
                    {shareableChannelUrl}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="h-8 px-3 rounded-lg bg-[#00D2FF] hover:bg-[#00BAE5] text-[#090D16] text-xs font-extrabold flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQrPreview((v) => !v)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                      showQrPreview
                        ? 'bg-[#090D16] border-[#00D2FF] text-[#00D2FF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111827] border-[#E2E8F0] dark:border-white/15'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR</span>
                  </button>
                </div>
              </div>

              {showQrPreview && (
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 flex items-center gap-3.5">
                  <div className="w-24 h-24 rounded-xl bg-white p-2 shrink-0 border border-slate-200 flex items-center justify-center">
                    {qrMatrix ? (
                      <svg
                        viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                        className="w-full h-full"
                        aria-label="Channel QR Code Preview"
                      >
                        {Array.from({ length: qrMatrix.size }).map((_, r) =>
                          Array.from({ length: qrMatrix.size }).map((__, c) =>
                            qrMatrix.data[r * qrMatrix.size + c] ? (
                              <rect
                                key={`${r}-${c}`}
                                x={c}
                                y={r}
                                width={1}
                                height={1}
                                fill="#090D16"
                              />
                            ) : null
                          )
                        )}
                      </svg>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs font-bold">Instant Channel QR Card</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Anyone scanning this opens @{previewHandle} directly on PlayVibe.
                    </p>
                    {onOpenChannelQR && (
                      <button
                        type="button"
                        onClick={onOpenChannelQR}
                        className="text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] hover:underline"
                      >
                        Open Full Downloadable QR Pass →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 3. Multi-Language Bio, Country & Business Contact */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827]/90 border border-rose-500/25 dark:border-rose-400/25 p-4 shadow-sm space-y-3.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-rose-500 dark:text-rose-400">
              Channel Bio &amp; Contact
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Channel Description (English, ଓଡ଼ିଆ, हिन्दी, ಕನ್ನಡ)
              </label>
              <textarea
                rows={4}
                maxLength={1000}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell Vibers about your channel in Odia, Hindi, Kannada, or English..."
                className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 p-3 text-sm leading-relaxed focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Globe className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF]" />
                  <span>Country / Region</span>
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 px-3 text-sm font-semibold focus:outline-none focus:border-[#00D2FF]"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <Mail className="w-3.5 h-3.5 text-rose-500" />
                  <span>Public Business Email (Optional)</span>
                </label>
                <input
                  type="email"
                  value={businessEmail}
                  onChange={(e) => setBusinessEmail(e.target.value)}
                  placeholder="contact@yourbrand.com"
                  className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 px-3 text-sm focus:outline-none focus:border-[#00D2FF]"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Your private Google sign-in email is always hidden. Only a business email you enter here appears on your About page.
            </p>
          </section>

          {/* 4. Social & External Links Manager */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827]/90 border border-cyan-500/25 dark:border-cyan-400/25 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>Social &amp; External Links</span>
              </h2>
              <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                {links.length} links
              </span>
            </div>

            {links.length > 0 && (
              <div className="space-y-2">
                {links.map((item, idx) => (
                  <div
                    key={`${idx}-${item.url}`}
                    className="rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/10 p-2.5 flex items-center gap-2"
                  >
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          setLinks((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l))
                          )
                        }
                        placeholder="Label (e.g. Instagram)"
                        className="h-9 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/15 px-2.5 text-xs font-bold focus:outline-none focus:border-[#00D2FF]"
                      />
                      <input
                        type="text"
                        value={item.url}
                        onChange={(e) =>
                          setLinks((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, url: e.target.value } : l))
                          )
                        }
                        placeholder="https://..."
                        className="h-9 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/15 px-2.5 text-xs focus:outline-none focus:border-[#00D2FF]"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveLink(idx, -1)}
                        className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                        aria-label="Move link up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === links.length - 1}
                        onClick={() => handleMoveLink(idx, 1)}
                        className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                        aria-label="Move link down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                        className="w-7 h-7 rounded-lg hover:bg-rose-500/15 text-rose-500 flex items-center justify-center"
                        aria-label="Remove link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-dashed border-cyan-500/40 p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newLinkLabel}
                  onChange={(e) => setNewLinkLabel(e.target.value)}
                  placeholder="Title (e.g. Instagram, YouTube, Store)"
                  className="h-9 rounded-lg bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 px-2.5 text-xs font-semibold focus:outline-none focus:border-[#00D2FF]"
                />
                <input
                  type="text"
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  placeholder="URL (https://...)"
                  className="h-9 rounded-lg bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 px-2.5 text-xs focus:outline-none focus:border-[#00D2FF]"
                />
              </div>
              <button
                type="button"
                onClick={handleAddLink}
                className="h-9 px-3.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-bold text-[#0284C7] dark:text-[#00D2FF] inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>
          </section>

          {/* 5. Privacy & Circle Toggles */}
          <section className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827]/90 border border-violet-500/25 dark:border-violet-400/25 p-4 shadow-sm space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Privacy &amp; Vibe Circle
            </h2>

            <button
              type="button"
              role="switch"
              aria-checked={vibeCircleOpen}
              onClick={() => setVibeCircleOpen((v) => !v)}
              className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Users className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">Vibe Circle (Community) Open</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Allow Vibers to share posts in your channel’s Vibe Circle
                  </span>
                </span>
              </span>
              <span
                className={`w-10 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                  vibeCircleOpen ? 'bg-[#00D2FF] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={vibingListPrivate}
              onClick={() => setVibingListPrivate((v) => !v)}
              className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <EyeOff className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">Keep My Vibing List Private</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Hide the list of creators you follow from other users
                  </span>
                </span>
              </span>
              <span
                className={`w-10 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                  vibingListPrivate ? 'bg-[#00D2FF] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow" />
              </span>
            </button>
          </section>

          <button
            type="submit"
            disabled={!handleCheck.valid}
            className="w-full h-12 rounded-2xl pv-gradient-bg disabled:opacity-50 font-extrabold text-sm text-white shadow-lg"
          >
            Save Channel Customizations
          </button>
        </div>
      </form>
    </div>
  );
};
