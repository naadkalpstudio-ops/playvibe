import React from 'react';

export const PLAYVIBE_CUSTOM_ICON_URL = '/1000118350.png';

export const PLAYVIBE_COMPANY_LOGO_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="pvNeon" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FF00A0"/>
          <stop offset="50%" stop-color="#8B5CF6"/>
          <stop offset="100%" stop-color="#00D2FF"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="#05070D"/>
      <rect x="14" y="24" width="92" height="72" rx="22" fill="url(#pvNeon)"/>
      <polygon points="50,42 50,78 80,60" fill="#FFFFFF"/>
    </svg>`
  );

export const VIBETUBE_COMPANY_LOGO_SVG = PLAYVIBE_COMPANY_LOGO_SVG;

export function makeChannelAvatar(label: string, c1 = '#FF00A0', c2 = '#00D2FF'): string {
  const ch = (label || 'P').trim().charAt(0).toUpperCase() || 'P';
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <defs>
          <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
        </defs>
        <rect width="100" height="100" rx="50" fill="url(#g)"/>
        <text x="50" y="64" font-family="sans-serif" font-size="46" font-weight="800" fill="#FFFFFF" text-anchor="middle">${ch}</text>
      </svg>`
    )
  );
}

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-9 h-9 rounded-xl';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <div
        className={`${boxClass} overflow-hidden bg-black border border-purple-500/40 shadow-[0_0_15px_rgba(139,92,246,0.45)] flex items-center justify-center shrink-0`}
      >
        <img
          src={PLAYVIBE_CUSTOM_ICON_URL}
          alt="PlayVibe"
          className="w-full h-full object-cover scale-110"
          onError={(e) => {
            e.currentTarget.src = PLAYVIBE_COMPANY_LOGO_SVG;
          }}
        />
      </div>
      {showText && (
        <span
          className={`${textClass} font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#FF00A0] via-[#8B5CF6] to-[#00D2FF]`}
        >
          PlayVibe
        </span>
      )}
    </div>
  );
};

export default BrandLogo;
