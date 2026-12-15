import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  BarChart2,
  Check,
  ExternalLink,
  Flame,
  Link2,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { VibePostItem } from '../types';
import { formatCompactCount } from '../utils/db';
import { SmartImage } from './SmartImage';

interface VibePostCardProps {
  post: VibePostItem;
  isVibed: boolean;
  isCheered: boolean;
  votedOptionId?: string | null;
  canDelete?: boolean;
  onToggleVibe: (postId: string) => void;
  onToggleCheer: (postId: string) => void;
  onVotePoll?: (postId: string, optionId: string) => void;
  onReply: (postId: string, text: string) => void;
  onShare: (post: VibePostItem) => void;
  onOpenChannel?: (channelId: string, channelHandle: string) => void;
  onDelete?: (postId: string) => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const VibePostCard: React.FC<VibePostCardProps> = ({
  post,
  isVibed,
  isCheered,
  votedOptionId: votedOptionIdProp,
  canDelete = false,
  onToggleVibe,
  onToggleCheer,
  onVotePoll,
  onReply,
  onShare,
  onOpenChannel,
  onDelete,
}) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [localVotedOptionId, setLocalVotedOptionId] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem('pv_vibe_poll_votes');
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      const map =
        typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, string>)
          : {};
      return map[post.id] || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const syncVote = () => {
      try {
        const raw = localStorage.getItem('pv_vibe_poll_votes');
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        const map =
          typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
            ? (parsed as Record<string, string>)
            : {};
        setLocalVotedOptionId(map[post.id] || null);
      } catch {
        // ignore
      }
    };
    window.addEventListener('pv-poll-vote-updated', syncVote);
    return () => window.removeEventListener('pv-poll-vote-updated', syncVote);
  }, [post.id]);

  const votedOptionId = votedOptionIdProp || localVotedOptionId;

  const handleVotePoll = (optionId: string) => {
    setLocalVotedOptionId(optionId);
    try {
      const raw = localStorage.getItem('pv_vibe_poll_votes');
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      const map =
        typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, string>)
          : {};
      map[post.id] = optionId;
      localStorage.setItem('pv_vibe_poll_votes', JSON.stringify(map));
      window.dispatchEvent(new Event('pv-poll-vote-updated'));
    } catch {
      // ignore
    }
    onVotePoll?.(post.id, optionId);
  };

  const handleSubmitReply = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    onReply(post.id, clean);
    setReplyText('');
  };

  return (
    <article className="rounded-2xl bg-[#FFFFFF] dark:bg-[#090D16] border border-[#00E5FF]/55 shadow-[0_0_20px_rgba(0,229,255,0.12)] overflow-hidden text-[#0F172A] dark:text-white">
      {/* Midnight-Navy + Electric-Cyan Accent Top Strip */}
      <div className="px-4 py-3 bg-[#090D16] border-b border-[#00E5FF]/25 flex items-center justify-between gap-2.5 text-white">
        <button
          type="button"
          onClick={() => onOpenChannel?.(post.channelId, post.channelHandle)}
          className="flex items-center gap-2.5 min-w-0 text-left group"
        >
          <SmartImage
            src={post.channelAvatar}
            alt={post.channelName}
            className="w-9 h-9 rounded-full object-cover ring-2 ring-[#00E5FF] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-white group-hover:text-[#00E5FF] flex items-center gap-1 truncate">
              <span className="truncate">{post.channelName}</span>
              {post.channelVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />}
            </p>
            <p className="text-[11px] text-slate-300 truncate">
              @{post.channelHandle} · {post.createdAt}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#00E5FF]/15 border border-[#00E5FF]/60 text-[10px] font-extrabold text-[#00E5FF] inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Vibe Post ✨</span>
          </span>
          {canDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(post.id)}
              className="w-7 h-7 rounded-full hover:bg-rose-500/20 text-rose-400 flex items-center justify-center"
              aria-label="Delete Vibe Post"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body: Rich Text + Photo + Clickable PlayVibe Link Card */}
      <div className="p-4 space-y-3">
        {post.text && (
          <p className="text-sm leading-relaxed text-[#0F172A] dark:text-slate-100 whitespace-pre-wrap break-words">
            {post.text}
          </p>
        )}

        {post.imageUrl && (
          <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#00E5FF]/25 bg-slate-100 dark:bg-black/40">
            <img
              src={post.imageUrl}
              alt={post.text || 'Vibe Post photo'}
              className="w-full max-h-[380px] object-cover"
            />
          </div>
        )}

        {post.linkUrl && (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl bg-[#090D16] border border-[#00E5FF]/60 hover:border-[#00E5FF] p-3.5 text-white transition-colors group"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/40 flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4 text-[#00E5FF]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
                    PlayVibe Link Card 🔗
                  </p>
                  <p className="text-xs font-extrabold text-white group-hover:text-[#00E5FF] truncate mt-0.5">
                    {post.linkTitle || getHostname(post.linkUrl)}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">{getHostname(post.linkUrl)}</p>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-[#00E5FF] shrink-0" />
            </div>
          </a>
        )}

        {Array.isArray(post.pollOptions) && post.pollOptions.length > 0 && (() => {
          const pollList = post.pollOptions!;
          const hasParentSync = Boolean(onVotePoll);
          const totalVotes = pollList.reduce(
            (sum, opt) =>
              sum +
              (Number(opt.votes) || 0) +
              (!hasParentSync && votedOptionId === opt.id ? 1 : 0),
            0
          );
          return (
            <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#151932] border border-[#E2E8F0] dark:border-[#00E5FF]/30 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold text-[#0284C7] dark:text-[#00E5FF] flex items-center gap-1.5">
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>PlayVibe Poll 📊</span>
                </p>
                <span className="text-[10.5px] font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                  {totalVotes.toLocaleString()} votes
                </span>
              </div>
              {pollList.map((opt) => {
                const count =
                  (Number(opt.votes) || 0) +
                  (!hasParentSync && votedOptionId === opt.id ? 1 : 0);
                const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                const isSelected = votedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleVotePoll(opt.id)}
                    className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-[#00E5FF] bg-[#090D16] text-[#00E5FF]'
                        : 'border-[#E2E8F0] dark:border-white/15 bg-[#FFFFFF] dark:bg-white/5 text-[#0F172A] dark:text-white hover:border-[#00E5FF]'
                    }`}
                  >
                    {votedOptionId && (
                      <span
                        className="absolute inset-y-0 left-0 bg-[#00E5FF]/15 pointer-events-none transition-[width] duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <span className="relative flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate">
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />}
                        <span className="truncate">{opt.text}</span>
                      </span>
                      {votedOptionId && <span className="font-mono-tabular shrink-0">{pct}%</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* Original PlayVibe Engagement Pills: Vibe 🔥, Cheer ⚡, Reply 💬, Share 📲 */}
        <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleVibe(post.id)}
            className={`h-8 px-3 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border transition-colors ${
              isVibed
                ? 'bg-[#090D16] border-[#00E5FF] text-[#00E5FF]'
                : 'bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-slate-200 hover:border-[#00E5FF]'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${isVibed ? 'text-orange-400 fill-orange-400' : 'text-orange-500'}`} />
            <span>Vibe 🔥</span>
            <span className="font-mono-tabular text-[11px]">{formatCompactCount(post.vibesCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleCheer(post.id)}
            className={`h-8 px-3 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border transition-colors ${
              isCheered
                ? 'bg-[#00E5FF] border-[#0284C7] text-[#090D16]'
                : 'bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-slate-200 hover:border-[#00E5FF]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Cheer ⚡</span>
            <span className="font-mono-tabular text-[11px]">{formatCompactCount(post.cheersCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => setReplyOpen((v) => !v)}
            className="h-8 px-3 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-slate-200 hover:border-[#00E5FF] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00E5FF]" />
            <span>Reply 💬</span>
            <span className="font-mono-tabular text-[11px]">{(Array.isArray(post.replies) ? post.replies : []).length}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(post)}
            className="ml-auto h-8 px-3 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border bg-[#F8FAFC] dark:bg-white/5 border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-slate-200 hover:border-[#00E5FF] transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#00E5FF]" />
            <span>Share 📲</span>
          </button>
        </div>

        {/* Inline Reply Box & Replies */}
        {replyOpen && (
          <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-white/10 space-y-2.5">
            <form onSubmit={handleSubmitReply} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply to this Vibe Post..."
                className="flex-1 h-9 rounded-full bg-[#F8FAFC] dark:bg-[#151932] border border-[#E2E8F0] dark:border-[#00E5FF]/30 px-3.5 text-xs text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00E5FF]"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-[#090D16] border border-[#00E5FF] text-[#00E5FF] flex items-center justify-center shrink-0"
                aria-label="Send reply"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {Array.isArray(post.replies) && post.replies.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {post.replies.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] dark:bg-[#151932] border border-[#E2E8F0] dark:border-white/10 p-2.5"
                  >
                    <SmartImage
                      src={rep.authorAvatar}
                      alt={rep.authorName}
                      className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-[#0F172A] dark:text-white">
                        {rep.authorName}{' '}
                        <span className="font-normal text-slate-400">· {rep.createdAt}</span>
                      </p>
                      <p className="text-xs text-[#334155] dark:text-slate-200 break-words mt-0.5">{rep.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
