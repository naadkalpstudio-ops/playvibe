import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  Ban,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  Captions,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Copyright,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  Link2,
  LogOut,
  Mail,
  MessageSquare,
  Monitor,
  Moon,
  RefreshCw,
  Scale,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  ThumbsUp,
  Trash2,
  TrendingUp,
  UserPlus,
  Wallet,
  Wifi,
  X,
  BadgeCheck,
} from 'lucide-react';
import {
  getLanguageLabel,
  INDIAN_LANGUAGE_OPTIONS,
  LanguageOption,
  TranslationMap,
  WORLD_LANGUAGE_OPTIONS,
} from '../data/i18n';
import {
  APP_GUIDE_LANGUAGES,
  APP_GUIDE_TRANSLATIONS,
  GuideLangCode,
} from '../data/appGuide';
import {
  AppSettings,
  CaptionSize,
  CaptionStyle,
  DownloadQualityOption,
  FeedPlaybackMode,
  SleepTimerSelection,
  UserSession,
} from '../types';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import {
  auth,
  clearPhoneRecaptcha,
  CreatorMonetizationStats,
  ensureBrowserLocalPersistence,
  fetchCreatorMonetizationStatsSDK,
  saveMonetizationInterestSDK,
  saveRegisteredUserProfileSDK,
  sendPhoneOtp,
  syncUserProfileToCloud,
  verifyPhoneOtp,
  withRejectTimeout,
} from '../utils/firebase';
import { BrandLogo, makeChannelAvatar } from './BrandLogo';
import { PolicyType } from './PolicyModal';
import { SmartImage } from './SmartImage';
import { YouSection } from './YouTab';

interface MenuDrawerProps {
  open: boolean;
  user: UserSession | null;
  canAccessOwnerPanel?: boolean;
  theme: 'dark' | 'light';
  settings: AppSettings;
  tr: TranslationMap;
  historyCount: number;
  watchLaterCount: number;
  likedCount: number;
  playlistsCount: number;
  downloadsCount: number;
  isMiniPlayerActive: boolean;
  sleepTimerMinutes: SleepTimerSelection;
  sleepTimerRemainingSec: number | null;
  onSetTheme: (theme: 'dark' | 'light') => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleSmartDataSaver: () => void;
  onSwitchToAudioOnly?: () => void;
  onSelectSleepTimer: (minutes: SleepTimerSelection) => void;
  onToggleFloatingPip: () => void;
  onSelectLanguage: (langValue: string) => void;
  onOpenTrending?: () => void;
  onOpenHistory?: () => void;
  onNavigateHome?: () => void;
  onNavigateShorts?: () => void;
  onNavigateYou?: () => void;
  onOpenMyChannel: () => void;
  onClose: () => void;
  onSignIn: () => void;
  onGoogleSignIn?: () => Promise<void> | void;
  externalAuthError?: string | null;
  onClearExternalAuthError?: () => void;
  onAuthSuccess?: (session: UserSession) => void;
  onOpenAccountSwitcher: () => void;
  onSignOut: () => void;
  onOpenChannelEdit: () => void;
  onOpenChannelQR: () => void;
  onOpenWatchLater: () => void;
  onOpenYouSection: (section: YouSection) => void;
  onClearWatchHistory: () => void;
  onClearSearchHistory: () => void;
  onDeleteAllDownloads: () => void;
  onClearAppCacheOnly: () => void;
  onOpenPolicy: (p: PolicyType) => void;
  onOpenOwnerPanel: () => void;
  liveStudioUrl?: string;
  onToast?: (msg: string) => void;
}

export type MenuSubPageId =
  | 'monetization'
  | 'studio'
  | 'language'
  | 'settings'
  | 'help'
  | 'feedback'
  | 'legal';

type SettingsSectionId =
  | 'general'
  | 'dataSaving'
  | 'downloads'
  | 'historyPrivacy'
  | 'notifications'
  | 'captions'
  | 'accessibility'
  | 'about';

type AboutDocId =
  | 'guide'
  | 'monetization'
  | 'copyright'
  | 'prohibited'
  | 'disclaimer'
  | 'terms'
  | 'privacy';

const SETTINGS_SECTION_TITLES: Record<SettingsSectionId, string> = {
  general: 'General',
  dataSaving: 'Data saving',
  downloads: 'Downloads',
  historyPrivacy: 'History & privacy',
  notifications: 'Notifications',
  captions: 'Captions',
  accessibility: 'Accessibility',
  about: 'About',
};

const FEED_PLAYBACK_LABELS: Record<FeedPlaybackMode, string> = {
  always: 'Always on',
  wifi: 'Wi-Fi only',
  off: 'Off',
};

const BREAK_REMINDER_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Off', value: null },
  { label: 'Every 15 minutes', value: 15 },
  { label: 'Every 30 minutes', value: 30 },
  { label: 'Every 60 minutes', value: 60 },
];

const DOWNLOAD_QUALITY_OPTIONS: DownloadQualityOption[] = ['1080p', '720p', '360p', '144p'];
const CAPTION_SIZES: CaptionSize[] = ['Small', 'Normal', 'Large', 'Extra Large'];
const CAPTION_STYLES: CaptionStyle[] = ['White on Black', 'Yellow on Black', 'Clean Outline'];

const ABOUT_POLICY_DOCS: Record<
  AboutDocId,
  {
    title: string;
    items: { label: string; detail: string }[];
  }
> = {
  guide: {
    title: 'How PlayVibe Works (Complete Guide)',
    items: [],
  },
  monetization: {
    title: 'Monetization Criteria',
    items: [
      {
        label: 'Partner Monetization — 500 Vibes',
        detail:
          'Reach at least 500 Vibes (Subscribers) on your PlayVibe channel to qualify for monetization.',
      },
      {
        label: '2,000 Valid Public Watch Hours',
        detail:
          'Accumulate at least 2,000 valid public watch hours across your long videos.',
      },
      {
        label: 'OR 5M Valid Public Vibe Shorts Views',
        detail:
          'Alternatively, reach 5,000,000 (5M) valid public 9:16 Vibe Shorts views.',
      },
      {
        label: '0 Active Community or Copyright Strikes',
        detail:
          'Maintain zero active Community Guidelines strikes and zero unresolved Copyright strikes.',
      },
      {
        label: 'Google Sign-In & Payout Verification',
        detail:
          'Verify your account with Google Sign-In, upload 100% original content, and complete AdSense / UPI payout verification once eligible.',
      },
    ],
  },
  copyright: {
    title: 'Copyright & Fair Use Policy',
    items: [
      {
        label: 'Upload Only Original or Licensed Content',
        detail:
          'Only upload videos, music, clips, and thumbnails that you created yourself or hold a valid license or written permission to use.',
      },
      {
        label: 'Strict Ban on Unauthorized Re-Uploads',
        detail:
          'Re-uploading movies, TV shows, copyrighted songs, sports broadcasts, or other creators’ videos without permission is strictly prohibited.',
      },
      {
        label: 'Automated Content ID & Takedown Claims',
        detail:
          'Verified copyright claims and automated Content ID matches can block, mute, or remove infringing uploads.',
      },
      {
        label: '3-Strike Copyright Enforcement',
        detail:
          'Channels accumulating 3 active copyright strikes lose monetization eligibility and upload privileges.',
      },
      {
        label: 'Fair Use & Transformative Works',
        detail:
          'Genuine commentary, criticism, news reporting, education, and transformative parodies may qualify when adding substantial original context.',
      },
    ],
  },
  prohibited: {
    title: 'Prohibited Content Rules',
    items: [
      {
        label: '1. Pirated Movies, Songs & Unlicensed Videos',
        detail:
          'Pirated films, full web series, copyrighted music tracks, and other creators’ videos uploaded without rights are strictly banned.',
      },
      {
        label: '2. Hate Speech, Harassment, Bullying & Threats',
        detail:
          'Hatred, discrimination, targeted harassment, doxxing, cyberbullying, and threats of violence against any person or group are forbidden.',
      },
      {
        label: '3. Nudity, Sexually Explicit Content & Child Exploitation',
        detail:
          'Pornography, sexually explicit media, non-consensual imagery, and any child sexual exploitation trigger instant termination and reporting.',
      },
      {
        label: '4. Extreme Violence, Gore, Self-Harm & Dangerous Acts',
        detail:
          'Graphic gore, animal cruelty, suicide or self-harm encouragement, weapons instructions, and dangerous or illegal acts are banned.',
      },
      {
        label: '5. Scams, Phishing, Malware, Spam & Impersonation',
        detail:
          'Deceptive financial scams, phishing links, malware distribution, misleading clickbait spam, and impersonating others are strictly prohibited.',
      },
    ],
  },
  disclaimer: {
    title: 'Legal Disclaimer',
    items: [
      {
        label: 'User-Generated Content Views',
        detail:
          'Videos, 9:16 Vibes Shorts, Vibe Circle posts, and comments represent the views of their respective creators and uploaders, not PlayVibe.',
      },
      {
        label: 'Intermediary Platform Status',
        detail:
          'PlayVibe operates strictly as an intermediary video-sharing platform and does not endorse third-party creator uploads.',
      },
      {
        label: 'Copyright Takedown Compliance',
        detail:
          'PlayVibe respects rights holders and acts promptly on verified copyright takedown and infringement notices.',
      },
      {
        label: 'Safety & Indian IT Compliance',
        detail:
          'PlayVibe enforces strict community safety rules and complies with applicable Indian Information Technology (Intermediary Guidelines) compliance standards.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    items: [
      {
        label: '100% Creator Ownership',
        detail:
          'You retain 100% ownership of your original videos, Vibes Shorts, thumbnails, and audio tracks.',
      },
      {
        label: 'Partner Program Eligibility',
        detail:
          'Tier 1: 100 Vibers unlocks Vibe Boost ⚡. Tier 2: 500 Vibers AND either 1,000 valid public watch hours (12 months) OR 50,000 (50K) valid public Vibes views (90 days), 0 active strikes, and 2-Step Verification.',
      },
      {
        label: 'Platform License & Enforcement',
        detail:
          'Uploading grants PlayVibe only the license needed to stream and cache requested offline playback; violating accounts or uploads may be removed.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    items: [
      {
        label: 'Account & Device Data Isolation',
        detail:
          'Your watch history, search logs, playlists, and offline downloads stay isolated to your account and device storage.',
      },
      {
        label: 'Zero Third-Party Data Sales',
        detail:
          'PlayVibe never sells personal data, viewing history, or email addresses to data brokers.',
      },
      {
        label: 'Full User Control',
        detail:
          'Clear watch/search history, remove downloads, enable Incognito Mode, or delete uploads anytime with one tap.',
      },
    ],
  },
};

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  user,
  canAccessOwnerPanel = false,
  theme,
  settings,
  tr,
  historyCount,
  watchLaterCount,
  likedCount,
  playlistsCount,
  downloadsCount,
  isMiniPlayerActive: _isMiniPlayerActive,
  sleepTimerMinutes: _sleepTimerMinutes,
  sleepTimerRemainingSec: _sleepTimerRemainingSec,
  onSetTheme,
  onUpdateSettings,
  onToggleSmartDataSaver,
  onSwitchToAudioOnly,
  onSelectSleepTimer: _onSelectSleepTimer,
  onToggleFloatingPip: _onToggleFloatingPip,
  onSelectLanguage,
  onOpenTrending,
  onOpenHistory,
  onNavigateHome: _onNavigateHome,
  onNavigateShorts: _onNavigateShorts,
  onNavigateYou: _onNavigateYou,
  onOpenMyChannel,
  onClose,
  onSignIn,
  onGoogleSignIn: _onGoogleSignIn,
  externalAuthError = null,
  onClearExternalAuthError,
  onAuthSuccess,
  onOpenAccountSwitcher,
  onSignOut,
  onOpenChannelEdit: _onOpenChannelEdit,
  onOpenChannelQR: _onOpenChannelQR,
  onOpenWatchLater,
  onOpenYouSection,
  onClearWatchHistory,
  onClearSearchHistory,
  onDeleteAllDownloads,
  onClearAppCacheOnly,
  onOpenPolicy,
  onOpenOwnerPanel,
  liveStudioUrl: _liveStudioUrl = '',
  onToast,
}) => {
  const tapCountRef = useRef(0);
  const tapResetRef = useRef<number | null>(null);
  const logoTapCountRef = useRef(0);
  const logoTapResetRef = useRef<number | null>(null);

  const [activeSubPage, setActiveSubPage] = useState<MenuSubPageId | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId | null>(null);
  const [aboutDoc, setAboutDoc] = useState<AboutDocId | null>(null);
  const [legalDoc, setLegalDoc] = useState<AboutDocId | null>(null);
  const [expandedPicker, setExpandedPicker] = useState<string | null>(null);
  const [langQuery, setLangQuery] = useState('');
  const [cacheCleared, setCacheCleared] = useState(false);
  const [guideLang, setGuideLang] = useState<GuideLangCode>('English');
  const [feedbackTopic, setFeedbackTopic] = useState<string>('Streaming & Player');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const monetizationStorageKey = `playvibe_monetization_interest:${user?.id || 'guest'}`;
  const studioNotifyStorageKey = 'playvibe_studio_notify_me';
  const secretStudioUrlStorageKey = 'playvibe_secret_studio_url';

  const [savedStudioUrl, setSavedStudioUrl] = useState<string>(() => {
    try {
      const raw = (localStorage.getItem(secretStudioUrlStorageKey) || '').trim();
      return /^https?:\/\/\S+/i.test(raw) ? raw : '';
    } catch {
      return '';
    }
  });
  const [secretStudioModalOpen, setSecretStudioModalOpen] = useState(false);
  const [studioUrlDraft, setStudioUrlDraft] = useState('');
  const [studioUrlError, setStudioUrlError] = useState('');

  const [authViewMode, setAuthViewMode] = useState<'login' | 'register'>('login');
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regErrors, setRegErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [drawerPhone, setDrawerPhone] = useState('+91');
  const [drawerOtp, setDrawerOtp] = useState('');
  const [drawerOtpConfirmation, setDrawerOtpConfirmation] = useState<ConfirmationResult | null>(
    null
  );
  const [drawerOtpSentTo, setDrawerOtpSentTo] = useState('');
  const [drawerPhoneSubmitting, setDrawerPhoneSubmitting] = useState(false);
  const [drawerPhoneStatus, setDrawerPhoneStatus] = useState('');
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [googleAuthErrMsg, setGoogleAuthErrMsg] = useState('');

  const displayedAuthError = googleAuthErrMsg || externalAuthError || '';

  useEffect(() => {
    if (user && (googleAuthErrMsg || externalAuthError)) {
      setGoogleAuthErrMsg('');
      onClearExternalAuthError?.();
    }
  }, [user, googleAuthErrMsg, externalAuthError, onClearExternalAuthError]);

  useEffect(() => {
    if (!open || user) {
      clearPhoneRecaptcha();
      setDrawerOtpConfirmation(null);
      setDrawerOtp('');
      setDrawerPhoneStatus('');
      setDrawerPhoneSubmitting(false);
    }
  }, [open, user]);

  useEffect(() => {
    return () => {
      clearPhoneRecaptcha();
    };
  }, []);

  const [monetizationStats, setMonetizationStats] = useState<CreatorMonetizationStats>({
    subscribers: 0,
    publicWatchHours: 0,
    shortsViews: 0,
    uploadsCount: 0,
    monetizationInterest: false,
  });
  const [monetizationLoading, setMonetizationLoading] = useState(false);
  const [monetizationSaving, setMonetizationSaving] = useState(false);
  const [monetizationInterest, setMonetizationInterest] = useState(false);
  const [studioNotifyMe, setStudioNotifyMe] = useState<boolean>(() => {
    try {
      return localStorage.getItem(studioNotifyStorageKey) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setMonetizationInterest(localStorage.getItem(monetizationStorageKey) === 'true');
    } catch {
      setMonetizationInterest(false);
    }
  }, [monetizationStorageKey]);

  const loadMonetizationStats = async () => {
    if (!user?.id) {
      setMonetizationStats({
        subscribers: 0,
        publicWatchHours: 0,
        shortsViews: 0,
        uploadsCount: 0,
        monetizationInterest: false,
      });
      return;
    }
    setMonetizationLoading(true);
    try {
      const stats = await fetchCreatorMonetizationStatsSDK(user.id);
      setMonetizationStats(stats);
      if (stats.monetizationInterest) {
        setMonetizationInterest(true);
        try {
          localStorage.setItem(monetizationStorageKey, 'true');
        } catch {
          // ignore storage quota errors
        }
      }
    } finally {
      setMonetizationLoading(false);
    }
  };

  useEffect(() => {
    if (open && activeSubPage === 'monetization') {
      void loadMonetizationStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeSubPage, user?.id]);

  useEffect(() => {
    if (!open) {
      setActiveSubPage(null);
      setSettingsSection(null);
      setAboutDoc(null);
      setLegalDoc(null);
      setExpandedPicker(null);
      setLangQuery('');
      setFeedbackSent(false);
      setSecretStudioModalOpen(false);
      setStudioUrlError('');
      setAuthViewMode('login');
      setRegErrors({});
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  const filterLanguageList = (list: LanguageOption[]) => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        o.searchTerms.toLowerCase().includes(q)
    );
  };

  const indianMatches = useMemo(() => filterLanguageList(INDIAN_LANGUAGE_OPTIONS), [langQuery]);
  const worldMatches = useMemo(() => filterLanguageList(WORLD_LANGUAGE_OPTIONS), [langQuery]);

  if (!open) return null;

  const isDark = theme === 'dark';
  const activeLanguageLabel =
    settings.language === 'All' ? tr.allLanguages : getLanguageLabel(settings.language);
  const isDataSaverOn = Boolean(settings.dataSaver);
  const isRestrictedOn = Boolean(settings.restrictedMode);
  const isIncognitoOn = Boolean(settings.incognitoMode);
  const playbackInFeeds: FeedPlaybackMode = settings.playbackInFeeds || 'always';
  const breakReminderMinutes = settings.breakReminderMinutes ?? null;
  const bedtimeReminderEnabled = Boolean(settings.bedtimeReminderEnabled);
  const downloadQuality: DownloadQualityOption = settings.downloadQuality || '720p';
  const downloadWifiOnly = Boolean(settings.downloadWifiOnly);
  const pauseWatchHistory = Boolean(settings.pauseWatchHistory);
  const pauseSearchHistory = Boolean(settings.pauseSearchHistory);
  const notifyVibingUploads = settings.notifyVibingUploads ?? true;
  const notifyCommentReplies = settings.notifyCommentReplies ?? true;
  const notifyCircleActivity = settings.notifyCircleActivity ?? true;
  const notifyScheduledDigest = Boolean(settings.notifyScheduledDigest);
  const captionSize: CaptionSize = settings.captionSize || 'Normal';
  const captionStyle: CaptionStyle = settings.captionStyle || 'White on Black';
  const accessibilityControls = Boolean(settings.accessibilityControls);
  const isDesktopView = settings.viewMode === 'desktop';

  const handleOwnerCreditTap = () => {
    if (!canAccessOwnerPanel) return;
    tapCountRef.current += 1;
    if (tapResetRef.current) window.clearTimeout(tapResetRef.current);
    tapResetRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onClose();
      onOpenOwnerPanel();
    }
  };

  const handleLogoSecretTap = () => {
    logoTapCountRef.current += 1;
    if (logoTapResetRef.current) window.clearTimeout(logoTapResetRef.current);
    logoTapResetRef.current = window.setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 2500);
    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      setStudioUrlDraft(savedStudioUrl);
      setStudioUrlError('');
      setSecretStudioModalOpen(true);
    }
  };

  const handleSaveSecretStudioUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = studioUrlDraft.trim();
    if (!cleaned) {
      setStudioUrlError('Please paste a valid Studio URL starting with https:// or http://');
      return;
    }
    if (!/^https?:\/\/\S+/i.test(cleaned)) {
      setStudioUrlError('URL must start with https:// or http://');
      return;
    }
    try {
      localStorage.setItem(secretStudioUrlStorageKey, cleaned);
    } catch {
      // ignore storage quota errors
    }
    setSavedStudioUrl(cleaned);
    setStudioUrlError('');
    setSecretStudioModalOpen(false);
    onToast?.('PlayVibe Studio link saved!');
  };

  const handleResetSecretStudioUrl = () => {
    try {
      localStorage.removeItem(secretStudioUrlStorageKey);
    } catch {
      // ignore storage quota errors
    }
    setSavedStudioUrl('');
    setStudioUrlDraft('');
    setStudioUrlError('');
    setSecretStudioModalOpen(false);
    onToast?.('PlayVibe Studio reset to Upcoming');
  };

  const handleDirectGoogleSignIn = async () => {
    setGoogleAuthErrMsg('');
    onClearExternalAuthError?.();
    setGoogleSigningIn(true);

    const googleProvider = new GoogleAuthProvider();
    googleProvider.addScope('email');
    googleProvider.addScope('profile');
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    const redirectGuardKey = 'playvibe_google_redirect_attempted';
    const isMobile =
      typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    if (isMobile) {
      try {
        sessionStorage.setItem(redirectGuardKey, '1');
      } catch {
        // ignore
      }
      try {
        await ensureBrowserLocalPersistence();
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectErr: unknown) {
        const rCode =
          typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
            ? String((redirectErr as { code?: string }).code)
            : 'auth/redirect-failed';
        const rMsg =
          typeof redirectErr === 'object' && redirectErr !== null && 'message' in redirectErr
            ? String((redirectErr as { message?: string }).message)
            : String(redirectErr);
        setGoogleAuthErrMsg(`${rCode}: ${rMsg}`);
        onToast?.(`Google Sign-In error: ${rCode}`);
        setGoogleSigningIn(false);
        return;
      }
    }

    try {
      await ensureBrowserLocalPersistence();
      const result = await signInWithPopup(auth, googleProvider);
      try {
        sessionStorage.removeItem(redirectGuardKey);
      } catch {
        // ignore
      }
      const fbUser = result.user;
      const cleanEmail = fbUser.email ? fbUser.email.trim().toLowerCase() : undefined;
      const cleanName =
        fbUser.displayName?.trim() ||
        (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
      const rawHandle =
        cleanName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const session: UserSession = {
        id: fbUser.uid,
        name: cleanName,
        handle: rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`,
        email: cleanEmail,
        avatar: fbUser.photoURL || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
        channelBio: `Official PlayVibe channel for ${cleanName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem('playvibe_user', JSON.stringify(session));
      } catch {
        // ignore
      }
      void syncUserProfileToCloud(session).catch(() => {});
      onAuthSuccess?.(session);
      setGoogleSigningIn(false);
      onClose();
      onToast?.(`Signed in as ${cleanName} ✓`);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : 'auth/unknown';
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Google Sign-In failed.');

      const shouldRedirect = code === 'auth/popup-blocked';

      let isTopWindow = false;
      try {
        isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      } catch {
        isTopWindow = false;
      }

      let alreadyTriedRedirect = false;
      try {
        alreadyTriedRedirect = sessionStorage.getItem(redirectGuardKey) === '1';
      } catch {
        alreadyTriedRedirect = false;
      }

      if (shouldRedirect && isTopWindow && !alreadyTriedRedirect) {
        try {
          sessionStorage.setItem(redirectGuardKey, '1');
        } catch {
          // ignore
        }
        try {
          await ensureBrowserLocalPersistence();
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          const rCode =
            typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
              ? String((redirectErr as { code?: string }).code)
              : 'auth/redirect-failed';
          const rMsg =
            typeof redirectErr === 'object' && redirectErr !== null && 'message' in redirectErr
              ? String((redirectErr as { message?: string }).message)
              : String(redirectErr);
          const fullRedirectErr = `${rCode}: ${rMsg}`;
          setGoogleAuthErrMsg(fullRedirectErr);
          onToast?.(`Google Sign-In error: ${rCode}`);
          setGoogleSigningIn(false);
          return;
        }
      }

      const fullErr = `${code}: ${message}`;
      setGoogleAuthErrMsg(fullErr);
      onToast?.(`Google Sign-In error: ${code}`);
      setGoogleSigningIn(false);
    }
  };

  const handleEmailLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = loginEmail.trim();
    if (!cleanEmail) {
      setGoogleAuthErrMsg('Please enter your email address.');
      return;
    }
    if (!loginPassword) {
      setGoogleAuthErrMsg('Please enter your password.');
      return;
    }

    setGoogleAuthErrMsg('');
    onClearExternalAuthError?.();
    setLoginSubmitting(true);

    try {
      await ensureBrowserLocalPersistence();
      const cred = await withRejectTimeout(
        signInWithEmailAndPassword(auth, cleanEmail, loginPassword),
        15000,
        'Login timed out after 15 seconds. Please check your connection and try again.'
      );
      const fbUser = cred.user;
      const emailLower = (fbUser.email || cleanEmail).trim().toLowerCase();
      const displayName =
        fbUser.displayName?.trim() || emailLower.split('@')[0] || 'PlayVibe Creator';
      const rawHandle =
        displayName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const session: UserSession = {
        id: fbUser.uid,
        name: displayName,
        handle: rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`,
        email: emailLower,
        avatar: fbUser.photoURL || makeChannelAvatar(displayName, '#2563EB', '#06B6D4'),
        channelBio: `Official PlayVibe channel for ${displayName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem('playvibe_user', JSON.stringify(session));
      } catch {
        // ignore storage quota errors
      }
      onAuthSuccess?.(session);
      setLoginEmail('');
      setLoginPassword('');
      setShowLoginPassword(false);
      setGoogleAuthErrMsg('');
      onClearExternalAuthError?.();
      onClose();
      onToast?.(`Signed in as ${displayName} ✓`);

      void (async () => {
        try {
          await syncUserProfileToCloud(session);
        } catch {
          // non-fatal background sync
        }
      })();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Failed to log in.');
      setGoogleAuthErrMsg(msg);
      onToast?.(msg);
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim();

    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (!cleanName) {
      nextErrors.name = 'Name is required.';
    }
    if (!cleanEmail) {
      nextErrors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!regPassword) {
      nextErrors.password = 'Password is required.';
    } else if (regPassword.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setRegErrors(nextErrors);
      return;
    }

    setRegErrors({});
    setGoogleAuthErrMsg('');
    onClearExternalAuthError?.();
    setRegSubmitting(true);

    try {
      await ensureBrowserLocalPersistence();
      const cleanEmailLower = cleanEmail.toLowerCase();
      const cred = await withRejectTimeout(
        createUserWithEmailAndPassword(auth, cleanEmailLower, regPassword),
        15000,
        'Sign-up timed out after 15 seconds. Please check your connection and try again.'
      );

      const createdAt = new Date().toISOString();
      const rawHandle =
        cleanName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const newSession: UserSession = {
        id: cred.user.uid,
        name: cleanName,
        handle: rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`,
        email: cleanEmailLower,
        avatar: cred.user.photoURL || makeChannelAvatar(cleanName, '#2563EB', '#06B6D4'),
        channelBio: `Official PlayVibe channel for ${cleanName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: createdAt,
      };

      // Update localStorage, React state, and close drawer immediately.
      try {
        localStorage.setItem('playvibe_user', JSON.stringify(newSession));
      } catch {
        // ignore storage quota errors
      }

      onAuthSuccess?.(newSession);
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setShowRegPassword(false);
      setAuthViewMode('login');
      setRegErrors({});
      setGoogleAuthErrMsg('');
      onClearExternalAuthError?.();
      onClose();
      onToast?.(`Account created! Welcome, ${cleanName} ✓`);

      // Run updateProfile and Firestore profile sync strictly in the background.
      void (async () => {
        try {
          await updateProfile(cred.user, { displayName: cleanName });
        } catch {
          // non-fatal background profile update
        }
        try {
          await syncUserProfileToCloud(newSession);
        } catch {
          // non-fatal background sync
        }
        try {
          await saveRegisteredUserProfileSDK({
            id: cred.user.uid,
            name: cleanName,
            mobile: '',
            email: cleanEmailLower,
            createdAt,
          });
        } catch {
          // non-fatal background sync
        }
      })();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Failed to create account.');
      setGoogleAuthErrMsg(msg);
      onToast?.(msg);
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleDrawerSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoogleAuthErrMsg('');
    setDrawerPhoneStatus('');
    onClearExternalAuthError?.();
    setDrawerPhoneSubmitting(true);
    try {
      const { confirmation, phoneNumber } = await sendPhoneOtp(
        drawerPhone,
        'recaptcha-container'
      );
      setDrawerOtpConfirmation(confirmation);
      setDrawerOtpSentTo(phoneNumber);
      setDrawerOtp('');
      setDrawerPhoneStatus(`OTP sent to ${phoneNumber}`);
      onToast?.(`OTP sent to ${phoneNumber}`);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Failed to send OTP.');
      const msg = code && rawMsg ? (rawMsg.includes(code) ? rawMsg : `${code}: ${rawMsg}`) : rawMsg || code;
      setGoogleAuthErrMsg(msg);
      onToast?.(msg);
    } finally {
      setDrawerPhoneSubmitting(false);
    }
  };

  const handleDrawerVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerOtpConfirmation) return;
    setGoogleAuthErrMsg('');
    setDrawerPhoneStatus('');
    onClearExternalAuthError?.();
    setDrawerPhoneSubmitting(true);
    try {
      const fbUser = await verifyPhoneOtp(drawerOtpConfirmation, drawerOtp);
      const resolvedPhone = fbUser.phoneNumber || drawerOtpSentTo || drawerPhone.trim();
      const displayName = fbUser.displayName?.trim() || `Creator ${resolvedPhone.slice(-4)}`;
      const rawHandle =
        displayName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 22) ||
        `creator${Math.floor(100 + Math.random() * 899)}`;
      const createdAt = new Date().toISOString();
      const session: UserSession = {
        id: fbUser.uid,
        name: displayName,
        handle: rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`,
        email: fbUser.email || undefined,
        mobile: resolvedPhone,
        avatar: fbUser.photoURL || makeChannelAvatar(displayName, '#2563EB', '#06B6D4'),
        channelBio: `Official PlayVibe channel for ${displayName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: createdAt,
      };
      try {
        localStorage.setItem('playvibe_user', JSON.stringify(session));
      } catch {
        // ignore storage quota errors
      }
      onAuthSuccess?.(session);
      setDrawerOtpConfirmation(null);
      setDrawerOtp('');
      setDrawerPhoneStatus('');
      setGoogleAuthErrMsg('');
      onClearExternalAuthError?.();
      onClose();
      onToast?.(`Signed in with Phone OTP ✓`);

      void (async () => {
        try {
          await syncUserProfileToCloud(session);
        } catch {
          // non-fatal background sync
        }
        try {
          await saveRegisteredUserProfileSDK({
            id: fbUser.uid,
            name: displayName,
            mobile: resolvedPhone,
            email: fbUser.email || '',
            createdAt,
          });
        } catch {
          // non-fatal background sync
        }
      })();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: string }).message)
          : String(err || 'Failed to verify OTP.');
      const msg = code && rawMsg ? (rawMsg.includes(code) ? rawMsg : `${code}: ${rawMsg}`) : rawMsg || code;
      setGoogleAuthErrMsg(msg);
      onToast?.(msg);
    } finally {
      setDrawerPhoneSubmitting(false);
    }
  };

  const handleToggleMonetizationInterest = async () => {
    const nextInterested = !monetizationInterest;
    const meetsSubs = monetizationStats.subscribers >= 500;
    const meetsWatchOrShorts =
      monetizationStats.publicWatchHours >= 2000 || monetizationStats.shortsViews >= 5_000_000;
    const isEligible = Boolean(user) && meetsSubs && meetsWatchOrShorts;

    setMonetizationSaving(true);
    setMonetizationInterest(nextInterested);
    try {
      localStorage.setItem(monetizationStorageKey, nextInterested ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }

    if (user?.id) {
      await saveMonetizationInterestSDK(user.id, nextInterested);
    }
    setMonetizationSaving(false);

    if (!nextInterested) {
      onToast?.('Monetization notifications turned off');
    } else if (isEligible) {
      onToast?.('Application submitted! Our team will review your channel.');
    } else {
      onToast?.(
        'Interest saved! Reach 500 Vibes & 2,000 Watch Hours (or 5M Shorts views) to unlock.'
      );
    }
  };

  const handleToggleStudioNotify = () => {
    const next = !studioNotifyMe;
    setStudioNotifyMe(next);
    try {
      localStorage.setItem(studioNotifyStorageKey, next ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
    onToast?.(
      next
        ? "You'll be notified when PlayVibe Studio launches!"
        : 'PlayVibe Studio launch reminder turned off'
    );
  };

  const formatCompactCount = (n: number): string => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
    return `${n}`;
  };

  const SwitchPill = ({ checked }: { checked: boolean }) => (
    <span
      className={`w-9 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
        checked ? 'bg-[#06B6D4] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-white shadow" />
    </span>
  );

  const subPageTitleMap: Record<MenuSubPageId, string> = {
    monetization: 'Monetization',
    studio: 'PlayVibe Studio',
    language: 'Caption Language',
    settings: 'Settings',
    help: 'Help & Feedback',
    feedback: 'Help & Feedback',
    legal: 'Terms & Privacy Policy',
  };

  const subPageTitle =
    activeSubPage === 'settings' && settingsSection === 'about' && aboutDoc
      ? ABOUT_POLICY_DOCS[aboutDoc].title
      : activeSubPage === 'settings' && settingsSection
      ? SETTINGS_SECTION_TITLES[settingsSection]
      : activeSubPage === 'legal' && legalDoc
      ? ABOUT_POLICY_DOCS[legalDoc].title
      : activeSubPage
      ? subPageTitleMap[activeSubPage]
      : '';

  const plainRowClass =
    'w-full min-h-[52px] px-4 flex items-center justify-between gap-3 border-b border-gray-200 dark:border-white/10 text-[15px] font-medium text-[#0F0F0F] dark:text-white hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left';

  // Full-Screen Dedicated Sub-Page View (with sticky Back button & zero background clutter)
  if (activeSubPage) {
    return (
      <div
        className="fixed inset-0 z-[9994] pointer-events-auto bg-[#FFFFFF] dark:bg-[#0B0C10] text-[#0F0F0F] dark:text-white flex flex-col"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={subPageTitle}
      >
        <header className="sticky top-0 z-10 shrink-0 h-14 px-3 border-b border-[#E5E7EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#0B0C10] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (activeSubPage === 'settings' && settingsSection === 'about' && aboutDoc) {
                  setAboutDoc(null);
                } else if (activeSubPage === 'settings' && settingsSection) {
                  setSettingsSection(null);
                  setAboutDoc(null);
                  setExpandedPicker(null);
                } else if (activeSubPage === 'legal' && legalDoc) {
                  setLegalDoc(null);
                } else if (activeSubPage === 'language') {
                  setActiveSubPage('settings');
                  setLangQuery('');
                } else {
                  setActiveSubPage(null);
                  setSettingsSection(null);
                  setAboutDoc(null);
                  setLegalDoc(null);
                  setExpandedPicker(null);
                  setLangQuery('');
                }
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 text-[#0F0F0F] dark:text-white shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-extrabold truncate">{subPageTitle}</h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
            aria-label={tr.close}
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div
          style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y ${
            activeSubPage === 'settings' || activeSubPage === 'legal'
              ? 'pb-24'
              : 'px-4 py-4 pb-24'
          }`}
        >
          <div
            className={
              activeSubPage === 'settings' || activeSubPage === 'legal'
                ? 'max-w-2xl w-full mx-auto'
                : 'max-w-2xl w-full mx-auto space-y-3'
            }
          >
            {/* Sub-pages: Monetization, PlayVibe Studio (Upcoming), Language, Settings & Privacy, Help & Support, Send Feedback, Terms & Privacy Policy */}

            {/* Monetization Panel (Dark-Themed Live Eligibility + Half Targets + Rules) */}
            {activeSubPage === 'monetization' && (() => {
              const SUBS_GOAL = 500;
              const HOURS_GOAL = 2000;
              const SHORTS_GOAL = 5_000_000;

              const subs = user ? monetizationStats.subscribers : 0;
              const hours = user ? monetizationStats.publicWatchHours : 0;
              const shorts = user ? monetizationStats.shortsViews : 0;

              const subsPct = Math.min(100, Math.round((subs / SUBS_GOAL) * 100));
              const hoursPct = Math.min(100, Math.round((hours / HOURS_GOAL) * 100));
              const shortsPct = Math.min(100, Math.round((shorts / SHORTS_GOAL) * 100));
              const isEligible =
                Boolean(user) && subs >= SUBS_GOAL && (hours >= HOURS_GOAL || shorts >= SHORTS_GOAL);

              return (
                <div className="space-y-4">
                  {/* Hero Summary Card */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/10 p-4 text-white shadow-xl space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/25 to-cyan-500/25 border border-amber-400/30 flex items-center justify-center shrink-0">
                          <Coins className="w-5 h-5 text-amber-400" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-[15px] font-extrabold text-white truncate">
                            Earn with PlayVibe
                          </h2>
                          <p className="text-[11.5px] text-slate-400 leading-snug">
                            {user
                              ? `Live channel stats for @${user.handle}`
                              : 'Sign in with Google to track your live progress'}
                          </p>
                        </div>
                      </div>
                      {user && (
                        <button
                          type="button"
                          onClick={() => void loadMonetizationStats()}
                          disabled={monetizationLoading}
                          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 shrink-0 disabled:opacity-50"
                          aria-label="Refresh monetization stats"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${monetizationLoading ? 'animate-spin' : ''}`}
                          />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          isEligible
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                            : 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isEligible ? 'Eligible to Apply' : 'In Progress'}
                      </span>
                      {user && (
                        <span className="text-[11px] font-semibold text-slate-400">
                          {monetizationStats.uploadsCount} public uploads
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Eligibility Progress Bars */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/10 p-4 text-white space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                        Eligibility Progress
                      </h3>
                      {monetizationLoading && (
                        <span className="text-[11px] text-cyan-400 font-semibold">Syncing...</span>
                      )}
                    </div>

                    {/* Bar 1: 500 Vibes (Subscribers) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">500 Vibes (Subscribers)</span>
                        <span className="font-mono-tabular text-cyan-300 font-bold">
                          {formatCompactCount(subs)} / 500
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#06B6D4] to-[#3B82F6] transition-all duration-500"
                          style={{ width: `${Math.max(subs > 0 ? 3 : 0, subsPct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {subs >= SUBS_GOAL
                          ? 'Requirement met!'
                          : `${(SUBS_GOAL - subs).toLocaleString()} more Vibes needed (${subsPct}%)`}
                      </p>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-white/10 pt-3 space-y-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Plus either one of these:
                      </p>

                      {/* Bar 2: 2,000 Public Watch Hours */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">2,000 Watch Hours</span>
                          <span className="font-mono-tabular text-amber-300 font-bold">
                            {hours.toLocaleString(undefined, { maximumFractionDigits: 1 })} / 2,000
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                            style={{ width: `${Math.max(hours > 0 ? 3 : 0, hoursPct)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {hours >= HOURS_GOAL
                            ? 'Requirement met!'
                            : `${Math.max(0, Math.round((HOURS_GOAL - hours) * 10) / 10).toLocaleString()} watch hours remaining (${hoursPct}%)`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                        <span className="flex-1 h-px bg-white/10" />
                        <span>OR</span>
                        <span className="flex-1 h-px bg-white/10" />
                      </div>

                      {/* Bar 3: 5M Vibe Shorts Views */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">5M Vibe Shorts Views</span>
                          <span className="font-mono-tabular text-fuchsia-300 font-bold">
                            {formatCompactCount(shorts)} / 5M
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                            style={{ width: `${Math.max(shorts > 0 ? 3 : 0, shortsPct)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {shorts >= SHORTS_GOAL
                            ? 'Requirement met!'
                            : `${formatCompactCount(Math.max(0, SHORTS_GOAL - shorts))} more Shorts views needed (${shortsPct}%)`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Clear Monetization Rules */}
                  <div className="rounded-2xl bg-[#0F1117] border border-white/10 p-4 text-white space-y-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      Monetization Rules
                    </h3>
                    <ol className="space-y-2.5 text-[12.5px] text-slate-200 leading-snug">
                      {[
                        'Upload 100% original content (no re-uploaded copyrighted movies/music).',
                        'Keep Community Guidelines clean (zero strikes).',
                        'Verify your account with Google Sign-In.',
                        'Active AdSense / UPI payout verification once eligibility is met.',
                      ].map((rule, idx) => (
                        <li key={rule} className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Primary Action: Apply / Notify Me */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={monetizationSaving}
                      onClick={() => void handleToggleMonetizationInterest()}
                      className={`w-full h-12 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-60 ${
                        monetizationInterest
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#7C3AED] text-white hover:opacity-95'
                      }`}
                    >
                      {monetizationInterest ? (
                        <>
                          <Check className="w-4 h-4 shrink-0" />
                          <span>{isEligible ? 'Application Saved' : 'Saved · Notify Me On'}</span>
                        </>
                      ) : (
                        <>
                          <BellRing className="w-4 h-4 shrink-0" />
                          <span>{isEligible ? 'Apply Now' : 'Apply / Notify Me'}</span>
                        </>
                      )}
                    </button>

                    {!user && (
                      <button
                        type="button"
                        onClick={() => void handleDirectGoogleSignIn()}
                        className="w-full h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Sign in with Google to sync channel stats</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* PlayVibe Studio (Upcoming Preview Card) */}
            {activeSubPage === 'studio' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#0F1117] border border-cyan-500/30 p-5 text-white shadow-[0_0_28px_rgba(6,182,212,0.14)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/25 to-violet-500/30 border border-cyan-400/40 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5 text-cyan-300" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[16px] font-extrabold text-white truncate">
                          PlayVibe Studio
                        </h2>
                        <p className="text-[11.5px] text-slate-400">
                          Creator dashboard built for speed
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-400/60 shadow-[0_0_14px_rgba(6,182,212,0.55)] shrink-0">
                      Upcoming
                    </span>
                  </div>

                  <p className="text-[12.5px] text-slate-300 leading-relaxed">
                    A dedicated suite of creator tools is launching soon to help you grow faster,
                    optimize thumbnails, edit multilingual captions, and track payouts directly
                    inside PlayVibe.
                  </p>
                </div>

                {/* Upcoming Tools List */}
                <div className="rounded-2xl bg-[#0F1117] border border-white/10 divide-y divide-white/10 overflow-hidden text-white">
                  {[
                    {
                      icon: BarChart3,
                      color: 'text-cyan-400 bg-cyan-500/15 border-cyan-400/30',
                      title: 'Live Analytics',
                      desc: 'Real-time views, watch hours, audience retention, and top traffic sources.',
                    },
                    {
                      icon: Captions,
                      color: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/30',
                      title: 'Auto-Captions Editor',
                      desc: 'Edit synced subtitles across Odia, Hindi, English, and every app language.',
                    },
                    {
                      icon: ImageIcon,
                      color: 'text-purple-400 bg-purple-500/15 border-purple-400/30',
                      title: 'Custom Thumbnail A/B',
                      desc: 'Compare multiple thumbnails side by side and auto-select the highest CTR.',
                    },
                    {
                      icon: Wallet,
                      color: 'text-amber-400 bg-amber-500/15 border-amber-400/30',
                      title: 'Monetization Payouts',
                      desc: 'Monitor ad revenue, Vibe Boost fan tips, and UPI / AdSense payout status.',
                    },
                  ].map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <div key={tool.title} className="p-4 flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${tool.color}`}
                        >
                          <ToolIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-[13.5px] font-extrabold text-white">{tool.title}</h3>
                          <p className="text-[12px] text-slate-400 leading-snug">{tool.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Working Notify Me Toggle */}
                <button
                  type="button"
                  onClick={handleToggleStudioNotify}
                  className={`w-full h-12 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${
                    studioNotifyMe
                      ? 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 shadow-[0_0_16px_rgba(6,182,212,0.28)]'
                      : 'bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#7C3AED] text-white hover:opacity-95'
                  }`}
                >
                  {studioNotifyMe ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Notify Me Enabled</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4 shrink-0" />
                      <span>Notify Me</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* 6. Language 🌐 */}
            {activeSubPage === 'language' && (
              <>
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={langQuery}
                    onChange={(e) => setLangQuery(e.target.value)}
                    placeholder="Search Indian or World language..."
                    className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 text-sm text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2FF]"
                  />
                  {langQuery && (
                    <button
                      type="button"
                      onClick={() => setLangQuery('')}
                      className="absolute right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      aria-label="Clear language search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {(!langQuery.trim() ||
                  tr.allLanguages.toLowerCase().includes(langQuery.trim().toLowerCase())) && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectLanguage('All');
                      setActiveSubPage(null);
                      onClose();
                    }}
                    className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-sm font-bold transition-colors ${
                      settings.language === 'All'
                        ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 border-[#00D2FF] text-[#0F0F0F] dark:text-white'
                        : 'bg-[#F8FAFC] dark:bg-[#12131A] border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF]'
                    }`}
                  >
                    <span>{tr.allLanguages}</span>
                    {settings.language === 'All' && (
                      <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                    )}
                  </button>
                )}

                {indianMatches.length > 0 && (
                  <section className="space-y-2">
                    <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Indian Languages ({indianMatches.length})
                    </h2>
                    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 divide-y divide-[#E5E7EB] dark:divide-white/10 overflow-hidden">
                      {indianMatches.map((lang) => {
                        const active = settings.language === lang.value;
                        return (
                          <button
                            key={lang.value}
                            type="button"
                            onClick={() => {
                              onSelectLanguage(lang.value);
                              setActiveSubPage(null);
                              onClose();
                            }}
                            className={`w-full px-4 py-3 flex items-center justify-between text-left text-sm transition-colors ${
                              active
                                ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 font-extrabold text-[#0F0F0F] dark:text-white'
                                : 'font-semibold text-[#0F0F0F] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5'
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
                  <section className="space-y-2">
                    <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      World Languages ({worldMatches.length})
                    </h2>
                    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 divide-y divide-[#E5E7EB] dark:divide-white/10 overflow-hidden">
                      {worldMatches.map((lang) => {
                        const active = settings.language === lang.value;
                        return (
                          <button
                            key={lang.value}
                            type="button"
                            onClick={() => {
                              onSelectLanguage(lang.value);
                              setActiveSubPage(null);
                              onClose();
                            }}
                            className={`w-full px-4 py-3 flex items-center justify-between text-left text-sm transition-colors ${
                              active
                                ? 'bg-cyan-50 dark:bg-[#00D2FF]/15 font-extrabold text-[#0F0F0F] dark:text-white'
                                : 'font-semibold text-[#0F0F0F] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5'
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
                  <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-8">
                    No matching language found for "{langQuery}"
                  </p>
                )}
              </>
            )}

            {/* Settings Sub-Page (Theme, Caption Language, View Mode & Preferences) */}
            {activeSubPage === 'settings' && !settingsSection && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  onClick={() => {
                    const nextTheme = isDark ? 'light' : 'dark';
                    onSetTheme(nextTheme);
                    onToast?.(
                      nextTheme === 'dark' ? 'Theme: Dark Mode 🌙' : 'Theme: Light Mode ☀️'
                    );
                  }}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-4 min-w-0">
                    {isDark ? (
                      <Moon className="w-5 h-5 text-indigo-400 shrink-0" />
                    ) : (
                      <Sun className="w-5 h-5 text-amber-500 shrink-0" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate">App Theme</span>
                      <span className="block text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF]">
                        {isDark ? 'Dark Mode' : 'Light Mode'}
                      </span>
                    </span>
                  </span>
                  <SwitchPill checked={isDark} />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSubPage('language')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-4 min-w-0">
                    <Globe className="w-5 h-5 text-[#06B6D4] shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate">Caption Language</span>
                      <span className="block text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF] truncate">
                        {activeLanguageLabel}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDesktopView}
                  onClick={() => {
                    const nextMode = isDesktopView ? 'mobile' : 'desktop';
                    onUpdateSettings({ viewMode: nextMode });
                    onToast?.(
                      nextMode === 'desktop'
                        ? 'View Mode: Desktop Mode 🖥️'
                        : 'View Mode: Mobile View 📱'
                    );
                  }}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-4 min-w-0">
                    {isDesktopView ? (
                      <Monitor className="w-5 h-5 text-[#06B6D4] shrink-0" />
                    ) : (
                      <Smartphone className="w-5 h-5 text-[#06B6D4] shrink-0" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate">View Mode</span>
                      <span className="block text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF]">
                        {isDesktopView ? 'Desktop Mode' : 'Mobile View'}
                      </span>
                    </span>
                  </span>
                  <SwitchPill checked={isDesktopView} />
                </button>

                {(
                  [
                    { id: 'general', label: 'General', icon: Sliders },
                    { id: 'dataSaving', label: 'Data saving', icon: Wifi },
                    { id: 'downloads', label: 'Downloads', icon: Download },
                    { id: 'historyPrivacy', label: 'History & privacy', icon: History },
                    { id: 'notifications', label: 'Notifications', icon: Bell },
                    { id: 'captions', label: 'Captions', icon: Captions },
                    { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
                    { id: 'about', label: 'About', icon: Info },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSettingsSection(item.id);
                        setAboutDoc(null);
                        setExpandedPicker(null);
                      }}
                      className={plainRowClass}
                    >
                      <span className="flex items-center gap-4 min-w-0">
                        <Icon className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Settings Sub-Page 1: General */}
            {activeSubPage === 'settings' && settingsSection === 'general' && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDesktopView}
                  onClick={() => {
                    const nextMode = isDesktopView ? 'mobile' : 'desktop';
                    onUpdateSettings({ viewMode: nextMode });
                    onToast?.(
                      nextMode === 'desktop'
                        ? 'View Mode: Desktop Mode 🖥️'
                        : 'View Mode: Mobile View 📱'
                    );
                  }}
                  className={plainRowClass}
                >
                  <span className="min-w-0">
                    <span className="block truncate">View Mode</span>
                    <span className="block text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF]">
                      {isDesktopView ? 'Desktop Mode' : 'Mobile View'}
                    </span>
                  </span>
                  <SwitchPill checked={isDesktopView} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPicker((prev) => (prev === 'playbackInFeeds' ? null : 'playbackInFeeds'))
                  }
                  className={plainRowClass}
                >
                  <span className="truncate">Playback in feeds</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span>{FEED_PLAYBACK_LABELS[playbackInFeeds]}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                {expandedPicker === 'playbackInFeeds' && (
                  <div className="bg-gray-50 dark:bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
                    {(['always', 'wifi', 'off'] as FeedPlaybackMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ playbackInFeeds: mode });
                          setExpandedPicker(null);
                          onToast?.(`Playback in feeds: ${FEED_PLAYBACK_LABELS[mode]}`);
                        }}
                        className="w-full h-11 px-8 flex items-center justify-between text-sm text-[#0F0F0F] dark:text-white border-t border-gray-200/70 dark:border-white/5"
                      >
                        <span>{FEED_PLAYBACK_LABELS[mode]}</span>
                        {playbackInFeeds === mode && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedPicker((prev) => (prev === 'breakReminder' ? null : 'breakReminder'))
                  }
                  className={plainRowClass}
                >
                  <span className="truncate">Remind me to take a break</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span>{breakReminderMinutes ? `Every ${breakReminderMinutes}m` : 'Off'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                {expandedPicker === 'breakReminder' && (
                  <div className="bg-gray-50 dark:bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
                    {BREAK_REMINDER_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ breakReminderMinutes: opt.value });
                          setExpandedPicker(null);
                          onToast?.(
                            opt.value ? `Break reminder set: Every ${opt.value} min` : 'Break reminder Off'
                          );
                        }}
                        className="w-full h-11 px-8 flex items-center justify-between text-sm text-[#0F0F0F] dark:text-white border-t border-gray-200/70 dark:border-white/5"
                      >
                        <span>{opt.label}</span>
                        {breakReminderMinutes === opt.value && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={bedtimeReminderEnabled}
                  onClick={() => {
                    const next = !bedtimeReminderEnabled;
                    onUpdateSettings({ bedtimeReminderEnabled: next });
                    onToast?.(next ? 'Bedtime reminder ON 🌙' : 'Bedtime reminder OFF');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Bedtime reminder</span>
                  <SwitchPill checked={bedtimeReminderEnabled} />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isRestrictedOn}
                  onClick={() => {
                    const next = !isRestrictedOn;
                    onUpdateSettings({ restrictedMode: next });
                    onToast?.(next ? 'Restricted Mode ON 🛡️' : 'Restricted Mode OFF');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Restricted Mode</span>
                  <SwitchPill checked={isRestrictedOn} />
                </button>
              </div>
            )}

            {/* Settings Sub-Page 2: Data saving */}
            {activeSubPage === 'settings' && settingsSection === 'dataSaving' && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDataSaverOn}
                  onClick={onToggleSmartDataSaver}
                  className={plainRowClass}
                >
                  <span className="truncate">📶 Mobile Data Saver mode</span>
                  <SwitchPill checked={isDataSaverOn} />
                </button>
                {onSwitchToAudioOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToAudioOnly();
                    }}
                    className={plainRowClass}
                  >
                    <span className="flex items-center gap-2.5 text-[#0284C7] dark:text-[#00D2FF] font-bold truncate">
                      <Headphones className="w-4 h-4 shrink-0" />
                      <span className="truncate">Switch to 🎧 Audio-Only Mode (Save 90% Data)</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}
              </div>
            )}

            {/* Settings Sub-Page 3: Downloads */}
            {activeSubPage === 'settings' && settingsSection === 'downloads' && (
              <div className="w-full">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPicker((prev) => (prev === 'downloadQuality' ? null : 'downloadQuality'))
                  }
                  className={plainRowClass}
                >
                  <span className="truncate">Download quality</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span>{downloadQuality}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                {expandedPicker === 'downloadQuality' && (
                  <div className="bg-gray-50 dark:bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
                    {DOWNLOAD_QUALITY_OPTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ downloadQuality: q });
                          setExpandedPicker(null);
                          onToast?.(`Download quality set to ${q}`);
                        }}
                        className="w-full h-11 px-8 flex items-center justify-between text-sm text-[#0F0F0F] dark:text-white border-t border-gray-200/70 dark:border-white/5"
                      >
                        <span>{q}</span>
                        {downloadQuality === q && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={downloadWifiOnly}
                  onClick={() => {
                    const next = !downloadWifiOnly;
                    onUpdateSettings({ downloadWifiOnly: next });
                    onToast?.(next ? 'Download over Wi-Fi only ON' : 'Download over Wi-Fi only OFF');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Download over Wi-Fi only</span>
                  <SwitchPill checked={downloadWifiOnly} />
                </button>

                <button
                  type="button"
                  onClick={onDeleteAllDownloads}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0 text-rose-600 dark:text-rose-400">
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">Delete all downloads</span>
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {downloadsCount} saved
                  </span>
                </button>
              </div>
            )}

            {/* Settings Sub-Page 4: History & privacy */}
            {activeSubPage === 'settings' && settingsSection === 'historyPrivacy' && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={pauseWatchHistory}
                  onClick={() => {
                    const next = !pauseWatchHistory;
                    onUpdateSettings({ pauseWatchHistory: next });
                    onToast?.(next ? 'Watch history paused' : 'Watch history resumed');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Pause watch history</span>
                  <SwitchPill checked={pauseWatchHistory} />
                </button>

                <button
                  type="button"
                  onClick={onClearWatchHistory}
                  className={plainRowClass}
                >
                  <span className="truncate">Clear watch history</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {historyCount} items
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={pauseSearchHistory}
                  onClick={() => {
                    const next = !pauseSearchHistory;
                    onUpdateSettings({ pauseSearchHistory: next });
                    onToast?.(next ? 'Search history paused' : 'Search history resumed');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Pause search history</span>
                  <SwitchPill checked={pauseSearchHistory} />
                </button>

                <button
                  type="button"
                  onClick={onClearSearchHistory}
                  className={plainRowClass}
                >
                  <span className="truncate">Clear search history</span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isIncognitoOn}
                  onClick={() => {
                    const next = !isIncognitoOn;
                    onUpdateSettings({ incognitoMode: next });
                    onToast?.(next ? 'Incognito mode ON 🕵️' : 'Incognito mode OFF');
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Incognito mode</span>
                  <SwitchPill checked={isIncognitoOn} />
                </button>
              </div>
            )}

            {/* Settings Sub-Page 5: Notifications */}
            {activeSubPage === 'settings' && settingsSection === 'notifications' && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyVibingUploads}
                  onClick={() => {
                    const next = !notifyVibingUploads;
                    onUpdateSettings({ notifyVibingUploads: next });
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Vibing channel uploads</span>
                  <SwitchPill checked={notifyVibingUploads} />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyCommentReplies}
                  onClick={() => {
                    const next = !notifyCommentReplies;
                    onUpdateSettings({ notifyCommentReplies: next });
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Replies to my comments</span>
                  <SwitchPill checked={notifyCommentReplies} />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyCircleActivity}
                  onClick={() => {
                    const next = !notifyCircleActivity;
                    onUpdateSettings({ notifyCircleActivity: next });
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Circle activity</span>
                  <SwitchPill checked={notifyCircleActivity} />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyScheduledDigest}
                  onClick={() => {
                    const next = !notifyScheduledDigest;
                    onUpdateSettings({ notifyScheduledDigest: next });
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Scheduled digest</span>
                  <SwitchPill checked={notifyScheduledDigest} />
                </button>
              </div>
            )}

            {/* Settings Sub-Page 6: Captions */}
            {activeSubPage === 'settings' && settingsSection === 'captions' && (
              <div className="w-full">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPicker((prev) => (prev === 'captionSize' ? null : 'captionSize'))
                  }
                  className={plainRowClass}
                >
                  <span className="truncate">Caption size</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span>{captionSize}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                {expandedPicker === 'captionSize' && (
                  <div className="bg-gray-50 dark:bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
                    {CAPTION_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ captionSize: sz });
                          setExpandedPicker(null);
                          onToast?.(`Caption size: ${sz}`);
                        }}
                        className="w-full h-11 px-8 flex items-center justify-between text-sm text-[#0F0F0F] dark:text-white border-t border-gray-200/70 dark:border-white/5"
                      >
                        <span>{sz}</span>
                        {captionSize === sz && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedPicker((prev) => (prev === 'captionStyle' ? null : 'captionStyle'))
                  }
                  className={plainRowClass}
                >
                  <span className="truncate">Caption style</span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span>{captionStyle}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
                {expandedPicker === 'captionStyle' && (
                  <div className="bg-gray-50 dark:bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
                    {CAPTION_STYLES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ captionStyle: st });
                          setExpandedPicker(null);
                          onToast?.(`Caption style: ${st}`);
                        }}
                        className="w-full h-11 px-8 flex items-center justify-between text-sm text-[#0F0F0F] dark:text-white border-t border-gray-200/70 dark:border-white/5"
                      >
                        <span>{st}</span>
                        {captionStyle === st && (
                          <Check className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Settings Sub-Page 7: Accessibility */}
            {activeSubPage === 'settings' && settingsSection === 'accessibility' && (
              <div className="w-full">
                <button
                  type="button"
                  role="switch"
                  aria-checked={accessibilityControls}
                  onClick={() => {
                    const next = !accessibilityControls;
                    onUpdateSettings({ accessibilityControls: next });
                    onToast?.(
                      next
                        ? 'Accessibility player controls ON'
                        : 'Accessibility player controls OFF'
                    );
                  }}
                  className={plainRowClass}
                >
                  <span className="truncate">Accessibility player controls</span>
                  <SwitchPill checked={accessibilityControls} />
                </button>
              </div>
            )}

            {/* Settings Sub-Page 8: About (Plain Vertical Line-by-Line List & Readable Policy Pages) */}
            {activeSubPage === 'settings' && settingsSection === 'about' && !aboutDoc && (
              <div className="w-full">
                <button
                  type="button"
                  onClick={() => setAboutDoc('guide')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <BookOpen className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                    <span className="truncate">How PlayVibe Works (App Guide)</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('monetization')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">Monetization Criteria (100 / 500 Vibers)</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('copyright')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Copyright className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                    <span className="truncate">Copyright &amp; Fair Use Policy</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('prohibited')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Ban className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className="truncate">Prohibited &amp; Illegal Content Rules</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('disclaimer')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Scale className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate">Legal Disclaimer</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('terms')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate">Terms of Service</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setAboutDoc('privacy')}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate">Privacy Policy</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <div className={plainRowClass}>
                  <span className="truncate">Company</span>
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    PlayVibe Media Technologies
                  </span>
                </div>

                <div className={plainRowClass}>
                  <span className="truncate">App version</span>
                  <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                    2.5.0
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClearAppCacheOnly();
                    setCacheCleared(true);
                    window.setTimeout(() => setCacheCleared(false), 2200);
                  }}
                  className={plainRowClass}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Eraser className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">Clear app cache</span>
                  </span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {cacheCleared ? 'Cleared ✓' : 'Safe'}
                  </span>
                </button>
              </div>
            )}

            {/* Plain Line-by-Line Policy Document View & Multi-Language App Guide inside About */}
            {activeSubPage === 'settings' && settingsSection === 'about' && aboutDoc && (
              <div className="w-full">
                {aboutDoc === 'guide' ? (
                  <div className="p-4 space-y-4">
                    <div className="space-y-1">
                      <h2 className="text-base font-extrabold text-[#0F0F0F] dark:text-white">
                        {APP_GUIDE_TRANSLATIONS[guideLang].heading}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {APP_GUIDE_TRANSLATIONS[guideLang].subheading}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {APP_GUIDE_LANGUAGES.map((lang) => {
                        const active = guideLang === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => setGuideLang(lang)}
                            className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                              active
                                ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16] shadow-sm'
                                : 'bg-[#F8FAFC] dark:bg-[#12131A] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-200 hover:border-[#00D2FF]'
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5">
                      {APP_GUIDE_TRANSLATIONS[guideLang].sections.map((sec) => (
                        <div
                          key={sec.title}
                          className="rounded-xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 p-3.5 space-y-1"
                        >
                          <p className="text-xs sm:text-sm font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
                            {sec.title}
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                            {sec.body}
                          </p>
                        </div>
                      ))}
                    </div>

                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-1 text-center">
                      © 2026–2027 PlayVibe Media Technologies. All rights reserved.
                    </p>
                  </div>
                ) : (
                  <>
                    {ABOUT_POLICY_DOCS[aboutDoc].items.map((item) => (
                      <div
                        key={item.label}
                        className="w-full px-4 py-3.5 border-b border-gray-200 dark:border-white/10 space-y-1"
                      >
                        <p className="text-[14px] font-bold text-[#0F0F0F] dark:text-white leading-snug">
                          {item.label}
                        </p>
                        <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    ))}

                    {aboutDoc === 'copyright' && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPolicy('dmca');
                        }}
                        className={plainRowClass}
                      >
                        <span className="text-[#0284C7] dark:text-[#00D2FF] font-bold truncate">
                          Open Copyright / Takedown Report Form
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 8. Help & Support Sub-Page */}
            {activeSubPage === 'help' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#06B6D4] shrink-0" />
                    <h2 className="text-sm font-extrabold text-[#0F0F0F] dark:text-white">
                      PlayVibe Customer Support
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Need help with playback, offline downloads, creator uploads, or monetization eligibility? Reach our support desk directly:
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href="mailto:naadkalpstudio@gmail.com?subject=PlayVibe%20Support%20Request"
                      className="h-9 px-3.5 rounded-xl bg-[#06B6D4] text-[#090D16] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email naadkalpstudio@gmail.com</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveSubPage('feedback')}
                      className="h-9 px-3.5 rounded-xl bg-[#FFFFFF] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#0F0F0F] dark:text-white inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#06B6D4]" />
                      <span>Send Feedback Form</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#0F0F0F] dark:text-white">
                      {APP_GUIDE_TRANSLATIONS[guideLang].heading}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {APP_GUIDE_TRANSLATIONS[guideLang].subheading}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {APP_GUIDE_LANGUAGES.map((lang) => {
                      const active = guideLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setGuideLang(lang)}
                          className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                            active
                              ? 'bg-[#00D2FF] border-[#00D2FF] text-[#090D16] shadow-sm'
                              : 'bg-[#F8FAFC] dark:bg-[#12131A] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-200 hover:border-[#00D2FF]'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    {APP_GUIDE_TRANSLATIONS[guideLang].sections.map((sec) => (
                      <div
                        key={sec.title}
                        className="rounded-xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 p-3.5 space-y-1"
                      >
                        <p className="text-xs sm:text-sm font-extrabold text-[#0284C7] dark:text-[#00D2FF]">
                          {sec.title}
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          {sec.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 9. Send Feedback Sub-Page */}
            {activeSubPage === 'feedback' && (
              <div className="space-y-4">
                {feedbackSent ? (
                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-5 text-center space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                    <div className="space-y-1">
                      <h2 className="text-base font-extrabold text-[#0F0F0F] dark:text-white">
                        Feedback Received!
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Thank you for helping us improve PlayVibe. Your feedback under <strong>{feedbackTopic}</strong> has been logged.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackSent(false);
                        setFeedbackMessage('');
                      }}
                      className="h-10 px-4 rounded-xl bg-[#06B6D4] text-[#090D16] text-xs font-extrabold"
                    >
                      Send Another Note
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleaned = feedbackMessage.trim();
                      if (!cleaned) {
                        onToast?.('Please enter your feedback message first');
                        return;
                      }
                      try {
                        const existingRaw = localStorage.getItem('playvibe_user_feedback');
                        const existing = existingRaw ? JSON.parse(existingRaw) : [];
                        const nextList = [
                          {
                            id: `fb-${Date.now()}`,
                            topic: feedbackTopic,
                            message: cleaned,
                            email: feedbackEmail.trim(),
                            createdAt: new Date().toISOString(),
                          },
                          ...(Array.isArray(existing) ? existing : []),
                        ].slice(0, 25);
                        localStorage.setItem('playvibe_user_feedback', JSON.stringify(nextList));
                      } catch {
                        // ignore storage quota errors
                      }
                      setFeedbackSent(true);
                      onToast?.('Feedback sent — thank you! ✓');
                    }}
                    className="space-y-3.5"
                  >
                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#0F0F0F] dark:text-slate-200">
                        Topic
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Streaming & Player',
                          'Bug Report',
                          'Feature Request',
                          'Creator Studio',
                          'Other',
                        ].map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setFeedbackTopic(topic)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                              feedbackTopic === topic
                                ? 'bg-[#06B6D4] border-[#06B6D4] text-[#090D16]'
                                : 'bg-[#F8FAFC] dark:bg-[#12131A] border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-slate-200'
                            }`}
                          >
                            {topic}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#0F0F0F] dark:text-slate-200">
                        Your Feedback
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={feedbackMessage}
                        onChange={(e) => setFeedbackMessage(e.target.value)}
                        placeholder="Describe what you liked, what felt slow, or any issue you noticed..."
                        className="w-full rounded-2xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 p-3 text-sm text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#06B6D4]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#0F0F0F] dark:text-slate-200">
                        Contact Email (optional)
                      </label>
                      <input
                        type="email"
                        value={feedbackEmail}
                        onChange={(e) => setFeedbackEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/15 px-3 text-sm text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#06B6D4]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl pv-gradient-bg text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow"
                    >
                      <Send className="w-4 h-4" />
                      <span>Submit Feedback</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* 10. Terms & Privacy Policy Sub-Page */}
            {activeSubPage === 'legal' && !legalDoc && (
              <div className="w-full">
                {(
                  [
                    { id: 'terms', label: 'Terms of Service', icon: FileText },
                    { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
                    { id: 'monetization', label: 'Partner Monetization Criteria', icon: Coins },
                    { id: 'copyright', label: 'Copyright & Fair Use Policy', icon: Copyright },
                    { id: 'prohibited', label: 'Prohibited Content Rules', icon: Ban },
                    { id: 'disclaimer', label: 'Legal Disclaimer', icon: Scale },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLegalDoc(item.id)}
                      className={plainRowClass}
                    >
                      <span className="flex items-center gap-3.5 min-w-0">
                        <Icon className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {activeSubPage === 'legal' && legalDoc && (
              <div className="w-full">
                {ABOUT_POLICY_DOCS[legalDoc].items.map((item) => (
                  <div
                    key={item.label}
                    className="w-full px-4 py-3.5 border-b border-gray-200 dark:border-white/10 space-y-1"
                  >
                    <p className="text-[14px] font-bold text-[#0F0F0F] dark:text-white leading-snug">
                      {item.label}
                    </p>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
                {legalDoc === 'copyright' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPolicy('dmca');
                    }}
                    className={plainRowClass}
                  >
                    <span className="text-[#0284C7] dark:text-[#00D2FF] font-bold truncate">
                      Open Copyright / Takedown Report Form
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const drawerRowClass =
    'w-full min-h-[48px] px-4 flex items-center justify-between gap-3 text-[14px] font-semibold text-[#0F0F0F] dark:text-white hover:bg-[#F8FAFC] dark:hover:bg-white/5 transition-colors text-left';

  // Clean Right-Side Slide-Out Menu Drawer (12 Unique Rows with Crisp Dividers, Zero Categories, Zero Duplicates)
  return (
    <div
      className="fixed inset-0 z-[9992] pointer-events-auto bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="PlayVibe Navigation Drawer"
    >
      <aside
        className="pv-drawer-right fixed inset-y-0 right-0 z-[9993] w-[84vw] max-w-[340px] flex flex-col h-[100dvh] bg-[#FFFFFF] dark:bg-[#0B0C10] border-l border-[#E5E7EB] dark:border-white/15 text-[#0F0F0F] dark:text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Bar (Tap PlayVibe logo 5 times to configure secret Studio URL) */}
        <header className="sticky top-0 z-10 shrink-0 flex items-center justify-between px-4 py-3 bg-[#FFFFFF] dark:bg-[#0B0C10] border-b border-[#E5E7EB] dark:border-white/10">
          <button
            type="button"
            onClick={handleLogoSecretTap}
            className="text-left focus:outline-none select-none active:scale-[0.98] transition-transform"
            aria-label="PlayVibe"
          >
            <BrandLogo size="header" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F0F0F] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label={tr.close}
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Top Account Section: Continue with Google (signed out) OR Google Profile Card (signed in) */}
        <div className="shrink-0 px-3.5 py-3 border-b border-[#E5E7EB] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#12131A]/75">
          {user ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMyChannel();
                }}
                className="flex items-center gap-3 min-w-0 flex-1 text-left group"
              >
                <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#06B6D4]/70 shrink-0 bg-slate-200 dark:bg-slate-800">
                  <SmartImage
                    src={user.avatar}
                    alt={user.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#0F0F0F] dark:text-white truncate flex items-center gap-1 group-hover:text-[#0284C7] dark:group-hover:text-[#00D2FF]">
                    <span className="truncate">{user.name}</span>
                    {user.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                    )}
                  </p>
                  {user.email ? (
                    <p className="text-[11.5px] font-medium text-slate-600 dark:text-slate-300 truncate">
                      {user.email}
                    </p>
                  ) : null}
                  {user.mobile ? (
                    <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                      {user.mobile}
                    </p>
                  ) : null}
                  <p className="text-[11px] font-semibold text-[#0284C7] dark:text-[#00D2FF] truncate">
                    @{user.handle}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountSwitcher();
                }}
                className="h-8 px-2.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-[11px] font-bold text-[#0F0F0F] dark:text-white hover:border-[#00D2FF] shrink-0"
              >
                Switch
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] border border-[#E5E7EB] dark:border-white/10 p-3.5 text-left space-y-2.5 max-h-[64vh] overflow-y-auto overscroll-contain">
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'email'}
                  disabled={loginSubmitting || regSubmitting || drawerPhoneSubmitting || googleSigningIn}
                  onClick={() => {
                    if (authMethod !== 'email') {
                      clearPhoneRecaptcha();
                      setDrawerOtpConfirmation(null);
                      setDrawerOtp('');
                      setDrawerPhoneStatus('');
                      setGoogleAuthErrMsg('');
                      onClearExternalAuthError?.();
                      setAuthMethod('email');
                    }
                  }}
                  className={`h-8 rounded-lg text-[11.5px] font-extrabold transition-all disabled:opacity-60 ${
                    authMethod === 'email'
                      ? 'bg-white dark:bg-[#1D2030] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F0F0F] dark:hover:text-white'
                  }`}
                >
                  Email
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'phone'}
                  disabled={loginSubmitting || regSubmitting || drawerPhoneSubmitting || googleSigningIn}
                  onClick={() => {
                    if (authMethod !== 'phone') {
                      setGoogleAuthErrMsg('');
                      setDrawerPhoneStatus('');
                      onClearExternalAuthError?.();
                      setAuthMethod('phone');
                    }
                  }}
                  className={`h-8 rounded-lg text-[11.5px] font-extrabold transition-all disabled:opacity-60 ${
                    authMethod === 'phone'
                      ? 'bg-white dark:bg-[#1D2030] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F0F0F] dark:hover:text-white'
                  }`}
                >
                  Phone
                </button>
              </div>

              {authMethod === 'phone' ? (
                <div className="space-y-2.5">
                  <div>
                    <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                      Phone OTP Login
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Sign in with your mobile number (+91 India).
                    </p>
                  </div>

                  {displayedAuthError && (
                    <p
                      role="alert"
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 break-words leading-snug"
                    >
                      {displayedAuthError}
                    </p>
                  )}

                  {drawerPhoneStatus && !displayedAuthError && (
                    <p
                      role="status"
                      className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 break-words leading-snug"
                    >
                      {drawerPhoneStatus}
                    </p>
                  )}

                  {!drawerOtpConfirmation ? (
                    <form
                      noValidate
                      onSubmit={(e) => void handleDrawerSendOtp(e)}
                      className="space-y-2.5"
                    >
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="+91 98765 43210"
                        value={drawerPhone}
                        onChange={(e) => {
                          setDrawerPhone(e.target.value);
                          if (googleAuthErrMsg) setGoogleAuthErrMsg('');
                          if (externalAuthError) onClearExternalAuthError?.();
                        }}
                        disabled={drawerPhoneSubmitting || googleSigningIn}
                        className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border border-[#D1D5DB] dark:border-white/15 text-xs font-semibold text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={drawerPhoneSubmitting || googleSigningIn}
                        className="w-full h-10 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold transition-colors shadow-sm disabled:opacity-60"
                      >
                        {drawerPhoneSubmitting ? 'Sending OTP...' : 'Send OTP'}
                      </button>
                    </form>
                  ) : (
                    <form
                      noValidate
                      onSubmit={(e) => void handleDrawerVerifyOtp(e)}
                      className="space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          Sent to {drawerOtpSentTo}
                        </span>
                        <button
                          type="button"
                          disabled={drawerPhoneSubmitting}
                          onClick={() => {
                            clearPhoneRecaptcha();
                            setDrawerOtpConfirmation(null);
                            setDrawerOtp('');
                            setDrawerPhoneStatus('');
                            setGoogleAuthErrMsg('');
                          }}
                          className="font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline shrink-0 ml-2"
                        >
                          Change
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={drawerOtp}
                        onChange={(e) => {
                          setDrawerOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                          if (googleAuthErrMsg) setGoogleAuthErrMsg('');
                        }}
                        disabled={drawerPhoneSubmitting || googleSigningIn}
                        className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border border-[#D1D5DB] dark:border-white/15 text-sm font-bold tracking-[0.3em] text-center text-[#0F0F0F] dark:text-white placeholder:text-slate-400 placeholder:tracking-normal focus:outline-none focus:border-[#2563EB] disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={drawerPhoneSubmitting || googleSigningIn || drawerOtp.length !== 6}
                        className="w-full h-10 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold transition-colors shadow-sm disabled:opacity-60"
                      >
                        {drawerPhoneSubmitting ? 'Verifying...' : 'Verify & Log in'}
                      </button>
                    </form>
                  )}

                  <div id="recaptcha-container" />

                  <div className="flex items-center gap-2.5 py-0.5" aria-hidden="true">
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                    <span className="text-[11px] font-medium text-slate-400">or</span>
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={googleSigningIn || drawerPhoneSubmitting}
                    onClick={() => void handleDirectGoogleSignIn()}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-white text-[#1F2937] border border-[#D1D5DB] dark:border-white/20 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors shadow-xs disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>{googleSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
                  </button>
                </div>
              ) : authViewMode === 'login' ? (
                <form noValidate onSubmit={(e) => void handleEmailLoginSubmit(e)} className="space-y-2.5">
                  <div>
                    <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                      Welcome back
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Sign in to continue watching and uploading.
                    </p>
                  </div>

                  {displayedAuthError && (
                    <p
                      role="alert"
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 break-words leading-snug"
                    >
                      {displayedAuthError}
                    </p>
                  )}

                  <input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="Email"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      if (googleAuthErrMsg) setGoogleAuthErrMsg('');
                      if (externalAuthError) onClearExternalAuthError?.();
                    }}
                    disabled={loginSubmitting || googleSigningIn}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border border-[#D1D5DB] dark:border-white/15 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] disabled:opacity-60"
                  />

                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Password"
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        if (googleAuthErrMsg) setGoogleAuthErrMsg('');
                        if (externalAuthError) onClearExternalAuthError?.();
                      }}
                      disabled={loginSubmitting || googleSigningIn}
                      className="w-full h-10 pl-3 pr-10 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border border-[#D1D5DB] dark:border-white/15 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loginSubmitting || googleSigningIn}
                    className="w-full h-10 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold transition-colors shadow-sm disabled:opacity-60"
                  >
                    {loginSubmitting ? 'Logging in...' : 'Log in'}
                  </button>

                  <div className="flex items-center gap-2.5 py-0.5" aria-hidden="true">
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                    <span className="text-[11px] font-medium text-slate-400">or</span>
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={googleSigningIn || loginSubmitting}
                    onClick={() => void handleDirectGoogleSignIn()}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-white text-[#1F2937] border border-[#D1D5DB] dark:border-white/20 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors shadow-xs disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>{googleSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
                  </button>

                  <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setRegErrors({});
                        setGoogleAuthErrMsg('');
                        onClearExternalAuthError?.();
                        if (loginEmail.trim() && !regEmail.trim()) {
                          setRegEmail(loginEmail.trim());
                        }
                        setAuthViewMode('register');
                      }}
                      className="font-extrabold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                    >
                      Create one
                    </button>
                  </p>
                </form>
              ) : (
                <form noValidate onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-2.5">
                  <div>
                    <p className="text-xs font-extrabold text-[#0F0F0F] dark:text-white">
                      Create account
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Join PlayVibe to upload and sync your videos.
                    </p>
                  </div>

                  {displayedAuthError && (
                    <p
                      role="alert"
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 break-words leading-snug"
                    >
                      {displayedAuthError}
                    </p>
                  )}

                  <div className="space-y-1">
                    <label
                      htmlFor="pv-drawer-reg-name"
                      className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-200"
                    >
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="pv-drawer-reg-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Full name"
                      value={regName}
                      onChange={(e) => {
                        setRegName(e.target.value);
                        if (regErrors.name) setRegErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      disabled={regSubmitting || googleSigningIn}
                      className={`w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none disabled:opacity-60 ${
                        regErrors.name
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-[#D1D5DB] dark:border-white/15 focus:border-[#2563EB]'
                      }`}
                    />
                    {regErrors.name && (
                      <p className="text-[10.5px] font-semibold text-red-500">{regErrors.name}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="pv-drawer-reg-email"
                      className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-200"
                    >
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="pv-drawer-reg-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={regEmail}
                      onChange={(e) => {
                        setRegEmail(e.target.value);
                        if (regErrors.email) setRegErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      disabled={regSubmitting || googleSigningIn}
                      className={`w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none disabled:opacity-60 ${
                        regErrors.email
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-[#D1D5DB] dark:border-white/15 focus:border-[#2563EB]'
                      }`}
                    />
                    {regErrors.email && (
                      <p className="text-[10.5px] font-semibold text-red-500">{regErrors.email}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="pv-drawer-reg-password"
                      className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-200"
                    >
                      Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="pv-drawer-reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="At least 6 characters"
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (regErrors.password)
                            setRegErrors((prev) => ({ ...prev, password: undefined }));
                        }}
                        disabled={regSubmitting || googleSigningIn}
                        className={`w-full h-10 pl-3 pr-10 rounded-xl bg-[#FFFFFF] dark:bg-[#181B25] border text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none disabled:opacity-60 ${
                          regErrors.password
                            ? 'border-red-500 focus:border-red-500'
                            : 'border-[#D1D5DB] dark:border-white/15 focus:border-[#2563EB]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {regErrors.password && (
                      <p className="text-[10.5px] font-semibold text-red-500">{regErrors.password}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={regSubmitting || googleSigningIn}
                    className="w-full h-10 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold transition-colors shadow-sm disabled:opacity-60"
                  >
                    {regSubmitting ? 'Creating account...' : 'Create account'}
                  </button>

                  <div className="flex items-center gap-2.5 py-0.5" aria-hidden="true">
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                    <span className="text-[11px] font-medium text-slate-400">or</span>
                    <div className="flex-1 h-px bg-[#E5E7EB] dark:bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={googleSigningIn || regSubmitting}
                    onClick={() => void handleDirectGoogleSignIn()}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-white text-[#1F2937] border border-[#D1D5DB] dark:border-white/20 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors shadow-xs disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>{googleSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
                  </button>

                  <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setRegErrors({});
                        setGoogleAuthErrMsg('');
                        onClearExternalAuthError?.();
                        setAuthViewMode('login');
                      }}
                      className="font-extrabold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                    >
                      Log in
                    </button>
                  </p>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Clean Menu (ONLY Working Requested Options) */}
        <div
          style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pb-6"
        >
          {/* Group 1: Discovery & Library */}
          <div className="py-1.5">
            {/* 1. Trending */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTrending?.();
              }}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <TrendingUp className="w-[18px] h-[18px] text-orange-500 shrink-0" />
                <span className="truncate">Trending</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 2. History */}
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenHistory) {
                  onOpenHistory();
                } else {
                  onOpenYouSection('history');
                }
              }}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <History className="w-[18px] h-[18px] text-[#0284C7] dark:text-[#00D2FF] shrink-0" />
                <span className="truncate">History</span>
              </span>
              <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                {historyCount > 0 ? historyCount : ''}
              </span>
            </button>

            {/* 3. Liked Videos */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenYouSection('liked');
              }}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <ThumbsUp className="w-[18px] h-[18px] text-pink-500 shrink-0" />
                <span className="truncate">Liked Videos</span>
              </span>
              <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                {likedCount > 0 ? likedCount : ''}
              </span>
            </button>

            {/* 4. Watch Later */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWatchLater();
              }}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <Clock className="w-[18px] h-[18px] text-emerald-500 shrink-0" />
                <span className="truncate">Watch Later</span>
              </span>
              <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                {watchLaterCount > 0 ? watchLaterCount : ''}
              </span>
            </button>
          </div>

          <hr className="border-[#E5E7EB] dark:border-white/10" />

          {/* Group 2: Creator & Monetization */}
          <div className="py-1.5">
            {/* 5. Monetization */}
            <button
              type="button"
              onClick={() => setActiveSubPage('monetization')}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <Coins className="w-[18px] h-[18px] text-amber-500 shrink-0" />
                <span className="truncate font-bold">Monetization</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 6. PlayVibe Studio (Redirects directly when secret URL saved, else shows Upcoming badge) */}
            {savedStudioUrl ? (
              <a
                href={savedStudioUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onClose()}
                className={drawerRowClass}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <BarChart3 className="w-[18px] h-[18px] text-[#06B6D4] shrink-0" />
                  <span className="truncate font-bold">PlayVibe Studio</span>
                </span>
                <ExternalLink className="w-4 h-4 text-[#06B6D4] shrink-0" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSubPage('studio')}
                className={drawerRowClass}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <BarChart3 className="w-[18px] h-[18px] text-[#06B6D4] shrink-0" />
                  <span className="truncate font-bold">PlayVibe Studio</span>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-cyan-500/15 text-[#0284C7] dark:text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.5)] shrink-0">
                  Upcoming
                </span>
              </button>
            )}
          </div>

          <hr className="border-[#E5E7EB] dark:border-white/10" />

          {/* Group 3: Settings & Support */}
          <div className="py-1.5">
            {/* 7. Settings */}
            <button
              type="button"
              onClick={() => setActiveSubPage('settings')}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="truncate">Settings</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 8. Help & Feedback */}
            <button
              type="button"
              onClick={() => setActiveSubPage('feedback')}
              className={drawerRowClass}
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <MessageSquare className="w-[18px] h-[18px] text-purple-500 shrink-0" />
                <span className="truncate">Help &amp; Feedback</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Compact Footer Credit */}
          <footer className="pt-4 pb-2 text-center">
            <button
              type="button"
              onClick={handleOwnerCreditTap}
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0F0F0F] dark:hover:text-white select-none px-2 py-0.5 leading-snug"
            >
              © 2026–2027 PlayVibe Media Technologies · v3.0
            </button>
          </footer>
        </div>

        {/* Sticky Bottom Sign Out Action (Only when signed in) */}
        {user && (
          <div className="mt-auto shrink-0 px-3.5 py-3 border-t border-[#E5E7EB] dark:border-white/10 bg-[#FFFFFF] dark:bg-[#0B0C10]">
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
                onToast?.('Signed out cleanly');
              }}
              className="w-full h-11 px-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Secret 5-Tap Studio URL Configuration Modal */}
      {secretStudioModalOpen && (
        <div
          className="fixed inset-0 z-[9996] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSecretStudioModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Configure PlayVibe Studio URL"
        >
          <form
            onSubmit={handleSaveSecretStudioUrl}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#0F1117] border border-cyan-500/40 text-white p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-5 h-5 text-cyan-400 shrink-0" />
                <h2 className="text-[15px] font-extrabold truncate">PlayVibe Studio URL</h2>
              </div>
              <button
                type="button"
                onClick={() => setSecretStudioModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
                aria-label="Close Studio URL modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Paste your live PlayVibe Studio link below. Saving hides the &ldquo;Upcoming&rdquo; badge
              and opens this URL directly when tapped.
            </p>

            <div className="space-y-1.5">
              <input
                type="url"
                value={studioUrlDraft}
                onChange={(e) => {
                  setStudioUrlDraft(e.target.value);
                  if (studioUrlError) setStudioUrlError('');
                }}
                placeholder="https://your-studio-link.com"
                autoFocus
                className="w-full h-11 px-3 rounded-xl bg-[#161923] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              {studioUrlError && (
                <p className="text-[11px] font-semibold text-rose-400">{studioUrlError}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 h-10 px-4 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#7C3AED] text-white text-xs font-extrabold hover:opacity-95 transition-opacity"
              >
                Save URL
              </button>
              <button
                type="button"
                onClick={() => setSecretStudioModalOpen(false)}
                className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
            </div>

            {savedStudioUrl && (
              <button
                type="button"
                onClick={handleResetSecretStudioUrl}
                className="w-full h-9 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[11.5px] font-bold"
              >
                Clear URL &amp; Show Upcoming Badge
              </button>
            )}
          </form>
        </div>
      )}

    </div>
  );
};
