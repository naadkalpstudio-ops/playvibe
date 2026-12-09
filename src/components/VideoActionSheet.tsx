import React from 'react';
import {
  Ban,
  BookmarkCheck,
  Clock,
  Download,
  EyeOff,
  Flag,
  FolderPlus,
  ListPlus,
  Pencil,
  Share2,
  X,
} from 'lucide-react';
import { VideoItem } from '../types';
import { triggerNativeShare } from './ShareSheetModal';
import { SmartImage } from './SmartImage';

interface VideoActionSheetProps {
  video: VideoItem | null;
  onClose: () => void;
  isInWatchLater: boolean;
  isDownloaded: boolean;
  canEdit?: boolean;
  onEditVideo?: (video: VideoItem) => void;
  onPlayNextInQueue?: (video: VideoItem) => void;
  onToggleWatchLater?: (video: VideoItem) => void;
  onOpenPlaylistPicker?: (videoId: string) => void;
  onToggleDownload?: (videoId: string) => void;
  onShare?: (video: VideoItem) => void;
  onNotInterested?: (video: VideoItem) => void;
  onDontRecommendChannel?: (video: VideoItem) => void;
  onReportVideo?: (videoId: string) => void;
  onRequireSignIn?: (reason: string) => boolean;
  onToast?: (msg: string) => void;
}

export const VideoActionSheet: React.FC<VideoActionSheetProps> = ({
  video,
  onClose,
  isInWatchLater,
  isDownloaded,
  canEdit = false,
  onEditVideo,
  onPlayNextInQueue,
  onToggleWatchLater,
  onOpenPlaylistPicker,
  onToggleDownload,
  onShare,
  onNotInterested,
  onDontRecommendChannel,
  onReportVideo,
  onRequireSignIn,
  onToast,
}) => {
  if (!video) return null;

  const handleShare = () => {
    const target = video;
    onClose();
    if (onShare) {
      onShare(target);
      return;
    }
    void triggerNativeShare({
      title: target.title,
      text: `Watch "${target.title}" on PlayVibe:`,
      url: `${window.location.origin}/?v=${target.id}`,
      onToast,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl bg-[#FFFFFF] dark:bg-[#151932] border-t border-[#E5E7EB] dark:border-cyan-500/35 p-4 sm:p-5 text-[#0F0F0F] dark:text-white space-y-2 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <SmartImage
              src={video.thumbnailUrl}
              alt={video.title}
              className="w-14 aspect-video rounded-lg object-cover shrink-0 bg-[#0D1021]"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold line-clamp-1">{video.title}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {video.channelName} · @{video.channelHandle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
            aria-label="Close options"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canEdit && onEditVideo && (
          <button
            type="button"
            onClick={() => {
              const target = video;
              onClose();
              onEditVideo(target);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-white/10 hover:border-[#00D2FF] flex items-center gap-3 text-sm font-bold"
          >
            <Pencil className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
            <span>Edit video</span>
          </button>
        )}

        {onPlayNextInQueue && (
          <button
            type="button"
            onClick={() => {
              const target = video;
              onClose();
              onPlayNextInQueue(target);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
          >
            <ListPlus className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
            <span>Play next in queue</span>
          </button>
        )}

        {onToggleWatchLater && (
          <button
            type="button"
            onClick={() => {
              const target = video;
              onClose();
              if (onRequireSignIn && !onRequireSignIn('save to Watch Later')) return;
              onToggleWatchLater(target);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-sm font-semibold"
          >
            <span className="flex items-center gap-3">
              {isInWatchLater ? (
                <BookmarkCheck className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              ) : (
                <Clock className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
              )}
              <span>{isInWatchLater ? 'Remove from Watch Later' : 'Save to Watch Later'}</span>
            </span>
            {isInWatchLater && (
              <span className="text-[11px] font-bold text-[#0284C7] dark:text-[#00D2FF]">Saved ✓</span>
            )}
          </button>
        )}

        {onOpenPlaylistPicker && (
          <button
            type="button"
            onClick={() => {
              const vId = video.id;
              onClose();
              if (onRequireSignIn && !onRequireSignIn('save to a playlist')) return;
              onOpenPlaylistPicker(vId);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
          >
            <FolderPlus className="w-4 h-4 text-purple-500 dark:text-purple-400" />
            <span>Save to playlist</span>
          </button>
        )}

        {onToggleDownload && (
          <button
            type="button"
            onClick={() => {
              const vId = video.id;
              onClose();
              onToggleDownload(vId);
              onToast?.(isDownloaded ? 'Removed from Offline Downloads' : 'Saved to Offline Downloads ⬇️');
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-sm font-semibold"
          >
            <span className="flex items-center gap-3">
              <Download className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>{isDownloaded ? 'Remove downloaded video' : 'Download video'}</span>
            </span>
            {isDownloaded && (
              <span className="text-[11px] font-bold text-emerald-500 dark:text-emerald-400">Offline ✓</span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleShare}
          className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
        >
          <Share2 className="w-4 h-4 text-[#0284C7] dark:text-[#00D2FF]" />
          <span>Share</span>
        </button>

        {onNotInterested && (
          <button
            type="button"
            onClick={() => {
              const target = video;
              onClose();
              onNotInterested(target);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
          >
            <EyeOff className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <span>Not interested</span>
          </button>
        )}

        {onDontRecommendChannel && (
          <button
            type="button"
            onClick={() => {
              const target = video;
              onClose();
              onDontRecommendChannel(target);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0D1021] hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-sm font-semibold text-amber-600 dark:text-amber-300"
          >
            <Ban className="w-4 h-4 shrink-0" />
            <span className="truncate">Don&apos;t recommend channel (@{video.channelHandle})</span>
          </button>
        )}

        {onReportVideo && (
          <button
            type="button"
            onClick={() => {
              const vId = video.id;
              onClose();
              if (onRequireSignIn && !onRequireSignIn('report content')) return;
              onReportVideo(vId);
              onToast?.('Reported to PlayVibe Safety Team 🚩');
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-rose-50 dark:bg-[#0D1021] hover:bg-rose-100 dark:hover:bg-rose-500/15 flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400"
          >
            <Flag className="w-4 h-4" />
            <span>Report</span>
          </button>
        )}
      </div>
    </div>
  );
};
