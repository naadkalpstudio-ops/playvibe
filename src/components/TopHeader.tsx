import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, Clock, Mic, MicOff, MoreVertical, Search, Trash2, X } from 'lucide-react';
import { UserSession } from '../types';
import { loadSearchHistory, saveSearchHistory } from '../utils/db';
import { BrandLogo } from './BrandLogo';

interface TopHeaderProps {
  user: UserSession | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenMenu: () => void;
  onLogoClick: () => void;
  onFiveTapLogo: () => void;
  searchPlaceholder: string;
  canGoBack?: boolean;
  onBack?: () => void;
}

const VOICE_SUGGESTIONS = ['PlayVibe Studio', 'Horizon Trails', 'Full Movies', 'Music', 'Tech Hub'];

export const TopHeader: React.FC<TopHeaderProps> = ({
  user,
  searchQuery,
  onSearchChange,
  unreadNotifications,
  onOpenNotifications,
  onOpenMenu,
  onLogoClick,
  onFiveTapLogo,
  searchPlaceholder,
  canGoBack = false,
  onBack,
}) => {
  const userKey = user?.id || user?.email || 'guest';
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const [inputFocused, setInputFocused] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory(userKey));
  const [listening, setListening] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceBlocked, setVoiceBlocked] = useState(false);
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const logoTapRef = useRef(0);
  const logoTapResetRef = useRef<number | null>(null);

  useEffect(() => {
    setSearchHistory(loadSearchHistory(userKey));
  }, [userKey]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setInputFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const commitSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 15);
      saveSearchHistory(userKey, next);
      return next;
    });
  };

  const deleteHistoryItem = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== term);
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

  const startVoiceSearch = () => {
    setVoiceModalOpen(true);
    setVoiceBlocked(false);
    setTranscriptPreview('');

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setListening(false);
      setVoiceBlocked(true);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'hi-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      setListening(true);
      recognition.onresult = (event) => {
        const text = Array.from(event.results)
          .map((res) => res[0].transcript)
          .join(' ')
          .trim();
        setTranscriptPreview(text);
        if (event.results[0]?.isFinal && text) {
          commitSearchTerm(text);
          onSearchChange(text);
          setSearchOpen(true);
          setInputFocused(false);
          setListening(false);
          setVoiceModalOpen(false);
        }
      };
      recognition.onerror = () => {
        setListening(false);
        setVoiceBlocked(true);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognition.start();
    } catch {
      setListening(false);
      setVoiceBlocked(true);
    }
  };

  const visibleHistory = searchQuery.trim()
    ? searchHistory.filter((item) => item.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : searchHistory;

  return (
    <>
      <header className="sticky top-0 z-30 h-[50px] bg-[#0D1021]/95 dark:bg-[#0D1021]/95 bg-white/95 backdrop-blur-md border-b border-cyan-500/20 dark:border-cyan-500/20 border-slate-200 px-3 flex items-center justify-between gap-2">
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
                className="w-full h-9 pl-9 pr-9 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-100 border border-cyan-400/35 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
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
              onClick={startVoiceSearch}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25 transition-colors"
              aria-label="Voice search"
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
              Close
            </button>

            {/* Recent Searches (🕒) Dropdown */}
            {inputFocused && visibleHistory.length > 0 && (
              <div className="absolute top-[44px] left-0 right-0 z-50 rounded-2xl bg-[#151932] border border-cyan-500/35 shadow-2xl overflow-hidden text-white">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#00D2FF]" />
                    <span>Recent Searches</span>
                  </span>
                  <button
                    type="button"
                    onClick={clearAllHistory}
                    className="text-[11px] font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear All</span>
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-white/5">
                  {visibleHistory.map((term) => (
                    <div
                      key={term}
                      onClick={() => {
                        commitSearchTerm(term);
                        onSearchChange(term);
                        setInputFocused(false);
                      }}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-white/5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-xs font-medium truncate">{term}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => deleteHistoryItem(e, term)}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
                        aria-label={`Remove ${term} from search history`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 min-w-0">
              {canGoBack && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="h-8 px-2.5 rounded-full bg-[#151932] dark:bg-[#151932] bg-slate-100 border border-cyan-500/30 text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1 hover:border-[#00D2FF] shrink-0"
                  aria-label="Go Back"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#00D2FF]" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLogoPress}
                className="flex items-center shrink-0 focus:outline-none"
                aria-label="PlayVibe Home"
              >
                <BrandLogo size="md" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="w-9 h-9 flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                aria-label="Search"
              >
                <Search className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative w-9 h-9 flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-[18px] h-[18px] text-[#00D2FF]" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-pink-500 text-[9px] font-bold text-white flex items-center justify-center leading-none">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenMenu}
                className="w-9 h-9 flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                aria-label="Open Three-Dot Menu"
              >
                <MoreVertical className="w-[19px] h-[19px]" />
              </button>
            </div>
          </>
        )}
      </header>

      {voiceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#151932] border border-cyan-500/35 p-6 text-center text-white shadow-2xl">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setVoiceModalOpen(false);
                  setListening(false);
                }}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Close voice search"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mx-auto mb-4 relative w-20 h-20 flex items-center justify-center">
              {listening && (
                <span className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
              )}
              <div className="w-16 h-16 rounded-full pv-gradient-bg flex items-center justify-center shadow-lg shadow-cyan-500/30">
                {voiceBlocked ? <MicOff className="w-7 h-7 text-white" /> : <Mic className="w-7 h-7 text-white" />}
              </div>
            </div>

            <h3 className="text-base font-bold mb-1">
              {listening
                ? 'Listening... Speak now 🎙️'
                : voiceBlocked
                ? 'Microphone Unavailable'
                : 'Voice Search Ready'}
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {transcriptPreview ||
                (voiceBlocked
                  ? 'Browser mic permission is blocked or unsupported. Tap a quick search chip below:'
                  : 'Speak in Hindi or English — e.g. "Full Movies", "Horizon Trails", or "Music"')}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {VOICE_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    commitSearchTerm(chip);
                    onSearchChange(chip);
                    setSearchOpen(true);
                    setInputFocused(false);
                    setVoiceModalOpen(false);
                    setListening(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-cyan-500/30 border border-white/15 text-xs font-medium text-white transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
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
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}
