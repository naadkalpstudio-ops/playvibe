import React, { useState } from 'react';
import { Clock, Globe, Lock, Plus, ThumbsUp, X } from 'lucide-react';
import { PlaylistItem, VideoItem } from '../types';

interface SavePlaylistModalProps {
  open: boolean;
  video: VideoItem | null;
  playlists: PlaylistItem[];
  isLiked: boolean;
  onToggleLike: (videoId: string) => void;
  onToggleSaveToPlaylist: (playlistId: string, videoId: string) => void;
  onCreatePlaylist: (
    name: string,
    initialVideoId?: string,
    visibility?: 'Public 🌐' | 'Private 🔒'
  ) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const SavePlaylistModal: React.FC<SavePlaylistModalProps> = ({
  open,
  video,
  playlists,
  isLiked,
  onToggleLike,
  onToggleSaveToPlaylist,
  onCreatePlaylist,
  onClose,
  onToast,
}) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newVisibility, setNewVisibility] = useState<'Public 🌐' | 'Private 🔒'>('Public 🌐');

  if (!open || !video) return null;

  const safePlaylists = Array.isArray(playlists) ? playlists : [];
  const watchLater = safePlaylists.find((p) => p.id === 'pl-watch-later');
  const otherPlaylists = safePlaylists.filter((p) => p.id !== 'pl-watch-later');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 p-5 text-white space-y-3.5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="min-w-0 pr-3">
            <h3 className="text-base font-extrabold">Save Video To...</h3>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{video.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
            aria-label="Close save modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {/* Watch Later 🕒 */}
          {watchLater && (
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0D1021] border border-cyan-500/25 cursor-pointer hover:border-[#00D2FF]/60 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={(Array.isArray(watchLater.videoIds) ? watchLater.videoIds : []).includes(video.id)}
                  onChange={() => {
                    const wlIds = Array.isArray(watchLater.videoIds) ? watchLater.videoIds : [];
                    const added = !wlIds.includes(video.id);
                    onToggleSaveToPlaylist(watchLater.id, video.id);
                    onToast?.(added ? 'Saved to Watch Later 🕒' : 'Removed from Watch Later');
                  }}
                  className="w-4 h-4 accent-[#00D2FF]"
                />
                <Clock className="w-4 h-4 text-[#00D2FF] shrink-0" />
                <div className="min-w-0">
                  <span className="text-sm font-bold block truncate">Watch Later 🕒</span>
                  <span className="text-[10px] text-slate-400 font-mono-tabular">
                    {(Array.isArray(watchLater.videoIds) ? watchLater.videoIds : []).length} saved · Private 🔒
                  </span>
                </div>
              </div>
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </label>
          )}

          {/* Liked Videos 👍 */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0D1021] border border-white/10 cursor-pointer hover:border-[#00D2FF]/50 transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <input
                type="checkbox"
                checked={isLiked}
                onChange={() => {
                  onToggleLike(video.id);
                  onToast?.(!isLiked ? 'Added to Liked Videos 👍' : 'Removed from Liked Videos');
                }}
                className="w-4 h-4 accent-[#00D2FF]"
              />
              <ThumbsUp className="w-4 h-4 text-pink-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-sm font-bold block truncate">Liked Videos 👍</span>
                <span className="text-[10px] text-slate-400">Private 🔒</span>
              </div>
            </div>
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </label>

          {/* User Custom Playlists */}
          {otherPlaylists.map((pl) => {
            const plIds = Array.isArray(pl.videoIds) ? pl.videoIds : [];
            const checked = plIds.includes(video.id);
            const isPriv = pl.visibility === 'Private 🔒';
            return (
              <label
                key={pl.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#0D1021] border border-white/10 cursor-pointer hover:border-[#00D2FF]/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      onToggleSaveToPlaylist(pl.id, video.id);
                      onToast?.(!checked ? `Saved to ${pl.name}` : `Removed from ${pl.name}`);
                    }}
                    className="w-4 h-4 accent-[#00D2FF]"
                  />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold block truncate">{pl.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono-tabular">
                      {plIds.length} videos · {pl.visibility || 'Public 🌐'}
                    </span>
                  </div>
                </div>
                {isPriv ? (
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
                )}
              </label>
            );
          })}
        </div>

        {/* + New Playlist Toggle / Inline Creator */}
        {!creating ? (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-cyan-500/30 text-xs font-extrabold text-[#00D2FF] flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Playlist</span>
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              onCreatePlaylist(newName.trim(), video.id, newVisibility);
              onToast?.(`Saved to "${newName.trim()}" (${newVisibility})`);
              setNewName('');
              setCreating(false);
            }}
            className="rounded-2xl bg-[#0D1021] border border-cyan-500/35 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#00D2FF]">Create New Playlist</span>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="text-[11px] text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter playlist name..."
              className="w-full h-10 rounded-xl bg-[#151932] border border-cyan-500/30 px-3 text-xs text-white focus:outline-none focus:border-[#00D2FF]"
            />
            <div className="grid grid-cols-2 gap-2">
              {(['Public 🌐', 'Private 🔒'] as const).map((vis) => (
                <button
                  key={vis}
                  type="button"
                  onClick={() => setNewVisibility(vis)}
                  className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors ${
                    newVisibility === vis
                      ? 'pv-gradient-bg border-transparent text-white'
                      : 'bg-[#151932] border-white/10 text-slate-300'
                  }`}
                >
                  {vis === 'Public 🌐' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{vis}</span>
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-xl pv-gradient-bg text-xs font-extrabold text-white"
            >
              Create &amp; Save
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
