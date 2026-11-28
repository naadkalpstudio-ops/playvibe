import React, { useState } from 'react';
import { Check, Copy, MessageCircle, QrCode, Share2, X } from 'lucide-react';
import { ChannelPassTarget } from './ChannelCardModal';

interface ShareSheetModalProps {
  open: boolean;
  heading: string;
  title: string;
  shareUrl: string;
  shareText: string;
  channelTarget: ChannelPassTarget;
  onOpenQRCard: (target: ChannelPassTarget) => void;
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

export const ShareSheetModal: React.FC<ShareSheetModalProps> = ({
  open,
  heading,
  title,
  shareUrl,
  shareText,
  channelTarget,
  onOpenQRCard,
  onClose,
  onToast,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 p-5 text-white space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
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

          {/* Universal Center-Logo QR Code + Barcode Card */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenQRCard(channelTarget);
            }}
            className="h-12 px-4 rounded-2xl pv-gradient-bg flex items-center justify-between text-sm font-extrabold text-white shadow-lg shadow-cyan-500/20"
          >
            <span className="flex items-center gap-3">
              <QrCode className="w-4 h-4" />
              <span>Universal QR Code + Barcode Card 🪪</span>
            </span>
            <span className="text-[11px] opacity-90">Scan</span>
          </button>
        </div>
      </div>
    </div>
  );
};
