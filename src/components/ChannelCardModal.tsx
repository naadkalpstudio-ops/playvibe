import React, { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { BadgeCheck, Copy, Download, MessageCircle, QrCode, Share2, Sparkles, X } from 'lucide-react';
import { formatCompactCount } from '../utils/db';
import { BrandLogo } from './BrandLogo';
import { copyTextSafely } from './ShareSheetModal';
import { SmartImage } from './SmartImage';

export interface ChannelPassTarget {
  name: string;
  handle: string;
  avatar: string;
  verified: boolean;
  followers: number;
}

interface ChannelCardModalProps {
  open: boolean;
  channel: ChannelPassTarget | null;
  onClose: () => void;
}

function generateCode128Pattern(text: string): number[] {
  const bars: number[] = [2, 1, 1, 2, 1, 4];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bars.push(((code >> 4) & 3) + 1);
    bars.push(((code >> 2) & 3) + 1);
    bars.push((code & 3) + 1);
    bars.push(((code + i) % 3) + 1);
  }
  bars.push(2, 3, 1, 1, 2);
  return bars;
}

function isFinderZone(row: number, col: number, size: number): boolean {
  if (row < 7 && col < 7) return true;
  if (row < 7 && col >= size - 7) return true;
  if (row >= size - 7 && col < 7) return true;
  return false;
}

export const ChannelCardModal: React.FC<ChannelCardModalProps> = ({ open, channel, onClose }) => {
  const [customMode, setCustomMode] = useState(false);
  const [customHandle, setCustomHandle] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [toast, setToast] = useState('');

  const activeName = customMode && customHandle ? customHandle : channel?.name || 'PlayVibe Studio';
  const activeHandle = (customMode && customHandle ? customHandle : channel?.handle || 'playvibestudio')
    .replace(/^@+/, '')
    .toLowerCase();
  const targetUrl =
    customMode && customUrl.trim() ? customUrl.trim() : `https://playvibe.app/@${activeHandle}`;
  const channelIdCode = useMemo(
    () => `PV-${activeHandle.toUpperCase().slice(0, 8).padEnd(4, 'X')}-2026`,
    [activeHandle]
  );

  const barcodeWidths = useMemo(() => generateCode128Pattern(channelIdCode), [channelIdCode]);

  const qrMatrix = useMemo(() => {
    try {
      const qr = QRCode.create(targetUrl, { errorCorrectionLevel: 'H' });
      return {
        size: qr.modules.size,
        data: qr.modules.data,
      };
    } catch {
      return null;
    }
  }, [targetUrl]);

  if (!open || !channel) return null;

  const showMsg = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 2500);
  };

  const handleDownloadCard = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 1040;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bg = ctx.createLinearGradient(0, 0, 720, 1040);
      bg.addColorStop(0, '#0D1021');
      bg.addColorStop(0.55, '#151932');
      bg.addColorStop(1, '#0D1021');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 1040);

      const borderGrad = ctx.createLinearGradient(0, 0, 720, 1040);
      borderGrad.addColorStop(0, '#00D2FF');
      borderGrad.addColorStop(0.5, '#8B5CF6');
      borderGrad.addColorStop(1, '#EC4899');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 684, 1004);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PlayVibe Official Channel Pass', 360, 88);

      ctx.fillStyle = '#00D2FF';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(activeName, 360, 160);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '24px monospace';
      ctx.fillText(`@${activeHandle} · ${formatCompactCount(channel.followers)} Vibers`, 360, 204);

      // Draw White Rounded QR Backdrop
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(150, 240, 420, 420, 28);
      ctx.fill();

      // Draw Rounded-Dot QR Modules
      if (qrMatrix) {
        const qrSize = qrMatrix.size;
        const pad = 24;
        const drawArea = 420 - pad * 2;
        const cell = drawArea / qrSize;
        const ox = 150 + pad;
        const oy = 240 + pad;
        const centerLow = Math.floor(qrSize * 0.36);
        const centerHigh = Math.ceil(qrSize * 0.64);

        ctx.fillStyle = '#0D1021';
        for (let r = 0; r < qrSize; r++) {
          for (let c = 0; c < qrSize; c++) {
            const bit = qrMatrix.data[r * qrSize + c];
            if (!bit) continue;
            if (r >= centerLow && r <= centerHigh && c >= centerLow && c <= centerHigh) continue;
            const cx = ox + c * cell + cell / 2;
            const cy = oy + r * cell + cell / 2;
            ctx.beginPath();
            ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw Centered Creator Circular Logo inside QR
      try {
        const avatarImg = new Image();
        avatarImg.crossOrigin = 'anonymous';
        await new Promise<void>((res, rej) => {
          avatarImg.onload = () => res();
          avatarImg.onerror = () => rej();
          avatarImg.src = channel.avatar;
        });
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(360, 450, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(360, 450, 44, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avatarImg, 316, 406, 88, 88);
        ctx.restore();
      } catch {
        ctx.fillStyle = '#00D2FF';
        ctx.beginPath();
        ctx.arc(360, 450, 42, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '20px sans-serif';
      ctx.fillText(targetUrl, 360, 710);

      // Barcode Strip
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(90, 755, 540, 165);
      let bx = 125;
      const totalUnits = barcodeWidths.reduce((a, b) => a + b, 0);
      const scale = 470 / totalUnits;
      barcodeWidths.forEach((w, idx) => {
        const bw = w * scale;
        if (idx % 2 === 0) {
          ctx.fillStyle = '#0D1021';
          ctx.fillRect(bx, 775, Math.max(1.5, bw), 95);
        }
        bx += bw;
      });
      ctx.fillStyle = '#0D1021';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(channelIdCode, 360, 903);

      const link = document.createElement('a');
      link.download = `playvibe-pass-${activeHandle}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showMsg('Channel Pass PNG downloaded! 📥');
    } catch {
      showMsg('Could not export image in this browser.');
    }
  };

  const shareDeepLink =
    typeof window !== 'undefined' && !customMode
      ? `${window.location.origin}/?c=${activeHandle}`
      : targetUrl;

  const handleCopyChannelLink = () => {
    copyTextSafely(shareDeepLink);
    showMsg('Link Copied ✓');
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${activeName} on PlayVibe`,
          text: `Scan or open ${activeName}'s PlayVibe Channel Pass:`,
          url: shareDeepLink,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    copyTextSafely(shareDeepLink);
    showMsg('Link Copied ✓');
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#151932] border border-cyan-500/35 text-white p-5 shadow-2xl space-y-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#00D2FF]" />
            <h2 className="text-base font-extrabold">Universal Channel Pass 🪪</h2>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {toast && (
          <div className="rounded-xl bg-cyan-500/15 border border-cyan-400/40 px-3 py-2 text-xs text-cyan-200 text-center font-semibold">
            {toast}
          </div>
        )}

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0D1021] border border-white/10">
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            className={`h-9 rounded-lg text-xs font-bold ${!customMode ? 'pv-gradient-bg text-white' : 'text-slate-400'}`}
          >
            Creator QR Pass
          </button>
          <button
            type="button"
            onClick={() => setCustomMode(true)}
            className={`h-9 rounded-lg text-xs font-bold ${customMode ? 'pv-gradient-bg text-white' : 'text-slate-400'}`}
          >
            Custom Link QR
          </button>
        </div>

        {customMode && (
          <div className="space-y-2">
            <input
              type="text"
              value={customHandle}
              onChange={(e) => setCustomHandle(e.target.value)}
              placeholder="Custom @handle or name"
              className="w-full h-10 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-3 text-xs text-white"
            />
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Custom URL (e.g. https://playvibe.app/@mychannel)"
              className="w-full h-10 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-3 text-xs text-white"
            />
          </div>
        )}

        {/* Official Channel Pass Card */}
        <div className="rounded-3xl bg-gradient-to-b from-[#0D1021] via-[#171B36] to-[#0D1021] border border-cyan-500/40 p-5 text-center space-y-3.5 shadow-[0_0_30px_rgba(0,210,255,0.2)]">
          <div className="flex items-center justify-between">
            <BrandLogo size="sm" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#00D2FF] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Verified Pass
            </span>
          </div>

          <div className="flex flex-col items-center">
            <SmartImage
              src={channel.avatar}
              alt={activeName}
              className="w-14 h-14 rounded-full object-cover ring-2 ring-[#00D2FF] mb-1.5"
            />
            <div className="flex items-center gap-1.5">
              <h3 className="text-lg font-extrabold text-white">{activeName}</h3>
              {channel.verified && <BadgeCheck className="w-4 h-4 text-[#00D2FF]" />}
            </div>
            <p className="text-xs font-mono-tabular text-slate-400">
              @{activeHandle} · {formatCompactCount(channel.followers)} Vibers
            </p>
          </div>

          {/* Rounded-Dot Scannable SVG QR Code with Creator's Circular Logo Centered Inside */}
          <div className="relative mx-auto w-52 h-52 rounded-2xl bg-white p-3 shadow-inner flex items-center justify-center">
            {qrMatrix ? (
              <svg
                viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                className="w-full h-full"
                aria-label={`QR Code for ${activeHandle}`}
              >
                {Array.from({ length: qrMatrix.size }).map((_, r) =>
                  Array.from({ length: qrMatrix.size }).map((__, c) => {
                    const bit = qrMatrix.data[r * qrMatrix.size + c];
                    if (!bit) return null;
                    const centerLow = Math.floor(qrMatrix.size * 0.35);
                    const centerHigh = Math.ceil(qrMatrix.size * 0.65);
                    if (r >= centerLow && r <= centerHigh && c >= centerLow && c <= centerHigh) {
                      return null;
                    }
                    if (isFinderZone(r, c, qrMatrix.size)) {
                      return (
                        <rect
                          key={`${r}-${c}`}
                          x={c + 0.05}
                          y={r + 0.05}
                          width={0.9}
                          height={0.9}
                          rx={0.22}
                          fill="#0D1021"
                        />
                      );
                    }
                    return (
                      <circle
                        key={`${r}-${c}`}
                        cx={c + 0.5}
                        cy={r + 0.5}
                        r={0.41}
                        fill="#0D1021"
                      />
                    );
                  })
                )}
              </svg>
            ) : (
              <span className="text-xs text-slate-700">Generating QR...</span>
            )}

            {/* Specific Creator's Own Circular Channel Logo Centered Inside QR */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-12 h-12 rounded-full bg-white p-1 shadow-md ring-2 ring-[#00D2FF]">
                <SmartImage
                  src={channel.avatar}
                  alt={activeName}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] font-mono-tabular text-[#00D2FF] truncate">{targetUrl}</p>

          {/* Code-128 Style Barcode Strip */}
          <div className="rounded-xl bg-white px-4 py-2.5 text-center">
            <svg viewBox="0 0 240 42" className="w-full h-9" aria-label={`Barcode ${channelIdCode}`}>
              {(() => {
                const total = barcodeWidths.reduce((a, b) => a + b, 0);
                let x = 0;
                return barcodeWidths.map((w, idx) => {
                  const rectWidth = (w / total) * 240;
                  const currentX = x;
                  x += rectWidth;
                  if (idx % 2 === 0) {
                    return <rect key={idx} x={currentX} y={0} width={Math.max(1, rectWidth)} height={42} fill="#0D1021" />;
                  }
                  return null;
                });
              })()}
            </svg>
            <p className="text-[11px] font-mono-tabular font-bold tracking-[0.2em] text-[#0D1021] mt-1">
              {channelIdCode}
            </p>
          </div>
        </div>

        {/* Copy Link, WhatsApp, Download & Share Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopyChannelLink}
            className="h-10 rounded-xl bg-[#0D1021] hover:bg-white/10 border border-cyan-500/30 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-[#00D2FF]" />
            <span>Copy Link 🔗</span>
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Check out ${activeName} (@${activeHandle}) on PlayVibe: ${shareDeepLink}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/45 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>WhatsApp 🟢</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadCard}
            className="h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4 text-[#00D2FF]" />
            <span>Download PNG 📥</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="h-11 rounded-xl pv-gradient-bg text-xs font-bold text-white flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            <span>Share 📲</span>
          </button>
        </div>
      </div>
    </div>
  );
};
