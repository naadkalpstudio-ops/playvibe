import React from 'react';
import { Flame, Home, Plus, Radio, User } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  isLiveActive?: boolean;
  isSignedIn?: boolean;
  userAvatar?: string;
  hidden?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onOpenUpload: () => void;
  onOpenLive: () => void;
  labels: {
    home: string;
    shorts: string;
    upload: string;
    live: string;
    you: string;
  };
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  isLiveActive = false,
  isSignedIn = false,
  userAvatar,
  hidden = false,
  onSelectTab,
  onOpenUpload,
  onOpenLive,
  labels,
}) => {
  const isHomeActive = !isLiveActive && activeTab === 'home';
  const isShortsActive = !isLiveActive && activeTab === 'vibes';
  const isYouActive = !isLiveActive && activeTab === 'you';

  return (
    <nav
      style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
      className={`fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-[#FFFFFF]/92 dark:bg-[#0B0C10]/94 backdrop-blur-xl border-t border-[#E5E7EB]/90 dark:border-white/10 px-1.5 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.45)] ${
        hidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
      aria-label="Primary Bottom Navigation"
    >
      <div className="max-w-3xl mx-auto h-full grid grid-cols-5 items-center">
        {/* 1) Home — Electric Cyan */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isHomeActive
              ? 'text-[#06B6D4] dark:text-[#22D3EE]'
              : 'text-cyan-600/80 dark:text-[#22D3EE]/75 hover:text-[#06B6D4] dark:hover:text-[#22D3EE]'
          }`}
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isHomeActive
                ? 'bg-[#06B6D4] text-[#0B0C10] shadow-[0_0_14px_rgba(6,182,212,0.78)]'
                : 'bg-[#06B6D4]/12'
            }`}
          >
            <Home className="w-[17px] h-[17px]" />
          </span>
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isHomeActive ? 'drop-shadow-[0_0_8px_rgba(34,211,238,0.65)] font-extrabold' : ''
            }`}
          >
            {labels.home}
          </span>
        </button>

        {/* 2) Vibe Shorts — Neon Coral/Pink */}
        <button
          type="button"
          onClick={() => onSelectTab('vibes')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isShortsActive
              ? 'text-[#EC4899] dark:text-[#FF4B72]'
              : 'text-pink-600/80 dark:text-[#FF4B72]/75 hover:text-[#EC4899] dark:hover:text-[#FF4B72]'
          }`}
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isShortsActive
                ? 'bg-gradient-to-r from-[#FF4B72] to-[#EC4899] text-white shadow-[0_0_16px_rgba(236,72,153,0.78)] scale-105'
                : 'bg-[#EC4899]/12'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${isShortsActive ? 'fill-white' : ''}`} />
          </span>
          <span
            className={`text-[10px] sm:text-[10.5px] font-bold mt-0.5 whitespace-nowrap leading-tight ${
              isShortsActive ? 'drop-shadow-[0_0_8px_rgba(236,72,153,0.6)] font-extrabold' : ''
            }`}
          >
            {labels.shorts}
          </span>
        </button>

        {/* 3) Unified Upload (+) */}
        <button
          type="button"
          onClick={onOpenUpload}
          className="flex flex-col items-center justify-center min-h-[44px] h-full text-[#0F0F0F] dark:text-white transition-transform hover:-translate-y-0.5 active:scale-90"
          aria-label="Upload video"
        >
          <span className="w-10 h-6 rounded-full pv-upload-rgb-glow pv-3d-upload-btn text-white flex items-center justify-center transition-transform duration-200">
            <Plus className="w-4 h-4 stroke-[2.9] drop-shadow" />
          </span>
          <span className="text-[10.5px] font-extrabold mt-0.5 whitespace-nowrap">
            {labels.upload}
          </span>
        </button>

        {/* 4) Live Video — Emerald Green */}
        <button
          type="button"
          onClick={onOpenLive}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isLiveActive
              ? 'text-[#10B981] dark:text-[#34D399]'
              : 'text-emerald-600/85 dark:text-[#34D399]/75 hover:text-[#10B981] dark:hover:text-[#34D399]'
          }`}
          aria-label="Go Live"
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isLiveActive
                ? 'bg-[#10B981] text-[#0B0C10] shadow-[0_0_16px_rgba(16,185,129,0.78)] scale-105'
                : 'bg-[#10B981]/12'
            }`}
          >
            <Radio className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isLiveActive ? 'font-extrabold drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]' : ''
            }`}
          >
            {labels.live}
          </span>
        </button>

        {/* 5) You — Amber Gold */}
        <button
          type="button"
          onClick={() => onSelectTab('you')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isYouActive
              ? 'text-[#D97706] dark:text-[#FBBF24]'
              : 'text-amber-600/85 dark:text-[#F59E0B]/80 hover:text-[#D97706] dark:hover:text-[#FBBF24]'
          }`}
          aria-label={labels.you}
        >
          {isSignedIn && userAvatar ? (
            <img
              src={userAvatar}
              alt={labels.you}
              referrerPolicy="no-referrer"
              className={`w-5 h-5 rounded-full object-cover border transition-all ${
                isYouActive
                  ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/60 shadow-[0_0_12px_rgba(245,158,11,0.75)]'
                  : 'border-[#F59E0B]/45'
              }`}
            />
          ) : (
            <span
              className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
                isYouActive
                  ? 'bg-[#F59E0B] text-[#0B0C10] shadow-[0_0_14px_rgba(245,158,11,0.78)]'
                  : 'bg-[#F59E0B]/12'
              }`}
            >
              <User className="w-[17px] h-[17px]" />
            </span>
          )}
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isYouActive ? 'drop-shadow-[0_0_8px_rgba(245,158,11,0.6)] font-extrabold' : ''
            }`}
          >
            {labels.you}
          </span>
        </button>
      </div>
    </nav>
  );
};
