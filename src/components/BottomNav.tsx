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
  onOpenCreate: () => void;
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
  onOpenCreate,
  onOpenLive,
  labels,
}) => {
  const isHomeActive = !isLiveActive && activeTab === 'home';
  const isShortsActive = !isLiveActive && activeTab === 'vibes';
  const isYouActive = !isLiveActive && activeTab === 'you';

  return (
    <nav
      style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
      className={`fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-[#FFFFFF]/88 dark:bg-[#0D1021]/88 backdrop-blur-xl border-t border-[#E5E7EB]/90 dark:border-cyan-500/25 px-1.5 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] ${
        hidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
      aria-label="Primary Bottom Navigation"
    >
      <div className="max-w-3xl mx-auto h-full grid grid-cols-5 items-center">
        {/* 1) Home (Electric Cyan #06B6D4 active glow; neutral when inactive) */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isHomeActive
              ? 'text-[#06B6D4]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isHomeActive
                ? 'bg-[#06B6D4] text-white shadow-[0_0_14px_rgba(6,182,212,0.72)]'
                : 'bg-transparent'
            }`}
          >
            <Home className="w-[18px] h-[18px]" />
          </span>
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isHomeActive ? 'text-[#06B6D4] drop-shadow-[0_0_8px_rgba(6,182,212,0.55)]' : ''
            }`}
          >
            {labels.home}
          </span>
        </button>

        {/* 2) Shorts (Hot Magenta-Pink #EC4899 active glow; neutral when inactive) */}
        <button
          type="button"
          onClick={() => onSelectTab('vibes')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isShortsActive
              ? 'text-[#EC4899]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isShortsActive
                ? 'bg-[#EC4899] text-white shadow-[0_0_16px_rgba(236,72,153,0.75)] scale-105'
                : 'bg-slate-100 dark:bg-white/10'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${isShortsActive ? 'fill-white' : ''}`} />
          </span>
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isShortsActive ? 'text-[#EC4899] drop-shadow-[0_0_8px_rgba(236,72,153,0.55)]' : ''
            }`}
          >
            {labels.shorts}
          </span>
        </button>

        {/* 3) Upload (Center "+" — ONLY button that glows continuously with all-color dynamic RGB light) */}
        <button
          type="button"
          onClick={onOpenCreate}
          className="flex flex-col items-center justify-center min-h-[44px] h-full text-[#0F0F0F] dark:text-white transition-transform hover:-translate-y-0.5 active:scale-90"
          aria-label="Upload Long Video or Short Video"
        >
          <span className="w-10 h-6 rounded-full pv-upload-rgb-glow pv-3d-upload-btn text-white flex items-center justify-center">
            <Plus className="w-4 h-4 stroke-[2.9] drop-shadow" />
          </span>
          <span className="text-[10.5px] font-extrabold mt-0.5 whitespace-nowrap">
            {labels.upload}
          </span>
        </button>

        {/* 4) Live (Clean/neutral when inactive; Neon Red-Coral #EF4444 active glow on tap) */}
        <button
          type="button"
          onClick={onOpenLive}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isLiveActive
              ? 'text-[#EF4444]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          aria-label="Go Live"
        >
          <span
            className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
              isLiveActive
                ? 'pv-live-neon-glow text-white'
                : 'bg-slate-100 dark:bg-white/10'
            }`}
          >
            <Radio className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isLiveActive ? 'text-[#EF4444] font-extrabold drop-shadow-[0_0_8px_rgba(239,68,68,0.55)]' : ''
            }`}
          >
            {labels.live}
          </span>
        </button>

        {/* 5) Login / You (Royal Violet-Purple #8B5CF6 active glow; neutral when inactive) */}
        <button
          type="button"
          onClick={() => onSelectTab('you')}
          className={`flex flex-col items-center justify-center min-h-[44px] h-full transition-all active:scale-95 ${
            isYouActive
              ? 'text-[#8B5CF6]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          aria-label={isSignedIn ? labels.you : 'Login'}
        >
          {isSignedIn && userAvatar ? (
            <img
              src={userAvatar}
              alt={labels.you}
              referrerPolicy="no-referrer"
              className={`w-5 h-5 rounded-full object-cover border transition-all ${
                isYouActive
                  ? 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/55 shadow-[0_0_12px_rgba(139,92,246,0.7)]'
                  : 'border-slate-300 dark:border-white/25'
              }`}
            />
          ) : (
            <span
              className={`w-8 h-5 rounded-full flex items-center justify-center transition-all ${
                isYouActive
                  ? 'bg-[#8B5CF6] text-white shadow-[0_0_14px_rgba(139,92,246,0.72)]'
                  : 'bg-transparent'
              }`}
            >
              <User className="w-[18px] h-[18px]" />
            </span>
          )}
          <span
            className={`text-[10.5px] font-bold mt-0.5 whitespace-nowrap ${
              isYouActive ? 'text-[#8B5CF6] drop-shadow-[0_0_8px_rgba(139,92,246,0.55)]' : ''
            }`}
          >
            {isSignedIn ? labels.you : 'Login'}
          </span>
        </button>
      </div>
    </nav>
  );
};
