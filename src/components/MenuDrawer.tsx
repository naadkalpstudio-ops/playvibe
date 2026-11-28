import React, { useRef } from 'react';
import {
  BarChart3,
  Bookmark,
  ChevronRight,
  Download,
  History,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import { UserSession } from '../types';
import { BrandLogo } from './BrandLogo';
import { PolicyType } from './PolicyModal';
import { SmartImage } from './SmartImage';
import { YouSection } from './YouTab';

interface MenuDrawerProps {
  open: boolean;
  user: UserSession | null;
  onClose: () => void;
  onSignIn: () => void;
  onOpenAccountSwitcher: () => void;
  onSignOut: () => void;
  onOpenChannelEdit: () => void;
  onOpenYouSection: (section: YouSection) => void;
  onOpenPlayVibeStudio: () => void;
  onOpenShareApp: () => void;
  onOpenPolicy: (p: PolicyType) => void;
  onOpenSettings: () => void;
  onOpenOwnerPanel: () => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  user,
  onClose,
  onSignIn,
  onOpenAccountSwitcher,
  onSignOut,
  onOpenChannelEdit,
  onOpenYouSection,
  onOpenPlayVibeStudio,
  onOpenShareApp,
  onOpenPolicy,
  onOpenSettings,
  onOpenOwnerPanel,
}) => {
  const tapCountRef = useRef(0);
  const tapResetRef = useRef<number | null>(null);

  if (!open) return null;

  const handleOwnerCreditTap = () => {
    tapCountRef.current += 1;
    if (tapResetRef.current) window.clearTimeout(tapResetRef.current);
    tapResetRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onClose();
      onOpenOwnerPanel();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="w-[88%] max-w-sm h-full bg-[#F8FAFC] border-l border-[#E2E8F0] text-[#0F172A] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 bg-[#FFFFFF] border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-[#0284C7]">
              Menu
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F172A] hover:bg-slate-100"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* 1. Create Channel / Channel Profile Card at the VERY TOP */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 space-y-2.5 shadow-xs">
            {user ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SmartImage
                      src={user.avatar}
                      alt={user.name}
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-[#00D2FF] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0F172A] truncate">{user.name}</p>
                      <p className="text-xs font-mono-tabular text-[#475569] truncate">@{user.handle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-2.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChannelEdit();
                    }}
                    className="h-9 px-2.5 rounded-xl bg-[#00D2FF] hover:bg-[#00BAE5] text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Channel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccountSwitcher();
                    }}
                    className="h-9 px-2.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Switch Account</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <p className="text-sm font-extrabold text-[#0F172A]">Create Your PlayVibe Channel</p>
                  <p className="text-xs text-[#475569]">Pick your @handle, avatar &amp; upload Videos or Shorts</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChannelEdit();
                    }}
                    className="h-9 px-3 rounded-xl bg-[#00D2FF] hover:bg-[#00BAE5] text-[#0F172A] text-xs font-extrabold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Channel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignIn();
                    }}
                    className="h-9 px-3 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] text-xs font-bold flex items-center justify-center"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Clean White Menu Options */}
          <nav className="space-y-2 text-sm font-semibold" aria-label="PlayVibe Menu">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenYouSection('downloads');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center gap-3 text-left text-xs font-extrabold shadow-xs"
            >
              <Download className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>Downloads 📥</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenYouSection('history');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center gap-3 text-left text-xs font-extrabold shadow-xs"
            >
              <History className="w-4 h-4 text-purple-600 shrink-0" />
              <span>Watch History 🕒</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenYouSection('playlists');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center gap-3 text-left text-xs font-extrabold shadow-xs"
            >
              <Bookmark className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Watch Later &amp; Playlists 🔖</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPlayVibeStudio();
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center gap-3 text-left text-xs font-extrabold shadow-xs"
            >
              <BarChart3 className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>Open PlayVibe Studio 📊</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShareApp();
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center gap-3 text-left text-xs font-extrabold shadow-xs"
            >
              <Share2 className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>Share PlayVibe 📲</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#00D2FF] text-[#0F172A] flex items-center justify-between text-left text-xs font-extrabold shadow-xs"
            >
              <span className="flex items-center gap-3">
                <Settings className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>Settings ⚙️</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#0284C7]" />
            </button>
          </nav>
        </div>

        {/* Clean Bottom Footer with Terms, Privacy Policy, Copyright Policy & Owner Credit */}
        <footer className="p-3.5 bg-[#FFFFFF] border-t border-[#E2E8F0] text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#0284C7]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPolicy('terms');
              }}
              className="hover:underline"
            >
              Terms &amp; Conditions
            </button>
            <span className="text-[#CBD5E1]" aria-hidden="true">•</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPolicy('privacy');
              }}
              className="hover:underline"
            >
              Privacy Policy
            </button>
            <span className="text-[#CBD5E1]" aria-hidden="true">•</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPolicy('dmca');
              }}
              className="hover:underline"
            >
              Copyright Policy
            </button>
          </div>
          <button
            type="button"
            onClick={handleOwnerCreditTap}
            className="text-[11px] font-bold text-[#475569] hover:text-[#0F172A] select-none px-2 py-0.5"
          >
            Owner: Sharat Kumar • PlayVibe
          </button>
        </footer>
      </aside>
    </div>
  );
};
