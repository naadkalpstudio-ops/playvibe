import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  Send,
  Star,
  ThumbsUp,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import { CommentItem, UserSession, VideoItem } from '../types';
import { SmartImage } from './SmartImage';

interface CommentsDrawerProps {
  open: boolean;
  video: VideoItem | null;
  comments: CommentItem[];
  user: UserSession | null;
  isViewerTopViber?: boolean;
  tr?: TranslationMap;
  onRequireSignIn: (reason: string) => boolean;
  onAddComment: (videoId: string, text: string) => void;
  onLikeComment: (videoId: string, commentId: string) => void;
  onReplyComment: (videoId: string, commentId: string, text: string) => void;
  onToggleHeartComment: (videoId: string, commentId: string) => void;
  onTogglePinComment: (videoId: string, commentId: string) => void;
  onClose: () => void;
}

interface SpeechRecognitionAlt {
  transcript: string;
}
interface SpeechRecognitionRes {
  isFinal: boolean;
  0: SpeechRecognitionAlt;
}
interface SpeechRecognitionEvt {
  results: ArrayLike<SpeechRecognitionRes>;
}
interface SpeechRecognitionCtrl {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvt) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const CommentsDrawer: React.FC<CommentsDrawerProps> = ({
  open,
  video,
  comments,
  user,
  isViewerTopViber = false,
  tr = DEFAULT_TR,
  onRequireSignIn,
  onAddComment,
  onLikeComment,
  onReplyComment,
  onToggleHeartComment,
  onTogglePinComment,
  onClose,
}) => {
  const [sortBy, setSortBy] = useState<'top' | 'newest'>('top');
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [listeningTarget, setListeningTarget] = useState<'main' | 'reply' | null>(null);
  const [micNote, setMicNote] = useState('');
  const recognitionRef = useRef<SpeechRecognitionCtrl | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const sheetTouchStartYRef = useRef<number | null>(null);
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const [cachedVideo, setCachedVideo] = useState<VideoItem | null>(video);
  const [sheetEntered, setSheetEntered] = useState(false);

  const activeVideo = open && video ? video : cachedVideo;
  const isSheetOpen = Boolean(open && video);

  useEffect(() => {
    if (open && video) {
      setCachedVideo(video);
      setSheetDragY(0);
      setIsDraggingSheet(false);
      const raf = window.requestAnimationFrame(() => setSheetEntered(true));
      return () => window.cancelAnimationFrame(raf);
    }
    setSheetEntered(false);
    const t = window.setTimeout(() => {
      setCachedVideo(null);
      setSheetDragY(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [open, video]);

  const isVideoCreator = useMemo(() => {
    if (!user || !activeVideo) return false;
    return Boolean(
      user.id === activeVideo.channelId ||
        (user.handle || '').toLowerCase() === (activeVideo.channelHandle || '').toLowerCase() ||
        (activeVideo.ownerEmail && user.email && user.email.toLowerCase() === activeVideo.ownerEmail.toLowerCase())
    );
  }, [user, activeVideo]);

  const sortedComments = useMemo(() => {
    const getRecencyScore = (c: CommentItem, idx: number): number => {
      if (typeof c.createdAtMs === 'number') return c.createdAtMs;
      const match = /^c-(\d+)/.exec(c.id || '') || /^boost-(\d+)/.exec(c.id || '');
      if (match) return Number(match[1]);
      if ((c.createdAt || '').toLowerCase().includes('just now')) return Date.now();
      return 1_000_000 - idx;
    };

    const indexed = (Array.isArray(comments) ? comments : []).map((c, idx) => ({ c, idx }));
    indexed.sort((a, b) => {
      // Pinned & Boosted comments always stay at the top
      const pinDiff = (b.c.pinned ? 1 : 0) - (a.c.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      const boostDiff = (b.c.isSuperVibe || b.c.cheerAmount ? 1 : 0) - (a.c.isSuperVibe || a.c.cheerAmount ? 1 : 0);
      if (boostDiff !== 0) return boostDiff;
      if (sortBy === 'newest') {
        return getRecencyScore(b.c, b.idx) - getRecencyScore(a.c, a.idx);
      }
      return (b.c.likes + (b.c.creatorHeart ? 50 : 0)) - (a.c.likes + (a.c.creatorHeart ? 50 : 0));
    });
    return indexed.map((entry) => entry.c);
  }, [comments, sortBy]);

  if (!activeVideo) return null;

  const stopDictation = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListeningTarget(null);
  };

  const startVoiceDictation = (target: 'main' | 'reply') => {
    if (listeningTarget === target) {
      stopDictation();
      return;
    }
    setMicNote('');
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionCtrl;
      webkitSpeechRecognition?: new () => SpeechRecognitionCtrl;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicNote('Voice dictation is unavailable in this browser — type your comment directly.');
      window.setTimeout(() => setMicNote(''), 3000);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      setListeningTarget(target);

      const baseValue = target === 'main' ? commentText.trim() : replyText.trim();

      recognition.onresult = (event) => {
        const spoken = Array.from(event.results || [])
          .map((r) => r?.[0]?.transcript || '')
          .join(' ')
          .trim();
        const combined = baseValue ? `${baseValue} ${spoken}` : spoken;
        if (target === 'main') setCommentText(combined);
        else setReplyText(combined);
        if (event.results[0]?.isFinal) {
          setListeningTarget(null);
        }
      };
      recognition.onerror = () => {
        setListeningTarget(null);
        setMicNote('Microphone access blocked or unavailable — type your comment instead.');
        window.setTimeout(() => setMicNote(''), 3000);
      };
      recognition.onend = () => {
        setListeningTarget(null);
      };
      recognition.start();
    } catch {
      setListeningTarget(null);
      setMicNote('Could not start voice dictation.');
      window.setTimeout(() => setMicNote(''), 3000);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-300 ${
        isSheetOpen && sheetEntered
          ? 'bg-black/75 backdrop-blur-sm opacity-100 pointer-events-auto'
          : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
      onClick={() => {
        stopDictation();
        onClose();
      }}
    >
      <div
        style={{
          transform:
            isSheetOpen && sheetEntered
              ? `translateY(${sheetDragY}px)`
              : 'translateY(100%)',
          transition: isDraggingSheet
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="w-full max-w-2xl h-[80vh] rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 text-white flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          const target = e.target as HTMLElement;
          const inList = listScrollRef.current?.contains(target);
          if (inList && (listScrollRef.current?.scrollTop || 0) > 2) {
            sheetTouchStartYRef.current = null;
            return;
          }
          sheetTouchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (sheetTouchStartYRef.current === null) return;
          const dy = (e.touches[0]?.clientY ?? 0) - sheetTouchStartYRef.current;
          if (dy > 6) {
            setIsDraggingSheet(true);
            setSheetDragY(Math.max(0, dy));
          }
        }}
        onTouchEnd={() => {
          if (sheetTouchStartYRef.current === null) return;
          sheetTouchStartYRef.current = null;
          setIsDraggingSheet(false);
          if (sheetDragY > 90) {
            stopDictation();
            setSheetDragY(0);
            onClose();
          } else {
            setSheetDragY(0);
          }
        }}
      >
        {/* Drag Handle */}
        <div className="pt-2.5 flex justify-center touch-none">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-extrabold">
              {tr.comments}{' '}
              <span className="text-slate-400 font-mono-tabular text-sm">({comments.length})</span>
            </h3>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0D1021] border border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => setSortBy('top')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  sortBy === 'top' ? 'bg-[#00D2FF] text-[#0D1021]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tr.topComments}
              </button>
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  sortBy === 'newest' ? 'bg-[#00D2FF] text-[#0D1021]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tr.newestComments}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopDictation();
              onClose();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
            aria-label="Close comments"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {micNote && (
          <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
            {micNote}
          </div>
        )}

        {listeningTarget && (
          <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-cyan-500/15 border border-[#00D2FF]/50 text-xs text-cyan-200 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Mic className="w-3.5 h-3.5 text-[#00D2FF] animate-pulse" />
              <span>Listening for your comment... Speak now</span>
            </span>
            <button
              type="button"
              onClick={stopDictation}
              className="text-[11px] font-bold text-rose-300 hover:underline"
            >
              Stop
            </button>
          </div>
        )}

        {/* Comment List */}
        <div ref={listScrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
          {sortedComments.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">{tr.beFirstComment}</p>
              <p className="text-xs text-slate-400">
                {tr.tapToComment} 🎤
              </p>
            </div>
          ) : (
            sortedComments.map((c) => {
              const isBoostComment = Boolean(c.isSuperVibe || c.cheerAmount);
              const boostAmt = c.cheerAmount || 49;
              const boostContainerClass = !isBoostComment
                ? 'space-y-2'
                : boostAmt >= 199 || c.boostTierId === 'legend'
                ? 'space-y-2 rounded-2xl p-3 bg-gradient-to-br from-cyan-500/15 via-purple-500/20 to-amber-500/20 border border-amber-400/50 shadow-lg shadow-purple-500/15'
                : boostAmt >= 99 || c.boostTierId === 'mega'
                ? 'space-y-2 rounded-2xl p-3 bg-gradient-to-br from-rose-500/15 via-pink-500/15 to-amber-400/15 border border-rose-400/45 shadow-md shadow-rose-500/10'
                : boostAmt >= 49 || c.boostTierId === 'super'
                ? 'space-y-2 rounded-2xl p-3 bg-gradient-to-br from-violet-600/20 to-indigo-500/15 border border-violet-400/45 shadow-md shadow-violet-500/10'
                : 'space-y-2 rounded-2xl p-3 bg-gradient-to-br from-cyan-500/15 to-sky-500/15 border border-cyan-400/45 shadow-md shadow-cyan-500/10';
              const boostBadgeClass =
                boostAmt >= 199 || c.boostTierId === 'legend'
                  ? 'pv-prism-card text-white'
                  : boostAmt >= 99 || c.boostTierId === 'mega'
                  ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 text-white'
                  : boostAmt >= 49 || c.boostTierId === 'super'
                  ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white'
                  : 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white';

              return (
              <div
                key={c.id}
                className={boostContainerClass}
              >
                <div className="flex items-start gap-3">
                  <SmartImage
                    src={c.authorAvatar}
                    alt={c.authorName}
                    className={`w-8 h-8 rounded-full object-cover shrink-0 ${
                      isBoostComment ? 'ring-2 ring-amber-300/80' : 'ring-1 ring-white/15'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-bold text-white">{c.authorName}</span>
                      <span className="text-slate-400">@{c.authorHandle}</span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-500">{c.createdAt}</span>
                      {isBoostComment && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shadow-sm ${boostBadgeClass}`}
                        >
                          <Zap className="w-3 h-3 fill-white" />
                          <span>Boosted ₹{boostAmt} ⚡</span>
                        </span>
                      )}
                      {c.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/40 text-[10.5px] font-extrabold text-[#00D2FF]">
                          <span>📌 Pinned by @{activeVideo.channelHandle}</span>
                        </span>
                      )}
                      {(c.isTopFan ||
                        (isViewerTopViber &&
                          user &&
                          (c.authorHandle || '').toLowerCase() === (user.handle || '').toLowerCase())) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-[10px] font-extrabold text-amber-300">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>Top Viber</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-100 mt-1 leading-relaxed break-words">{c.text}</p>

                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (!onRequireSignIn('like comments')) return;
                          onLikeComment(activeVideo.id, c.id);
                        }}
                        className={`min-h-[32px] flex items-center gap-1.5 transition-colors ${
                          c.likedByMe ? 'text-[#00D2FF] font-bold' : 'hover:text-white'
                        }`}
                      >
                        <ThumbsUp className={`w-3.5 h-3.5 ${c.likedByMe ? 'fill-[#00D2FF]/30' : ''}`} />
                        <span className="font-mono-tabular">{c.likes}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!onRequireSignIn('reply to comments')) return;
                          setReplyingTo(replyingTo === c.id ? null : c.id);
                          setReplyText('');
                        }}
                        className="min-h-[32px] font-semibold hover:text-white"
                      >
                        {tr.reply} {Array.isArray(c.replies) && c.replies.length > 0 ? `(${c.replies.length})` : ''}
                      </button>

                      {/* Creator Heart indicator (interactive for Creator, visible Creator Heart badge if hearted) */}
                      {isVideoCreator ? (
                        <button
                          type="button"
                          onClick={() => onToggleHeartComment(activeVideo.id, c.id)}
                          className={`min-h-[32px] inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full transition-colors ${
                            c.creatorHeart
                              ? 'bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold'
                              : 'hover:text-rose-300'
                          }`}
                          title="Creator Heart ❤️"
                        >
                          <Heart className={`w-3.5 h-3.5 ${c.creatorHeart ? 'fill-rose-500 text-rose-500' : ''}`} />
                          <span className="text-[11px]">{c.creatorHeart ? 'Creator Heart ❤️' : 'Heart'}</span>
                        </button>
                      ) : (
                        c.creatorHeart && (
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-[10.5px] font-bold text-rose-300"
                            title={`Creator Heart from @${activeVideo.channelHandle}`}
                          >
                            <SmartImage
                              src={activeVideo.channelAvatar}
                              alt={activeVideo.channelName}
                              className="w-4 h-4 rounded-full object-cover"
                            />
                            <Heart className="w-3 h-3 fill-rose-500 text-rose-500 -ml-2.5 mt-1" />
                            <span>Creator ❤️</span>
                          </span>
                        )
                      )}

                      {isVideoCreator && (
                        <button
                          type="button"
                          onClick={() => onTogglePinComment(activeVideo.id, c.id)}
                          className={`min-h-[32px] flex items-center gap-1 transition-colors ${
                            c.pinned ? 'text-[#00D2FF] font-bold' : 'hover:text-cyan-300'
                          }`}
                          title="Pin comment 📌"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span className="text-[11px]">{c.pinned ? 'Pinned' : 'Pin'}</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Reply Box with Voice Dictation */}
                    {replyingTo === c.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!replyText.trim()) return;
                          onReplyComment(activeVideo.id, c.id, replyText.trim());
                          setReplyText('');
                          setReplyingTo(null);
                        }}
                        className="mt-2.5 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={`Reply to @${c.authorHandle}...`}
                          autoFocus
                          className="flex-1 h-9 rounded-full bg-[#0D1021] border border-cyan-500/30 px-3.5 text-xs text-white focus:outline-none focus:border-[#00D2FF]"
                        />
                        <button
                          type="button"
                          onClick={() => startVoiceDictation('reply')}
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            listeningTarget === 'reply'
                              ? 'bg-rose-500 text-white animate-pulse'
                              : 'bg-[#0D1021] border border-white/15 text-[#00D2FF] hover:bg-white/10'
                          }`}
                          aria-label="Dictate reply"
                        >
                          {listeningTarget === 'reply' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 h-9 rounded-full pv-gradient-bg text-xs font-bold text-white shrink-0"
                        >
                          {tr.send}
                        </button>
                      </form>
                    )}

                    {/* Nested Replies */}
                    {Array.isArray(c.replies) && c.replies.length > 0 && (
                      <div className="mt-2.5 pl-3 border-l border-white/15 space-y-2.5">
                        {c.replies.map((r) => (
                          <div key={r.id} className="flex items-start gap-2">
                            <SmartImage
                              src={r.authorAvatar}
                              alt={r.authorName}
                              className="w-6 h-6 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white">
                                {r.authorName}{' '}
                                <span className="font-normal text-slate-400">@{r.authorHandle} · {r.createdAt}</span>
                              </p>
                              <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">{r.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Sticky Comment Input Bar with Voice Dictation 🎤 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!onRequireSignIn('post a comment')) return;
            if (!commentText.trim()) return;
            onAddComment(activeVideo.id, commentText.trim());
            setCommentText('');
          }}
          className="p-3 border-t border-white/10 bg-[#0D1021] flex items-center gap-2"
        >
          {user && (
            <SmartImage
              src={user.avatar}
              alt={user.name}
              className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-[#00D2FF]/50"
            />
          )}
          <input
            ref={inputRef}
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onFocus={() => {
              if (!user) onRequireSignIn('add a comment');
            }}
            placeholder={user ? `${tr.tapToComment} 🎤...` : `${tr.signIn} · ${tr.tapToComment}`}
            className="flex-1 h-11 rounded-full bg-[#151932] border border-cyan-500/30 px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D2FF]"
          />
          <button
            type="button"
            onClick={() => {
              if (!onRequireSignIn('use voice dictation for comments')) return;
              startVoiceDictation('main');
            }}
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              listeningTarget === 'main'
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-[#151932] border border-cyan-500/30 text-[#00D2FF] hover:bg-cyan-500/15'
            }`}
            title="Voice Dictation 🎤"
            aria-label="Voice dictate comment"
          >
            {listeningTarget === 'main' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="submit"
            className="w-11 h-11 rounded-full pv-gradient-bg text-white flex items-center justify-center shrink-0 shadow-md"
            aria-label="Send comment"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
