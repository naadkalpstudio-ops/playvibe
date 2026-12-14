import React from 'react';

export const PLAYVIBE_COMPANY_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="pvRim" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#00F0FF"/>
        <stop offset="52%" stop-color="#8B5CF6"/>
        <stop offset="100%" stop-color="#7C3AED"/>
      </linearGradient>
      <linearGradient id="pvEmblem" x1="15%" y1="15%" x2="92%" y2="85%">
        <stop offset="0%" stop-color="#00F0FF"/>
        <stop offset="52%" stop-color="#8B5CF6"/>
        <stop offset="100%" stop-color="#7C3AED"/>
      </linearGradient>
      <linearGradient id="pvWave" x1="0%" y1="50%" x2="100%" y2="50%">
        <stop offset="0%" stop-color="#00F0FF"/>
        <stop offset="55%" stop-color="#C4B5FD"/>
        <stop offset="100%" stop-color="#8B5CF6"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="120" height="120" fill="#05060A"/>
    <path d="M40 31 C40 26.8 44.9 24.3 48.6 26.5 L84.8 48.8 C89.8 52 89.8 68 84.8 71.2 L48.6 93.5 C44.9 95.7 40 93.2 40 89 Z" fill="url(#pvEmblem)" fill-opacity="0.34" stroke="url(#pvRim)" stroke-width="3.6"/>
    <path d="M24 60 H31 L37 47 L45 75 L54 36 L63 82 L72 45 L80 69 L87 60 H96" fill="none" stroke="url(#pvWave)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
)}`;

export function makeChannelAvatar(label: string, c1: string, c2: string): string {
  const initials = label
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="48" fill="url(#g)"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="34">${initials}</text>
    </svg>`
  )}`;
}

interface BrandLogoProps {
  size?: 'sm' | 'header' | 'md' | 'lg';
  showText?: boolean;
  darkBackground?: boolean;
}

export const BrandLogoSVG: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const rimId = `pvRim-${uid}`;
  const prismId = `pvPrism-${uid}`;
  const waveId = `pvWave-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      aria-hidden="true"
      className={`${className} shrink-0 drop-shadow-[0_3px_12px_rgba(0,240,255,0.34)]`}
    >
      <defs>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="52%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={prismId} x1="15%" y1="15%" x2="92%" y2="85%">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="55%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={waveId} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="112"
        height="112"
        rx="28"
        fill="#0B0C10"
        stroke={`url(#${rimId})`}
        strokeWidth="3.5"
      />
      <path
        d="M40 31 C40 26.8 44.9 24.3 48.6 26.5 L85.5 48.8 C90.4 52 90.4 68 85.5 71.2 L48.6 93.5 C44.9 95.7 40 93.2 40 89 Z"
        fill={`url(#${prismId})`}
        fillOpacity="0.34"
        stroke={`url(#${rimId})`}
        strokeWidth="3.8"
      />
      <path
        d="M22 60 H30 L37 46 L45 76 L54 35 L63 83 L72 44 L80 69 L88 60 H98"
        fill="none"
        stroke={`url(#${waveId})`}
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'header',
  showText = true,
  darkBackground = false,
}) => {
  const iconDim =
    size === 'sm'
      ? 'w-6 h-6'
      : size === 'lg'
      ? 'w-14 h-14'
      : 'w-7 h-7';
  const textSize =
    size === 'sm'
      ? 'text-[16px]'
      : size === 'lg'
      ? 'text-[28px]'
      : 'text-[18px]';

  return (
    <span className="inline-flex items-center gap-2 shrink-0 select-none">
      <BrandLogoSVG className={iconDim} />
      {showText && (
        <span
          className={`font-display font-extrabold tracking-tight leading-none whitespace-nowrap ${textSize} ${
            darkBackground ? 'text-white' : 'text-[#0F0F0F] dark:text-white'
          }`}
        >
          Play<span className="pv-gradient-text">Vibe</span>
        </span>
      )}
    </span>
  );
};

const SPLASH_STREAKS = [
  { top: '26%', left: '14%', width: '88px', rotate: '-18deg', delay: '0ms', color: '#06B6D4' },
  { top: '34%', left: '64%', width: '104px', rotate: '12deg', delay: '120ms', color: '#7C3AED' },
  { top: '44%', left: '8%', width: '120px', rotate: '-8deg', delay: '220ms', color: '#38BDF8' },
  { top: '56%', left: '68%', width: '96px', rotate: '-14deg', delay: '60ms', color: '#A855F7' },
  { top: '66%', left: '18%', width: '110px', rotate: '16deg', delay: '180ms', color: '#06B6D4' },
  { top: '72%', left: '58%', width: '84px', rotate: '9deg', delay: '280ms', color: '#7C3AED' },
  { top: '38%', left: '22%', width: '70px', rotate: '22deg', delay: '320ms', color: '#22D3EE' },
  { top: '60%', left: '72%', width: '78px', rotate: '-20deg', delay: '160ms', color: '#C084FC' },
];

export const LaunchSplash: React.FC<{ visible: boolean; exiting?: boolean }> = ({
  visible,
  exiting = false,
}) => {
  if (!visible) return null;
  return (
    <div
      className={`fixed inset-0 z-[10000] bg-[#060913] flex flex-col items-center justify-center px-6 select-none overflow-hidden pv-perspective-1000 transition-all duration-300 ease-out ${
        exiting
          ? 'opacity-0 scale-115 pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
      aria-label="PlayVibe Launching"
    >
      {/* Ambient Cyan-to-Violet 3D Radial Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[340px] h-[340px] rounded-full blur-[84px] opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(6,182,212,0.55) 0%, rgba(124,58,237,0.48) 52%, transparent 78%)',
        }}
      />

      {/* Particle Light Streaks */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SPLASH_STREAKS.map((streak, i) => (
          <span
            key={i}
            className="pv-splash-streak absolute h-[2px] rounded-full"
            style={{
              top: streak.top,
              left: streak.left,
              width: streak.width,
              rotate: streak.rotate,
              animationDelay: streak.delay,
              background: `linear-gradient(90deg, transparent 0%, ${streak.color} 60%, #FFFFFF 100%)`,
              boxShadow: `0 0 10px ${streak.color}`,
            }}
          />
        ))}
      </div>

      {/* Center 3D Squircle Emblem + 3D Animated Brand Title, Subtitle & Tagline */}
      <div className="relative z-10 flex flex-col items-center gap-4 text-center pv-preserve-3d">
        <div
          className="pv-splash-emblem-3d relative rounded-[28px]"
          style={{
            filter:
              'drop-shadow(0 20px 44px rgba(6, 182, 212, 0.45)) drop-shadow(0 12px 32px rgba(124, 58, 237, 0.5))',
          }}
        >
          <img
            src="/pwa-512x512.png"
            alt="PlayVibe"
            referrerPolicy="no-referrer"
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-[26px] object-contain"
          />
        </div>

        <div className="flex flex-col items-center gap-2 max-w-xs">
          <h1 className="pv-splash-text-rise pv-splash-title-3d font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight leading-none text-white">
            Play<span className="pv-gradient-text">Vibe</span>
          </h1>
          <p className="pv-splash-sub-rise text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#38BDF8] drop-shadow-[0_0_10px_rgba(6,182,212,0.55)]">
            LONG VIDEOS • SHORTS • LIVE STREAM
          </p>
          <p className="pv-splash-tag-rise text-xs font-medium text-slate-300/95 tracking-wide">
            Upload, Watch &amp; Share Videos Anytime
          </p>
          <div className="pv-splash-tag-rise w-28 h-1 rounded-full pv-progress-flow mx-auto mt-1 shadow-[0_0_12px_rgba(6,182,212,0.6)]" />
        </div>
      </div>
    </div>
  );
};
