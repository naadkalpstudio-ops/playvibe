import React from 'react';

export const PLAYVIBE_COMPANY_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="pvObsidian" x1="8%" y1="6%" x2="94%" y2="94%">
        <stop offset="0%" stop-color="#11182C"/>
        <stop offset="50%" stop-color="#080B14"/>
        <stop offset="100%" stop-color="#05070E"/>
      </linearGradient>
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
    <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#pvObsidian)" stroke="url(#pvRim)" stroke-width="3.2"/>
    <rect x="9" y="9" width="102" height="102" rx="24" fill="none" stroke="url(#pvRim)" stroke-opacity="0.45" stroke-width="1.2"/>
    <path d="M41 30 C41 25.5 46.2 22.8 50.1 25.2 L88.2 48.8 C93.5 52.1 93.5 67.9 88.2 71.2 L50.1 94.8 C46.2 97.2 41 94.5 41 90 Z" fill="url(#pvEmblem)" fill-opacity="0.34" stroke="url(#pvRim)" stroke-width="3.2"/>
    <path d="M17 60 H26 L33 48 L41 74 L51 37 L61 79 L70 46 L78 68 L85 60 H103" fill="none" stroke="url(#pvWave)" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>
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
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      className={`${className} shrink-0 drop-shadow-[0_3px_10px_rgba(0,240,255,0.28)]`}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-obsidian`} x1="10" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#11182C" />
          <stop offset="50%" stopColor="#080B14" />
          <stop offset="100%" stopColor="#05070E" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="6" y1="6" x2="114" y2="114" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="52%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id={`${uid}-wave`} x1="17" y1="60" x2="103" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="112"
        height="112"
        rx="28"
        fill={`url(#${uid}-obsidian)`}
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3.2"
      />
      <rect
        x="9"
        y="9"
        width="102"
        height="102"
        rx="24"
        stroke={`url(#${uid}-rim)`}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <path
        d="M41 30 C41 25.5 46.2 22.8 50.1 25.2 L88.2 48.8 C93.5 52.1 93.5 67.9 88.2 71.2 L50.1 94.8 C46.2 97.2 41 94.5 41 90 Z"
        fill={`url(#${uid}-rim)`}
        fillOpacity="0.34"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3.2"
      />
      <path
        d="M17 60 H26 L33 48 L41 74 L51 37 L61 79 L70 46 L78 68 L85 60 H103"
        stroke={`url(#${uid}-wave)`}
        strokeWidth="5"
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

      {/* Center 3D Squircle Emblem + Brand Lockup */}
      <div className="relative z-10 flex flex-col items-center gap-4 pv-preserve-3d">
        <div
          className="pv-splash-emblem-3d relative p-[2.5px] rounded-[30px]"
          style={{
            background: 'linear-gradient(135deg, #06B6D4 0%, #3B82F6 48%, #7C3AED 100%)',
            boxShadow:
              '0 20px 50px -10px rgba(6, 182, 212, 0.45), 0 12px 38px -8px rgba(124, 58, 237, 0.52), inset 0 1px 2px rgba(255,255,255,0.45)',
          }}
        >
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[27.5px] bg-[#080B14] flex items-center justify-center relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-35"
              style={{
                background:
                  'linear-gradient(145deg, rgba(6,182,212,0.28) 0%, transparent 48%, rgba(124,58,237,0.32) 100%)',
              }}
            />
            <BrandLogoSVG className="w-16 h-16 sm:w-20 sm:h-20 relative z-10" />
          </div>
        </div>

        <div className="pv-splash-text-rise flex flex-col items-center gap-2">
          <span className="font-display font-extrabold text-[26px] sm:text-[30px] tracking-tight leading-none text-white">
            Play<span className="pv-gradient-text">Vibe</span>
          </span>
          <div className="w-24 h-1 rounded-full pv-progress-flow mx-auto shadow-[0_0_12px_rgba(6,182,212,0.55)]" />
        </div>
      </div>
    </div>
  );
};
