export type CategoryType =
  | 'All'
  | 'Music 🎵'
  | 'Vlogs 📹'
  | 'Full Movies 🎬'
  | 'Gaming 🎮'
  | 'Magic 🪄'
  | 'AI & Tech 🤖'
  | 'Tech 💻'
  | 'Comedy 😂'
  | 'Cartoon 🎨'
  | 'Action 🔥'
  | 'Education 📚'
  | 'News 📰'
  | 'Sports 🏏'
  | 'Entertainment 🎭'
  | 'Devotional 🙏'
  | 'Bhakti 🙏'
  | 'Short Films 🎬';

export type VibeMood = 'All' | 'Sad 💔' | 'Romantic ❤️' | 'DJ Beat 💃' | 'Magic ✨' | 'Comedy 😂';

export type VibeEffect = 'Normal' | 'Neon Glow' | 'Sparkles ✨' | 'Retro' | 'Slow-Mo 0.5x' | 'Color Pop';

export type AlertLevel = 'All Alerts' | 'Top Picks' | 'Off';

export type QualityLevel = 'Auto' | '1080p' | '720p' | '480p' | '360p';

export type VisibilityMode = 'Public 🌐' | 'Private 🔒' | 'Unlisted 🔗' | 'Schedule ⏰';

export type SeekIntervalSec = 5 | 10 | 15 | 20 | 30 | 60;

export type AppTab = 'home' | 'vibes' | 'vibing' | 'you';

export interface VideoChapter {
  time: number;
  title: string;
}

export interface CreatorChannel {
  id: string;
  name: string;
  handle: string;
  email?: string;
  avatar: string;
  bannerUrl: string;
  bio: string;
  links: { label: string; url: string }[];
  verified: boolean;
  followers: number;
  isLive?: boolean;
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
  trimStartSec?: number;
  trimEndSec?: number;
  category: Exclude<CategoryType, 'All'>;
  language: string;
  channelId: string;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelVerified: boolean;
  ownerEmail?: string;
  visibility?: VisibilityMode;
  scheduledAt?: string;
  views: number;
  likes: number;
  dislikes: number;
  fires: number;
  publishedAt: string;
  hashtags: string[];
  tags: string[];
  isAIGenerated: boolean;
  chapters?: VideoChapter[];
  lyrics?: { time: number; line: string }[];
  location?: string;
  isUserUpload?: boolean;
}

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
  likes: number;
  likedByMe?: boolean;
  creatorHeart?: boolean;
  pinned?: boolean;
  isTopFan?: boolean;
  cheerAmount?: number;
  isSuperVibe?: boolean;
  replies: ReplyItem[];
}

export interface UserSession {
  id: string;
  name: string;
  handle: string;
  email: string;
  avatar: string;
  bannerUrl?: string;
  channelBio: string;
  channelLinks?: { label: string; url: string }[];
  verified: boolean;
  vibeCount: number;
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
  channelName: string;
  videoId?: string;
  createdAt: string;
  read: boolean;
}

export interface OwnerAdSettings {
  pin: string;
  adsEnabled: boolean;
  homeFeedScript: string;
  preRollScript: string;
  watchBelowScript: string;
  monetizationPreviewUnlocked?: boolean;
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
  dataSaver: boolean;
  autoScrollVibes: boolean;
  seekIntervalSec: SeekIntervalSec;
  defaultQuality?: QualityLevel;
  autoplayNext?: boolean;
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
  ownerEmail?: string;
  visibility?: 'Public 🌐' | 'Vibers Only 🔒';
  text: string;
  imageUrl?: string;
  hasLocalImageBlob?: boolean;
  linkUrl?: string;
  linkTitle?: string;
  pollOptions?: VibePollOption[];
  vibesCount: number;
  cheersCount: number;
  replies: VibePostReply[];
  createdAt: string;
  timestampMs: number;
}

export interface LiveMetricsState {
  viewIncrements: Record<string, number>;
  watchSecondsByVideo: Record<string, number>;
  viberDeltas: Record<string, number>;
  cheerRevenueByVideo: Record<string, number>;
  totalCheerRevenue: number;
}
