import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Check,
  Cloud,
  Coins,
  ExternalLink,
  Film,
  KeyRound,
  Link2,
  Lock,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CreatorChannel, OwnerAdSettings, VideoItem } from '../types';
import {
  DEFAULT_GOOGLE_OAUTH_CLIENT_ID,
  DEFAULT_OWNER_EMAIL,
  formatCompactCount,
  OwnerModerationState,
  parseFirebaseConfigJson,
} from '../utils/db';
import { SmartImage } from './SmartImage';

interface OwnerAdModalProps {
  open: boolean;
  isOwnerVerified: boolean;
  allowPinUnlock?: boolean;
  ownerAds: OwnerAdSettings;
  liveStudioUrl: string;
  allVideos: VideoItem[];
  creators: CreatorChannel[];
  moderation: OwnerModerationState;
  cloudSyncCount?: number;
  onSyncCloudNow?: (overrideFirebaseConfigJson?: string) => Promise<number>;
  onSaveAds: (next: OwnerAdSettings) => void;
  onSaveLiveStudioUrl: (url: string) => void;
  onUpdateModeration: (next: OwnerModerationState) => void;
  onClose: () => void;
}

type AdminTab = 'setup' | 'overview' | 'videos' | 'creators' | 'monetization';

export const OwnerAdModal: React.FC<OwnerAdModalProps> = ({
  open,
  isOwnerVerified,
  allowPinUnlock = false,
  ownerAds,
  liveStudioUrl,
  allVideos,
  creators,
  moderation,
  cloudSyncCount = 0,
  onSyncCloudNow,
  onSaveAds,
  onSaveLiveStudioUrl,
  onUpdateModeration,
  onClose,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<AdminTab>('setup');

  // Box 1 — Google AdSense Settings (Owner Only)
  const [adsensePublisherId, setAdsensePublisherId] = useState(ownerAds.adsensePublisherId || '');
  const [adsenseBannerSlotId, setAdsenseBannerSlotId] = useState(ownerAds.adsenseBannerSlotId || '');
  const [bottomBannerEnabled, setBottomBannerEnabled] = useState(Boolean(ownerAds.bottomBannerEnabled));

  // Box 2 — Google / Gmail OAuth Client ID & Owner Email Lock
  const [googleOAuthClientId, setGoogleOAuthClientId] = useState(
    ownerAds.googleOAuthClientId || DEFAULT_GOOGLE_OAUTH_CLIENT_ID
  );
  const [ownerEmailInput, setOwnerEmailInput] = useState(ownerAds.ownerEmail || DEFAULT_OWNER_EMAIL);

  // Box 3 — Ecosystem Cloud Sync (Main App URL, PlayVibe Studio URL, Firebase Shared Sync Config)
  const [mainAppUrlInput, setMainAppUrlInput] = useState(
    ownerAds.mainAppUrl || (typeof window !== 'undefined' ? window.location.origin : '')
  );
  const [studioUrlInput, setStudioUrlInput] = useState(
    liveStudioUrl || 'https://playvibeofficial.netlify.app'
  );
  const [firebaseConfigInput, setFirebaseConfigInput] = useState(ownerAds.firebaseConfigJson || '');
  const [mainAppUrlError, setMainAppUrlError] = useState('');
  const [studioUrlError, setStudioUrlError] = useState('');
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // Custom Scripts & PIN
  const [adsEnabled, setAdsEnabled] = useState(ownerAds.adsEnabled);
  const monetizationPreviewUnlocked = Boolean(ownerAds.monetizationPreviewUnlocked);
  const [homeFeedScript, setHomeFeedScript] = useState(ownerAds.homeFeedScript);
  const [preRollScript, setPreRollScript] = useState(ownerAds.preRollScript);
  const [watchBelowScript, setWatchBelowScript] = useState(ownerAds.watchBelowScript);
  const [newPin, setNewPin] = useState(ownerAds.pin || '1234');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setAdsensePublisherId(ownerAds.adsensePublisherId || '');
    setAdsenseBannerSlotId(ownerAds.adsenseBannerSlotId || '');
    setBottomBannerEnabled(Boolean(ownerAds.bottomBannerEnabled));
    setGoogleOAuthClientId(ownerAds.googleOAuthClientId || DEFAULT_GOOGLE_OAUTH_CLIENT_ID);
    setOwnerEmailInput(ownerAds.ownerEmail || DEFAULT_OWNER_EMAIL);
    setMainAppUrlInput(
      ownerAds.mainAppUrl || (typeof window !== 'undefined' ? window.location.origin : '')
    );
    setStudioUrlInput(liveStudioUrl || 'https://playvibeofficial.netlify.app');
    setFirebaseConfigInput(ownerAds.firebaseConfigJson || '');
    setMainAppUrlError('');
    setStudioUrlError('');
    setAdsEnabled(ownerAds.adsEnabled);
    setHomeFeedScript(ownerAds.homeFeedScript);
    setPreRollScript(ownerAds.preRollScript);
    setWatchBelowScript(ownerAds.watchBelowScript);
    setNewPin(ownerAds.pin || '1234');
    setTab('setup');
  }, [open, ownerAds, liveStudioUrl]);

  if (!open || (!isOwnerVerified && !allowPinUnlock)) return null;

  const showSaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(''), 2600);
  };

  const handleClose = () => {
    setUnlocked(false);
    setPinInput('');
    setPinError('');
    setMainAppUrlError('');
    setStudioUrlError('');
    onClose();
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === (ownerAds.pin || '1234')) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect Owner PIN.');
    }
  };

  const buildNextOwnerAds = (overrides?: Partial<OwnerAdSettings>): OwnerAdSettings => ({
    ...ownerAds,
    pin: newPin.trim() || ownerAds.pin || '1234',
    adsEnabled,
    monetizationPreviewUnlocked,
    adsensePublisherId: adsensePublisherId.trim(),
    adsenseBannerSlotId: adsenseBannerSlotId.trim(),
    bottomBannerEnabled,
    ownerEmail: ownerEmailInput.trim().toLowerCase() || DEFAULT_OWNER_EMAIL,
    googleOAuthClientId: googleOAuthClientId.trim() || DEFAULT_GOOGLE_OAUTH_CLIENT_ID,
    mainAppUrl: mainAppUrlInput.trim(),
    firebaseConfigJson: firebaseConfigInput.trim(),
    homeFeedScript,
    preRollScript,
    watchBelowScript,
    ...overrides,
  });

  const handleSaveAdsenseBanner = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAds(buildNextOwnerAds());
    showSaved(
      bottomBannerEnabled
        ? 'Google AdSense Banner enabled & saved ✓'
        : 'Google AdSense settings saved ✓'
    );
  };

  const handleSaveOAuthAndOwner = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOwner = ownerEmailInput.trim().toLowerCase() || DEFAULT_OWNER_EMAIL;
    const cleanedClientId = googleOAuthClientId.trim() || DEFAULT_GOOGLE_OAUTH_CLIENT_ID;
    setOwnerEmailInput(cleanedOwner);
    setGoogleOAuthClientId(cleanedClientId);
    onSaveAds(
      buildNextOwnerAds({
        ownerEmail: cleanedOwner,
        googleOAuthClientId: cleanedClientId,
      })
    );
    showSaved('Google OAuth Client ID & Owner Lock saved ✓');
  };

  const handleSaveCloudAndStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMainUrl = mainAppUrlInput.trim();
    if (trimmedMainUrl && !/^https?:\/\/\S+/i.test(trimmedMainUrl)) {
      setMainAppUrlError('Enter a valid Main App URL starting with https:// or http://');
      return;
    }
    const trimmedUrl = studioUrlInput.trim();
    if (trimmedUrl && !/^https?:\/\/\S+/i.test(trimmedUrl)) {
      setStudioUrlError('Enter a valid PlayVibe Studio URL starting with https:// or http://');
      return;
    }
    setMainAppUrlError('');
    setStudioUrlError('');
    onSaveLiveStudioUrl(trimmedUrl);

    const cleanedFirebase = firebaseConfigInput.trim();
    onSaveAds(
      buildNextOwnerAds({
        mainAppUrl: trimmedMainUrl,
        firebaseConfigJson: cleanedFirebase,
      })
    );

    if (cleanedFirebase && !parseFirebaseConfigJson(cleanedFirebase)) {
      showSaved('Saved Ecosystem URLs — Firebase JSON needs "apiKey" & "projectId"');
      return;
    }

    if (cleanedFirebase && onSyncCloudNow) {
      setCloudSyncing(true);
      try {
        const count = await onSyncCloudNow(cleanedFirebase);
        showSaved(`Ecosystem Cloud Synced · ${count} public video${count === 1 ? '' : 's'} synced ✓`);
      } finally {
        setCloudSyncing(false);
      }
    } else {
      showSaved('Ecosystem Cloud Sync settings saved ✓');
    }
  };

  const handleSavePinOnly = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPin.trim();
    if (!/^\d{4,8}$/.test(cleaned)) {
      showSaved('PIN must be 4–8 digits.');
      return;
    }
    onSaveAds(buildNextOwnerAds({ pin: cleaned }));
    showSaved(`Owner PIN updated to ${cleaned} ✓`);
  };

  const toggleFeatured = (vidId: string) => {
    const list = Array.isArray(moderation.featuredVideoIds) ? moderation.featuredVideoIds : [];
    const exists = list.includes(vidId);
    onUpdateModeration({
      ...moderation,
      featuredVideoIds: exists
        ? list.filter((id) => id !== vidId)
        : [...list, vidId],
    });
    showSaved(exists ? 'Removed from Featured' : 'Marked as Featured ⭐');
  };

  const toggleRemoved = (vidId: string) => {
    const list = Array.isArray(moderation.removedVideoIds) ? moderation.removedVideoIds : [];
    const exists = list.includes(vidId);
    onUpdateModeration({
      ...moderation,
      removedVideoIds: exists
        ? list.filter((id) => id !== vidId)
        : [...list, vidId],
    });
    showSaved(exists ? 'Video restored to feeds' : 'Video moderated & hidden 🚫');
  };

  const toggleVerifiedCreator = (chId: string) => {
    const list = Array.isArray(moderation.verifiedChannelIds) ? moderation.verifiedChannelIds : [];
    const exists = list.includes(chId);
    onUpdateModeration({
      ...moderation,
      verifiedChannelIds: exists
        ? list.filter((id) => id !== chId)
        : [...list, chId],
    });
    showSaved(exists ? 'Verification badge removed' : 'Creator Verified ✓');
  };

  const totalViews = (Array.isArray(allVideos) ? allVideos : []).reduce((acc, v) => acc + (Number(v?.views) || 0), 0);
  const scheduledCount = (Array.isArray(allVideos) ? allVideos : []).filter((v) => v.visibility === 'Schedule ⏰').length;
  const hasValidLiveStudio = /^https?:\/\/\S+/i.test((liveStudioUrl || '').trim());

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={handleClose}
    >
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
            onClick={handleClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
            aria-label="Close Owner Admin Panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="p-6 space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#0D1021] border border-white/10">
              <KeyRound className="w-5 h-5 text-[#00D2FF] shrink-0" />
              <p className="text-xs text-slate-300">
                {isOwnerVerified ? (
                  <>
                    Verified App Owner: <strong>{ownerAds.ownerEmail || DEFAULT_OWNER_EMAIL}</strong>. Enter Owner PIN (default <span className="font-mono font-bold text-white">1234</span>) to manage AdSense, OAuth Client ID &amp; Ecosystem Cloud Sync.
                  </>
                ) : (
                  <>
                    Owner Admin Access ({ownerAds.ownerEmail || DEFAULT_OWNER_EMAIL}). Enter Owner PIN (default <span className="font-mono font-bold text-white">1234</span>) to unlock.
                  </>
                )}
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
              className="w-full h-11 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-4 text-sm text-white tracking-widest focus:outline-none focus:border-[#00D2FF]"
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
                  ['setup', 'Owner Setup (3)', Sparkles],
                  ['overview', 'Stats', BarChart3],
                  ['videos', 'Videos', Film],
                  ['creators', 'Creators', Users],
                  ['monetization', 'Custom Slots', Coins],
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
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              {tab === 'setup' && (
                <div className="space-y-4">
                  {/* BOX 1 — Google AdSense Banner Settings */}
                  <form
                    onSubmit={handleSaveAdsenseBanner}
                    className="rounded-2xl bg-[#0D1021] border border-cyan-500/30 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#00D2FF]">
                          Box 1 · Google AdSense
                        </p>
                        <h3 className="text-sm font-extrabold text-white">
                          Google AdSense Banner Settings
                        </h3>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          bottomBannerEnabled
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {bottomBannerEnabled ? 'Banner ON' : 'Banner OFF'}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Publisher ID (`ca-pub-...`)
                        </label>
                        <input
                          type="text"
                          value={adsensePublisherId}
                          onChange={(e) => setAdsensePublisherId(e.target.value)}
                          placeholder="ca-pub-XXXXXXXXXXXXXXXX"
                          className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 font-mono text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Banner Ad Slot ID
                        </label>
                        <input
                          type="text"
                          value={adsenseBannerSlotId}
                          onChange={(e) => setAdsenseBannerSlotId(e.target.value)}
                          placeholder="1234567890"
                          className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 font-mono text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#151932] border border-white/10 cursor-pointer">
                        <div>
                          <p className="text-xs font-extrabold text-white">Enable Bottom Banner Ad</p>
                          <p className="text-[11px] text-slate-400">
                            Non-intrusive bottom AdSense banner (zero pop-ups)
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={bottomBannerEnabled}
                          onChange={(e) => setBottomBannerEnabled(e.target.checked)}
                          className="w-5 h-5 accent-[#00D2FF] shrink-0"
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-10 rounded-xl pv-gradient-bg font-extrabold text-xs text-white shadow"
                    >
                      Save AdSense Banner Settings
                    </button>
                  </form>

                  {/* BOX 2 — Direct Google / Gmail OAuth Client ID & Owner Email Lock */}
                  <form
                    onSubmit={handleSaveOAuthAndOwner}
                    className="rounded-2xl bg-[#0D1021] border border-blue-500/35 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300">
                          Box 2 · Google Auth &amp; Owner Lock
                        </p>
                        <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                          <Lock className="w-4 h-4 text-[#00D2FF]" />
                          <span>Google / Gmail OAuth Client ID</span>
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        Active
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Google Web OAuth Client ID
                        </label>
                        <input
                          type="text"
                          value={googleOAuthClientId}
                          onChange={(e) => setGoogleOAuthClientId(e.target.value)}
                          placeholder={DEFAULT_GOOGLE_OAUTH_CLIENT_ID}
                          className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 font-mono text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Verified App Owner Gmail
                        </label>
                        <input
                          type="email"
                          value={ownerEmailInput}
                          onChange={(e) => setOwnerEmailInput(e.target.value)}
                          placeholder={DEFAULT_OWNER_EMAIL}
                          className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 font-mono text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">
                          Only this Google Account can unlock the 5-tap Owner Admin Panel.
                        </p>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-10 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-extrabold text-xs shadow"
                    >
                      Save OAuth Client &amp; Owner Lock
                    </button>
                  </form>

                  {/* BOX 3 — Ecosystem Cloud Sync */}
                  <form
                    onSubmit={handleSaveCloudAndStudio}
                    className="rounded-2xl bg-[#0D1021] border border-purple-500/35 p-4 space-y-3"
                  >
                    {(() => {
                      const parsedCfg = parseFirebaseConfigJson(firebaseConfigInput);
                      return (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                              Box 3 · Ecosystem Cloud Sync
                            </p>
                            <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                              <Cloud className="w-4 h-4 text-[#00D2FF]" />
                              <span>Ecosystem Cloud Sync</span>
                            </h3>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              parsedCfg
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {parsedCfg ? `Connected: ${parsedCfg.projectId}` : 'Local Mode'}
                          </span>
                        </div>
                      );
                    })()}

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-[#00D2FF]" />
                        <span>Main App URL</span>
                      </label>
                      <input
                        type="url"
                        value={mainAppUrlInput}
                        onChange={(e) => {
                          setMainAppUrlInput(e.target.value);
                          setMainAppUrlError('');
                        }}
                        placeholder="https://playvibe.app"
                        className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                      />
                      {mainAppUrlError && (
                        <p className="text-[11px] text-rose-400 font-semibold">{mainAppUrlError}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-[#00D2FF]" />
                        <span>PlayVibe Studio URL</span>
                      </label>
                      <input
                        type="url"
                        value={studioUrlInput}
                        onChange={(e) => {
                          setStudioUrlInput(e.target.value);
                          setStudioUrlError('');
                        }}
                        placeholder="https://playvibeofficial.netlify.app"
                        className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                      />
                      {studioUrlError && (
                        <p className="text-[11px] text-rose-400 font-semibold">{studioUrlError}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Firebase Shared Sync Config (JSON)
                      </label>
                      <textarea
                        rows={4}
                        value={firebaseConfigInput}
                        onChange={(e) => setFirebaseConfigInput(e.target.value)}
                        placeholder={'{\n  "apiKey": "...",\n  "projectId": "your-playvibe-project"\n}'}
                        className="w-full rounded-xl bg-[#151932] border border-white/15 p-2.5 font-mono text-[11px] text-white focus:outline-none focus:border-[#00D2FF]"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Synced Public cloud videos active: <span className="font-mono text-[#00D2FF]">{cloudSyncCount}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={cloudSyncing}
                        className="flex-1 h-10 rounded-xl bg-[#00D2FF] hover:bg-[#00BAE5] disabled:opacity-60 text-[#090D16] font-extrabold text-xs"
                      >
                        {cloudSyncing ? 'Syncing Cloud...' : 'Save & Sync Now'}
                      </button>
                      {hasValidLiveStudio && (
                        <>
                          <a
                            href={liveStudioUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-10 px-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs inline-flex items-center gap-1"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setStudioUrlInput('');
                              setStudioUrlError('');
                              onSaveLiveStudioUrl('');
                              showSaved('Studio link cleared.');
                            }}
                            className="h-10 px-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 font-bold text-xs inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Clear</span>
                          </button>
                        </>
                      )}
                    </div>
                  </form>

                  {/* Change Owner PIN */}
                  <form
                    onSubmit={handleSavePinOnly}
                    className="rounded-2xl bg-[#0D1021] border border-white/10 p-3.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Owner Admin PIN (Default 1234)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        className="w-full h-9 rounded-xl bg-[#151932] border border-white/15 px-3 font-mono text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-9 px-4 mt-5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs shrink-0"
                    >
                      Update PIN
                    </button>
                  </form>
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
                      Sole Owner: <strong>Sharat Kumar</strong>. Featured videos ({(Array.isArray(moderation?.featuredVideoIds) ? moderation.featuredVideoIds : []).length}) are boosted in feeds, and moderated items ({(Array.isArray(moderation?.removedVideoIds) ? moderation.removedVideoIds : []).length}) remain hidden across Home &amp; Vibes.
                    </p>
                  </div>
                </div>
              )}

              {tab === 'videos' && (
                <div className="space-y-2.5">
                  {(Array.isArray(allVideos) ? allVideos : []).map((v) => {
                    const isFeatured = (Array.isArray(moderation?.featuredVideoIds) ? moderation.featuredVideoIds : []).includes(v.id);
                    const isRemoved = (Array.isArray(moderation?.removedVideoIds) ? moderation.removedVideoIds : []).includes(v.id);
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
                  {(Array.isArray(creators) ? creators : []).map((ch) => {
                    const isVerified = (Array.isArray(moderation?.verifiedChannelIds) ? moderation.verifiedChannelIds : []).includes(ch.id);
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
                    onSaveAds(
                      buildNextOwnerAds({
                        adsEnabled,
                        homeFeedScript,
                        preRollScript,
                        watchBelowScript,
                      })
                    );
                    showSaved('Monetization & Ad Scripts saved!');
                  }}
                  className="space-y-3.5"
                >
                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0D1021] border border-cyan-500/30 cursor-pointer">
                    <div>
                      <p className="text-sm font-bold text-white">Enable Custom Ad Slots</p>
                      <p className="text-[11px] text-slate-400">When OFF, custom HTML ad slots stay collapsed</p>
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

                  <button type="submit" className="w-full h-11 rounded-xl pv-gradient-bg font-bold text-sm text-white">
                    Save Custom Ad Slots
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
