import React from 'react';
import { BadgeCheck, BarChart2, MapPin, Plus, Radio, Zap } from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import { AlertLevel, CreatorChannel, ReactionsState, VibePostItem, VideoItem } from '../types';
import { formatCompactCount, formatRelativeTime, safeArray } from '../utils/db';
import { DurationPill } from './DurationPill';
import { SmartImage } from './SmartImage';
import { VibeButtonWithSheet } from './VibeButtonWithSheet';
import { VibePostCard } from './VibePostCard';

interface VibingTabProps {
  creators: CreatorChannel[];
  allVideos: VideoItem[];
  allVibes: VideoItem[];
  reactions: ReactionsState;
  vibePosts?: VibePostItem[];
  currentUserId?: string;
  currentUserEmail?: string;
  tr?: TranslationMap;
  onRequireSignIn: (reason: string) => boolean;
  onToggleVibe: (channelId: string) => void;
  onChangeAlert: (channelId: string, level: AlertLevel) => void;
  onOpenChannel: (channelId: string, channelHandle: string) => void;
  onOpenVideo: (video: VideoItem) => void;
  onOpenVibe: (vibeId: string) => void;
  onOpenGoLive?: () => void;
  onOpenCreatePost?: () => void;
  onToggleVibePostFire?: (postId: string) => void;
  onToggleVibePostCheer?: (postId: string) => void;
  onVoteVibePostPoll?: (postId: string, optionId: string) => void;
  onReplyVibePost?: (postId: string, text: string) => void;
  onShareVibePost?: (post: VibePostItem) => void;
  onDeleteVibePost?: (postId: string) => void;
}

export const VibingTab: React.FC<VibingTabProps> = ({
  creators,
  allVideos,
  allVibes,
  reactions,
  vibePosts = [],
  currentUserId,
  currentUserEmail,
  tr = DEFAULT_TR,
  onRequireSignIn,
  onToggleVibe,
  onChangeAlert,
  onOpenChannel,
  onOpenVideo,
  onOpenVibe,
  onOpenGoLive,
  onOpenCreatePost,
  onToggleVibePostFire,
  onToggleVibePostCheer,
  onVoteVibePostPoll,
  onReplyVibePost,
  onShareVibePost,
  onDeleteVibePost,
}) => {
  const hiddenIds = safeArray<string>(reactions?.hiddenVideoIds);
  const mutedCreators = safeArray<string>(reactions?.mutedCreators);
  const vibingChannelIds = safeArray<string>(reactions?.vibingChannels);
  const safeVideos = safeArray<VideoItem>(allVideos);
  const safeVibes = safeArray<VideoItem>(allVibes);
  const safePosts = safeArray<VibePostItem>(vibePosts);
  const safeCreators = safeArray<CreatorChannel>(creators);
  const liveAndReplays = safeVideos.filter(
    (v) => v.isLive && !hiddenIds.includes(v.id) && !mutedCreators.includes(v.channelId)
  );
  const followedChannels = safeCreators.filter((c) => vibingChannelIds.includes(c.id));
  const followedVideos = safeVideos.filter(
    (v) =>
      v.type === 'long' &&
      !v.isShort &&
      vibingChannelIds.includes(v.channelId) &&
      !hiddenIds.includes(v.id) &&
      !mutedCreators.includes(v.channelId)
  );
  const followedVibes = safeVibes.filter(
    (v) =>
      v.type === 'short' &&
      v.isShort &&
      vibingChannelIds.includes(v.channelId) &&
      !hiddenIds.includes(v.id) &&
      !mutedCreators.includes(v.channelId)
  );
  const followedPosts = safePosts.filter((p) =>
    vibingChannelIds.includes(p.channelId)
  );
  const displayedCommunityPosts =
    followedPosts.length > 0 ? followedPosts : safePosts;

  return (
    <div className="max-w-5xl mx-auto px-3 pt-4 pb-24 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Radio className="w-5 h-5 text-[#00D2FF]" />
          <span>{tr.vibing}</span>
        </h1>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono-tabular text-slate-400">{followedChannels.length} following</span>
          {onOpenGoLive && (
            <button
              type="button"
              onClick={onOpenGoLive}
              className="h-8 px-3 rounded-full bg-gradient-to-r from-rose-600 to-red-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:opacity-95"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Go Live 🔴</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Creators Strip */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
        {safeCreators.map((ch) => {
          const active = vibingChannelIds.includes(ch.id);
          return (
            <div
              key={ch.id}
              className="w-36 shrink-0 rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-3 text-center space-y-2"
            >
              <button
                type="button"
                onClick={() => onOpenChannel(ch.id, ch.handle)}
                className="block w-full text-center space-y-1.5 group"
              >
                <SmartImage
                  src={ch.avatar}
                  alt={ch.name}
                  className="w-12 h-12 rounded-full object-cover mx-auto ring-2 ring-[#00D2FF]/50"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#00D2FF] truncate flex items-center justify-center gap-1">
                    <span className="truncate">{ch.name}</span>
                    {ch.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono-tabular">
                    {formatCompactCount(ch.followers + (active ? 1 : 0))} Vibers
                  </p>
                </div>
              </button>
              <VibeButtonWithSheet
                channelId={ch.id}
                channelName={ch.name}
                channelHandle={ch.handle}
                channelAvatar={ch.avatar}
                isVibing={active}
                alertLevel={reactions?.alertPrefs?.[ch.id] || 'Top Picks'}
                variant="card"
                tr={tr}
                onRequireSignIn={onRequireSignIn}
                onToggleVibe={onToggleVibe}
                onChangeAlert={onChangeAlert}
              />
            </div>
          );
        })}
      </div>

      {/* Live & Replays 🔴 Section */}
      {liveAndReplays.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>Live &amp; Replays 🔴</span>
            </h2>
            <span className="text-[11px] font-mono-tabular text-slate-400">{liveAndReplays.length} streams</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {liveAndReplays.map((vid) => (
              <button
                key={vid.id}
                type="button"
                onClick={() => onOpenVideo(vid)}
                className="flex gap-3 text-left rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-2.5 hover:border-rose-400/50 transition-colors"
              >
                <div className="relative w-40 aspect-video rounded-xl overflow-hidden shrink-0 bg-black">
                  <SmartImage src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-extrabold text-white">
                    LIVE 🔴
                  </span>
                  <DurationPill
                    durationSec={vid.durationSec}
                    label={vid.durationLabel}
                    isLive={vid.isLive}
                    className="absolute bottom-1 right-1"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">{vid.title}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{vid.channelName}</p>
                  <p className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                    {formatCompactCount(vid.views)} {tr.viewsLabel} · {formatRelativeTime(vid.uploadedAtMs, vid.publishedAt)}
                  </p>
                  {vid.location && (
                    <p className="text-[10px] text-rose-400 font-semibold mt-0.5 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{vid.location}</span>
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {followedChannels.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-8 text-center space-y-2">
          <Zap className="w-8 h-8 text-[#00D2FF] mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Your Vibing Feed Is Empty</h2>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Tap any creator above to explore their Channel Page or tap <strong>Vibe ⚡</strong> to see their latest uploads and Vibes right here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {followedVibes.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2.5">Latest Vibes 🔥</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {followedVibes.map((vb) => (
                  <button
                    key={vb.id}
                    type="button"
                    onClick={() => onOpenVibe(vb.id)}
                    className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#0D1021] text-left"
                  >
                    <SmartImage src={vb.thumbnailUrl} alt={vb.title} className="w-full h-full object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 55%)' }}
                    />
                    <div className="absolute bottom-2 left-2 right-2">
                      <p className="text-xs font-bold text-white line-clamp-2">{vb.title}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2.5">Latest Videos</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {followedVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => onOpenVideo(vid)}
                  className="flex gap-3 text-left rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-2.5"
                >
                  <div className="relative w-40 aspect-video rounded-xl overflow-hidden shrink-0">
                    <SmartImage src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
                    <DurationPill
                      durationSec={vid.durationSec}
                      label={vid.durationLabel}
                      isLive={vid.isLive}
                      className="absolute bottom-1 right-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">{vid.title}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{vid.channelName}</p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                      {formatCompactCount(vid.views)} {tr.viewsLabel} · {formatRelativeTime(vid.uploadedAtMs, vid.publishedAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Creator Community Posts & Interactive Polls 📊 */}
      {(displayedCommunityPosts.length > 0 || onOpenCreatePost) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <BarChart2 className="w-4 h-4 text-[#00D2FF]" />
              <span>
                {followedPosts.length > 0
                  ? 'Subscribed Community Posts & Polls'
                  : 'Creator Community Posts & Polls'}
              </span>
            </h2>
            {onOpenCreatePost && (
              <button
                type="button"
                onClick={onOpenCreatePost}
                className="h-7 px-3 rounded-full bg-[#090D16] border border-[#00D2FF]/60 text-[11px] font-extrabold text-[#00D2FF] flex items-center gap-1 hover:bg-[#111827]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Post / Poll</span>
              </button>
            )}
          </div>

          {displayedCommunityPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {displayedCommunityPosts.map((post) => {
                const isPostOwner = Boolean(
                  (currentUserId && post.channelId === currentUserId) ||
                    (currentUserEmail &&
                      post.ownerEmail &&
                      currentUserEmail.toLowerCase() === post.ownerEmail.toLowerCase())
                );
                return (
                  <VibePostCard
                    key={post.id}
                    post={post}
                    isVibed={safeArray<string>(reactions?.vibedPostIds).includes(post.id)}
                    isCheered={safeArray<string>(reactions?.cheeredPostIds).includes(post.id)}
                    votedOptionId={reactions?.votedPollPosts?.[post.id] || null}
                    canDelete={isPostOwner}
                    onToggleVibe={(pid) => onToggleVibePostFire?.(pid)}
                    onToggleCheer={(pid) => onToggleVibePostCheer?.(pid)}
                    onVotePoll={(pid, oid) => onVoteVibePostPoll?.(pid, oid)}
                    onReply={(pid, txt) => onReplyVibePost?.(pid, txt)}
                    onShare={(p) => onShareVibePost?.(p)}
                    onOpenChannel={onOpenChannel}
                    onDelete={(pid) => onDeleteVibePost?.(pid)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#12131A] pv-card-border p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No community posts or polls yet. Tap <strong>New Post / Poll</strong> to start a poll for your Vibers!
            </div>
          )}
        </section>
      )}
    </div>
  );
};
