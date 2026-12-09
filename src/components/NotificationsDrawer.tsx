import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { NotificationItem } from '../types';
import { SmartImage } from './SmartImage';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (n: NotificationItem) => void;
  onClose: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  onClose,
}) => {
  if (!open) return null;

  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadCount = safeNotifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-[9992] flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-sm h-[100dvh] bg-white dark:bg-[#090D16] border-l border-slate-200 dark:border-cyan-500/30 text-slate-900 dark:text-white flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
            <h2 className="text-base font-extrabold">Notifications</h2>
            {unreadCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-pink-500 text-white text-[11px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0284C7] dark:text-[#00D2FF] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 pb-24 space-y-2">
          {safeNotifications.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Bell className="w-10 h-10 mx-auto opacity-40" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No notifications yet</p>
              <p className="text-xs max-w-[240px] mx-auto">
                Tap Vibe on your favorite creators and choose All or Personalized to see new uploads here.
              </p>
            </div>
          ) : (
            safeNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNotification(n)}
                className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-start gap-2.5 ${
                  n.read
                    ? 'bg-slate-50/70 dark:bg-[#111728]/60 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300'
                    : 'bg-cyan-50/60 dark:bg-[#151932] border-[#0284C7]/35 dark:border-[#00D2FF]/45 text-slate-900 dark:text-white shadow-sm'
                }`}
              >
                {/* Unread dot + Creator avatar */}
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      n.read ? 'bg-transparent' : 'bg-[#00D2FF]'
                    }`}
                  />
                  {n.channelAvatar ? (
                    <SmartImage
                      src={n.channelAvatar}
                      alt={n.channelName}
                      className="w-9 h-9 rounded-full object-cover ring-1.5 ring-[#00D2FF]/50"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full pv-gradient-bg text-white text-xs font-extrabold flex items-center justify-center">
                      {(n.channelName || 'PV').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Title, body & timestamp */}
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-bold leading-snug line-clamp-2">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                    {n.body}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1 text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
                    <span className="truncate font-semibold text-[#0284C7] dark:text-[#00D2FF]">
                      {n.channelName}
                    </span>
                    <span>·</span>
                    <span className="shrink-0">{n.createdAt}</span>
                  </div>
                </div>

                {/* Right-side video / Vibe Short thumbnail */}
                {n.thumbnailUrl && (
                  <div
                    className={`shrink-0 rounded-lg overflow-hidden bg-slate-900 border border-black/10 dark:border-white/15 ${
                      n.isShort ? 'w-11 aspect-[9/16]' : 'w-20 aspect-video'
                    }`}
                  >
                    <SmartImage
                      src={n.thumbnailUrl}
                      alt={n.body}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
