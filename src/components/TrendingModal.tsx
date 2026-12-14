import React, { useMemo, useState } from 'react';
import { Film, Flame, MapPin, Music2, Trophy, X } from 'lucide-react';
import { VideoItem } from '../types';
import { formatCompactCount } from '../utils/db';
import { SmartImage } from './SmartImage';

interface TrendingModalProps {
  open: boolean;
  videos: VideoItem[];
  onSelect: (v: VideoItem) => void;
  onClose: () => void;
}

type RegionalRadarTab = 'All India' | 'Odisha' | 'Karnataka' | 'Top Music' | 'Top Movies';

const RADAR_TABS: { id: RegionalRadarTab; label: string }[] = [
  { id: 'All India', label: 'All India' },
  { id: 'Odisha', label: 'Odisha' },
  { id: 'Karnataka', label: 'Karnataka' },
  { id: 'Top Music', label: 'Top Music' },
  { id: 'Top Movies', label: 'Top Movies' },
];

function matchesRegionalRadar(v: VideoItem, tab: RegionalRadarTab): boolean {
  if (tab === 'All India') return true;
  const hay = [
    v.title,
    v.description,
    v.language,
    v.location || '',
    v.category,
    v.channelName,
    ...(Array.isArray(v.tags) ? v.tags : []),
    ...(Array.isArray(v.hashtags) ? v.hashtags : []),
    ...(Array.isArray(v.lyrics) ? v.lyrics.map((l) => l.line) : []),
    ...(Array.isArray(v.audioTracks) ? v.audioTracks.map((t) => t.language) : []),
  ]
    .join(' ')
    .toLowerCase();

  if (tab === 'Odisha') {
    return (
      hay.includes('odia') ||
      hay.includes('ଓଡ଼ିଆ') ||
      hay.includes('odisha') ||
      hay.includes('sambalpuri') ||
      hay.includes('bhubaneswar') ||
      hay.includes('puri') ||
      hay.includes('cuttack')
    );
  }
  if (tab === 'Karnataka') {
    return (
      hay.includes('kannada') ||
      hay.includes('ಕನ್ನಡ') ||
      hay.includes('karnataka') ||
      hay.includes('bengaluru') ||
      hay.includes('bangalore') ||
      hay.includes('mysuru')
    );
  }
  if (tab === 'Top Music') {
    return (
      v.category === 'Music' ||
      v.category === 'Odia Songs' ||
      hay.includes('music') ||
      hay.includes('song') ||
      hay.includes('acoustic') ||
      hay.includes('dj')
    );
  }
  if (tab === 'Top Movies') {
    return (
      Boolean(v.isFullMovie) ||
      v.category === 'Full Movie' ||
      v.category === 'Shorts' ||
      v.durationSec >= 900 ||
      hay.includes('movie') ||
      hay.includes('cinema')
    );
  }
  return true;
}

export const TrendingModal: React.FC<TrendingModalProps> = ({ open, videos, onSelect, onClose }) => {
  const [radarTab, setRadarTab] = useState<RegionalRadarTab>('All India');

  const ranked = useMemo(() => {
    const safeVideos = Array.isArray(videos) ? videos : [];
    const matched = safeVideos.filter((v) => matchesRegionalRadar(v, radarTab));
    const source = matched.length > 0 ? matched : safeVideos;
    return source
      .slice()
      .sort((a, b) => b.views + b.fires * 4 - (a.views + a.fires * 4))
      .slice(0, 12);
  }, [videos, radarTab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 text-[#0F172A] dark:text-white flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-white/10">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <div>
              <h2 className="text-base font-extrabold">Trending Regional Radar 🏆</h2>
              <p className="text-[11px] text-[#475569] dark:text-slate-400">
                Top rising hits across India &amp; regional hubs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close Trending Regional Radar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Chips: All India, Odisha, Karnataka, Top Music, Top Movies */}
        <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[#FFFFFF] dark:bg-[#0D1021]">
          {RADAR_TABS.map((tab) => {
            const active = radarTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRadarTab(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'pv-gradient-bg border-transparent text-white shadow-sm'
                    : 'bg-[#F8FAFC] dark:bg-[#151932] border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-slate-200 hover:border-[#00D2FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5 bg-[#F8FAFC] dark:bg-[#090D16]">
          {ranked.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#E2E8F0] dark:border-white/10">
              <p className="text-sm font-bold text-[#0F172A] dark:text-white">No trending videos yet</p>
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-1">
                Uploaded public videos will appear here once creators publish.
              </p>
            </div>
          ) : ranked.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onClose();
                onSelect(item);
              }}
              className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] text-left shadow-xs transition-colors"
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold font-mono-tabular shrink-0 ${
                  idx < 3 ? 'bg-[#00D2FF] text-[#0F172A]' : 'bg-slate-100 dark:bg-white/10 text-[#0F172A] dark:text-white'
                }`}
              >
                {idx + 1}
              </span>
              <SmartImage
                src={item.thumbnailUrl}
                alt={item.title}
                className="w-20 aspect-video rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0F172A] dark:text-white line-clamp-1">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap font-mono-tabular">
                  <span>{item.channelName}</span>
                  <span>·</span>
                  <span>{formatCompactCount(item.views)} views</span>
                  <span className="inline-flex items-center gap-0.5 text-orange-600 dark:text-orange-400 font-semibold">
                    <Flame className="w-3 h-3" /> {formatCompactCount(item.fires)}
                  </span>
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-500/10 text-[10px] font-bold text-[#0284C7] dark:text-[#00D2FF]">
                    {radarTab === 'Top Music' ? (
                      <Music2 className="w-2.5 h-2.5" />
                    ) : radarTab === 'Top Movies' ? (
                      <Film className="w-2.5 h-2.5" />
                    ) : (
                      <MapPin className="w-2.5 h-2.5" />
                    )}
                    <span>{radarTab === 'All India' ? item.language || 'India' : radarTab}</span>
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {item.category}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
