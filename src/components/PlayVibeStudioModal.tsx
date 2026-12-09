import React, { useState } from 'react';
import { ExternalLink, KeyRound, Link2, Trash2, X } from 'lucide-react';
import { BrandLogo, BrandLogoSVG } from './BrandLogo';

interface PlayVibeStudioLauncherCardProps {
  ownerPin: string;
  liveStudioUrl: string;
  canManageOwnerConfig?: boolean;
  onSaveLiveStudioUrl: (url: string) => void;
  onToast?: (msg: string) => void;
  onCloseModal?: () => void;
}

export const PlayVibeStudioLauncherCard: React.FC<PlayVibeStudioLauncherCardProps> = ({
  ownerPin,
  liveStudioUrl,
  canManageOwnerConfig = false,
  onSaveLiveStudioUrl,
  onToast,
  onCloseModal,
}) => {
  const [ownerSectionOpen, setOwnerSectionOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [urlInput, setUrlInput] = useState(liveStudioUrl);
  const [urlError, setUrlError] = useState('');

  const handleUnlockOwner = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === (ownerPin || '1234')) {
      setPinUnlocked(true);
      setPinError('');
      setUrlInput(liveStudioUrl);
    } else {
      setPinError('Incorrect Owner PIN.');
    }
  };

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onSaveLiveStudioUrl('');
      setUrlError('');
      onToast?.('Live Studio URL cleared.');
      return;
    }
    if (!/^https?:\/\/\S+/i.test(trimmed)) {
      setUrlError('Enter a valid URL starting with https:// or http://');
      return;
    }
    setUrlError('');
    onSaveLiveStudioUrl(trimmed);
    onToast?.('PlayVibe Studio live URL attached ✓');
  };

  const effectiveStudioUrl =
    /^https?:\/\/\S+/i.test((liveStudioUrl || '').trim())
      ? liveStudioUrl.trim()
      : 'https://playvibeofficial.netlify.app';

  return (
    <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] space-y-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center shrink-0">
            <BrandLogoSVG className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <BrandLogo size="sm" />
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold text-emerald-700">
                Live ↗
              </span>
            </div>
            <h2 className="text-base font-extrabold text-[#0F0F0F] leading-snug">
              PlayVibe Studio ↗
            </h2>
            <p className="text-xs text-[#475569] leading-relaxed">
              Manage Analytics, Monetization &amp; Uploads in the dedicated Studio App.
            </p>
          </div>
        </div>
        {onCloseModal && (
          <button
            type="button"
            onClick={onCloseModal}
            className="w-8 h-8 rounded-full border border-[#E2E8F0] hover:bg-slate-100 flex items-center justify-center shrink-0 text-[#0F172A]"
            aria-label="Close PlayVibe Studio launcher"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-emerald-800">PlayVibe Studio Ready</p>
          <p className="text-[11px] text-emerald-700 truncate">{effectiveStudioUrl}</p>
        </div>
        <a
          href={effectiveStudioUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 hover:bg-emerald-700"
        >
          <span>PlayVibe Studio ↗</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {canManageOwnerConfig && (
        <div className="pt-2 border-t border-[#E2E8F0]">
          {!ownerSectionOpen ? (
          <button
            type="button"
            onClick={() => setOwnerSectionOpen(true)}
            className="w-full text-center text-[11px] font-bold text-[#475569] hover:text-[#0284C7] py-1 inline-flex items-center justify-center gap-1.5"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Attach Live Studio URL 🔗</span>
          </button>
        ) : !pinUnlocked ? (
          <form
            onSubmit={handleUnlockOwner}
            className="rounded-xl bg-slate-50 border border-[#E2E8F0] p-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Owner PIN Required</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOwnerSectionOpen(false);
                  setPinError('');
                }}
                className="text-[11px] font-semibold text-[#475569] hover:text-[#0F172A]"
              >
                Cancel
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter PIN (1234)"
                className="flex-1 h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#00D2FF] text-[#0F172A] text-xs font-extrabold"
              >
                Unlock
              </button>
            </div>
            {pinError && <p className="text-[11px] text-rose-600 font-semibold">{pinError}</p>}
          </form>
        ) : (
          <form
            onSubmit={handleSaveUrl}
            className="rounded-xl bg-slate-50 border border-[#E2E8F0] p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0284C7] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>Attach Live PlayVibe Studio URL</span>
              </span>
              <button
                type="button"
                onClick={() => setOwnerSectionOpen(false)}
                className="text-[11px] font-semibold text-[#475569] hover:text-[#0F172A]"
              >
                Hide
              </button>
            </div>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://playvibe-studio.netlify.app"
              className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
            {urlError && <p className="text-[11px] text-rose-600 font-semibold">{urlError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 h-9 rounded-lg bg-[#00D2FF] text-[#0F172A] text-xs font-extrabold"
              >
                Save Live URL
              </button>
              {liveStudioUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput('');
                    onSaveLiveStudioUrl('');
                    onToast?.('Live Studio URL cleared.');
                  }}
                  className="h-9 px-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </form>
        )}
        </div>
      )}
    </div>
  );
};

interface PlayVibeStudioModalProps {
  open: boolean;
  ownerPin: string;
  liveStudioUrl: string;
  canManageOwnerConfig?: boolean;
  onSaveLiveStudioUrl: (url: string) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const PlayVibeStudioModal: React.FC<PlayVibeStudioModalProps> = ({
  open,
  ownerPin,
  liveStudioUrl,
  canManageOwnerConfig = false,
  onSaveLiveStudioUrl,
  onClose,
  onToast,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <PlayVibeStudioLauncherCard
          ownerPin={ownerPin}
          liveStudioUrl={liveStudioUrl}
          canManageOwnerConfig={canManageOwnerConfig}
          onSaveLiveStudioUrl={onSaveLiveStudioUrl}
          onToast={onToast}
          onCloseModal={onClose}
        />
      </div>
    </div>
  );
};
