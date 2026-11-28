export const HEADER_LANGUAGES = [
  'All',
  'ଓଡ଼ିଆ',
  'हिन्दी',
  'English',
  'संस्कृत',
  'తెలుగు',
  'தமிழ்',
  'বাংলা',
  'मराठी',
  'ગુજરાતી',
  'ಕನ್ನಡ',
  'മലയാളം',
  'ਪੰਜਾਬੀ',
  'অসমীয়া',
  'मैथिली',
  'भोजपुरी',
  'संताली',
  'नेपाली',
  'اردو',
] as const;

export const SUPPORTED_LANGUAGES = HEADER_LANGUAGES.filter((l) => l !== 'All');

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

interface TranslationMap {
  home: string;
  vibes: string;
  vibing: string;
  you: string;
  signIn: string;
  signOut: string;
  searchPlaceholder: string;
  continueWatching: string;
  vibesShelf: string;
  vibeBtn: string;
  vibingBtn: string;
  uploadTitle: string;
  trending: string;
  like: string;
  comment: string;
  save: string;
  more: string;
}

const DEFAULT_TR: TranslationMap = {
  home: 'Home',
  vibes: 'Vibes 🔥',
  vibing: 'Vibing',
  you: 'You',
  signIn: 'Sign In',
  signOut: 'Sign Out',
  searchPlaceholder: 'Search videos, Vibes, #tags, creators...',
  continueWatching: 'Continue Watching ▶️',
  vibesShelf: 'Vibes 🔥 Shorts',
  vibeBtn: 'Vibe ⚡',
  vibingBtn: 'Vibing ✓',
  uploadTitle: 'Create on PlayVibe',
  trending: 'Trending Leaderboard',
  like: 'Like',
  comment: 'Comment',
  save: 'Save',
  more: 'More',
};

const TRANSLATIONS: Partial<Record<string, Partial<TranslationMap>>> = {
  'हिन्दी': {
    home: 'होम',
    vibes: 'वाइब्स 🔥',
    vibing: 'वाइबिंग',
    you: 'आप',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    searchPlaceholder: 'वीडियो, वाइब्स, #टैग या क्रिएटर खोजें...',
    continueWatching: 'देखना जारी रखें ▶️',
    vibesShelf: 'वाइब्स 🔥 शॉर्ट्स',
    vibeBtn: 'वाइब ⚡',
    vibingBtn: 'वाइबिंग ✓',
    like: 'पसंद',
    comment: 'टिप्पणी',
    save: 'सेव',
    more: 'और',
  },
  'ଓଡ଼ିଆ': {
    home: 'ହୋମ୍',
    vibes: 'ଭାଇବ୍ସ 🔥',
    vibing: 'ଭାଇବିଂ',
    you: 'ଆପଣ',
    signIn: 'ସାଇନ୍ ଇନ୍',
    signOut: 'ସାଇନ୍ ଆଉଟ୍',
    searchPlaceholder: 'ଭିଡିଓ, ଭାଇବ୍ସ, #ଟ୍ୟାଗ୍ ଖୋଜନ୍ତୁ...',
    continueWatching: 'ଦେଖିବା ଜାରି ରଖନ୍ତୁ ▶️',
    vibesShelf: 'ଭାଇବ୍ସ 🔥 ସର୍ଟସ୍',
    vibeBtn: 'ଭାଇବ୍ ⚡',
    vibingBtn: 'ଭାଇବିଂ ✓',
    like: 'ଲାଇକ୍',
    comment: 'ମନ୍ତବ୍ୟ',
    save: 'ସେଭ୍',
    more: 'ଅଧିକ',
  },
  'संस्कृत': {
    home: 'गृहम्',
    vibes: 'तरङ्गाः 🔥',
    vibing: 'अनुसरणम्',
    you: 'भवान्',
    signIn: 'प्रवेशः',
    continueWatching: 'पुनः पश्यतु ▶️',
    vibesShelf: 'लघुचलच्चित्राणि 🔥',
  },
  'বাংলা': {
    home: 'হোম',
    vibes: 'ভাইবস 🔥',
    vibing: 'ভাইবিং',
    you: 'আপনি',
    signIn: 'সাইন ইন',
    continueWatching: 'দেখা চালিয়ে যান ▶️',
    vibesShelf: 'ভাইবস 🔥 শর্টস',
  },
  'తెలుగు': {
    home: 'హోమ్',
    vibes: 'వైబ్స్ 🔥',
    vibing: 'వైబింగ్',
    you: 'మీరు',
    signIn: 'సైన్ ఇన్',
    continueWatching: 'చూడటం కొనసాగించండి ▶️',
  },
  'தமிழ்': {
    home: 'முகப்பு',
    vibes: 'வைப்ஸ் 🔥',
    vibing: 'வைபிங்',
    you: 'நீங்கள்',
    signIn: 'உள்நுழைக',
    continueWatching: 'தொடர்ந்து பார்க்கவும் ▶️',
  },
  'मराठी': {
    home: 'होम',
    vibes: 'व्हाइब्स 🔥',
    vibing: 'व्हाइबिंग',
    you: 'तुम्ही',
    signIn: 'साइन इन',
    continueWatching: 'पाहणे सुरू ठेवा ▶️',
  },
  'ગુજરાતી': {
    home: 'હોમ',
    vibes: 'વાઇબ્સ 🔥',
    vibing: 'વાઇબિંગ',
    you: 'તમે',
    signIn: 'સાઇન ઇન',
  },
  'ಕನ್ನಡ': {
    home: 'ಮುಖಪುಟ',
    vibes: 'ವೈಬ್ಸ್ 🔥',
    vibing: 'ವೈಬಿಂಗ್',
    you: 'ನೀವು',
    signIn: 'ಸೈನ್ ಇನ್',
  },
  'മലയാളം': {
    home: 'ഹോം',
    vibes: 'വൈബ്സ് 🔥',
    vibing: 'വൈബിംഗ്',
    you: 'നിങ്ങൾ',
    signIn: 'സൈൻ ഇൻ',
  },
  'ਪੰਜਾਬੀ': {
    home: 'ਹੋਮ',
    vibes: 'ਵਾਈਬਸ 🔥',
    vibing: 'ਵਾਈਬਿੰਗ',
    you: 'ਤੁਸੀਂ',
    signIn: 'ਸਾਈਨ ਇਨ',
  },
  'অসমীয়া': {
    home: 'হোম',
    vibes: 'ভাইবচ 🔥',
    vibing: 'ভাইবিং',
    you: 'আপুনি',
    signIn: 'চাইন ইন',
  },
  'मैथिली': {
    home: 'होम',
    vibes: 'वाइब्स 🔥',
    vibing: 'वाइबिंग',
    you: 'अहाँ',
    signIn: 'साइन इन',
  },
  'भोजपुरी': {
    home: 'होम',
    vibes: 'वाइब्स 🔥',
    vibing: 'वाइबिंग',
    you: 'रउआ',
    signIn: 'साइन इन',
  },
  'संताली': {
    home: 'ᱚᱲᱟᱜ',
    vibes: 'ᱵᱷᱟᱭᱤᱵᱽᱥ 🔥',
    vibing: 'ᱯᱟᱸᱡᱟ',
    you: 'ᱟᱢ',
    signIn: 'ᱥᱟᱭᱤᱱ ᱤᱱ',
  },
  'नेपाली': {
    home: 'गृह',
    vibes: 'भाइब्स 🔥',
    vibing: 'फलो',
    you: 'तपाईं',
    signIn: 'साइन इन',
  },
  'اردو': {
    home: 'ہوم',
    vibes: 'وائبز 🔥',
    vibing: 'وائبنگ',
    you: 'آپ',
    signIn: 'سائن ان',
  },
};

export function getTranslation(lang: string): TranslationMap {
  if (lang === 'All') return DEFAULT_TR;
  return { ...DEFAULT_TR, ...(TRANSLATIONS[lang] ?? {}) };
}
