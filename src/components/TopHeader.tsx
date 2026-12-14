import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Menu,
  Mic,
  MicOff,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_TR,
  TranslationMap,
} from '../data/i18n';
import { UserSession } from '../types';
import { loadSearchHistory, safeArray, saveSearchHistory } from '../utils/db';
import { BrandLogo } from './BrandLogo';

interface TopHeaderProps {
  user: UserSession | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenMenu: () => void;
  unreadNotifications?: number;
  onOpenNotifications: () => void;
  onLogoClick: () => void;
  onFiveTapLogo: () => void;
  searchPlaceholder: string;
  voiceLanguage?: string;
  incognitoMode?: boolean;
  pauseSearchHistory?: boolean;
  tr?: TranslationMap;
  hidden?: boolean;
  onToast?: (msg: string) => void;
}

const VOICE_SUGGESTIONS = ['Full Movies', 'Odia Songs', 'Music', 'Comedy', 'Vlogs'];

type VoiceLangCode = 'en-US' | 'hi-IN' | 'or-IN';

const VOICE_LANG_OPTIONS: { code: VoiceLangCode; label: string }[] = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'or-IN', label: 'ଓଡ଼ିଆ' },
];

function resolveVoiceLangCode(appLang?: string): VoiceLangCode {
  if (!appLang) return 'en-US';
  const low = appLang.toLowerCase();
  if (low.includes('ଓଡ଼ିଆ') || low.includes('odia')) return 'or-IN';
  if (low.includes('हिन्दी') || low.includes('hindi')) return 'hi-IN';
  return 'en-US';
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  user,
  searchQuery,
  onSearchChange,
  onOpenMenu,
  unreadNotifications = 0,
  onOpenNotifications,
  onLogoClick,
  onFiveTapLogo,
  searchPlaceholder,
  voiceLanguage,
  incognitoMode = false,
  pauseSearchHistory = false,
  tr = DEFAULT_TR,
  hidden = false,
  onToast,
}) => {
  const userKey = user?.id || 'guest';
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const [inputFocused, setInputFocused] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => safeArray<string>(loadSearchHistory(userKey)));
  const [listening, setListening] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceBlocked, setVoiceBlocked] = useState(false);
  const [voiceErrorMsg, setVoiceErrorMsg] = useState('');
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const [voiceLang, setVoiceLang] = useState<VoiceLangCode>(() =>
    resolveVoiceLangCode(voiceLanguage)
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const startVoiceSearchRef = useRef<(overrideLang?: VoiceLangCode) => void>(() => {});
  const latestTranscriptRef = useRef('');
  const committedVoiceRef = useRef(false);
  const logoTapRef = useRef(0);
  const logoTapResetRef = useRef<number | null>(null);

  useEffect(() => {
    setVoiceLang(resolveVoiceLangCode(voiceLanguage));
  }, [voiceLanguage]);

  useEffect(() => {
    setSearchHistory(safeArray<string>(loadSearchHistory(userKey)));
  }, [userKey]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setInputFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    const handleCleared = () => setSearchHistory([]);
    window.addEventListener('pv-search-history-cleared', handleCleared);
    return () => window.removeEventListener('pv-search-history-cleared', handleCleared);
  }, []);

  useEffect(() => {
    const handleOpenVoice = () => {
      setSearchOpen(true);
      startVoiceSearchRef.current();
    };
    window.addEventListener('pv-open-voice-search', handleOpenVoice);
    return () => window.removeEventListener('pv-open-voice-search', handleOpenVoice);
  }, []);

  const commitSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean || incognitoMode || pauseSearchHistory) return;
    setSearchHistory((prev) => {
      const next = [clean, ...safeArray<string>(prev).filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 15);
      saveSearchHistory(userKey, next);
      return next;
    });
  };

  const deleteHistoryItem = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    setSearchHistory((prev) => {
      const next = safeArray<string>(prev).filter((item) => item !== term);
      saveSearchHistory(userKey, next);
      return next;
    });
  };

  const clearAllHistory = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchHistory([]);
    saveSearchHistory(userKey, []);
  };

  const handleLogoPress = () => {
    logoTapRef.current += 1;
    if (logoTapResetRef.current) window.clearTimeout(logoTapResetRef.current);
    logoTapResetRef.current = window.setTimeout(() => {
      logoTapRef.current = 0;
    }, 2000);
    if (logoTapRef.current >= 5) {
      logoTapRef.current = 0;
      onFiveTapLogo();
      return;
    }
    onLogoClick();
  };

  const stopVoiceRecognition = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  };

  const startVoiceSearch = (overrideLang?: VoiceLangCode) => {
    const activeLang = overrideLang || voiceLang;
    if (overrideLang) setVoiceLang(overrideLang);
    stopVoiceRecognition();
    setVoiceModalOpen(true);
    setVoiceBlocked(false);
    setVoiceErrorMsg('');
    setTranscriptPreview('');

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setListening(false);
      setVoiceBlocked(true);
      const unsupportedMsg = 'Voice search is not supported in this browser.';
      setVoiceErrorMsg(unsupportedMsg);
      onToast?.(unsupportedMsg);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = activeLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      latestTranscriptRef.current = '';
      committedVoiceRef.current = false;
      setListening(true);
      recognition.onresult = (event) => {
        const resultsArr = Array.from(event.results || []);
        const text = resultsArr
          .map((res) => res?.[0]?.transcript || '')
          .join(' ')
          .trim();
        latestTranscriptRef.current = text;
        setTranscriptPreview(text);
        if (text) {
          onSearchChange(text);
          setSearchOpen(true);
        }
        const hasFinal = resultsArr.some((res) => res?.isFinal);
        if (hasFinal && text) {
          committedVoiceRef.current = true;
          commitSearchTerm(text);
          onSearchChange(text);
          setSearchOpen(true);
          setInputFocused(false);
          setListening(false);
          setVoiceModalOpen(false);
          stopVoiceRecognition();
        }
      };
      recognition.onerror = (ev) => {
        setListening(false);
        setVoiceBlocked(true);
        const code = ev?.error || '';
        const msg =
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'Microphone permission denied. Enable mic access in browser settings.'
            : code === 'no-speech'
            ? 'No speech detected. Tap the microphone and try again.'
            : 'Voice search could not capture audio.';
        setVoiceErrorMsg(msg);
        onToast?.(msg);
      };
      recognition.onend = () => {
        setListening(false);
        const trailing = latestTranscriptRef.current.trim();
        if (!committedVoiceRef.current && trailing) {
          committedVoiceRef.current = true;
          commitSearchTerm(trailing);
          onSearchChange(trailing);
          setSearchOpen(true);
          setInputFocused(false);
          setVoiceModalOpen(false);
        }
      };
      recognition.start();
    } catch {
      setListening(false);
      setVoiceBlocked(true);
      const msg = 'Could not start microphone voice search.';
      setVoiceErrorMsg(msg);
      onToast?.(msg);
    }
  };
  startVoiceSearchRef.current = startVoiceSearch;

  const visibleHistory = searchQuery.trim()
    ? searchHistory.filter((item) => (item || '').toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : searchHistory;

  const isHeaderHidden = hidden && !searchOpen && !inputFocused && !voiceModalOpen;

  return (
    <>
      <header
        style={{ transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' }}
        className={`sticky top-0 z-40 h-[52px] bg-[#FFFFFF]/88 dark:bg-[#0B0C10]/92 backdrop-blur-xl border-b border-[#E5E7EB]/90 dark:border-white/10 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.16)] px-3 flex items-center justify-between gap-2 ${
          isHeaderHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
      >
        {searchOpen ? (
          <div ref={searchBoxRef} className="relative flex items-center gap-2 w-full">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  commitSearchTerm(searchQuery);
                  setInputFocused(false);
                  inputRef.current?.blur();
                }
              }}
              className="relative flex-1 flex items-center"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setInputFocused(true)}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-9 pl-9 pr-9 rounded-full bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 text-sm text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-2 w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => startVoiceSearch()}
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors ${
                listening
                  ? 'bg-rose-500/20 text-rose-500 ring-2 ring-rose-500/50 animate-pulse'
                  : 'bg-cyan-500/15 text-[#0284C7] dark:text-[#00D2FF] hover:bg-cyan-500/25'
              }`}
              aria-label="Voice search"
              title="Voice search"
            >
              <Mic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setInputFocused(false);
                onSearchChange('');
              }}
              className="px-2.5 h-9 rounded-full text-xs font-semibold text-slate-500 dark:text-slate-300 hover:bg-white/10 whitespace-nowrap"
            >
              {tr.close}
            </button>

            {/* Recent Searches (🕒) Dropdown */}
            {inputFocused && (visibleHistory.length > 0 || incognitoMode) && (
              <div className="absolute top-[44px] left-0 right-0 z-50 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 shadow-2xl overflow-hidden text-[#0F0F0F] dark:text-white">
                {incognitoMode && (
                  <div className="px-3.5 py-2 bg-purple-500/15 border-b border-purple-400/25 text-[11px] font-bold text-purple-600 dark:text-purple-300 flex items-center gap-1.5">
                    <span>🕵️ Incognito active — search history paused</span>
                  </div>
                )}
                {visibleHistory.length > 0 && (
                  <>
                    <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#E5E7EB] dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#00D2FF]" />
                        <span>Recent Searches</span>
                      </span>
                      <button
                        type="button"
                        onClick={clearAllHistory}
                        className="text-[11px] font-bold text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear All</span>
                      </button>
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-[#E5E7EB] dark:divide-white/5">
                      {visibleHistory.map((term) => (
                        <div
                          key={term}
                          onClick={() => {
                            commitSearchTerm(term);
                            onSearchChange(term);
                            setInputFocused(false);
                          }}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#F8FAFC] dark:hover:bg-white/5 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="text-xs font-medium truncate">{term}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => deleteHistoryItem(e, term)}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-[#0F0F0F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
                            aria-label={`Remove ${term} from search history`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center min-w-0 shrink-0">
              <button
                type="button"
                onClick={handleLogoPress}
                className="flex items-center shrink-0 focus:outline-none"
                aria-label="PlayVibe Home"
              >
                <BrandLogo size="header" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="h-9 pl-1.5 pr-1 rounded-full bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="h-7 px-1.5 sm:px-2.5 flex items-center gap-1.5 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer pointer-events-auto"
                  aria-label={tr.search}
                  title={tr.search}
                >
                  <Search className="w-[17px] h-[17px]" />
                  <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-400">
                    {tr.search}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(true);
                    startVoiceSearch();
                  }}
                  className={`w-7 h-7 flex items-center justify-center rounded-full transition-colors cursor-pointer pointer-events-auto ${
                    listening
                      ? 'bg-rose-500/20 text-rose-500 ring-2 ring-rose-500/50 animate-pulse'
                      : 'text-[#0284C7] dark:text-[#00D2FF] hover:bg-cyan-500/15'
                  }`}
                  aria-label="Voice Search"
                  title="Voice Search (English, हिन्दी, ଓଡ଼ିଆ)"
                >
                  <Mic className="w-[16px] h-[16px]" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenNotifications()}
                className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer pointer-events-auto"
                aria-label={tr.notifications}
                title={tr.notifications}
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold font-mono-tabular flex items-center justify-center shadow">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenMenu()}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full text-[#0F0F0F] dark:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer pointer-events-auto"
                aria-label="Open Navigation Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </header>

      {voiceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 p-6 text-center text-[#0F0F0F] dark:text-white shadow-2xl">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  stopVoiceRecognition();
                  setVoiceModalOpen(false);
                  setListening(false);
                }}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#0F0F0F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label="Close voice search"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mx-auto mb-3 relative w-20 h-20 flex items-center justify-center">
              {listening && (
                <span className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
              )}
              <button
                type="button"
                onClick={() => startVoiceSearch(voiceLang)}
                aria-label="Tap microphone to listen"
                className="w-16 h-16 rounded-full pv-gradient-bg flex items-center justify-center shadow-lg shadow-cyan-500/30 cursor-pointer relative z-10"
              >
                {voiceBlocked ? <MicOff className="w-7 h-7 text-white" /> : <Mic className="w-7 h-7 text-white" />}
              </button>
            </div>

            {listening && (
              <div
                aria-hidden="true"
                className="flex items-end justify-center gap-1 h-6 mb-3"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
                  <span
                    key={bar}
                    style={{
                      animationDelay: `${bar * 110}ms`,
                      height: bar % 2 === 0 ? '20px' : '12px',
                    }}
                    className="w-1 rounded-full bg-gradient-to-t from-[#00D2FF] to-pink-500 animate-bounce"
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
              {VOICE_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => startVoiceSearch(opt.code)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    voiceLang === opt.code
                      ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16]'
                      : 'bg-[#F8FAFC] dark:bg-white/10 border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-200 hover:border-[#00D2FF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <h3 className="text-base font-bold mb-1">
              {listening
                ? 'Listening... Speak to search'
                : voiceBlocked
                ? 'Microphone Unavailable'
                : 'Voice Search Ready'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {transcriptPreview ||
                (voiceBlocked
                  ? voiceErrorMsg || 'Browser mic permission is blocked or unsupported. Tap a quick search chip below:'
                  : 'Speak in English, हिन्दी, or ଓଡ଼ିଆ — e.g. "Full Movies", "Odia Songs", or "Vlogs"')}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
              {VOICE_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    stopVoiceRecognition();
                    commitSearchTerm(chip);
                    onSearchChange(chip);
                    setSearchOpen(true);
                    setInputFocused(false);
                    setVoiceModalOpen(false);
                    setListening(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F8FAFC] dark:bg-white/10 hover:bg-cyan-50 dark:hover:bg-cyan-500/30 border border-[#E5E7EB] dark:border-white/15 text-xs font-medium text-[#0F0F0F] dark:text-white transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                stopVoiceRecognition();
                setVoiceModalOpen(false);
                setListening(false);
              }}
              className="w-full h-9 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEvent {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionInstance {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop?: () => void;
}
