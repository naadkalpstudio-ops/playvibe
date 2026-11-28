import React from 'react';
import { CheckCheck, Radio, X } from 'lucide-react';
import { NotificationItem } from '../types';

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

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="w-full max-w-sm h-full bg-[#131222] border-l border-fuchsia-500/30 text-white flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-extrabold">Radar Alerts</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-cyan-300 hover:bg-white/10 flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark read</span>
            </button>
            <button type="button" onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelectNotification(n)}
              className={`w-full text-left p-3.5 rounded-2xl border transition-colors ${
                n.read
                  ? 'bg-[#0A0915]/60 border-white/10 text-slate-300'
                  : 'bg-[#0A0915] border-fuchsia-500/40 text-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-fuchsia-300">{n.channelName}</span>
                <span className="text-slate-500">{n.createdAt}</span>
              </div>
              <p className="text-sm font-bold">{n.title}</p>
              <p className="text-xs text-slate-400 mt-0.5">{n.body}</p>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
};
