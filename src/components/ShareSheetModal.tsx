import React, { useState } from 'react';
import { Check, Copy, MessageCircle, QrCode, Share2, Sparkles, X } from 'lucide-react';
import { ChannelPassTarget } from './ChannelCardModal';
import { VibeQRCardModal, VibeQRTarget } from './VibeQRCardModal';

interface ShareSheetModalProps {
  open: boolean;
  heading: string;
  title: string;
  shareUrl: string;
  shareText: string;
  channelTarget: ChannelPassTarget;
  qrTarget?: VibeQRTarget;
  onOpenQRCard?: (target: ChannelPassTarget) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export function copyTextSafely(text: string): void {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  } catch {
    // ignore
  }
}

export async function triggerNativeShare(options: {
  title: string;
  text?: string;
  url: string;
  onToast?: (msg: string) => void;
}): Promise<void> {
  const cleanUrl = options.url || (typeof window !== 'undefined' ? window.location.href : '');
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: cleanUrl,
      });
      return;
    } catch (err) {
      const errName = (err as { name?: string } | null)?.name;
      if (errName === 'AbortError') {
        return;
      }
    }
  }
  copyTextSafely(cleanUrl);
  options.onToast?.('Link copied to clipboard 🔗');
}

export const ShareSheetModal: React.FC<ShareSheetModalProps> = ({
  open,
  heading,
  title,
  shareUrl,
  shareText,
  channelTarget,
  qrTarget,
  onOpenQRCard,
  onClose,
  onToast,
}) => {
  const [copied, setCopied] = useState(false);
  const [vibeCardOpen, setVibeCardOpen] = useState(false);
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (open) {
      setRendered(true);
      setVibeCardOpen(false);
      setDragY(0);
      setIsDragging(false);
      const raf = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(raf);
    }
    setEntered(false);
    const t = window.setTimeout(() => {
      setRendered(false);
      setVibeCardOpen(false);
      setDragY(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!rendered) return null;

  const resolvedQrTarget: VibeQRTarget = qrTarget || {
    kind: heading.toLowerCase().includes('channel')
      ? 'channel'
      : heading.toLowerCase().includes('short') || heading.toLowerCase().includes('vibe')
      ? 'short'
      : 'video',
    title: title || channelTarget.name,
    handle: channelTarget.handle || 'playvibestudio',
    channelName: channelTarget.name,
    imageUrl: channelTarget.avatar || '',
    avatarUrl: channelTarget.avatar,
    verified: channelTarget.verified,
    shareUrl,
  };

  if (vibeCardOpen) {
    return (
      <VibeQRCardModal
        open={true}
        target={resolvedQrTarget}
        onBack={() => setVibeCardOpen(false)}
        onClose={() => {
          setVibeCardOpen(false);
          onClose();
        }}
        onToast={onToast}
      />
    );
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;

  const handleCopy = () => {
    copyTextSafely(shareUrl);
    setCopied(true);
    onToast?.('Link Copied ✓');
    window.setTimeout(() => {
      setCopied(false);
    }, 1800);
  };

  return (
    <div
      className={`fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity duration-300 ${
        open && entered
          ? 'bg-black/75 backdrop-blur-sm opacity-100 pointer-events-auto'
          : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        style={{
          transform:
            open && entered ? `translateY(${dragY}px)` : 'translateY(100%)',
          transition: isDragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 p-5 text-white space-y-3.5"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (touchStartYRef.current === null) return;
          const dy = (e.touches[0]?.clientY ?? 0) - touchStartYRef.current;
          if (dy > 6) {
            setIsDragging(true);
            setDragY(Math.max(0, dy));
          }
        }}
        onTouchEnd={() => {
          if (touchStartYRef.current === null) return;
          touchStartYRef.current = null;
          setIsDragging(false);
          if (dragY > 85) {
            setDragY(0);
            onClose();
          } else {
            setDragY(0);
          }
        }}
      >
        <div className="pt-0.5 flex justify-center sm:hidden">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="w-4 h-4 text-[#00D2FF] shrink-0" />
            <h3 className="text-base font-extrabold truncate">{heading}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
            aria-label="Close share sheet"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-[#0D1021] border border-white/10 px-3 py-2.5">
          <p className="text-xs font-bold text-white line-clamp-1">{title}</p>
          <p className="text-[11px] font-mono-tabular text-[#00D2FF] truncate mt-0.5">{shareUrl}</p>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {/* 1-Tap Shareable QR Vibe Card 📲 */}
          <button
            type="button"
            onClick={() => setVibeCardOpen(true)}
            className="h-12 px-4 rounded-2xl pv-gradient-bg flex items-center justify-between text-sm font-extrabold text-white shadow-lg shadow-cyan-500/25"
          >
            <span className="flex items-center gap-3">
              <Sparkles className="w-4 h-4" />
              <span>Generate Vibe QR Card 📲</span>
            </span>
            <span className="text-[11px] opacity-90">Card · PNG</span>
          </button>

          {/* System / Device Share Sheet */}
          <button
            type="button"
            onClick={() => {
              void triggerNativeShare({
                title,
                text: shareText,
                url: shareUrl,
                onToast,
              });
            }}
            className="h-12 px-4 rounded-2xl bg-[#0D1021] border border-[#00D2FF]/35 hover:border-[#00D2FF] flex items-center justify-between text-sm font-bold text-white"
          >
            <span className="flex items-center gap-3">
              <Share2 className="w-4 h-4 text-[#00D2FF]" />
              <span>Share via Device Apps</span>
            </span>
            <span className="text-[11px] text-[#00D2FF]">Share</span>
          </button>

          {/* One-Tap Copy Link 🔗 */}
          <button
            type="button"
            onClick={handleCopy}
            className={`h-12 px-4 rounded-2xl border flex items-center justify-between text-sm font-bold transition-colors ${
              copied
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-[#0D1021] border-white/15 hover:border-[#00D2FF]/60 text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-[#00D2FF]" />}
              <span>{copied ? 'Link Copied ✓' : 'Copy Link 🔗'}</span>
            </span>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              {copied ? 'Copied' : '1-Tap'}
            </span>
          </button>

          {/* WhatsApp 🟢 Share */}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onToast?.('Opening WhatsApp Share 🟢')}
            className="h-12 px-4 rounded-2xl bg-emerald-600/20 border border-emerald-500/45 hover:bg-emerald-600/30 flex items-center justify-between text-sm font-bold text-emerald-200"
          >
            <span className="flex items-center gap-3">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Share on WhatsApp 🟢</span>
            </span>
            <span className="text-[11px] font-semibold text-emerald-300">WhatsApp</span>
          </a>

          {/* Universal Center-Logo Channel QR Pass */}
          {onOpenQRCard && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQRCard(channelTarget);
              }}
              className="h-11 px-4 rounded-2xl bg-[#0D1021] border border-white/15 hover:border-cyan-400/50 flex items-center justify-between text-xs font-bold text-slate-200"
            >
              <span className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-[#00D2FF]" />
                <span>Universal Channel Pass 🪪</span>
              </span>
              <span className="text-[11px] text-slate-400">Barcode</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
