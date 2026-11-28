import React from 'react';

export const PLAYVIBE_COMPANY_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="pvLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#00D2FF"/>
        <stop offset="52%" stop-color="#8B5CF6"/>
        <stop offset="100%" stop-color="#EC4899"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="30" fill="url(#pvLogoGrad)"/>
    <path d="M46 35.5C46 32.3 49.5 30.4 52.2 32.1L86.4 53.6C88.9 55.2 88.9 58.8 86.4 60.4L52.2 81.9C49.5 83.6 46 81.7 46 78.5V35.5Z" fill="#FFFFFF"/>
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
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showText = true }) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-[20px]';

  return (
    <span className="inline-flex items-center gap-2 shrink-0 select-none">
      <svg
        className={`${iconDim} shrink-0 drop-shadow-[0_2px_12px_rgba(0,210,255,0.45)]`}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="playvibeBrandGrad" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00D2FF" />
            <stop offset="52%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#playvibeBrandGrad)" />
        <path
          d="M19 15.2C19 13.9 20.4 13.1 21.5 13.8L34.7 22.1C35.7 22.7 35.7 24.3 34.7 24.9L21.5 33.2C20.4 33.9 19 33.1 19 31.8V15.2Z"
          fill="#FFFFFF"
        />
      </svg>
      {showText && (
        <span className={`font-display font-extrabold tracking-tight leading-none whitespace-nowrap pv-wordmark-shift ${textSize}`}>
          PlayVibe
        </span>
      )}
    </span>
  );
};
