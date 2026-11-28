import React, { useMemo, useRef, useState } from 'react';
import {
  Heart,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  Send,
  ThumbsUp,
  X,
  Zap,
} from 'lucide-react';
import { CommentItem, UserSession, VideoItem } from '../types';
import { SmartImage } from './SmartImage';

interface CommentsDrawerProps {
  open: boolean;
  video: VideoItem | null;
  comments: CommentItem[];
  user: UserSession | null;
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

  const isVideoCreator = useMemo(() => {
    if (!user || !video) return false;
    return Boolean(
      user.id === video.channelId ||
        user.handle.toLowerCase() === video.channelHandle.toLowerCase() ||
        (video.ownerEmail && user.email.toLowerCase() === video.ownerEmail.toLowerCase())
    );
  }, [user, video]);

  const sortedComments = useMemo(() => {
    return [...comments].sort((a, b) => {
      const priorityA = a.pinned ? 1 : 0;
      const priorityB = b.pinned ? 1 : 0;
      if (priorityB !== priorityA) return priorityB - priorityA;
      if (sortBy === 'top') {
        return (b.likes + (b.creatorHeart ? 50 : 0)) - (a.likes + (a.creatorHeart ? 50 : 0));
      }
      return 0;
    });
  }, [comments, sortBy]);

  if (!open || !video) return null;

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
        const spoken = Array.from(event.results)
          .map((r) => r[0].transcript)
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
      onClick={() => {
        stopDictation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-2xl h-[80vh] rounded-t-3xl bg-[#151932] border-t border-cyan-500/35 text-white flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="pt-2.5 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-extrabold">
              Comments{' '}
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
                Top
              </button>
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  sortBy === 'newest' ? 'bg-[#00D2FF] text-[#0D1021]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Newest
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {sortedComments.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">No comments yet</p>
              <p className="text-xs text-slate-400">
                Type or tap the mic 🎤 below to start the conversation!
              </p>
            </div>
          ) : (
            sortedComments.map((c) => (
              <div
                key={c.id}
                className="space-y-2"
              >
                <div className="flex items-start gap-3">
                  <SmartImage
                    src={c.authorAvatar}
                    alt={c.authorName}
                    className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-white/15"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-bold text-white">{c.authorName}</span>
                      <span className="text-slate-400">@{c.authorHandle}</span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-500">{c.createdAt}</span>
                      {c.pinned && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00D2FF]">
                          <Pin className="w-3 h-3" />
                          <span>Pinned by @{video.channelHandle}</span>
                        </span>
                      )}
                      {c.isTopFan && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-pink-400">
                          <Zap className="w-3 h-3" />
                          <span>Top Fan</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-100 mt-1 leading-relaxed break-words">{c.text}</p>

                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (!onRequireSignIn('like comments')) return;
                          onLikeComment(video.id, c.id);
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
                        Reply {c.replies.length > 0 ? `(${c.replies.length})` : ''}
                      </button>

                      {/* Creator Heart indicator (interactive for Creator, visible badge if hearted) */}
                      {isVideoCreator ? (
                        <button
                          type="button"
                          onClick={() => onToggleHeartComment(video.id, c.id)}
                          className={`min-h-[32px] flex items-center gap-1 transition-colors ${
                            c.creatorHeart ? 'text-rose-400 font-bold' : 'hover:text-rose-300'
                          }`}
                          title="Creator Heart ❤️"
                        >
                          <Heart className={`w-3.5 h-3.5 ${c.creatorHeart ? 'fill-rose-500 text-rose-500' : ''}`} />
                          <span className="text-[11px]">{c.creatorHeart ? 'Hearted' : 'Heart'}</span>
                        </button>
                      ) : (
                        c.creatorHeart && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400"
                            title={`Liked by @${video.channelHandle}`}
                          >
                            <SmartImage
                              src={video.channelAvatar}
                              alt={video.channelName}
                              className="w-4 h-4 rounded-full object-cover"
                            />
                            <Heart className="w-3 h-3 fill-rose-500 text-rose-500 -ml-2 mt-1" />
                          </span>
                        )
                      )}

                      {isVideoCreator && (
                        <button
                          type="button"
                          onClick={() => onTogglePinComment(video.id, c.id)}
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
                          onReplyComment(video.id, c.id, replyText.trim());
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
                          Send
                        </button>
                      </form>
                    )}

                    {/* Nested Replies */}
                    {c.replies.length > 0 && (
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
            ))
          )}
        </div>

        {/* Sticky Comment Input Bar with Voice Dictation 🎤 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!onRequireSignIn('post a comment')) return;
            if (!commentText.trim()) return;
            onAddComment(video.id, commentText.trim());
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
            placeholder={user ? 'Add a comment or tap 🎤...' : 'Sign in to comment...'}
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
