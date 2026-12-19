import React, { useEffect, useRef } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { OwnerAdSettings } from '../types';

interface AdSlotContainerProps {
  slotId: 'ad-slot-home-feed' | 'ad-slot-pre-roll' | 'ad-slot-watch-below' | 'ad-slot-bottom-banner';
  ownerAds: OwnerAdSettings;
  label?: string;
  className?: string;
  isAdFree?: boolean;
  showPlaceholder?: boolean;
  onJoinVipHint?: () => void;
}

export const AdSlotContainer: React.FC<AdSlotContainerProps> = ({
  slotId,
  ownerAds,
  label = 'Sponsored',
  className = '',
  isAdFree = false,
  showPlaceholder = false,
  onJoinVipHint,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const insRef = useRef<HTMLModElement>(null);

  const isBottomBanner = slotId === 'ad-slot-bottom-banner';
  const pubId = (ownerAds?.adsensePublisherId || '').trim();
  const bannerSlotId = (ownerAds?.adsenseBannerSlotId || '').trim();
  const hasBottomBanner =
    isBottomBanner && !isAdFree && Boolean(ownerAds?.bottomBannerEnabled);
  const hasValidPubId = /^ca-pub-\d{8,}$/i.test(pubId);

  const scriptContent =
    (slotId === 'ad-slot-home-feed'
      ? ownerAds?.homeFeedScript
      : slotId === 'ad-slot-pre-roll'
      ? ownerAds?.preRollScript
      : slotId === 'ad-slot-watch-below'
      ? ownerAds?.watchBelowScript
      : '') || '';

  const hasCustomAd = !isAdFree && Boolean(ownerAds?.adsEnabled) && scriptContent.trim().length > 0;
  const shouldShowPlaceholder = !isAdFree && !hasCustomAd && !hasBottomBanner && showPlaceholder;

  useEffect(() => {
    if (!hasBottomBanner || !hasValidPubId) return;
    const scriptId = 'pv-adsense-sdk';
    if (!document.getElementById(scriptId)) {
      const s = document.createElement('script');
      s.id = scriptId;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(pubId)}`;
      s.onerror = () => {
        // ignore ad-blocker / sandbox load errors
      };
      document.head.appendChild(s);
    }
    if (!bannerSlotId || !insRef.current || insRef.current.getAttribute('data-adsbygoogle-status')) {
      return;
    }
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // ignore sandbox ad-blocker errors
    }
  }, [hasBottomBanner, hasValidPubId, pubId, bannerSlotId]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.innerHTML = '';
    if (!hasCustomAd) return;

    const range = document.createRange();
    range.selectNode(el);
    try {
      const frag = range.createContextualFragment(scriptContent);
      frag.querySelectorAll('script[src]').forEach((sc) => {
        sc.setAttribute('crossorigin', 'anonymous');
        sc.addEventListener('error', () => {
          // ignore blocked or failing external ad script errors
        });
      });
      el.appendChild(frag);
    } catch {
      el.textContent = scriptContent;
    }
  }, [hasCustomAd, scriptContent]);

  if (isAdFree || (!hasCustomAd && !shouldShowPlaceholder && !hasBottomBanner)) {
    return null;
  }

  if (hasBottomBanner) {
    return (
      <aside
        id={slotId}
        aria-label="Google AdSense Bottom Banner"
        className={`rounded-2xl bg-[#F8FAFC] dark:bg-[#13172B] border border-[#E5E7EB] dark:border-cyan-500/25 px-3.5 py-2.5 text-[#0F0F0F] dark:text-white ${className}`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
            Ad · Banner
          </span>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
            {label}
          </span>
        </div>
        {hasValidPubId && bannerSlotId ? (
          <ins
            ref={insRef}
            className="adsbygoogle block w-full min-h-[50px]"
            data-ad-client={pubId}
            data-ad-slot={bannerSlotId}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        ) : (
          <div className="flex items-center justify-between gap-3 py-1">
            <p className="text-xs font-bold truncate">
              Support PlayVibe Creators
            </p>
            {onJoinVipHint && (
              <button
                type="button"
                onClick={onJoinVipHint}
                className="h-7 px-2.5 rounded-full bg-amber-400/15 border border-amber-400/45 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
              >
                <Crown className="w-3 h-3" />
                <span>VIP Ad-Free</span>
              </button>
            )}
          </div>
        )}
      </aside>
    );
  }

  if (shouldShowPlaceholder) {
    return (
      <aside
        id={`${slotId}-placeholder`}
        aria-label="Sponsored AdSense Banner"
        className={`rounded-2xl bg-[#F8FAFC] dark:bg-[#13172B] border border-[#E5E7EB] dark:border-white/10 px-3.5 py-3 flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 via-purple-500/20 to-amber-500/20 border border-[#00D2FF]/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                {label}
              </span>
              <span className="text-[10px] font-semibold text-slate-400 truncate">
                Sponsored · PlayVibe Partner Network
              </span>
            </div>
            <p className="text-xs font-bold text-[#0F0F0F] dark:text-white truncate mt-0.5">
              Support Creators &amp; Unlock Ad-Free PlayVibe
            </p>
          </div>
        </div>

        {onJoinVipHint && (
          <button
            type="button"
            onClick={onJoinVipHint}
            className="h-8 px-3 rounded-full bg-amber-400/15 border border-amber-400/45 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 hover:bg-amber-400/25 transition-colors"
          >
            <Crown className="w-3 h-3" />
            <span>VIP Ad-Free</span>
          </button>
        )}
      </aside>
    );
  }

  return (
    <div
      id={slotId}
      className={`rounded-2xl bg-[#131222] dark:bg-[#131222] border border-fuchsia-500/20 p-3 text-xs text-slate-300 ${className}`}
    >
      <div className="flex items-center justify-between mb-1.5 text-[10px] uppercase tracking-wider text-slate-400">
        <span>{label}</span>
        <span>PlayVibe Ad Network</span>
      </div>
      <div ref={hostRef} className="min-h-[48px] overflow-hidden" />
    </div>
  );
};
