import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, ImagePlus, X } from 'lucide-react';
import { UserSession } from '../types';
import { validateChannelHandle } from '../utils/db';
import { SmartImage } from './SmartImage';

interface ChannelEditModalProps {
  open: boolean;
  user: UserSession | null;
  existingHandles: string[];
  onSave: (updated: UserSession) => void;
  onClose: () => void;
}

export const ChannelEditModal: React.FC<ChannelEditModalProps> = ({
  open,
  user,
  existingHandles,
  onSave,
  onClose,
}) => {
  const avatarRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.name || '');
  const [handle, setHandle] = useState(user?.handle || '');
  const [bio, setBio] = useState(user?.channelBio || 'Creating and sharing on PlayVibe.');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [bannerUrl, setBannerUrl] = useState(
    user?.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg'
  );
  const [linkUrl, setLinkUrl] = useState(user?.channelLinks?.[0]?.url || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && user) {
      setName(user.name);
      setHandle(user.handle);
      setBio(user.channelBio || 'Creating and sharing on PlayVibe.');
      setAvatar(user.avatar);
      setBannerUrl(user.bannerUrl || '/src/assets/images/thumb_vlog_travel_1795574919273.jpg');
      setLinkUrl(user.channelLinks?.[0]?.url || '');
      setError('');
    }
  }, [open, user]);

  if (!open || !user) return null;

  const handleCheck = validateChannelHandle(handle, existingHandles, user.handle);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Channel Name cannot be empty.');
      return;
    }
    if (!handleCheck.valid) {
      setError(handleCheck.message);
      return;
    }
    const trimmedLink = linkUrl.trim();
    onSave({
      ...user,
      name: name.trim(),
      handle: handleCheck.clean,
      channelBio: bio.trim(),
      avatar: avatar || user.avatar,
      bannerUrl: bannerUrl || user.bannerUrl,
      channelLinks: trimmedLink ? [{ label: 'Link', url: trimmedLink }] : [],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 p-5 text-white space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold">Create / Edit Channel ✏️</h2>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Banner Preview + Picker */}
          <div className="relative h-24 rounded-2xl overflow-hidden bg-[#0D1021] border border-white/10">
            <SmartImage src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />
            <input
              ref={bannerRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setBannerUrl(reader.result);
                  };
                  reader.readAsDataURL(f);
                }
              }}
            />
            <button
              type="button"
              onClick={() => bannerRef.current?.click()}
              className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-semibold flex items-center gap-1"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span>Change Banner</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <SmartImage src={avatar} alt={name} className="w-16 h-16 rounded-full object-cover ring-2 ring-[#00D2FF]" />
              <input
                ref={avatarRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setAvatar(reader.result);
                    };
                    reader.readAsDataURL(f);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => avatarRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full pv-gradient-bg flex items-center justify-center shadow"
              >
                <Camera className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
            <p className="text-slate-400">Tap camera icon to update your Channel Logo.</p>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Channel Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full h-10 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-3 text-white"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-slate-300">Handle (@handle)</label>
              <span
                className={`text-[10px] font-bold flex items-center gap-1 ${
                  handleCheck.valid ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {handleCheck.valid ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    <span>✓ Available</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" />
                    <span>{handleCheck.status === 'taken' ? '✕ Taken' : '✕ Invalid'}</span>
                  </>
                )}
              </span>
            </div>
            <input
              type="text"
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value);
                setError('');
              }}
              className={`w-full h-10 rounded-xl bg-[#0D1021] border px-3 text-white ${
                handleCheck.valid ? 'border-emerald-500/60' : 'border-rose-500/70'
              }`}
            />
            <p className={`text-[10px] mt-1 ${handleCheck.valid ? 'text-emerald-400' : 'text-rose-400'}`}>
              {handleCheck.message}
            </p>
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Channel Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl bg-[#0D1021] border border-cyan-500/30 p-3 text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">External Link (YouTube / Website)</label>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://youtube.com/@yourchannel"
              className="w-full h-10 rounded-xl bg-[#0D1021] border border-cyan-500/30 px-3 text-white"
            />
          </div>

          <button
            type="submit"
            disabled={!handleCheck.valid}
            className="w-full h-11 rounded-xl pv-gradient-bg disabled:opacity-50 font-bold text-sm text-white"
          >
            Save Channel
          </button>
        </form>
      </div>
    </div>
  );
};
