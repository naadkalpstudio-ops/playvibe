import React from 'react';
import { Flame, Trophy, X } from 'lucide-react';
import { VideoItem } from '../types';
import { formatCompactCount } from '../utils/db';
import { SmartImage } from './SmartImage';

interface TrendingModalProps {
  open: boolean;
  videos: VideoItem[];
  onSelect: (v: VideoItem) => void;
  onClose: () => void;
}

export const TrendingModal: React.FC<TrendingModalProps> = ({ open, videos, onSelect, onClose }) => {
  if (!open) return null;

  const ranked = videos
    .slice()
    .sort((a, b) => b.views + b.fires * 4 - (a.views + a.fires * 4))
    .slice(0, 10);

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] text-[#0F172A] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] bg-[#FFFFFF]">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-extrabold text-[#0F172A]">Trending Videos 🏆</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] hover:bg-slate-100"
            aria-label="Close Trending Videos"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5 bg-[#F8FAFC]">
          {ranked.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onClose();
                onSelect(item);
              }}
              className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-left shadow-xs transition-colors"
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold font-mono-tabular shrink-0 ${
                  idx < 3 ? 'bg-[#00D2FF] text-[#0F172A]' : 'bg-slate-100 text-[#0F172A]'
                }`}
              >
                {idx + 1}
              </span>
              <SmartImage src={item.thumbnailUrl} alt={item.title} className="w-20 aspect-video rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0F172A] line-clamp-1">{item.title}</p>
                <p className="text-[11px] text-[#475569] mt-0.5 flex items-center gap-2 font-mono-tabular">
                  <span>{item.channelName}</span>
                  <span>·</span>
                  <span>{formatCompactCount(item.views)} views</span>
                  <span className="inline-flex items-center gap-0.5 text-orange-600 font-semibold">
                    <Flame className="w-3 h-3" /> {formatCompactCount(item.fires)}
                  </span>
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
