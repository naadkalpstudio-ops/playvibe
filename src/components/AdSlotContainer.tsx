import React, { useEffect, useRef } from 'react';
import { OwnerAdSettings } from '../types';

interface AdSlotContainerProps {
  slotId: 'ad-slot-home-feed' | 'ad-slot-pre-roll' | 'ad-slot-watch-below';
  ownerAds: OwnerAdSettings;
  label?: string;
  className?: string;
}

export const AdSlotContainer: React.FC<AdSlotContainerProps> = ({
  slotId,
  ownerAds,
  label = 'Sponsored',
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);

  const scriptContent =
    slotId === 'ad-slot-home-feed'
      ? ownerAds.homeFeedScript
      : slotId === 'ad-slot-pre-roll'
      ? ownerAds.preRollScript
      : ownerAds.watchBelowScript;

  const isActive = ownerAds.adsEnabled && scriptContent.trim().length > 0;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.innerHTML = '';
    if (!isActive) return;

    const range = document.createRange();
    range.selectNode(el);
    try {
      const frag = range.createContextualFragment(scriptContent);
      el.appendChild(frag);
    } catch {
      el.textContent = scriptContent;
    }
  }, [isActive, scriptContent]);

  return (
    <div
      id={slotId}
      style={{ display: isActive ? 'block' : 'none' }}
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
