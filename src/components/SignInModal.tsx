import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, BadgeCheck, Camera, Check, CheckCircle2, LogOut, Mail, PlusCircle, RefreshCw, X } from 'lucide-react';
import { UserSession } from '../types';
import { validateChannelHandle } from '../utils/db';
import { BrandLogo, makeChannelAvatar } from './BrandLogo';
import { SmartImage } from './SmartImage';

declare global {
  interface Window {
    google?: any;
  }
}

const GOOGLE_CLIENT_ID = '996352738100-hg997d97uo663bk24nv0e1vfopq73eku.apps.googleusercontent.com';
const PV_ACCOUNTS_BACKUP_KEY = 'playvibe_saved_accounts_v2';
const PV_ACTIVE_USER_BACKUP_KEY = 'playvibe_active_user_v2';

function readBackupAccounts(): UserSession[] {
  try {
    const raw = localStorage.getItem(PV_ACCOUNTS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readBackupActiveUser(): UserSession | null {
  try {
    const raw = localStorage.getItem(PV_ACTIVE_USER_BACKUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveBackupState(accounts: UserSession[], active: UserSession | null) {
  try {
    localStorage.setItem(PV_ACCOUNTS_BACKUP_KEY, JSON.stringify(accounts));
    if (active) {
      localStorage.setItem(PV_ACTIVE_USER_BACKUP_KEY, JSON.stringify(active));
    } else {
      localStorage.removeItem(PV_ACTIVE_USER_BACKUP_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

interface SignInModalProps {
  open: boolean;
  reason?: string;
  currentUser: UserSession | null;
  savedAccounts: UserSession[];
  existingHandles: string[];
  onClose: () => void;
  onSelectAccount: (user: UserSession) => void;
  onAddAccount: (user: UserSession) => void;
  onSignOut: () => void;
}

function decodeGoogleCredential(token: string) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export const SignInModal: React.FC<SignInModalProps> = ({
  open,
  reason,
  currentUser,
  savedAccounts,
  existingHandles,
  onClose,
  onSelectAccount,
  onAddAccount,
  onSignOut,
}) => {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const restoredRef = useRef(false);

  const [localAccounts, setLocalAccounts] = useState<UserSession[]>(() => {
    const map = new Map<string, UserSession>();
    [...readBackupAccounts(), ...savedAccounts].forEach((acc) => {
      if (acc?.email) map.set(acc.email.toLowerCase(), acc);
    });
    return Array.from(map.values());
  });

  const [showAddForm, setShowAddForm] = useState(localAccounts.length === 0);
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [customAvatar, setCustomAvatar] = useState('');
  const [error, setError] = useState('');

  // Merge prop accounts + localStorage backup accounts so nothing is ever lost on refresh
  useEffect(() => {
    const map = new Map<string, UserSession>();
    [...readBackupAccounts(), ...savedAccounts].forEach((acc) => {
      if (acc?.email) map.set(acc.email.toLowerCase(), acc);
    });
    const merged = Array.from(map.values());
    setLocalAccounts(merged);
    if (merged.length > 0) {
      saveBackupState(merged, currentUser || readBackupActiveUser());
    }
  }, [savedAccounts, currentUser]);

  // Auto-restore saved Gmail & Channel into parent app state right after page reload
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const backupList = readBackupAccounts();
    const backupActive = readBackupActiveUser();

    backupList.forEach((acc) => {
      const alreadyInParent = savedAccounts.some(
        (s) => s.email.toLowerCase() === acc.email.toLowerCase()
      );
      if (!alreadyInParent) {
        onAddAccount(acc);
      }
    });

    if (!currentUser && backupActive) {
      onSelectAccount(backupActive);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setShowAddForm(localAccounts.length === 0);
      setError('');
    }
  }, [open, localAccounts.length]);

  useEffect(() => {
    if (!open) return;

    const handleGoogleResponse = (response: any) => {
      const payload = decodeGoogleCredential(response?.credential || '');
      if (!payload || !payload.email) {
        setError('Google sign-in could not read your account. Please try again.');
        return;
      }

      const gEmail = String(payload.email).trim().toLowerCase();
      const allAccounts = [...readBackupAccounts(), ...localAccounts];
      const existingAcc = allAccounts.find((acc) => acc.email.toLowerCase() === gEmail);

      if (existingAcc) {
        const updatedList = Array.from(
          new Map([...allAccounts, existingAcc].map((a) => [a.email.toLowerCase(), a])).values()
        );
        saveBackupState(updatedList, existingAcc);
        setLocalAccounts(updatedList);
        onAddAccount(existingAcc);
        onSelectAccount(existingAcc);
        onClose();
        return;
      }

      const gName = String(payload.name || gEmail.split('@')[0] || 'PlayVibe Creator').trim();
      const baseHandle =
        gName
          .toLowerCase()
          .replace(/[^a-z0-9_.]/g, '')
          .slice(0, 18) || 'creator';
      let candidate = baseHandle.length >= 3 ? baseHandle : `${baseHandle}vibe`;
      const takenHandles = [
        ...existingHandles,
        ...allAccounts.map((a) => a.handle),
      ];
      if (takenHandles.some((h) => h.toLowerCase() === candidate.toLowerCase())) {
        candidate = `${candidate}${Math.floor(100 + Math.random() * 900)}`;
      }

      const session: UserSession = {
        id: `google-${payload.sub || Date.now()}`,
        name: gName,
        handle: candidate,
        email: gEmail,
        avatar: payload.picture || makeChannelAvatar(gName, '#00D2FF', '#8B5CF6'),
        channelBio: `Official PlayVibe channel for ${gName}.`,
        verified: false,
        vibeCount: 0,
        signedInAt: new Date().toISOString(),
      };

      const updatedList = Array.from(
        new Map([...allAccounts, session].map((a) => [a.email.toLowerCase(), a])).values()
      );
      saveBackupState(updatedList, session);
      setLocalAccounts(updatedList);
      onAddAccount(session);
      onSelectAccount(session);
      onClose();
    };

    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return false;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleResponse,
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
      });
      return true;
    };

    if (!renderGoogleButton()) {
      const timer = setInterval(() => {
        if (renderGoogleButton()) clearInterval(timer);
      }, 300);
      return () => clearInterval(timer);
    }
  }, [open, localAccounts, existingHandles, onSelectAccount, onAddAccount, onClose]);

  if (!open) return null;

  const suggestedHandle = handle.trim() || name.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
  const handleCheck = validateChannelHandle(suggestedHandle, existingHandles);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Please enter your Channel Name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter your valid Gmail address.');
      return;
    }
    if (!handleCheck.valid) {
      setError(handleCheck.message);
      return;
    }

    const session: UserSession = {
      id: `user-${Date.now()}`,
      name: cleanName,
      handle: handleCheck.clean,
      email: cleanEmail,
      avatar: customAvatar || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
      channelBio: `Official PlayVibe channel for ${cleanName}.`,
      verified: false,
      vibeCount: 0,
      signedInAt: new Date().toISOString(),
    };

    const updatedList = Array.from(
      new Map([...readBackupAccounts(), ...localAccounts, session].map((a) => [a.email.toLowerCase(), a])).values()
    );
    saveBackupState(updatedList, session);
    setLocalAccounts(updatedList);
    onAddAccount(session);
    onSelectAccount(session);
    setName('');
    setHandle('');
    setEmail('');
    setCustomAvatar('');
    setShowAddForm(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-[#151932] border border-cyan-500/35 text-slate-100 p-5 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 pr-0.5">
          <div>
            <h2 id="signin-modal-title" className="text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#00D2FF]" />
              <span>{localAccounts.length > 0 ? 'Sign In / Switch Account 🔄' : 'Create Your Creator Profile'}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {reason
                ? `Continue with Google or enter your Gmail & @handle to ${reason}.`
                : 'Sign in with 1-Click Google or switch between your saved PlayVibe channels.'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0D1021] border border-cyan-500/30 p-3.5 flex flex-col items-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#00D2FF]">1-Click Google Sign In</p>
            <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
          </div>

          {localAccounts.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Saved Gmail Channels</p>
              {localAccounts.map((acc) => {
                const isActive = currentUser?.email?.toLowerCase() === acc.email?.toLowerCase();
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      saveBackupState(localAccounts, acc);
                      onAddAccount(acc);
                      onSelectAccount(acc);
                      onClose();
                    }}
                    className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all ${
                      isActive
                        ? 'bg-[#0D1021] border-[#00D2FF] shadow-[0_0_16px_rgba(0,210,255,0.2)]'
                        : 'bg-[#0D1021]/70 border-white/10 hover:border-purple-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SmartImage src={acc.avatar} alt={acc.name} className="w-10 h-10 rounded-full object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{acc.name}</span>
                          {acc.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{acc.email} · @{acc.handle}</span>
                        </p>
                      </div>
                    </div>
                    {isActive ? (
                      <span className="px-2.5 py-1 rounded-full bg-[#00D2FF]/15 border border-[#00D2FF]/50 text-[10px] font-bold text-[#00D2FF] flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-purple-300 shrink-0">Switch</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {!showAddForm ? (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="w-full h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4 text-[#00D2FF]" />
              <span>Add Channel Manually</span>
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl bg-[#0D1021] border border-purple-500/30 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Or Enter Gmail &amp; Channel Info</span>
                {localAccounts.length > 0 && (
                  <button type="button" onClick={() => setShowAddForm(false)} className="text-xs text-slate-400 hover:text-white">
                    Cancel
                  </button>
                )}
              </div>
              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="relative">
                  <SmartImage
                    src={customAvatar || makeChannelAvatar(name || 'User', '#00D2FF', '#8B5CF6')}
                    alt="Profile avatar"
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-[#00D2FF]/60"
                  />
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') setCustomAvatar(reader.result);
                        };
                        reader.readAsDataURL(f);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full pv-gradient-bg flex items-center justify-center"
                    aria-label="Upload profile photo"
                  >
                    <Camera className="w-3 h-3 text-white" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">Optional: Tap camera to set your isolated Gmail profile photo.</p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Your Gmail Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="yourname@gmail.com"
                  className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D2FF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Your Channel Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter your channel name"
                  className="w-full h-10 rounded-xl bg-[#151932] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D2FF]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-300">Channel Handle (@handle)</label>
                  {suggestedHandle && (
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
                  )}
                </div>
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value);
                    setError('');
                  }}
                  placeholder="@yourchannel"
                  className={`w-full h-10 rounded-xl bg-[#151932] border px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none ${
                    suggestedHandle && !handleCheck.valid
                      ? 'border-rose-500/70'
                      : suggestedHandle && handleCheck.valid
                      ? 'border-emerald-500/60'
                      : 'border-white/15 focus:border-[#00D2FF]'
                  }`}
                />
                {suggestedHandle && (
                  <p className={`text-[10px] mt-1 ${handleCheck.valid ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {handleCheck.message}
                  </p>
                )}
              </div>
                            <button
                type="submit"
                disabled={!handleCheck.valid}
                className="w-full h-10 rounded-xl pv-gradient-bg disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-[#00D2FF]/20 hover:opacity-95 transition flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Save &amp; Switch to This Account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
