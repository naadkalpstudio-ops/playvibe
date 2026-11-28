import React, { useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Check,
  Coins,
  Film,
  KeyRound,
  ShieldAlert,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CreatorChannel, OwnerAdSettings, VideoItem } from '../types';
import { formatCompactCount, OwnerModerationState } from '../utils/db';
import { SmartImage } from './SmartImage';

interface OwnerAdModalProps {
  open: boolean;
  ownerAds: OwnerAdSettings;
  allVideos: VideoItem[];
  creators: CreatorChannel[];
  moderation: OwnerModerationState;
  onSaveAds: (next: OwnerAdSettings) => void;
  onUpdateModeration: (next: OwnerModerationState) => void;
  onClose: () => void;
}

type AdminTab = 'overview' | 'videos' | 'creators' | 'monetization';

export const OwnerAdModal: React.FC<OwnerAdModalProps> = ({
  open,
  ownerAds,
  allVideos,
  creators,
  moderation,
  onSaveAds,
  onUpdateModeration,
  onClose,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');

  const [adsEnabled, setAdsEnabled] = useState(ownerAds.adsEnabled);
  const [monetizationPreviewUnlocked, setMonetizationPreviewUnlocked] = useState(
    Boolean(ownerAds.monetizationPreviewUnlocked)
  );
  const [homeFeedScript, setHomeFeedScript] = useState(ownerAds.homeFeedScript);
  const [preRollScript, setPreRollScript] = useState(ownerAds.preRollScript);
  const [watchBelowScript, setWatchBelowScript] = useState(ownerAds.watchBelowScript);
  const [newPin, setNewPin] = useState(ownerAds.pin || '1234');
  const [savedMsg, setSavedMsg] = useState('');

  if (!open) return null;

  const showSaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(''), 2400);
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === (ownerAds.pin || '1234')) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect Owner PIN.');
    }
  };

  const toggleFeatured = (vidId: string) => {
    const exists = moderation.featuredVideoIds.includes(vidId);
    onUpdateModeration({
      ...moderation,
      featuredVideoIds: exists
        ? moderation.featuredVideoIds.filter((id) => id !== vidId)
        : [...moderation.featuredVideoIds, vidId],
    });
    showSaved(exists ? 'Removed from Featured' : 'Marked as Featured ⭐');
  };

  const toggleRemoved = (vidId: string) => {
    const exists = moderation.removedVideoIds.includes(vidId);
    onUpdateModeration({
      ...moderation,
      removedVideoIds: exists
        ? moderation.removedVideoIds.filter((id) => id !== vidId)
        : [...moderation.removedVideoIds, vidId],
    });
    showSaved(exists ? 'Video restored to feeds' : 'Video moderated & hidden 🚫');
  };

  const toggleVerifiedCreator = (chId: string) => {
    const exists = moderation.verifiedChannelIds.includes(chId);
    onUpdateModeration({
      ...moderation,
      verifiedChannelIds: exists
        ? moderation.verifiedChannelIds.filter((id) => id !== chId)
        : [...moderation.verifiedChannelIds, chId],
    });
    showSaved(exists ? 'Verification badge removed' : 'Creator Verified ✓');
  };

  const totalViews = allVideos.reduce((acc, v) => acc + v.views, 0);
  const scheduledCount = allVideos.filter((v) => v.visibility === 'Schedule ⏰').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl max-h-[90vh] rounded-3xl bg-[#151932] border border-cyan-500/40 text-white flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#00D2FF]" />
            <h2 className="text-base font-extrabold">PlayVibe Owner Admin Panel</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setPinInput('');
              onClose();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="p-6 space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#0D1021] border border-white/10">
              <KeyRound className="w-5 h-5 text-[#00D2FF] shrink-0" />
              <p className="text-xs text-slate-300">
                Restricted to <strong>PlayVibe Sole Owner (Sharat Kumar)</strong>. Enter Owner PIN to manage featured videos, creators, moderation, monetization &amp; ad slots.
              </p>
            </div>
            {pinError && <p className="text-xs text-rose-400 font-semibold">{pinError}</p>}
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Enter Owner PIN (1234)"
              autoFocus
              className="w-full h-11 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-4 text-sm text-white tracking-widest"
            />
            <button type="submit" className="w-full h-11 rounded-xl pv-gradient-bg font-bold text-sm text-white">
              Unlock Owner Admin Panel
            </button>
          </form>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Admin Tabs */}
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[#0D1021]">
              {(
                [
                  ['overview', 'Stats', BarChart3],
                  ['videos', 'Videos & Featured', Film],
                  ['creators', 'Creators', Users],
                  ['monetization', 'Ad Slots & PIN', Coins],
                ] as [AdminTab, string, React.FC<{ className?: string }>][]
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    tab === id ? 'bg-[#00D2FF] text-[#0D1021]' : 'bg-[#151932] text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              {savedMsg && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>{savedMsg}</span>
                </div>
              )}

              {tab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="rounded-2xl bg-[#0D1021] border border-white/10 p-3">
                      <p className="text-lg font-extrabold font-mono-tabular text-[#00D2FF]">
                        {formatCompactCount(totalViews)}
                      </p>
                      <p className="text-[11px] text-slate-400">Platform Views</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D1021] border border-white/10 p-3">
                      <p className="text-lg font-extrabold font-mono-tabular text-white">{allVideos.length}</p>
                      <p className="text-[11px] text-slate-400">Total Videos</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D1021] border border-white/10 p-3">
                      <p className="text-lg font-extrabold font-mono-tabular text-purple-300">{creators.length}</p>
                      <p className="text-[11px] text-slate-400">Creators</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D1021] border border-white/10 p-3">
                      <p className="text-lg font-extrabold font-mono-tabular text-amber-400">{scheduledCount}</p>
                      <p className="text-[11px] text-slate-400">Scheduled ⏰</p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#0D1021] border border-cyan-500/25 p-4 space-y-2">
                    <p className="text-sm font-bold text-white">Governance Summary</p>
                    <p className="text-slate-300 leading-relaxed">
                      Sole Owner: <strong>Sharat Kumar</strong>. Featured videos ({moderation.featuredVideoIds.length}) are boosted in feeds, and moderated items ({moderation.removedVideoIds.length}) remain hidden across Home &amp; Vibes.
                    </p>
                  </div>
                </div>
              )}

              {tab === 'videos' && (
                <div className="space-y-2.5">
                  {allVideos.map((v) => {
                    const isFeatured = moderation.featuredVideoIds.includes(v.id);
                    const isRemoved = moderation.removedVideoIds.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#0D1021] border border-white/10 p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 aspect-video rounded-lg object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">{v.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              @{v.channelHandle} · {formatCompactCount(v.views)} views
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleFeatured(v.id)}
                            className={`px-2.5 h-8 rounded-lg font-bold flex items-center gap-1 ${
                              isFeatured ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{isFeatured ? 'Featured' : 'Feature'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleRemoved(v.id)}
                            className={`px-2.5 h-8 rounded-lg font-bold flex items-center gap-1 ${
                              isRemoved ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isRemoved ? 'Restore' : 'Remove'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'creators' && (
                <div className="space-y-2.5">
                  {creators.map((ch) => {
                    const isVerified = moderation.verifiedChannelIds.includes(ch.id);
                    return (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#0D1021] border border-white/10 p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SmartImage src={ch.avatar} alt={ch.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-white flex items-center gap-1 truncate">
                              <span className="truncate">{ch.name}</span>
                              {isVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              @{ch.handle} · {formatCompactCount(ch.followers)} Vibers
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleVerifiedCreator(ch.id)}
                          className={`px-3 h-8 rounded-full font-bold text-xs shrink-0 ${
                            isVerified ? 'bg-[#00D2FF]/20 text-[#00D2FF] border border-[#00D2FF]/40' : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {isVerified ? 'Verified ✓' : 'Verify'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'monetization' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveAds({
                      pin: newPin.trim() || '1234',
                      adsEnabled,
                      monetizationPreviewUnlocked,
                      homeFeedScript,
                      preRollScript,
                      watchBelowScript,
                    });
                    showSaved('Monetization & Ad Scripts saved!');
                  }}
                  className="space-y-3.5"
                >

                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0D1021] border border-cyan-500/30 cursor-pointer">
                    <div>
                      <p className="text-sm font-bold text-white">Enable Ad Slots Globally</p>
                      <p className="text-[11px] text-slate-400">When OFF, all ad containers stay collapsed (display: none)</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={adsEnabled}
                      onChange={(e) => setAdsEnabled(e.target.checked)}
                      className="w-5 h-5 accent-[#00D2FF]"
                    />
                  </label>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Home Feed Ad Script (#ad-slot-home-feed)</label>
                    <textarea
                      rows={2}
                      value={homeFeedScript}
                      onChange={(e) => setHomeFeedScript(e.target.value)}
                      placeholder="Paste ad network HTML/script..."
                      className="w-full rounded-xl bg-[#0D1021] border border-white/15 p-2.5 font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Pre-Roll Ad Script (#ad-slot-pre-roll)</label>
                    <textarea
                      rows={2}
                      value={preRollScript}
                      onChange={(e) => setPreRollScript(e.target.value)}
                      placeholder="Paste pre-roll ad snippet..."
                      className="w-full rounded-xl bg-[#0D1021] border border-white/15 p-2.5 font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Watch Below Ad Script (#ad-slot-watch-below)</label>
                    <textarea
                      rows={2}
                      value={watchBelowScript}
                      onChange={(e) => setWatchBelowScript(e.target.value)}
                      placeholder="Paste below-player banner ad snippet..."
                      className="w-full rounded-xl bg-[#0D1021] border border-white/15 p-2.5 font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Change Owner PIN</label>
                    <input
                      type="text"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#0D1021] border border-white/15 px-3 font-mono text-white"
                    />
                  </div>

                  <button type="submit" className="w-full h-11 rounded-xl pv-gradient-bg font-bold text-sm text-white">
                    Save Owner Settings
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
