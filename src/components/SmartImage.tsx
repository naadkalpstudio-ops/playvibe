import React, { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
}

export const SmartImage: React.FC<SmartImageProps> = React.memo(
  ({
    src,
    alt,
    className = '',
    fallbackTitle,
    loading = 'lazy',
    decoding = 'async',
    ...rest
  }) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      setFailed(false);
    }, [src]);

    if (!src || failed) {
      return (
        <div
          className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1B1635] via-[#131222] to-[#261439] text-slate-300 p-3 text-center ${className}`}
          role="img"
          aria-label={alt || fallbackTitle || 'Media preview'}
        >
          <Film className="w-6 h-6 text-fuchsia-400/80 mb-1.5" />
          {fallbackTitle && (
            <span className="text-[11px] font-medium line-clamp-2 opacity-80">{fallbackTitle}</span>
          )}
        </div>
      );
    }

    return (
      <img
        src={src}
        alt={alt || ''}
        loading={loading}
        decoding={decoding}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
        {...rest}
      />
    );
  }
);

