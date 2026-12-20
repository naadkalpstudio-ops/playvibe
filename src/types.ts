export const CREATOR_CATEGORIES = [
  'News',
  'Comedy',
  'Full Movie',
  'Kids & Animation',
  'Music',
  'Vlogs',
  'Shorts',
  'Live',
  'Tech',
  'Gaming',
  'Education',
  'Devotional',
] as const;

export type CreatorCategory = (typeof CREATOR_CATEGORIES)[number];
export type CategoryType = 'All' | CreatorCategory;

export type VibeMood = 'All' | 'Sad 💔' | 'Romantic ❤️' | 'DJ Beat 💃' | 'Magic ✨' | 'Comedy 😂';

export type VibeEffect = 'Normal' | 'Neon Glow' | 'Sparkles ✨' | 'Retro' | 'Slow-Mo 0.5x' | 'Color Pop';

export type AlertLevel = 'All Alerts' | 'Top Picks' | 'Off';

export type QualityLevel =
  | 'Auto'
  | '2160p'
  | '1440p'
  | '1080p'
  | '720p'
  | '480p'
  | '360p'
  | '240p'
  | '144p'
  | 'Data Saver';

export type VisibilityMode = 'public' | 'Public 🌐' | 'Private 🔒' | 'Unlisted 🔗' | 'Schedule ⏰';

export type SeekIntervalSec = 5 | 10 | 15 | 20 | 30 | 60;

export type AppTab = 'home' | 'vibes' | 'vibing' | 'you';

export interface VideoChapter {
  time: number;
  title: string;
}

export type CircleModerationMode = 'Standard' | 'Strict' | 'Off';
export type CircleWhoCanPost = 'Creator Only' | 'Vibers Only' | 'Everyone';

export interface CircleSettings {
  moderation: CircleModerationMode;
  whoCanPost: CircleWhoCanPost;
  blockedWords: string[];
  blockLinksAndHashtags: boolean;
}

export type FeedPlaybackMode = 'always' | 'wifi' | 'off';
export type DownloadQualityOption = '1080p' | '720p' | '360p' | '144p';
export type CaptionSize = 'Small' | 'Normal' | 'Large' | 'Extra Large';
export type CaptionStyle = 'White on Black' | 'Yellow on Black' | 'Clean Outline';
export type CaptionLanguage = 'Off' | string;

export const STUDIO_AUDIO_LANGUAGES = [
  { slug: 'odia', label: 'Odia (ଓଡ଼ିଆ)', short: 'Odia' },
  { slug: 'hindi', label: 'Hindi (हिन्दी)', short: 'Hindi' },
  { slug: 'english', label: 'English', short: 'English' },
  { slug: 'telugu', label: 'Telugu (తెలుగు)', short: 'Telugu' },
  { slug: 'kannada', label: 'Kannada (ಕನ್ನಡ)', short: 'Kannada' },
  { slug: 'tamil', label: 'Tamil (தமிழ்)', short: 'Tamil' },
  { slug: 'bengali', label: 'Bengali (বাংলা)', short: 'Bengali' },
  { slug: 'marathi', label: 'Marathi (मराठी)', short: 'Marathi' },
  { slug: 'sambalpuri', label: 'Sambalpuri', short: 'Sambalpuri' },
  { slug: 'bhojpuri', label: 'Bhojpuri', short: 'Bhojpuri' },
] as const;

export interface VideoAudioTrack {
  language: string;
  audioUrl?: string;
  hasLocalBlob?: boolean;
  fileName?: string;
}

export interface VideoPollOption {
  id: string;
  text: string;
  votes: number;
}

export interface VideoPoll {
  question: string;
  options: VideoPollOption[];
}

export interface CreatorChannel {
  id: string;
  ownerUid?: string;
  name: string;
  handle: string;
  email?: string;
  businessEmail?: string;
  avatar: string;
  bannerUrl: string;
  bio: string;
  links: { label: string; url: string }[];
  country?: string;
  joinedAt?: string;
  vibeCircleOpen?: boolean;
  vibingListPrivate?: boolean;
  phoneVerified?: boolean;
  verified: boolean;
  followers: number;
  isLive?: boolean;
  upiId?: string;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  youtubeId?: string;
  hasLocalBlob?: boolean;
  thumbnailUrl: string;
  hasLocalThumbBlob?: boolean;
  durationSec: number;
  durationLabel: string;
  type: 'long' | 'short';
  isShort: boolean;
  isFullMovie?: boolean;
  isLive?: boolean;
  isFeatured?: boolean;
  mood?: Exclude<VibeMood, 'All'>;
  audioTitle?: string;
  shortSoundTitle?: string;
  shortSoundUrl?: string;
  hasLocalSoundBlob?: boolean;
  shortMusicVol?: number;
  shortVideoVol?: number;
  clipDurationSec?: 15 | 30 | 60;
  trimStart?: number;
  trimEnd?: number;
  trimStartSec?: number;
  trimEndSec?: number;
  category: Exclude<CategoryType, 'All'> | 'Vlogs & Nature' | 'Relax & Nature' | 'Animation' | 'Movies';
  language: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelVerified: boolean;
  ownerEmail?: string;
  ownerId?: string;
  creatorUid?: string;
  creatorName?: string;
  creatorHandle?: string;
  creatorAvatar?: string;
  uploaderName?: string;
  uploaderPhoto?: string;
  visibility?: VisibilityMode;
  status?: 'published' | 'draft' | 'scheduled';
  scheduledAt?: string;
  views: number;
  plays?: number;
  clickRate?: string;
  likes: number;
  dislikes: number;
  fires: number;
  publishedAt: string;
  uploadedAtMs?: number;
  timestamp?: number;
  createdAt?: unknown;
  hashtags: string[];
  tags: string[];
  isAIGenerated: boolean;
  chapters?: VideoChapter[];
  lyrics?: { time: number; line: string }[];
  audioTracks?: VideoAudioTrack[];
  videoPoll?: VideoPoll;
  duetWithHandle?: string;
  duetWithVideoUrl?: string;
  location?: string;
  isKidsSafe?: boolean;
  isAgeRestricted?: boolean;
  audience?: 'kids' | 'general';
  contentType?: 'ai' | 'real';
  duration?: number;
  cloudinaryPublicId?: string;
  mediaType?: 'video' | 'audio';
  isUserUpload?: boolean;
  isDraft?: boolean;
}

export type SleepTimerSelection = number | 'end' | null;

export interface ReplyItem {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface CommentItem {
  id: string;
  videoId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  text: string;
  createdAt: string;
  createdAtMs?: number;
  likes: number;
  likedByMe?: boolean;
  creatorHeart?: boolean;
  pinned?: boolean;
  isTopFan?: boolean;
  cheerAmount?: number;
  isSuperVibe?: boolean;
  boostTierId?: 'spark' | 'super' | 'mega' | 'legend';
  boostTierName?: string;
  boostPaymentMethod?: string;
  replies: ReplyItem[];
}

export interface UserSession {
  id: string;
  name: string;
  handle: string;
  email?: string;
  mobile?: string;
  businessEmail?: string;
  avatar: string;
  bannerUrl?: string;
  channelBio: string;
  channelLinks?: { label: string; url: string }[];
  country?: string;
  vibeCircleOpen?: boolean;
  vibingListPrivate?: boolean;
  phoneVerified?: boolean;
  verified: boolean;
  vibeCount: number;
  upiId?: string;
  signedInAt: string;
}

export interface PlaylistItem {
  id: string;
  name: string;
  videoIds: string[];
  visibility?: 'Public 🌐' | 'Private 🔒';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  channelId?: string;
  channelName: string;
  channelAvatar?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  videoId?: string;
  createdAt: string;
  read: boolean;
}

export interface OwnerAdSettings {
  pin: string;
  adsEnabled: boolean;
  adsensePublisherId?: string;
  adsenseBannerSlotId?: string;
  bottomBannerEnabled?: boolean;
  homeFeedScript: string;
  preRollScript: string;
  watchBelowScript: string;
  monetizationPreviewUnlocked?: boolean;
  ownerEmail?: string;
  googleOAuthClientId?: string;
  mainAppUrl?: string;
  firebaseConfigJson?: string;
}

export interface PayoutSettings {
  upiId: string;
  bankAccount: string;
  ifscCode: string;
  accountHolder: string;
  totalWithdrawn: number;
  lastPayoutDate?: string;
  appliedForMonetization?: boolean;
  appliedAt?: string;
}

export interface AppSettings {
  language: string;
  incognitoMode: boolean;
  nightEyeCare: boolean;
  screenBrightness?: number;
  dataSaver: boolean;
  autoScrollVibes: boolean;
  seekIntervalSec: SeekIntervalSec;
  defaultQuality?: QualityLevel;
  autoplayNext?: boolean;
  backgroundAudioPlay?: boolean;
  restrictedMode?: boolean;
  ambientMode?: boolean;
  playbackInFeeds?: FeedPlaybackMode;
  breakReminderMinutes?: number | null;
  bedtimeReminderEnabled?: boolean;
  downloadQuality?: DownloadQualityOption;
  downloadWifiOnly?: boolean;
  pauseWatchHistory?: boolean;
  pauseSearchHistory?: boolean;
  notifyVibingUploads?: boolean;
  notifyCommentReplies?: boolean;
  notifyCircleActivity?: boolean;
  notifyScheduledDigest?: boolean;
  captionSize?: CaptionSize;
  captionStyle?: CaptionStyle;
  captionLang?: CaptionLanguage;
  accessibilityControls?: boolean;
  viewMode?: 'mobile' | 'desktop';
}

export interface ReactionsState {
  likedIds: string[];
  dislikedIds: string[];
  firedIds: string[];
  vibingChannels: string[];
  hiddenVideoIds: string[];
  mutedCreators: string[];
  alertPrefs: Record<string, AlertLevel>;
  watchHistory: { videoId: string; progressSec: number; durationSec: number; updatedAt: number }[];
  downloadedIds: string[];
  reportedIds: string[];
  vibedPostIds?: string[];
  cheeredPostIds?: string[];
  votedPollPosts?: Record<string, string>;
  votedVideoPolls?: Record<string, string>;
  vipChannels?: string[];
}

export interface VibePostReply {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  text: string;
  createdAt: string;
}

export interface VibePollOption {
  id: string;
  text: string;
  votes: number;
}

export interface VibePostItem {
  id: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelVerified: boolean;
  authorId?: string;
  creatorUid?: string;
  creatorName?: string;
  creatorHandle?: string;
  creatorAvatar?: string;
  ownerEmail?: string;
  visibility?: 'public' | 'Public 🌐' | 'Vibers Only 🔒';
  status?: 'published' | 'draft';
  category?: Exclude<CategoryType, 'All'>;
  audience?: 'kids' | 'general';
  contentType?: 'ai' | 'real';
  text: string;
  imageUrl?: string;
  hasLocalImageBlob?: boolean;
  linkUrl?: string;
  linkTitle?: string;
  pollOptions?: VibePollOption[];
  vibesCount: number;
  cheersCount: number;
  replies: VibePostReply[];
  isFeatured?: boolean;
  createdAt: string;
  timestampMs: number;
}

export interface LiveMetricsState {
  viewIncrements: Record<string, number>;
  watchSecondsByVideo: Record<string, number>;
  viberDeltas: Record<string, number>;
  cheerRevenueByVideo: Record<string, number>;
  totalCheerRevenue: number;
  boostEarningsByChannel?: Record<string, number>;
  videoPollVotes?: Record<string, Record<string, number>>;
}
