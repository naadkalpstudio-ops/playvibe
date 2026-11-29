import React, { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  cacheKey?: string;
}

const OFFLINE_IMG_CACHE_PREFIX = 'pv_offline_img_';

function getCachedDataUrl(key?: string): string {
  if (!key) return '';
  try {
    return localStorage.getItem(`${OFFLINE_IMG_CACHE_PREFIX}${key}`) || '';
  } catch {
    return '';
  }
}

function setCachedDataUrl(key: string, dataUrl: string) {
  try {
    if (dataUrl.startsWith('data:image/') && dataUrl.length < 280000) {
      localStorage.setItem(`${OFFLINE_IMG_CACHE_PREFIX}${key}`, dataUrl);
    }
  } catch {
    // ignore storage limit
  }
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
  cacheKey,
  ...rest
}) => {
  const effectiveKey = cacheKey || (src && !src.startsWith('blob:') ? src.slice(-48) : '');
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => src || getCachedDataUrl(effectiveKey));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (src) {
      setResolvedSrc(src);
      if (src.startsWith('data:image/') && effectiveKey) {
        setCachedDataUrl(effectiveKey, src);
      }
    } else {
      const cached = getCachedDataUrl(effectiveKey);
      setResolvedSrc(cached);
    }
  }, [src, effectiveKey]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (effectiveKey && resolvedSrc && !resolvedSrc.startsWith('data:image/')) {
      try {
        const c = document.createElement('canvas');
        c.width = Math.min(320, img.naturalWidth || 320);
        const ratio = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 9 / 16;
        c.height = Math.round(c.width * ratio);
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          setCachedDataUrl(effectiveKey, c.toDataURL('image/jpeg', 0.72));
        }
      } catch {
        // cross-origin image skip
      }
    }
  };

  const handleError = () => {
    const cached = getCachedDataUrl(effectiveKey);
    if (cached && cached !== resolvedSrc) {
      setResolvedSrc(cached);
      return;
    }
    setFailed(true);
  };

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1E1442] via-[#13172E] to-[#331347] text-slate-200 p-3 text-center ${className}`}
        role="img"
        aria-label={alt || fallbackTitle || 'PlayVibe preview'}
      >
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#00D2FF] via-[#8B5CF6] to-[#EC4899] flex items-center justify-center mb-1.5 shadow-lg">
          <Film className="w-5 h-5 text-white" />
        </div>
        {fallbackTitle && (
          <span className="text-[11px] font-bold line-clamp-2 text-white/90">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt || ''}
      referrerPolicy="no-referrer"
      onLoad={handleLoad}
      onError={handleError}
      className={className}
      {...rest}
    />
  );
};
