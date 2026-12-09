import React, { useMemo, useState } from 'react';
import { Check, Globe, Search, X } from 'lucide-react';
import {
  INDIAN_LANGUAGE_OPTIONS,
  LanguageOption,
  WORLD_LANGUAGE_OPTIONS,
} from '../data/i18n';

interface LanguageSelectorModalProps {
  open: boolean;
  selectedLanguage: string;
  titleLabel?: string;
  allLanguagesLabel?: string;
  onSelectLanguage: (langValue: string) => void;
  onClose: () => void;
}

export const LanguageSelectorModal: React.FC<LanguageSelectorModalProps> = ({
  open,
  selectedLanguage,
  titleLabel = 'Language 🌐',
  allLanguagesLabel = 'All Languages',
  onSelectLanguage,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  const filterList = (list: LanguageOption[]) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        o.searchTerms.toLowerCase().includes(q)
    );
  };

  const indianMatches = useMemo(() => filterList(INDIAN_LANGUAGE_OPTIONS), [query]);
  const worldMatches = useMemo(() => filterList(WORLD_LANGUAGE_OPTIONS), [query]);

  if (!open) return null;

  const choose = (val: string) => {
    onSelectLanguage(val);
    setQuery('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Choose App Language"
    >
      <div
        className="w-full sm:max-w-md max-h-[86dvh] rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-cyan-500/35 text-[#0F0F0F] dark:text-white flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[#E5E7EB] dark:border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-cyan-50 dark:bg-[#00D2FF]/15 text-[#0284C7] dark:text-[#00D2FF] flex items-center justify-center">
              <Globe className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold">{titleLabel}</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Indian &amp; World Languages
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close Language Selector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#E5E7EB] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#090D16] shrink-0">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Indian or World language..."
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Clear language search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {(!query.trim() || allLanguagesLabel.toLowerCase().includes(query.trim().toLowerCase())) && (
            <button
              type="button"
              onClick={() => choose('All')}
              className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-colors ${
                selectedLanguage === 'All'
                  ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 border-[#00D2FF] text-[#0F0F0F] dark:text-white'
                  : 'bg-[#F8FAFC] dark:bg-[#111827] border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]'
              }`}
            >
              <span>{allLanguagesLabel}</span>
              {selectedLanguage === 'All' && (
                <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              )}
            </button>
          )}

          {indianMatches.length > 0 && (
            <section className="space-y-1.5">
              <h3 className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Indian Languages ({indianMatches.length})
              </h3>
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 divide-y divide-[#E5E7EB] dark:divide-white/10 overflow-hidden">
                {indianMatches.map((lang) => {
                  const active = selectedLanguage === lang.value;
                  return (
                    <button
                      key={lang.value}
                      type="button"
                      onClick={() => choose(lang.value)}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs transition-colors ${
                        active
                          ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 font-extrabold text-[#0F0F0F] dark:text-white'
                          : 'font-bold text-[#0F0F0F] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{lang.label}</span>
                      {active && (
                        <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {worldMatches.length > 0 && (
            <section className="space-y-1.5">
              <h3 className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                World Languages ({worldMatches.length})
              </h3>
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 divide-y divide-[#E5E7EB] dark:divide-white/10 overflow-hidden">
                {worldMatches.map((lang) => {
                  const active = selectedLanguage === lang.value;
                  return (
                    <button
                      key={lang.value}
                      type="button"
                      onClick={() => choose(lang.value)}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs transition-colors ${
                        active
                          ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 font-extrabold text-[#0F0F0F] dark:text-white'
                          : 'font-bold text-[#0F0F0F] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{lang.label}</span>
                      {active && (
                        <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {indianMatches.length === 0 && worldMatches.length === 0 && (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-8">
              No matching language found for "{query}"
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
