import {
  INDIAN_LANGUAGE_OPTIONS,
  LanguageOption,
  WORLD_LANGUAGE_OPTIONS,
} from '../data/i18n';
import { CaptionLanguage, VideoItem } from '../types';
import { safeArray } from './db';

export interface CaptionLangEntry {
  value: CaptionLanguage;
  label: string;
  shortTag: string;
  searchTerms: string;
  group: 'off' | 'indian' | 'world';
}

const LEGACY_VALUE_ALIASES: Record<string, string> = {
  odia: 'ଓଡ଼ିଆ',
  oriya: 'ଓଡ଼ିଆ',
  sambalpuri: 'ସମ୍ବଲପୁରୀ (Sambalpuri)',
  kosli: 'ସମ୍ବଲପୁରୀ (Sambalpuri)',
  hindi: 'हिन्दी',
  kannada: 'ಕನ್ನಡ',
  tamil: 'தமிழ்',
  telugu: 'తెలుగు',
  bengali: 'বাংলা',
  bangla: 'বাংলা',
  marathi: 'मराठी',
  gujarati: 'ગુજરાતી',
  punjabi: 'ਪੰਜਾਬੀ',
  malayalam: 'മലയാളം',
  urdu: 'اردو',
  bhojpuri: 'भोजपुरी',
  assamese: 'অসমীয়া',
  nepali: 'नेपाली',
  english: 'English (India)',
  spanish: 'Español (Spanish)',
  french: 'Français (French)',
  arabic: 'العربية (Arabic)',
  portuguese: 'Português (Portuguese)',
  russian: 'Русский (Russian)',
  german: 'Deutsch (German)',
  japanese: '日本語 (Japanese)',
  korean: '한국어 (Korean)',
  indonesian: 'Bahasa Indonesia',
  turkish: 'Türkçe (Turkish)',
  vietnamese: 'Tiếng Việt (Vietnamese)',
  thai: 'ไทย (Thai)',
  italian: 'Italiano (Italian)',
};

function makeShortTag(opt: LanguageOption): string {
  const val = opt.value;
  if (val.toLowerCase().startsWith('english')) return 'EN';
  const stripped = val.replace(/\s*\([^)]*\)\s*/g, '').trim();
  if (!stripped) return val.slice(0, 3).toUpperCase();
  if (stripped.length <= 10 && /[^\x00-\x7F]/.test(stripped)) return stripped;
  const paren = opt.label.match(/\(([^)]+)\)/);
  if (paren && paren[1]) {
    return paren[1].slice(0, 2).toUpperCase();
  }
  return stripped.slice(0, 2).toUpperCase();
}

export const APP_CAPTION_LANG_OPTIONS: CaptionLangEntry[] = [
  {
    value: 'Off',
    label: 'Off',
    shortTag: 'Off',
    searchTerms: 'off disable none hide',
    group: 'off',
  },
  ...INDIAN_LANGUAGE_OPTIONS.map((opt) => ({
    value: opt.value as CaptionLanguage,
    label: opt.label,
    shortTag: makeShortTag(opt),
    searchTerms: opt.searchTerms,
    group: 'indian' as const,
  })),
  ...WORLD_LANGUAGE_OPTIONS.map((opt) => ({
    value: opt.value as CaptionLanguage,
    label: opt.label,
    shortTag: makeShortTag(opt),
    searchTerms: opt.searchTerms,
    group: 'world' as const,
  })),
];

export function normalizeCaptionLang(raw?: string | null): CaptionLanguage {
  const clean = (raw || '').trim();
  if (!clean || clean.toLowerCase() === 'off' || clean.toLowerCase() === 'all') {
    return 'Off';
  }
  const exact = APP_CAPTION_LANG_OPTIONS.find(
    (o) => o.value.toLowerCase() === clean.toLowerCase()
  );
  if (exact) return exact.value;

  const low = clean.toLowerCase();
  for (const [alias, target] of Object.entries(LEGACY_VALUE_ALIASES)) {
    if (low === alias || low.includes(alias)) {
      return target;
    }
  }
  const fuzzy = APP_CAPTION_LANG_OPTIONS.find(
    (o) =>
      o.group !== 'off' &&
      (o.label.toLowerCase().includes(low) || o.searchTerms.toLowerCase().includes(low))
  );
  return fuzzy ? fuzzy.value : clean;
}

export function mapTrackLabelToCaptionLang(langLabel: string): CaptionLanguage {
  return normalizeCaptionLang(langLabel);
}

export function getCaptionLangEntry(lang?: CaptionLanguage | null): CaptionLangEntry {
  const norm = normalizeCaptionLang(lang);
  return (
    APP_CAPTION_LANG_OPTIONS.find((o) => o.value === norm) || {
      value: norm,
      label: norm,
      shortTag: norm.slice(0, 6),
      searchTerms: norm.toLowerCase(),
      group: 'world',
    }
  );
}

export function getCaptionLangTag(lang?: CaptionLanguage | null): string {
  return getCaptionLangEntry(lang).shortTag;
}

export function getCaptionLangLabel(lang?: CaptionLanguage | null): string {
  return getCaptionLangEntry(lang).label;
}

export function matchScriptForCaptionLang(line: string, lang: CaptionLanguage): boolean {
  if (!line || !lang || lang === 'Off') return false;
  const norm = normalizeCaptionLang(lang).toLowerCase();
  if (norm.includes('ଓଡ଼ିଆ') || norm.includes('ସମ୍ବଲପୁରୀ') || norm.includes('odia') || norm.includes('sambalpuri')) {
    return /[\u0B00-\u0B7F]/.test(line);
  }
  if (
    norm.includes('हिन्दी') ||
    norm.includes('मराठी') ||
    norm.includes('भोजपुरी') ||
    norm.includes('नेपाली') ||
    norm.includes('hindi') ||
    norm.includes('marathi') ||
    norm.includes('bhojpuri') ||
    norm.includes('nepali')
  ) {
    return /[\u0904-\u0939\u0958-\u0961\u0972-\u097F]/.test(line);
  }
  if (norm.includes('ಕನ್ನಡ') || norm.includes('kannada')) return /[\u0C80-\u0CFF]/.test(line);
  if (norm.includes('தமிழ்') || norm.includes('tamil')) return /[\u0B80-\u0BFF]/.test(line);
  if (norm.includes('తెలుగు') || norm.includes('telugu')) return /[\u0C00-\u0C7F]/.test(line);
  if (
    norm.includes('বাংলা') ||
    norm.includes('অসমীয়া') ||
    norm.includes('bengali') ||
    norm.includes('assamese')
  ) {
    return /[\u0980-\u09FF]/.test(line);
  }
  if (norm.includes('ગુજરાતી') || norm.includes('gujarati')) return /[\u0A80-\u0AFF]/.test(line);
  if (norm.includes('ਪੰਜਾਬੀ') || norm.includes('punjabi')) return /[\u0A00-\u0A7F]/.test(line);
  if (norm.includes('മലയാളം') || norm.includes('malayalam')) return /[\u0D00-\u0D7F]/.test(line);
  if (norm.includes('اردو') || norm.includes('العربية') || norm.includes('urdu') || norm.includes('arabic')) {
    return /[\u0600-\u06FF]/.test(line);
  }
  if (norm.includes('русский') || norm.includes('russian')) return /[\u0400-\u04FF]/.test(line);
  if (norm.includes('日本語') || norm.includes('japanese')) {
    return /[\u3040-\u30FF\u4E00-\u9FFF]/.test(line);
  }
  if (norm.includes('한국어') || norm.includes('korean')) return /[\uAC00-\uD7AF\u1100-\u11FF]/.test(line);
  if (norm.includes('ไทย') || norm.includes('thai')) return /[\u0E00-\u0E7F]/.test(line);
  if (norm.includes('english')) {
    return (
      /[A-Za-z]/.test(line) &&
      !/[\u0900-\u0DFF\u0600-\u06FF\u0400-\u04FF\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(
        line
      )
    );
  }
  return /[A-Za-zÀ-ỹ]/.test(line);
}

export function resolveLiveCaptionLines(
  video: Pick<VideoItem, 'lyrics' | 'title'>,
  currentTime: number,
  captionLang: CaptionLanguage,
  customTag?: string | null
): { primary: string; secondary: string | null } {
  const lyricsList = safeArray<{ time: number; line: string }>(video.lyrics);
  const timedLine =
    lyricsList.slice().reverse().find((l) => currentTime >= l.time)?.line ||
    lyricsList[0]?.line ||
    video.title;

  const normLang = normalizeCaptionLang(captionLang);
  if (!normLang || normLang === 'Off') {
    return { primary: timedLine, secondary: null };
  }

  const matchingLines = lyricsList.filter((l) => matchScriptForCaptionLang(l.line, normLang));
  const langTimed =
    matchingLines.slice().reverse().find((l) => currentTime >= l.time)?.line ||
    matchingLines[0]?.line;

  if (langTimed) {
    if (normLang.toLowerCase().startsWith('english')) {
      return { primary: langTimed, secondary: null };
    }
    const englishLines = lyricsList.filter((l) => matchScriptForCaptionLang(l.line, 'English'));
    const engTimed =
      englishLines.slice().reverse().find((l) => currentTime >= l.time)?.line ||
      englishLines[0]?.line;
    return {
      primary: langTimed,
      secondary: engTimed && engTimed !== langTimed ? engTimed : null,
    };
  }

  const tag = customTag || getCaptionLangTag(normLang);
  return { primary: `[${tag}] ${timedLine}`, secondary: null };
}
