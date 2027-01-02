import React from 'react';
import { DEFAULT_TR, TranslationMap } from '../data/i18n';
import { UserSession, VideoItem } from '../types';
import { CreatorEditor, UploadFormatType } from './CreatorEditor';

export type CreateStudioMode = 'video' | 'short' | 'movie';

interface UploadModalProps {
  open: boolean;
  mode: CreateStudioMode;
  user: UserSession | null;
  prefillAudio?: string;
  tr?: TranslationMap;
  onSelectMode: (m: CreateStudioMode) => void;
  onClose: () => void;
  onPublish: (video: VideoItem) => void;
  onAuthSuccess?: (session: UserSession) => void;
  onToast?: (msg: string) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  mode,
  user,
  prefillAudio,
  tr = DEFAULT_TR,
  onSelectMode,
  onClose,
  onPublish,
  onAuthSuccess,
  onToast,
}) => {
  if (!open) return null;

  const uploadKind: UploadFormatType =
    mode === 'short' ? 'short' : mode === 'movie' ? 'movie' : 'video';

  return (
    <div className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#FFFFFF] dark:bg-[#0B0C10]">
      <CreatorEditor
        mode="create"
        isShort={uploadKind === 'short'}
        uploadType={uploadKind}
        onUploadTypeChange={(nextType) => onSelectMode(nextType)}
        user={user}
        soundTitle={prefillAudio}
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
    </div>
  );
};
