import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Moon,
  PlaySquare,
  QrCode,
  SlidersHorizontal,
  Sun,
  SunMedium,
  Timer,
  Trash2,
  Trophy,
  Wifi,
} from 'lucide-react';
import { DEFAULT_TR, getLanguageLabel, TranslationMap } from '../data/i18n';
import { AppSettings, QualityLevel, SeekIntervalSec } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  open: boolean;
  theme: 'dark' | 'light';
  settings: AppSettings;
  tr?: TranslationMap;
  onBack: () => void;
  onSetTheme: (theme: 'dark' | 'light') => void;
  onOpenLanguageModal?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistoryAndCache: () => void;
  onOpenChannelPass: () => void;
  onOpenTrending: () => void;
  onOpenPlayVibeStudio: () => void;
  liveStudioUrl?: string;
}

const SEEK_OPTIONS: { value: SeekIntervalSec; label: string }[] = [
  { value: 5, label: '5 seconds' },
  { value: 10, label: '10 seconds' },
  { value: 15, label: '15 seconds' },
  { value: 20, label: '20 seconds' },
  { value: 30, label: '30 seconds' },
  { value: 60, label: '60 seconds' },
];

const QUALITY_OPTIONS: { value: QualityLevel; label: string }[] = [
  { value: 'Auto', label: 'Auto' },
  { value: '2160p', label: '2160p 4K' },
  { value: '1440p', label: '1440p 2K' },
  { value: '1080p', label: '1080p Full HD' },
  { value: '720p', label: '720p HD' },
  { value: '480p', label: '480p' },
  { value: '360p', label: '360p' },
  { value: '240p', label: '240p' },
  { value: '144p', label: '144p (Data Saver)' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  open,
  theme,
  settings,
  tr = DEFAULT_TR,
  onBack,
  onSetTheme,
  onOpenLanguageModal,
  onUpdateSettings,
  onClearHistoryAndCache,
  onOpenChannelPass,
  onOpenTrending,
  onOpenPlayVibeStudio: _onOpenPlayVibeStudio,
  liveStudioUrl = '',
}) => {
  const effectiveStudioUrl =
    /^https?:\/\/\S+/i.test((liveStudioUrl || '').trim())
      ? liveStudioUrl.trim()
      : 'https://playvibeofficial.netlify.app';
  const [eyeCareExpanded, setEyeCareExpanded] = useState(true);
  const [seekListOpen, setSeekListOpen] = useState(false);
  const [cleared, setCleared] = useState(false);

  if (!open) return null;

  const isDark = theme === 'dark';
  const isAutoplayOn = settings.autoplayNext ?? true;
  const isAutoScrollOn = settings.autoScrollVibes ?? true;
  const currentSeek: SeekIntervalSec = settings.seekIntervalSec || 10;
  const screenBrightness = settings.screenBrightness ?? 100;
  const currentLanguageLabel =
    settings.language === 'All' ? tr.allLanguages : getLanguageLabel(settings.language);

  const TogglePill = ({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`h-7 px-2.5 rounded-full text-[11px] font-extrabold border transition-colors flex items-center gap-1.5 shrink-0 ${
        checked
          ? 'bg-[#00D2FF] border-[#0284C7] text-[#0F172A]'
          : 'bg-[#F1F5F9] dark:bg-[#090D16] border-[#CBD5E1] dark:border-white/20 text-[#475569] dark:text-slate-300'
      }`}
    >
      <span>{checked ? 'ON' : 'OFF'}</span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F0F0F] dark:text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={tr.settings}
    >
      {/* Top Header with Single Clean Working ← Back Button */}
      <header className="sticky top-0 z-10 h-14 px-3.5 bg-[#FFFFFF] dark:bg-[#090D16] border-b border-[#E2E8F0] dark:border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-full bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/15 hover:border-[#00D2FF] text-xs font-extrabold text-[#0F0F0F] dark:text-white flex items-center gap-1.5 shadow-xs"
            aria-label={tr.back}
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
            <span>{tr.back}</span>
          </button>
          <h1 className="text-base font-extrabold text-[#0F0F0F] dark:text-white">{tr.settings} ⚙️</h1>
        </div>
      </header>

      {/* Scrollable Clean Settings Cards */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 pb-20 bg-[#F8FAFC] dark:bg-[#090D16]">
        <div className="max-w-2xl mx-auto space-y-3">
          {/* 1. Single Consolidated "Eye Care & Screen Light" Card */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setEyeCareExpanded((prev) => !prev)}
              aria-expanded={eyeCareExpanded}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    settings.nightEyeCare
                      ? 'bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/40 text-amber-500'
                      : isDark
                      ? 'bg-[#090D16] border border-cyan-500/35 text-[#00D2FF]'
                      : 'bg-amber-50 border border-amber-200 text-amber-500'
                  }`}
                >
                  <Eye className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-[#0F172A] dark:text-white truncate">
                    {tr.eyeCareScreenLight}
                  </span>
                  <span className="block text-xs text-[#475569] dark:text-slate-400 truncate">
                    {isDark ? `${tr.nightMode} 🌙` : `${tr.dayMode} ☀️`}
                    {settings.nightEyeCare ? ' • Shield ON' : ''}
                    {` • ${screenBrightness}%`}
                  </span>
                </span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0 transition-transform ${
                  eyeCareExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {eyeCareExpanded && (
              <div className="px-4 pb-4 pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-3 bg-[#F8FAFC] dark:bg-[#090D16]/60">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSetTheme('light')}
                    className={`h-10 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      !isDark
                        ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                        : 'bg-[#111827] border-white/15 text-slate-200 hover:border-[#00D2FF]'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>{tr.dayMode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme('dark')}
                    className={`h-10 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                      isDark
                        ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                        : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0F172A] hover:border-[#00D2FF]'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>{tr.nightMode}</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                      <Eye className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F172A] dark:text-white truncate">
                        {tr.warmShield}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                        Soft amber blue-light filter for eye comfort
                      </p>
                    </div>
                  </div>
                  <TogglePill
                    checked={settings.nightEyeCare}
                    label={tr.warmShield}
                    onToggle={() => onUpdateSettings({ nightEyeCare: !settings.nightEyeCare })}
                  />
                </div>

                <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 px-3.5 py-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="flex items-center gap-2 text-[#0F172A] dark:text-white">
                      <SunMedium className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                      <span>{tr.brightnessComfort}</span>
                    </span>
                    <span className="font-mono-tabular text-[#0284C7] dark:text-[#00D2FF]">
                      {screenBrightness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={screenBrightness}
                    onChange={(e) => onUpdateSettings({ screenBrightness: Number(e.target.value) })}
                    aria-label="Brightness Comfort Slider"
                    className="w-full accent-[#00D2FF] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                    <span>50% Dim</span>
                    <span>75%</span>
                    <span>100% Bright</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Single "Language 🌐" Button Opening Searchable All/Indian/World Languages Modal */}
          <button
            type="button"
            onClick={() => onOpenLanguageModal?.()}
            className="w-full rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] p-4 flex items-center justify-between gap-3 text-left shadow-xs transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-100 dark:border-cyan-500/30 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[#0F172A] dark:text-white">
                  {tr.language} 🌐
                </span>
                <span className="block text-xs text-[#475569] dark:text-slate-400 truncate">
                  {currentLanguageLabel}
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
          </button>

          {/* 3. Autoplay Next Video (ON / OFF) */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-100 dark:border-cyan-500/30 flex items-center justify-center shrink-0">
                <PlaySquare className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">Autoplay Next Video</p>
                <p className="text-xs text-[#475569] dark:text-slate-400">Automatically queue and play the next video</p>
              </div>
            </div>
            <TogglePill
              checked={isAutoplayOn}
              label="Autoplay Next Video"
              onToggle={() => onUpdateSettings({ autoplayNext: !isAutoplayOn })}
            />
          </div>

          {/* 4. Auto-Scroll Vibes Shorts (ON / OFF) */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 border border-pink-100 dark:border-pink-500/30 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-pink-500" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">Auto-Scroll Vibes Shorts 🔥</p>
                <p className="text-xs text-[#475569] dark:text-slate-400">Advance to the next vertical Short automatically</p>
              </div>
            </div>
            <TogglePill
              checked={isAutoScrollOn}
              label="Auto-Scroll Vibes Shorts"
              onToggle={() => onUpdateSettings({ autoScrollVibes: !isAutoScrollOn })}
            />
          </div>

          {/* 5. Default Video Quality (Auto / 1080p / 720p / 480p) */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-[#0F172A] dark:text-white">Default Video Quality</p>
                <p className="text-xs text-[#475569] dark:text-slate-400">Choose preferred playback clarity</p>
              </div>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const active = (settings.defaultQuality || 'Auto') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        defaultQuality: opt.value,
                        dataSaver:
                          opt.value === '144p' || opt.value === 'Data Saver'
                            ? true
                            : opt.value === '2160p' ||
                              opt.value === '1440p' ||
                              opt.value === '1080p' ||
                              opt.value === '720p'
                            ? false
                            : settings.dataSaver,
                      })
                    }
                    className={`h-9 rounded-xl text-xs font-extrabold border transition-colors ${
                      active
                        ? 'bg-[#00D2FF] border-[#0284C7] text-[#0F172A]'
                        : 'bg-[#FFFFFF] dark:bg-[#090D16] border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-white hover:border-[#00D2FF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Double-Tap Seek Timing ⏱️ with More ▾ & Top-to-Bottom Vertical List */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setSeekListOpen((v) => !v)}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              aria-expanded={seekListOpen}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-100 dark:border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Timer className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-[#0F172A] dark:text-white">
                    Double-Tap Seek Timing ⏱️
                  </span>
                  <span className="block text-xs text-[#475569] dark:text-slate-400">
                    Seconds skipped when double-tapping player edges
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-full bg-[#F8FAFC] dark:bg-[#090D16] border border-[#E2E8F0] dark:border-white/15 text-xs font-extrabold text-[#0F172A] dark:text-white">
                  {currentSeek}s
                </span>
                <span className="px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-200 dark:border-cyan-500/35 text-xs font-extrabold text-[#0284C7] dark:text-[#00D2FF] inline-flex items-center gap-1">
                  <span>{seekListOpen ? 'Less' : 'More ▾'}</span>
                  {seekListOpen && <ChevronUp className="w-3.5 h-3.5" />}
                </span>
              </span>
            </button>

            {seekListOpen && (
              <div className="border-t border-[#E2E8F0] dark:border-white/10 flex flex-col divide-y divide-[#E2E8F0] dark:divide-white/10 bg-[#FFFFFF] dark:bg-[#111827]">
                {SEEK_OPTIONS.map((opt) => {
                  const active = currentSeek === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ seekIntervalSec: opt.value });
                        setSeekListOpen(false);
                      }}
                      className={`w-full px-4 py-3 flex items-center justify-between text-left text-xs transition-colors ${
                        active
                          ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 text-[#0F172A] dark:text-white font-extrabold'
                          : 'bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-slate-200 font-bold hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7. Playback & Privacy Toggles */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 divide-y divide-[#E2E8F0] dark:divide-white/10 shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A] dark:text-white">
                {settings.incognitoMode ? (
                  <EyeOff className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                ) : (
                  <Eye className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                )}
                <span>Incognito Mode 🕵️</span>
              </span>
              <TogglePill
                checked={settings.incognitoMode}
                label="Incognito Mode"
                onToggle={() => onUpdateSettings({ incognitoMode: !settings.incognitoMode })}
              />
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A] dark:text-white">
                <Wifi className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                <span>Data Saver 📶</span>
              </span>
              <TogglePill
                checked={settings.dataSaver}
                label="Data Saver"
                onToggle={() => {
                  const nextSaver = !settings.dataSaver;
                  const nextQuality = nextSaver
                    ? settings.defaultQuality === '360p' ||
                      settings.defaultQuality === '240p' ||
                      settings.defaultQuality === '144p'
                      ? settings.defaultQuality
                      : '480p'
                    : settings.defaultQuality === '480p' || settings.defaultQuality === '144p'
                    ? 'Auto'
                    : settings.defaultQuality;
                  onUpdateSettings({ dataSaver: nextSaver, defaultQuality: nextQuality });
                }}
              />
            </div>
          </div>

          {/* 8. Clear Watch History & Cache */}
          <button
            type="button"
            onClick={() => {
              onClearHistoryAndCache();
              setCleared(true);
              window.setTimeout(() => setCleared(false), 2400);
            }}
            className="w-full rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 hover:border-rose-300 p-4 flex items-center justify-between text-left shadow-xs transition-colors"
          >
            <span className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-100 dark:border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </span>
              <span>
                <span className="block text-sm font-extrabold text-[#0F172A] dark:text-white">
                  {tr.history} &amp; Cache
                </span>
                <span className="block text-xs text-[#475569] dark:text-slate-400">
                  Removes watch history, search history &amp; temporary cache
                </span>
              </span>
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                cleared
                  ? 'bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-rose-600 dark:text-rose-300'
              }`}
            >
              {cleared ? 'Cleared ✓' : 'Clear'}
            </span>
          </button>

          {/* 9. PlayVibe Studio Launcher */}
          <a
            href={effectiveStudioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 hover:border-[#00D2FF] p-4 flex items-center justify-between gap-3 text-left shadow-xs transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-100 dark:border-cyan-500/30 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-[#0284C7] dark:text-[#00D2FF]" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A] dark:text-white">
                  <span>{`${tr.playVibeStudio} ↗`}</span>
                </span>
                <span className="block text-xs text-[#475569] dark:text-slate-400">
                  Manage analytics &amp; creator tools
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
          </a>

          {/* 10. Digital Channel Pass & Trending Videos Cards */}
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[#E2E8F0] dark:border-white/10 divide-y divide-[#E2E8F0] dark:divide-white/10 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={onOpenChannelPass}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-bold text-[#0F172A] dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                <span>Digital Channel Pass &amp; QR 🪪</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] dark:text-slate-400 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onOpenTrending}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-bold text-[#0F172A] dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{tr.trending} 🏆</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] dark:text-slate-400 shrink-0" />
            </button>
          </div>

          <PWAInstallButton variant="lightCard" />
        </div>
      </div>
    </div>
  );
};
