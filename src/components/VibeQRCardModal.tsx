import React, { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  Download,
  MessageCircle,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SmartImage } from './SmartImage';

export interface VibeQRTarget {
  kind: 'video' | 'short' | 'channel';
  title: string;
  handle: string;
  channelName?: string;
  imageUrl: string;
  avatarUrl?: string;
  verified?: boolean;
  shareUrl: string;
  metaLabel?: string;
}

interface VibeQRCardModalProps {
  open: boolean;
  target: VibeQRTarget | null;
  onBack?: () => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

function copyTextFallback(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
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

function isFinderModule(row: number, col: number, size: number): boolean {
  if (row < 7 && col < 7) return true;
  if (row < 7 && col >= size - 7) return true;
  if (row >= size - 7 && col < 7) return true;
  return false;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text || '').trim().split(/\s+/);
  if (!words.length) return ['PlayVibe'];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 1) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth - 20) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(4, last.length - 3))}...`;
    }
  }
  return lines;
}

export const VibeQRCardModal: React.FC<VibeQRCardModalProps> = ({
  open,
  target,
  onBack,
  onClose,
  onToast,
}) => {
  const [savingPng, setSavingPng] = useState(false);
  const [copied, setCopied] = useState(false);

  const cleanHandle = (target?.handle || 'playvibestudio').replace(/^@+/, '');
  const shareUrl = target?.shareUrl || `https://playvibe.app/@${cleanHandle}`;

  const qrMatrix = useMemo(() => {
    try {
      const qr = QRCode.create(shareUrl, { errorCorrectionLevel: 'M' });
      return {
        size: qr.modules.size,
        data: qr.modules.data,
      };
    } catch {
      return null;
    }
  }, [shareUrl]);

  if (!open || !target) return null;

  const kindLabel =
    target.kind === 'short'
      ? 'VIBE SHORT QR'
      : target.kind === 'channel'
      ? 'CHANNEL QR'
      : 'VIDEO VIBE QR';

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${target.title} (@${cleanHandle}) on PlayVibe: ${shareUrl}`
  )}`;

  const handleCopy = () => {
    copyTextFallback(shareUrl);
    setCopied(true);
    onToast?.('QR Link copied 🔗');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveCardImage = async () => {
    if (savingPng) return;
    setSavingPng(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark-glass background
      const bg = ctx.createLinearGradient(0, 0, 720, 1000);
      bg.addColorStop(0, '#090D16');
      bg.addColorStop(0.5, '#141936');
      bg.addColorStop(1, '#090D16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 1000);

      // Ambient glow blobs
      const cyanGlow = ctx.createRadialGradient(160, 180, 10, 160, 180, 340);
      cyanGlow.addColorStop(0, 'rgba(0, 210, 255, 0.24)');
      cyanGlow.addColorStop(1, 'rgba(0, 210, 255, 0)');
      ctx.fillStyle = cyanGlow;
      ctx.fillRect(0, 0, 720, 1000);

      const purpleGlow = ctx.createRadialGradient(560, 820, 10, 560, 820, 340);
      purpleGlow.addColorStop(0, 'rgba(139, 92, 246, 0.25)');
      purpleGlow.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = purpleGlow;
      ctx.fillRect(0, 0, 720, 1000);

      // Glass outer card border
      const cardGrad = ctx.createLinearGradient(28, 28, 692, 972);
      cardGrad.addColorStop(0, '#00D2FF');
      cardGrad.addColorStop(0.5, '#8B5CF6');
      cardGrad.addColorStop(1, '#EC4899');
      ctx.strokeStyle = cardGrad;
      ctx.lineWidth = 4;
      drawRoundedRectPath(ctx, 28, 28, 664, 944, 36);
      ctx.stroke();

      // Header branding
      ctx.fillStyle = '#00D2FF';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PlayVibe', 64, 88);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(kindLabel, 656, 86);

      // Thumbnail or Avatar
      let loadedImage: HTMLImageElement | null = null;
      if (target.imageUrl) {
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          await new Promise<void>((res, rej) => {
            const t = window.setTimeout(() => rej(new Error('timeout')), 2500);
            img.onload = () => {
              window.clearTimeout(t);
              res();
            };
            img.onerror = () => {
              window.clearTimeout(t);
              rej(new Error('err'));
            };
            img.src = target.imageUrl;
          });
          loadedImage = img;
        } catch {
          loadedImage = null;
        }
      }

      if (target.kind === 'channel') {
        ctx.save();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(360, 220, 88, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#00D2FF';
        ctx.lineWidth = 5;
        ctx.stroke();
        if (loadedImage) {
          ctx.beginPath();
          ctx.arc(360, 220, 83, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(loadedImage, 277, 137, 166, 166);
        }
        ctx.restore();
      } else {
        const boxW = target.kind === 'short' ? 220 : 480;
        const boxH = target.kind === 'short' ? 270 : 260;
        const boxX = (720 - boxW) / 2;
        const boxY = 122;
        ctx.save();
        drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 24);
        ctx.fillStyle = '#151932';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 210, 255, 0.45)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.clip();
        if (loadedImage) {
          ctx.drawImage(loadedImage, boxX, boxY, boxW, boxH);
        }
        ctx.restore();
      }

      // Title + @handle
      const titleStartY = target.kind === 'channel' ? 356 : 434;
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      const titleLines = wrapCanvasText(ctx, target.title, 580, 2);
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, 360, titleStartY + idx * 38);
      });

      const handleY = titleStartY + titleLines.length * 38 + 12;
      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`@${cleanHandle}${target.verified ? ' ✓' : ''}`, 360, handleY);

      // QR Backdrop
      const qrBoxSize = 320;
      const qrBoxX = (720 - qrBoxSize) / 2;
      const qrBoxY = handleY + 34;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
      ctx.fill();

      if (qrMatrix) {
        const pad = 22;
        const area = qrBoxSize - pad * 2;
        const cell = area / qrMatrix.size;
        const ox = qrBoxX + pad;
        const oy = qrBoxY + pad;
        ctx.fillStyle = '#090D16';
        for (let r = 0; r < qrMatrix.size; r++) {
          for (let c = 0; c < qrMatrix.size; c++) {
            if (!qrMatrix.data[r * qrMatrix.size + c]) continue;
            if (isFinderModule(r, c, qrMatrix.size)) {
              drawRoundedRectPath(ctx, ox + c * cell, oy + r * cell, cell * 0.94, cell * 0.94, cell * 0.2);
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(ox + c * cell + cell / 2, oy + r * cell + cell / 2, cell * 0.42, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Footer note
      ctx.fillStyle = '#94A3B8';
      ctx.font = '18px monospace';
      ctx.textAlign = 'center';
      const trimmedUrl = shareUrl.length > 48 ? `${shareUrl.slice(0, 45)}...` : shareUrl;
      ctx.fillText(trimmedUrl, 360, 938);

      const link = document.createElement('a');
      link.download = `playvibe-qr-${cleanHandle}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onToast?.('Vibe QR Card saved as PNG 📲 ✓');
    } catch {
      onToast?.('Could not export image on this browser');
    } finally {
      setSavingPng(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0D1021]/95 border border-cyan-400/35 text-white p-5 shadow-2xl space-y-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
                aria-label="Back to Share options"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <QrCode className="w-5 h-5 text-[#00D2FF] shrink-0" />
            <h2 className="text-base font-extrabold truncate">Vibe QR Card 📲</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0"
            aria-label="Close QR Card"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sleek PlayVibe Dark-Glass QR Vibe Card */}
        <div className="relative rounded-3xl bg-gradient-to-br from-[#0B0F23]/95 via-[#161C3B]/95 to-[#0A0E1E]/95 backdrop-blur-xl border border-cyan-400/40 p-5 space-y-4 shadow-[0_0_36px_rgba(0,210,255,0.22)] overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-40 h-40 rounded-full bg-cyan-500/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 w-40 h-40 rounded-full bg-violet-500/20 blur-2xl"
          />

          <div className="relative flex items-center justify-between gap-2">
            <BrandLogo size="sm" />
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-extrabold tracking-wider text-[#00D2FF] flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>{kindLabel}</span>
            </span>
          </div>

          <div className="relative flex flex-col items-center text-center gap-2.5">
            {target.kind === 'channel' ? (
              <SmartImage
                src={target.imageUrl}
                alt={target.title}
                className="w-20 h-20 rounded-full object-cover ring-2 ring-[#00D2FF] shadow-lg"
              />
            ) : (
              <div
                className={`overflow-hidden rounded-2xl border border-white/15 bg-black shadow-lg ${
                  target.kind === 'short' ? 'w-28 aspect-[9/16]' : 'w-full max-w-[260px] aspect-video'
                }`}
              >
                <SmartImage
                  src={target.imageUrl}
                  alt={target.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-1 max-w-full px-2">
              <h3 className="text-sm sm:text-base font-extrabold text-white line-clamp-2 leading-snug">
                {target.title}
              </h3>
              <p className="text-xs font-mono-tabular text-[#38BDF8] inline-flex items-center justify-center gap-1">
                <span>@{cleanHandle}</span>
                {target.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF]" />}
                {target.metaLabel && (
                  <span className="text-slate-300 font-sans">· {target.metaLabel}</span>
                )}
              </p>
            </div>
          </div>

          {/* Scannable QR Box */}
          <div className="relative mx-auto w-44 h-44 rounded-2xl bg-white p-2.5 shadow-inner flex items-center justify-center">
            {qrMatrix ? (
              <svg
                viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                className="w-full h-full"
                aria-label={`Scan QR for ${target.title}`}
              >
                {Array.from({ length: qrMatrix.size }).map((_, r) =>
                  Array.from({ length: qrMatrix.size }).map((__, c) => {
                    if (!qrMatrix.data[r * qrMatrix.size + c]) return null;
                    if (isFinderModule(r, c, qrMatrix.size)) {
                      return (
                        <rect
                          key={`${r}-${c}`}
                          x={c + 0.05}
                          y={r + 0.05}
                          width={0.9}
                          height={0.9}
                          rx={0.22}
                          fill="#090D16"
                        />
                      );
                    }
                    return (
                      <circle
                        key={`${r}-${c}`}
                        cx={c + 0.5}
                        cy={r + 0.5}
                        r={0.41}
                        fill="#090D16"
                      />
                    );
                  })
                )}
              </svg>
            ) : (
              <span className="text-xs text-slate-600">Generating QR...</span>
            )}
          </div>

          <div className="relative flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-1.5">
            <span className="text-[11px] font-mono-tabular text-cyan-200 truncate">{shareUrl}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-[11px] font-bold text-[#00D2FF] hover:text-white flex items-center gap-1 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Save Card Image & Share to WhatsApp */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={savingPng}
            onClick={handleSaveCardImage}
            className="h-11 px-3 rounded-xl pv-gradient-bg text-xs font-extrabold text-white flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/20 disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{savingPng ? 'Saving...' : 'Save Card Image'}</span>
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onToast?.('Opening WhatsApp Share 🟢')}
            className="h-11 px-3 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/50 text-xs font-extrabold text-emerald-200 flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            <span>Share to WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
