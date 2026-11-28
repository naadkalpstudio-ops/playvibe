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
  Timer,
  Trash2,
  Trophy,
  Wifi,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../data/i18n';
import { AppSettings, QualityLevel, SeekIntervalSec } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  open: boolean;
  theme: 'dark' | 'light';
  settings: AppSettings;
  onBack: () => void;
  onToggleTheme: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistoryAndCache: () => void;
  onOpenChannelPass: () => void;
  onOpenTrending: () => void;
  onOpenPlayVibeStudio: () => void;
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
  { value: '1080p', label: '1080p' },
  { value: '720p', label: '720p' },
  { value: '480p', label: '480p' },
];

const ALL_LANGUAGE_ITEMS: { value: string; label: string }[] = [
  { value: 'All', label: 'All Languages' },
  { value: 'English', label: 'English' },
  { value: 'हिन्दी', label: 'हिंदी (Hindi)' },
  { value: 'ଓଡ଼ିଆ', label: 'ଓଡ଼ିଆ (Odia)' },
  { value: 'ಕನ್ನಡ', label: 'ಕನ್ನಡ (Kannada)' },
  { value: 'తెలుగు', label: 'తెలుగు (Telugu)' },
  { value: 'தமிழ்', label: 'தமிழ் (Tamil)' },
  { value: 'বাংলা', label: 'বাংলা (Bengali)' },
  { value: 'मराठी', label: 'मराठी (Marathi)' },
  { value: 'ગુજરાતી', label: 'ગુજરાતી (Gujarati)' },
  { value: 'ਪੰਜਾਬੀ', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { value: 'മലയാളം', label: 'മലയാളം (Malayalam)' },
  ...SUPPORTED_LANGUAGES.filter(
    (l) =>
      ![
        'English',
        'हिन्दी',
        'ଓଡ଼ିଆ',
        'ಕನ್ನಡ',
        'తెలుగు',
        'தமிழ்',
        'বাংলা',
        'मराठी',
        'ગુજરાતી',
        'ਪੰਜਾਬੀ',
        'മലയാളം',
      ].includes(l)
  ).map((l) => ({ value: l, label: l })),
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  open,
  theme,
  settings,
  onBack,
  onToggleTheme,
  onUpdateSettings,
  onClearHistoryAndCache,
  onOpenChannelPass,
  onOpenTrending,
  onOpenPlayVibeStudio,
}) => {
  const [langListOpen, setLangListOpen] = useState(false);
  const [seekListOpen, setSeekListOpen] = useState(false);
  const [cleared, setCleared] = useState(false);

  if (!open) return null;

  const isAutoplayOn = settings.autoplayNext ?? true;
  const isAutoScrollOn = settings.autoScrollVibes ?? true;
  const currentSeek: SeekIntervalSec = settings.seekIntervalSec || 10;

  const currentLanguageLabel =
    ALL_LANGUAGE_ITEMS.find((item) => item.value === settings.language)?.label || settings.language;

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
          : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]'
      }`}
    >
      <span>{checked ? 'ON' : 'OFF'}</span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#F8FAFC] text-[#0F172A] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="App Settings"
    >
      {/* Top Header with Single Clean Working ← Back Button */}
      <header className="sticky top-0 z-10 h-14 px-3.5 bg-[#FFFFFF] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-full bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5 shadow-xs"
            aria-label="Back from Settings"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            <span>Back</span>
          </button>
          <h1 className="text-base font-extrabold text-[#0F172A]">App Settings ⚙️</h1>
        </div>
      </header>

      {/* Scrollable Clean White Settings Cards */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 pb-20 bg-[#F8FAFC]">
        <div className="max-w-2xl mx-auto space-y-3">
          {/* 1. Autoplay Next Video (ON / OFF) */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
                <PlaySquare className="w-5 h-5 text-[#0284C7]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0F172A]">Autoplay Next Video</p>
                <p className="text-xs text-[#475569]">Automatically queue and play the next video</p>
              </div>
            </div>
            <TogglePill
              checked={isAutoplayOn}
              label="Autoplay Next Video"
              onToggle={() => onUpdateSettings({ autoplayNext: !isAutoplayOn })}
            />
          </div>

          {/* 2. Auto-Scroll Vibes Shorts (ON / OFF) */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-pink-500" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0F172A]">Auto-Scroll Vibes Shorts 🔥</p>
                <p className="text-xs text-[#475569]">Advance to the next vertical Short automatically</p>
              </div>
            </div>
            <TogglePill
              checked={isAutoScrollOn}
              label="Auto-Scroll Vibes Shorts"
              onToggle={() => onUpdateSettings({ autoScrollVibes: !isAutoScrollOn })}
            />
          </div>

          {/* 3. Default Video Quality (Auto / 1080p / 720p / 480p) */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#0284C7] shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-[#0F172A]">Default Video Quality</p>
                <p className="text-xs text-[#475569]">Choose preferred playback clarity</p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const active = (settings.defaultQuality || 'Auto') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ defaultQuality: opt.value })}
                    className={`h-9 rounded-xl text-xs font-extrabold border transition-colors ${
                      active
                        ? 'bg-[#00D2FF] border-[#0284C7] text-[#0F172A]'
                        : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0F172A] hover:border-[#00D2FF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Double-Tap Seek Timing ⏱️ with More ▾ & Top-to-Bottom Vertical List */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setSeekListOpen((v) => !v)}
              className="w-full bg-[#FFFFFF] p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              aria-expanded={seekListOpen}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
                  <Timer className="w-5 h-5 text-[#0284C7]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-[#0F172A]">
                    Double-Tap Seek Timing ⏱️
                  </span>
                  <span className="block text-xs text-[#475569]">
                    Seconds skipped when double-tapping player edges
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-extrabold text-[#0F172A]">
                  {currentSeek}s
                </span>
                <span className="px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-xs font-extrabold text-[#0284C7] inline-flex items-center gap-1">
                  <span>{seekListOpen ? 'Less' : 'More ▾'}</span>
                  {seekListOpen && <ChevronUp className="w-3.5 h-3.5" />}
                </span>
              </span>
            </button>

            {seekListOpen && (
              <div className="border-t border-[#E2E8F0] flex flex-col divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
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
                          ? 'bg-cyan-50 text-[#0F172A] font-extrabold'
                          : 'bg-[#FFFFFF] text-[#0F172A] font-bold hover:bg-slate-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-[#0284C7] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. Single Language 🌐 Button with Scrollable Vertical List */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setLangListOpen((v) => !v)}
              className="w-full bg-[#FFFFFF] p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              aria-expanded={langListOpen}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5 text-[#0284C7]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-[#0F172A]">Language 🌐</span>
                  <span className="block text-xs text-[#475569] truncate">
                    All Languages · Selected: {currentLanguageLabel}
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#0284C7] shrink-0">
                <span>{currentLanguageLabel}</span>
                {langListOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {langListOpen && (
              <div className="border-t border-[#E2E8F0] max-h-72 overflow-y-auto flex flex-col divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                {ALL_LANGUAGE_ITEMS.map((lang) => {
                  const active = settings.language === lang.value;
                  return (
                    <button
                      key={lang.value}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ language: lang.value });
                        setLangListOpen(false);
                      }}
                      className={`w-full px-4 py-3 flex items-center justify-between text-left text-xs transition-colors ${
                        active
                          ? 'bg-cyan-50 text-[#0F172A] font-extrabold'
                          : 'bg-[#FFFFFF] text-[#0F172A] font-bold hover:bg-slate-50'
                      }`}
                    >
                      <span>{lang.label}</span>
                      {active && <Check className="w-4 h-4 text-[#0284C7] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6. Playback & Appearance Toggles */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] divide-y divide-[#E2E8F0] shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50"
            >
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A]">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[#0284C7]" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span>Theme: {theme === 'dark' ? 'Midnight Navy 🌙' : 'Crisp Light ☀️'}</span>
              </span>
              <span className="text-xs font-extrabold text-[#0284C7]">Switch</span>
            </button>

            <div className="bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A]">
                {settings.incognitoMode ? (
                  <EyeOff className="w-4 h-4 text-[#0284C7]" />
                ) : (
                  <Eye className="w-4 h-4 text-[#475569]" />
                )}
                <span>Incognito Mode 🕵️</span>
              </span>
              <TogglePill
                checked={settings.incognitoMode}
                label="Incognito Mode"
                onToggle={() => onUpdateSettings({ incognitoMode: !settings.incognitoMode })}
              />
            </div>

            <div className="bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A]">
                <Eye className="w-4 h-4 text-amber-500" />
                <span>Night Eye-Care 👁️</span>
              </span>
              <TogglePill
                checked={settings.nightEyeCare}
                label="Night Eye-Care"
                onToggle={() => onUpdateSettings({ nightEyeCare: !settings.nightEyeCare })}
              />
            </div>

            <div className="bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 text-sm font-bold text-[#0F172A]">
                <Wifi className="w-4 h-4 text-[#0284C7]" />
                <span>Data Saver 📶</span>
              </span>
              <TogglePill
                checked={settings.dataSaver}
                label="Data Saver"
                onToggle={() => onUpdateSettings({ dataSaver: !settings.dataSaver })}
              />
            </div>
          </div>

          {/* 7. Clear Watch History & Cache */}
          <button
            type="button"
            onClick={() => {
              onClearHistoryAndCache();
              setCleared(true);
              window.setTimeout(() => setCleared(false), 2400);
            }}
            className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-rose-300 p-4 flex items-center justify-between text-left shadow-xs transition-colors"
          >
            <span className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </span>
              <span>
                <span className="block text-sm font-extrabold text-[#0F172A]">Clear Watch History &amp; Cache</span>
                <span className="block text-xs text-[#475569]">
                  Removes watch history, search history &amp; temporary cache
                </span>
              </span>
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                cleared
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border border-rose-200 text-rose-600'
              }`}
            >
              {cleared ? 'Cleared ✓' : 'Clear'}
            </span>
          </button>

          {/* 8. Single Check Video Analytics 📊 Redirect Button (Opens PlayVibe Studio Launcher / Live Studio) */}
          <button
            type="button"
            onClick={onOpenPlayVibeStudio}
            className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] p-4 flex items-center justify-between gap-3 text-left shadow-xs transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-[#0284C7]" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[#0F172A]">Check Video Analytics 📊</span>
                <span className="block text-xs text-[#475569]">
                  Open PlayVibe Studio to manage analytics &amp; monetization
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#0284C7] shrink-0" />
          </button>

          {/* 9. Clean White Digital Channel Pass & Trending Videos Cards */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] divide-y divide-[#E2E8F0] shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={onOpenChannelPass}
              className="w-full bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-bold text-[#0F172A] hover:bg-slate-50 transition-colors"
            >
              <span className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>Digital Channel Pass &amp; QR 🪪</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
            </button>
            <button
              type="button"
              onClick={onOpenTrending}
              className="w-full bg-[#FFFFFF] px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-bold text-[#0F172A] hover:bg-slate-50 transition-colors"
            >
              <span className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Trending Videos 🏆</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
            </button>
          </div>

          <PWAInstallButton variant="lightCard" />
        </div>
      </div>
    </div>
  );
};

