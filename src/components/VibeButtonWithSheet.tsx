import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  ChevronDown,
  Handshake,
  X,
} from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import { AlertLevel } from '../types';
import { SmartImage } from './SmartImage';

interface VibeButtonWithSheetProps {
  channelId: string;
  channelName: string;
  channelHandle?: string;
  channelAvatar?: string;
  isVibing: boolean;
  alertLevel?: AlertLevel;
  variant?: 'watch' | 'profile' | 'compact' | 'card';
  tr?: TranslationMap;
  onRequireSignIn?: (reason: string) => boolean;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onToast?: (msg: string) => void;
  className?: string;
}

const ALERT_OPTIONS: {
  level: AlertLevel;
  label: string;
  desc: string;
  icon: 'all' | 'personalized' | 'none';
}[] = [
  {
    level: 'All Alerts',
    label: 'All',
    desc: 'Receive notifications for every new Video & Vibe Short',
    icon: 'all',
  },
  {
    level: 'Top Picks',
    label: 'Personalized',
    desc: 'Receive occasional notifications for top uploads',
    icon: 'personalized',
  },
  {
    level: 'Off',
    label: 'None',
    desc: 'Mute notifications while staying in Vibing',
    icon: 'none',
  },
];

export const VibeButtonWithSheet: React.FC<VibeButtonWithSheetProps> = ({
  channelId,
  channelName,
  channelHandle,
  channelAvatar,
  isVibing,
  alertLevel = 'Top Picks',
  variant = 'watch',
  tr = DEFAULT_TR,
  onRequireSignIn,
  onToggleVibe,
  onChangeAlert,
  onToast,
  className = '',
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  const renderBellIcon = (lvl: AlertLevel, iconClass: string) => {
    if (lvl === 'All Alerts') {
      return <BellRing className={`${iconClass} fill-current text-[#00D2FF]`} />;
    }
    if (lvl === 'Off') {
      return <BellOff className={`${iconClass} text-slate-400`} />;
    }
    return <Bell className={`${iconClass} text-[#0284C7] dark:text-[#00D2FF]`} />;
  };

  const handleMainClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isVibing) {
      if (onRequireSignIn && !onRequireSignIn('Vibe with this creator')) return;
      onToggleVibe(channelId);
      onToast?.(`Added ${channelName} to Vibing · Personalized alerts 🔔`);
      return;
    }
    setSheetOpen(true);
  };

  const handleSelectAlert = (e: React.MouseEvent, lvl: AlertLevel, label: string) => {
    e.stopPropagation();
    onChangeAlert(channelId, lvl);
    setSheetOpen(false);
    onToast?.(
      lvl === 'All Alerts'
        ? `${channelName} notifications set to All 🔔`
        : lvl === 'Top Picks'
        ? `${channelName} notifications set to Personalized 🔔`
        : `${channelName} notifications muted 🔕`
    );
    void label;
  };

  const handleUnvibe = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSheetOpen(false);
    onToggleVibe(channelId);
    onToast?.(`Removed ${channelName} from Vibing`);
  };

  const buttonSizing =
    variant === 'profile'
      ? 'h-10 px-4 text-xs'
      : variant === 'compact'
      ? 'h-7 px-2.5 text-[11px]'
      : variant === 'card'
      ? 'w-full h-8 px-2.5 text-[11px]'
      : 'h-9 px-3.5 text-xs';

  const iconSize = variant === 'compact' || variant === 'card' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <>
      <button
        type="button"
        onClick={handleMainClick}
        className={`rounded-full font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95 ${buttonSizing} ${
          isVibing
            ? 'bg-slate-100 dark:bg-[#1E293B] border border-[#0284C7]/60 dark:border-[#00E5FF]/80 text-slate-900 dark:text-[#00E5FF] shadow-sm'
            : 'pv-vibe-dynamic text-white shadow-md shadow-pink-500/25'
        } ${className}`}
        aria-label={isVibing ? `Vibing ${channelName} notification preferences` : `Vibe with ${channelName}`}
      >
        {isVibing ? (
          <>
            {renderBellIcon(alertLevel, iconSize)}
            <span>{tr.vibingBtn}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </>
        ) : (
          <>
            <Handshake className={`${iconSize} shrink-0`} />
            <span>{tr.vibeBtn}</span>
          </>
        )}
      </button>

      {sheetOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Notification preferences"
            onClick={(e) => {
              e.stopPropagation();
              setSheetOpen(false);
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#151932] border-t sm:border border-slate-200 dark:border-cyan-500/35 text-slate-900 dark:text-white p-4 pb-6 sm:p-5 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag indicator bar for mobile */}
              <div className="mx-auto w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 sm:hidden" />

              <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  {channelAvatar ? (
                    <SmartImage
                      src={channelAvatar}
                      alt={channelName}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-[#00D2FF]/50 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full pv-gradient-bg text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {channelName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate">{channelName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {channelHandle ? `@${channelHandle} · ` : ''}Notifications
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSheetOpen(false);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Close notification options"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                {ALERT_OPTIONS.map((opt) => {
                  const selected = alertLevel === opt.level;
                  return (
                    <button
                      key={opt.level}
                      type="button"
                      onClick={(e) => handleSelectAlert(e, opt.level, opt.label)}
                      className={`w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors ${
                        selected
                          ? 'bg-cyan-50 dark:bg-[#0D1021] border border-[#0284C7]/45 dark:border-[#00D2FF]/60'
                          : 'hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#0284C7]/15 dark:bg-[#00D2FF]/20 text-[#0284C7] dark:text-[#00D2FF]'
                              : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.icon === 'all' ? (
                            <BellRing className="w-4 h-4 fill-current" />
                          ) : opt.icon === 'none' ? (
                            <BellOff className="w-4 h-4" />
                          ) : (
                            <Bell className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {opt.desc}
                          </p>
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                      )}
                    </button>
                  );
                })}

                <div className="pt-1 border-t border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={handleUnvibe}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <X className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-rose-600 dark:text-rose-400">
                          Unvibe
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Leave {channelName}&apos;s Vibing list
                        </p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
