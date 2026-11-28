import React from 'react';
import { Flame, Home, Plus, Radio, User } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCreate: () => void;
  labels: {
    home: string;
    vibes: string;
    vibing: string;
    you: string;
  };
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCreate,
  labels,
}) => {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 h-[54px] bg-[#0D1021]/95 dark:bg-[#0D1021]/95 bg-white/95 backdrop-blur-lg border-t border-cyan-500/20 dark:border-cyan-500/20 border-slate-200 px-2"
      aria-label="Primary Bottom Navigation"
    >
      <div className="max-w-3xl mx-auto h-full grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'home'
              ? 'text-[#00D2FF]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">{labels.home}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('vibes')}
          className="flex flex-col items-center justify-center h-full transition-transform active:scale-95"
        >
          <span
            className={`w-7 h-6 rounded-lg flex items-center justify-center shadow-md ${
              activeTab === 'vibes' ? 'scale-110 shadow-orange-500/50' : 'opacity-90'
            }`}
            style={{ background: 'linear-gradient(135deg, #FF3D00, #FF9100, #FFD600)' }}
          >
            <Flame className="w-4 h-4 text-white fill-white" />
          </span>
          <span
            className={`text-[10px] font-extrabold mt-0.5 whitespace-nowrap ${
              activeTab === 'vibes' ? 'text-amber-400' : 'text-orange-400'
            }`}
          >
            {labels.vibes}
          </span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenCreate}
            className="w-11 h-9 rounded-2xl pv-vibe-dynamic text-white flex items-center justify-center shadow-[0_0_18px_rgba(0,210,255,0.45)] active:scale-95 transition-transform"
            aria-label="Upload Video or Short"
          >
            <Plus className="w-6 h-6 stroke-[2.6]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('vibing')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'vibing'
              ? 'text-[#00D2FF]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Radio className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">{labels.vibing}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('you')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'you'
              ? 'text-[#00D2FF]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">{labels.you}</span>
        </button>
      </div>
    </nav>
  );
};
