import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Download,
  EyeOff,
  Flag,
  FolderPlus,
  MessageCircle,
  MoreHorizontal,
  Share2,
  Sparkles,
  ThumbsUp,
  X,
  Zap,
} from 'lucide-react';
import { AppSettings, CategoryType, OwnerAdSettings, PlaylistItem, ReactionsState, VibePostItem, VideoItem } from '../types';
import { formatCompactCount } from '../utils/db';
import { AdSlotContainer } from './AdSlotContainer';
import { SmartImage } from './SmartImage';
import { VibePostCard } from './VibePostCard';

export const CATEGORIES: CategoryType[] = [
  'All',
  'Full Movies 🎬',
  'Comedy 😂',
  'Music 🎵',
  'AI & Tech 🤖',
  'Gaming 🎮',
  'Vlogs 📹',
  'Magic 🪄',
  'Entertainment 🎭',
  'Education 📚',
  'News 📰',
  'Sports 🏏',
  'Devotional 🙏',
  'Short Films 🎬',
];

interface HomeFeedProps {
  videos: VideoItem[];
  vibes: VideoItem[];
  selectedCategory: CategoryType;
  onSelectCategory: (cat: CategoryType) => void;
  selectedLanguage: string;
  onSelectLanguage: (lang: string) => void;
  searchQuery: string;
  onClearSearch: () => void;
  reactions: ReactionsState;
  playlists: PlaylistItem[];
  settings: AppSettings;
  ownerAds: OwnerAdSettings;
  onRequireSignIn: (reason: string) => boolean;
  onOpenVideo: (video: VideoItem, startAtSec?: number, openComments?: boolean) => void;
  onOpenVibe: (vibeId: string) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onToggleLike: (videoId: string) => void;
  onOpenPlaylistPicker: (videoId: string) => void;
  onOpenShare: (video: VideoItem) => void;
  onToggleDownload: (videoId: string) => void;
  onHideVideo: (videoId: string) => void;
  onReportVideo: (videoId: string) => void;
  vibePosts?: VibePostItem[];
  currentUserEmail?: string;
  onToggleVibePostFire?: (postId: string) => void;
  onToggleVibePostCheer?: (postId: string) => void;
  onReplyVibePost?: (postId: string, text: string) => void;
  onShareVibePost?: (post: VibePostItem) => void;
  onDeleteVibePost?: (postId: string) => void;
  labels: {
    continueWatching: string;
    vibesShelf: string;
  };
}

interface VideoCardProps {
  video: VideoItem;
  isPreviewActive: boolean;
  dataSaver: boolean;
  isLiked: boolean;
  isSaved: boolean;
  onEnterCenter: (id: string) => void;
  onClick: () => void;
  onOpenChannel: () => void;
  onLike: () => void;
  onComment: () => void;
  onSave: () => void;
  onMore: () => void;
  progressSec?: number;
}

const LongVideoCard: React.FC<VideoCardProps> = ({
  video,
  isPreviewActive,
  dataSaver,
  isLiked,
  isSaved,
  onEnterCenter,
  onClick,
  onOpenChannel,
  onLike,
  onComment,
  onSave,
  onMore,
  progressSec,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            onEnterCenter(video.id);
          }
        });
      },
      { threshold: [0.65] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [video.id, onEnterCenter]);

  useEffect(() => {
    if (!isPreviewActive || dataSaver || video.youtubeId) {
      setPreviewPlaying(false);
      return;
    }
    setPreviewPlaying(true);
    const timer = window.setTimeout(() => {
      setPreviewPlaying(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [isPreviewActive, dataSaver, video.youtubeId]);

  const progressPct =
    progressSec && video.durationSec > 0 ? Math.min(100, Math.round((progressSec / video.durationSec) * 100)) : 0;

  return (
    <article
      ref={cardRef}
      className="group rounded-2xl overflow-hidden bg-[#151932] dark:bg-[#151932] bg-white pv-card-border transition-transform"
    >
      <div onClick={onClick} className="relative aspect-video w-full bg-[#0D1021] overflow-hidden cursor-pointer">
        <SmartImage
          src={video.thumbnailUrl}
          alt={video.title}
          fallbackTitle={video.title}
          className="w-full h-full object-cover"
        />

        {previewPlaying && (
          <video
            key={video.id}
            src={video.videoUrl}
            preload="auto"
            muted
            playsInline
            webkit-playsinline="true"
            autoPlay
            style={{ transform: 'scale(1)' }}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-[11px] font-mono-tabular font-semibold text-white">
          {video.isLive ? 'LIVE' : video.durationLabel}
        </div>

        {video.location && (
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-semibold text-white max-w-[65%] truncate">
            📍 {video.location}
          </div>
        )}

        {(video.isFullMovie || video.category === 'Full Movies 🎬') && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md pv-gradient-bg text-[10px] font-extrabold text-white shadow">
            FULL MOVIE 🎬
          </div>
        )}

        {video.isAIGenerated && (
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-semibold text-cyan-300 backdrop-blur-sm flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>AI</span>
          </div>
        )}

        {progressPct > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div className="h-full pv-gradient-bg" style={{ width: `${progressPct}%` }} />
          </div>
        )}
      </div>

      {/* Card Body + 4-Icon Quick-Action Footer */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={onOpenChannel}
            className="w-9 h-9 rounded-full overflow-hidden shrink-0 ring-1 ring-cyan-400/40"
            aria-label={`Open ${video.channelName}`}
          >
            <SmartImage src={video.channelAvatar} alt={video.channelName} className="w-full h-full object-cover" />
          </button>

          <div className="min-w-0 flex-1">
            <h3
              onClick={onClick}
              className="text-[14px] font-bold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 cursor-pointer group-hover:text-[#00D2FF] transition-colors"
            >
              {video.title}
            </h3>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              <button
                type="button"
                onClick={onOpenChannel}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-[#00D2FF]"
              >
                <span>@{video.channelHandle}</span>
                {video.channelVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatCompactCount(video.views)} views</span>
              <span aria-hidden="true">·</span>
              <span>{video.publishedAt}</span>
            </div>
          </div>
        </div>

        {/* Clean Horizontal 4-Icon Action Bar on Right Side of Card */}
        <div className="flex items-center justify-end gap-1 pt-1 border-t border-white/5 dark:border-white/5 border-slate-100">
          <button
            type="button"
            onClick={onLike}
            className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
              isLiked
                ? 'bg-[#00D2FF]/15 text-[#00D2FF]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-white/10'
            }`}
            aria-label="Like video"
          >
            <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-[#00D2FF]/30' : ''}`} />
            <span className="font-mono-tabular text-[11px]">{formatCompactCount(video.likes + (isLiked ? 1 : 0))}</span>
          </button>

          <button
            type="button"
            onClick={onComment}
            className="h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:bg-white/10 transition-colors"
            aria-label="Open comments"
          >
            <MessageCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSave}
            className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
              isSaved
                ? 'bg-purple-500/20 text-[#00D2FF]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-white/10'
            }`}
            aria-label="Save video"
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#00D2FF]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onMore}
            className="h-8 px-2.5 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-white/10 transition-colors"
            aria-label="More options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};

export const HomeFeed: React.FC<HomeFeedProps> = ({
  videos,
  vibes,
  selectedCategory,
  onSelectCategory,
  selectedLanguage,
  onSelectLanguage,
  searchQuery,
  onClearSearch,
  reactions,
  playlists,
  settings,
  ownerAds,
  onRequireSignIn,
  onOpenVideo,
  onOpenVibe,
  onOpenChannel,
  onToggleLike,
  onOpenPlaylistPicker,
  onOpenShare,
  onToggleDownload,
  onHideVideo,
  onReportVideo,
  vibePosts = [],
  currentUserEmail,
  onToggleVibePostFire,
  onToggleVibePostCheer,
  onReplyVibePost,
  onShareVibePost,
  onDeleteVibePost,
  labels,
}) => {
  const [centeredVideoId, setCenteredVideoId] = useState<string | null>(null);
  const [moreVideo, setMoreVideo] = useState<VideoItem | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2300);
  };

  const q = searchQuery.trim().toLowerCase();

  // Strict separation: Home main 16:9 feed shows ONLY Long Videos (type === 'long')
  const filteredVideos = videos.filter((v) => {
    if (v.type !== 'long' || v.isShort) return false;
    if (reactions.hiddenVideoIds.includes(v.id)) return false;
    const matchCat =
      selectedCategory === 'All' ||
      v.category === selectedCategory ||
      (selectedCategory === 'Devotional 🙏' && v.category === 'Bhakti 🙏') ||
      (selectedCategory === 'Full Movies 🎬' && Boolean(v.isFullMovie));
    const matchLang = selectedLanguage === 'All' || v.language === selectedLanguage;
    if (!matchCat || !matchLang) return false;
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.channelName.toLowerCase().includes(q) ||
      v.channelHandle.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.hashtags.some((h) => h.toLowerCase().includes(q)) ||
      v.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  // Strict separation: Vibes shelf shows ONLY Short Videos (type === 'short')
  const filteredVibes = vibes.filter((v) => {
    if (v.type !== 'short' || !v.isShort) return false;
    if (reactions.hiddenVideoIds.includes(v.id)) return false;
    if (reactions.mutedCreators?.includes(v.channelId)) return false;
    const matchLang = selectedLanguage === 'All' || v.language === selectedLanguage;
    if (!matchLang) return false;
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.channelName.toLowerCase().includes(q) ||
      v.channelHandle.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.hashtags.some((h) => h.toLowerCase().includes(q)) ||
      v.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const progressMap = new Map<string, number>();
  reactions.watchHistory.forEach((h) => progressMap.set(h.videoId, h.progressSec));

  const filteredVibePosts = vibePosts.filter((p) => {
    if (selectedCategory !== 'All') return false;
    if (!q) return true;
    return (
      p.text.toLowerCase().includes(q) ||
      p.channelName.toLowerCase().includes(q) ||
      p.channelHandle.toLowerCase().includes(q) ||
      (p.linkTitle || '').toLowerCase().includes(q)
    );
  });

  const chunks: VideoItem[][] = [];
  for (let i = 0; i < filteredVideos.length; i += 3) {
    chunks.push(filteredVideos.slice(i, i + 3));
  }

  return (
    <div className="pb-20 max-w-6xl mx-auto">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#151932] border border-[#00D2FF]/50 text-xs font-bold text-white shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Clean Category Filter Strip Below Header */}
      <div className="sticky top-[50px] z-20 bg-[#0D1021]/95 dark:bg-[#0D1021]/95 bg-white/95 backdrop-blur-md border-b border-cyan-500/15 dark:border-cyan-500/15 border-slate-200 px-3 py-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'pv-gradient-bg text-white shadow-sm shadow-purple-500/30'
                    : 'bg-[#151932]/70 dark:bg-[#151932]/70 bg-slate-100 text-slate-600 dark:text-slate-400 border border-purple-500/20 hover:border-purple-400/50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search result indicator */}
      {q && (
        <div className="px-3 pt-3 flex items-center justify-between text-xs text-slate-400">
          <span>
            Results for <strong className="text-slate-900 dark:text-white">"{searchQuery}"</strong> (
            {filteredVideos.length} videos, {filteredVibes.length} Vibes)
          </span>
          <button
            type="button"
            onClick={onClearSearch}
            className="text-[#00D2FF] font-semibold hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* Hidden Owner Ad Slot */}
      <div className="px-3 pt-3">
        <AdSlotContainer slotId="ad-slot-home-feed" ownerAds={ownerAds} />
      </div>

      {/* Main Feed with Vibe Posts ✨ & Recurring 2x2 Vibes Shelves */}
      <div className="px-3 pt-3 space-y-6">
        {filteredVibePosts.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-[#090D16] border border-[#00E5FF] flex items-center justify-center text-[#00E5FF] shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Vibe Posts ✨
                </h2>
              </div>
              <span className="text-[11px] font-bold text-[#00E5FF]">{filteredVibePosts.length} posts</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredVibePosts.map((post) => (
                <VibePostCard
                  key={post.id}
                  post={post}
                  isVibed={Boolean(reactions.vibedPostIds?.includes(post.id))}
                  isCheered={Boolean(reactions.cheeredPostIds?.includes(post.id))}
                  canDelete={Boolean(
                    currentUserEmail &&
                      post.ownerEmail &&
                      post.ownerEmail.toLowerCase() === currentUserEmail.toLowerCase()
                  )}
                  onToggleVibe={(id) => onToggleVibePostFire?.(id)}
                  onToggleCheer={(id) => onToggleVibePostCheer?.(id)}
                  onReply={(id, txt) => onReplyVibePost?.(id, txt)}
                  onShare={(p) => onShareVibePost?.(p)}
                  onOpenChannel={onOpenChannel}
                  onDelete={onDeleteVibePost}
                />
              ))}
            </div>
          </section>
        )}

        {filteredVideos.length === 0 && filteredVibes.length === 0 && filteredVibePosts.length === 0 ? (
          <div className="rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">No videos match this filter</p>
            <p className="text-xs text-slate-400 mb-3">Switch back to All languages or clear your search.</p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onSelectLanguage('All');
                onClearSearch();
              }}
              className="px-4 py-2 rounded-full pv-gradient-bg text-xs font-bold text-white"
            >
              Show All Content
            </button>
          </div>
        ) : (
          chunks.map((chunk, chunkIdx) => {
            const shelfStart = chunkIdx * 4;
            const shelfVibes =
              shelfStart < filteredVibes.length
                ? filteredVibes.slice(shelfStart, shelfStart + 4)
                : [];

            return (
              <React.Fragment key={`chunk-${chunkIdx}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {chunk.map((vid) => (
                    <LongVideoCard
                      key={vid.id}
                      video={vid}
                      isPreviewActive={centeredVideoId === vid.id}
                      dataSaver={settings.dataSaver}
                      isLiked={reactions.likedIds.includes(vid.id)}
                      isSaved={playlists.some((pl) => pl.videoIds.includes(vid.id))}
                      onEnterCenter={setCenteredVideoId}
                      onClick={() => onOpenVideo(vid)}
                      onOpenChannel={() => onOpenChannel(vid.channelId, vid.channelHandle)}
                      onLike={() => {
                        if (!onRequireSignIn('like this video')) return;
                        onToggleLike(vid.id);
                      }}
                      onComment={() => onOpenVideo(vid, undefined, true)}
                      onSave={() => {
                        if (!onRequireSignIn('save videos to playlists')) return;
                        onOpenPlaylistPicker(vid.id);
                      }}
                      onMore={() => setMoreVideo(vid)}
                      progressSec={progressMap.get(vid.id)}
                    />
                  ))}
                </div>

                {/* Recurring 2x2 Vibes 🔥 Short-Video Shelf */}
                {shelfVibes.length > 0 && (
                  <section className="rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-3.5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-xl pv-fire-grad flex items-center justify-center text-white shadow-md shadow-orange-500/30">
                          <Zap className="w-4 h-4 fill-white" />
                        </span>
                        <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                          {labels.vibesShelf}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenVibe(shelfVibes[0].id)}
                        className="text-xs font-bold text-[#00D2FF] hover:underline"
                      >
                        Watch All
                      </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      {shelfVibes.map((vibe) => (
                        <button
                          key={`${chunkIdx}-${vibe.id}`}
                          type="button"
                          onClick={() => onOpenVibe(vibe.id)}
                          className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021] text-left group active:scale-[0.98] transition-transform"
                        >
                          <SmartImage
                            src={vibe.thumbnailUrl}
                            alt={vibe.title}
                            fallbackTitle={vibe.title}
                            className="w-full h-full object-cover"
                          />
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 40%, transparent 100%)',
                            }}
                          />
                          <div className="absolute bottom-2 left-2 right-2">
                            <p className="text-xs font-bold text-white line-clamp-2 drop-shadow-sm">{vibe.title}</p>
                            <p className="text-[10px] text-cyan-300 mt-0.5 truncate">@{vibe.channelHandle}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </React.Fragment>
            );
          })
        )}

        {filteredVideos.length === 0 && filteredVibes.length > 0 && (
          <section className="rounded-2xl bg-[#151932] dark:bg-[#151932] bg-white pv-card-border p-3.5">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white mb-3">{labels.vibesShelf}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {filteredVibes.map((vibe) => (
                <button
                  key={vibe.id}
                  type="button"
                  onClick={() => onOpenVibe(vibe.id)}
                  className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021] text-left"
                >
                  <SmartImage src={vibe.thumbnailUrl} alt={vibe.title} className="w-full h-full object-cover" />
                  <div
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 60%)' }}
                  />
                  <div className="absolute bottom-2 left-2 right-2">
                    <p className="text-xs font-bold text-white line-clamp-2">{vibe.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Compact "More (•••)" Bottom Sheet */}
      {moreVideo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm" onClick={() => setMoreVideo(null)}>
          <div
            className="w-full max-w-lg rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 p-5 text-white space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <p className="text-sm font-bold line-clamp-1 pr-4">{moreVideo.title}</p>
              <button type="button" onClick={() => setMoreVideo(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = moreVideo;
                setMoreVideo(null);
                onOpenShare(target);
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#0D1021] hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <Share2 className="w-4 h-4 text-[#00D2FF]" />
              <span>Share 📲</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const vId = moreVideo.id;
                setMoreVideo(null);
                if (!onRequireSignIn('save to a playlist')) return;
                onOpenPlaylistPicker(vId);
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#0D1021] hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <FolderPlus className="w-4 h-4 text-purple-400" />
              <span>Save to Playlist 📁</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleDownload(moreVideo.id);
                setMoreVideo(null);
                showToast('Updated Offline Downloads ⬇️');
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#0D1021] hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>{reactions.downloadedIds.includes(moreVideo.id) ? 'Remove Download ⬇️' : 'Download ⬇️'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onHideVideo(moreVideo.id);
                setMoreVideo(null);
                showToast('Video hidden from Home feed 🚫');
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#0D1021] hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <EyeOff className="w-4 h-4 text-amber-400" />
              <span>Not Interested 🚫</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const vId = moreVideo.id;
                setMoreVideo(null);
                if (!onRequireSignIn('report content')) return;
                onReportVideo(vId);
                showToast('Reported to PlayVibe Safety Team 🚩');
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#0D1021] hover:bg-rose-500/15 flex items-center gap-3 text-sm font-semibold text-rose-400"
            >
              <Flag className="w-4 h-4" />
              <span>Report 🚩</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
