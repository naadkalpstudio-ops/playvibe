import React, { useEffect, useState } from 'react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import { UserSession, VibePostItem, VideoItem } from '../types';
import { CreatorEditor } from './CreatorEditor';
import { LiveBroadcastModal } from './LiveBroadcastModal';
import { ShortCameraStudio } from './ShortCameraStudio';
import { VibePostModal } from './VibePostModal';

export type CreateStudioMode = 'chooser' | 'video' | 'short' | 'live' | 'post';

interface UploadModalProps {
  open: boolean;
  mode: CreateStudioMode;
  user: UserSession | null;
  allVibes?: VideoItem[];
  prefillAudio?: string;
  duetWith?: string;
  duetVideoUrl?: string;
  tr?: TranslationMap;
  onSelectMode: (m: 'video' | 'short' | 'live' | 'post') => void;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
  onPublishLive?: (video: VideoItem, options?: { stayInSummary?: boolean }) => void;
  onPublishPost?: (post: VibePostItem) => void;
  onAuthSuccess?: (session: UserSession) => void;
  onToast?: (msg: string) => void;
}

const MODE_OPTIONS: { id: 'video' | 'short' | 'live' | 'post'; label: string }[] = [
  { id: 'video', label: 'Video' },
  { id: 'short', label: 'Vibe Short' },
  { id: 'live', label: 'Live 🔴' },
  { id: 'post', label: 'Post' },
];

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  mode,
  user,
  allVibes = [],
  prefillAudio,
  duetWith,
  duetVideoUrl,
  tr = DEFAULT_TR,
  onSelectMode,
  onClose,
  onPublish,
  onPublishLive,
  onPublishPost,
  onAuthSuccess,
  onToast,
}) => {
  const [shortInReview, setShortInReview] = useState(false);
  const [liveLocked, setLiveLocked] = useState(false);

  const activeStudioMode: 'video' | 'short' | 'live' | 'post' =
    mode === 'chooser' ? 'short' : mode;

  useEffect(() => {
    if (!open || activeStudioMode !== 'short') {
      setShortInReview(false);
    }
    if (!open || activeStudioMode !== 'live') {
      setLiveLocked(false);
    }
  }, [open, activeStudioMode]);

  if (!open) return null;

  const isDarkSurface = activeStudioMode === 'short' || activeStudioMode === 'live';
  const showTopSwitcher =
    !(activeStudioMode === 'short' && shortInReview) &&
    !(activeStudioMode === 'live' && liveLocked);

  return (
    <div
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden ${
        activeStudioMode === 'short'
          ? 'bg-black'
          : activeStudioMode === 'live'
          ? 'bg-[#0B0C10]'
          : activeStudioMode === 'post'
          ? 'bg-[#FFFFFF] dark:bg-[#0B0C10]'
          : 'bg-[#FFFFFF] dark:bg-[#0B0C10]'
      }`}
    >
      {showTopSwitcher && (
        <nav
          aria-label="Create Studio Mode Switcher"
          className={`shrink-0 px-3 py-2 flex items-center justify-center gap-1.5 border-b ${
            isDarkSurface
              ? 'bg-[#0B0C10] border-white/10'
              : 'bg-[#FFFFFF] dark:bg-[#0B0C10] border-[#E5E7EB] dark:border-white/10'
          }`}
        >
          {MODE_OPTIONS.map((item) => {
            const active = activeStudioMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMode(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold tracking-wide transition-all ${
                  isDarkSurface
                    ? active
                      ? 'bg-[#00D2FF] text-[#090D16] shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                    : active
                    ? 'bg-[#0F0F0F] dark:bg-[#00D2FF] text-white dark:text-[#090D16] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0F0F0F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}

      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeStudioMode === 'short' && (
          <ShortCameraStudio
            user={user}
            allVibes={allVibes}
            prefillAudio={prefillAudio}
            duetWith={duetWith}
            duetVideoUrl={duetVideoUrl}
            onReviewStateChange={setShortInReview}
            onClose={onClose}
            onPublish={onPublish}
            onAuthSuccess={onAuthSuccess}
            onToast={onToast}
          />
        )}

        {activeStudioMode === 'live' && (
          <LiveBroadcastModal
            open={true}
            user={user}
            embedded={true}
            onBroadcastStateChange={setLiveLocked}
            onClose={onClose}
            onPublishLive={onPublishLive || onPublish}
            onToast={onToast}
          />
        )}

        {activeStudioMode === 'post' && (
          <VibePostModal
            open={true}
            user={user}
            embedded={true}
            onClose={onClose}
            onPublishPost={(post) => {
              onPublishPost?.(post);
              onClose();
            }}
          />
        )}

        {activeStudioMode === 'video' && (
          <CreatorEditor
            mode="create"
            isShort={false}
            user={user}
            allowMediaSelection={true}
            tr={tr}
            onClose={onClose}
            onAuthSuccess={onAuthSuccess}
            onToast={onToast}
            onComplete={(newItem) => {
              onPublish(newItem);
              onClose();
            }}
          />
        )}
      </div>
    </div>
  );
};
