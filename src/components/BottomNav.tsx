import React, { useEffect, useState } from 'react';
import { Flame, Home, Minus, Plus, Radio, Sparkles, User, Video } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  isLiveActive?: boolean;
  isSignedIn?: boolean;
  userAvatar?: string;
  hidden?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onCreateShort: () => void;
  onCreateVideo: () => void;
  onCreateLive: () => void;
  onCreatePost: () => void;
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
  onCreateShort,
  onCreateVideo,
  onCreateLive,
  onCreatePost,
  onOpenLive,
  labels,
}) => {
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  useEffect(() => {
    if (hidden) setCreateMenuOpen(false);
  }, [hidden]);

  const isHomeActive = !isLiveActive && activeTab === 'home';
  const isShortsActive = !isLiveActive && activeTab === 'vibes';
  const isYouActive = !isLiveActive && activeTab === 'you';

  const handleTabTap = (tab: AppTab) => {
    setCreateMenuOpen(false);
    onSelectTab(tab);
  };

  const handleLiveTap = () => {
    setCreateMenuOpen(false);
    onOpenLive();
  };

  return (
    <>
      {createMenuOpen && !hidden && (
        <>
          <div
            onClick={() => setCreateMenuOpen(false)}
            className="fixed inset-0 z-[84] bg-black/55 backdrop-blur-[2px]"
            aria-hidden="true"
          />
          <div
            className="fixed bottom-[68px] left-1/2 -translate-x-1/2 z-[86] w-[min(92vw,360px)] pv-create-menu-spring"
            role="dialog"
            aria-label="Create on PlayVibe"
          >
            <div className="rounded-3xl bg-[#FFFFFF]/96 dark:bg-[#12131A]/96 backdrop-blur-2xl border border-slate-200 dark:border-white/15 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between px-1.5 pb-2.5">
                <span className="text-xs font-extrabold tracking-wide uppercase text-slate-500 dark:text-slate-300">
                  Create Studio
                </span>
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-400">
                  Choose format
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onCreateShort();
                  }}
                  className="min-h-[56px] flex items-center gap-2.5 p-2.5 rounded-2xl bg-pink-500/10 hover:bg-pink-500/18 dark:bg-[#EC4899]/14 dark:hover:bg-[#EC4899]/24 border border-[#EC4899]/35 text-left transition-all active:scale-95"
                >
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF4B72] to-[#EC4899] text-white flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(236,72,153,0.45)]">
                    <Flame className="w-4 h-4 fill-white" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      Short Video
                    </p>
                    <p className="text-[10px] font-semibold text-[#EC4899] truncate">
                      Vertical Vibe
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onCreateVideo();
                  }}
                  className="min-h-[56px] flex items-center gap-2.5 p-2.5 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/18 dark:bg-[#06B6D4]/14 dark:hover:bg-[#06B6D4]/24 border border-[#06B6D4]/35 text-left transition-all active:scale-95"
                >
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#06B6D4] text-white flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(6,182,212,0.45)]">
                    <Video className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      Long Video
                    </p>
                    <p className="text-[10px] font-semibold text-[#06B6D4] dark:text-[#22D3EE] truncate">
                      16:9 HD Upload
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onCreateLive();
                  }}
                  className="min-h-[56px] flex items-center gap-2.5 p-2.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/18 dark:bg-[#10B981]/14 dark:hover:bg-[#10B981]/24 border border-[#10B981]/35 text-left transition-all active:scale-95"
                >
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#34D399] to-[#10B981] text-white flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(16,185,129,0.45)]">
                    <Radio className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      Live
                    </p>
                    <p className="text-[10px] font-semibold text-[#10B981] dark:text-[#34D399] truncate">
                      Go Live Now
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onCreatePost();
                  }}
                  className="min-h-[56px] flex items-center gap-2.5 p-2.5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/18 dark:bg-[#F59E0B]/14 dark:hover:bg-[#F59E0B]/24 border border-[#F59E0B]/35 text-left transition-all active:scale-95"
                >
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] text-[#0B0C10] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(245,158,11,0.45)]">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      Post
                    </p>
                    <p className="text-[10px] font-semibold text-[#D97706] dark:text-[#FBBF24] truncate">
                      Poll or Update
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      <nav
        style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
        className={`fixed bottom-0 left-0 right-0 ${
          createMenuOpen ? 'z-[86]' : 'z-40'
        } h-[58px] bg-[#FFFFFF]/92 dark:bg-[#0B0C10]/94 backdrop-blur-xl border-t border-[#E5E7EB]/90 dark:border-white/10 px-1.5 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.45)] ${
          hidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
        aria-label="Primary Bottom Navigation"
      >
        <div className="max-w-3xl mx-auto h-full grid grid-cols-5 items-center">
          {/* 1) Home — Electric Cyan */}
          <button
            type="button"
            onClick={() => handleTabTap('home')}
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
            onClick={() => handleTabTap('vibes')}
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

          {/* 3) Center Create (+ / −) — Multi-color Gradient opening Spring Slide-Up Menu */}
          <button
            type="button"
            onClick={() => setCreateMenuOpen((prev) => !prev)}
            className="flex flex-col items-center justify-center min-h-[44px] h-full text-[#0F0F0F] dark:text-white transition-transform hover:-translate-y-0.5 active:scale-90"
            aria-label={createMenuOpen ? 'Close Create Menu' : 'Open Create Menu'}
            aria-expanded={createMenuOpen}
          >
            <span
              className={`w-10 h-6 rounded-full pv-upload-rgb-glow pv-3d-upload-btn text-white flex items-center justify-center transition-transform duration-200 ${
                createMenuOpen ? 'scale-105 ring-2 ring-white/50' : ''
              }`}
            >
              {createMenuOpen ? (
                <Minus className="w-4 h-4 stroke-[3] drop-shadow" />
              ) : (
                <Plus className="w-4 h-4 stroke-[2.9] drop-shadow" />
              )}
            </span>
            <span className="text-[10.5px] font-extrabold mt-0.5 whitespace-nowrap">
              {createMenuOpen ? 'Close' : labels.upload}
            </span>
          </button>

          {/* 4) Live Video — Emerald Green */}
          <button
            type="button"
            onClick={handleLiveTap}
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
            onClick={() => handleTabTap('you')}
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
    </>
  );
};
