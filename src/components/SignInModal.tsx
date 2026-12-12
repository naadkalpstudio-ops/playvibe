import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { UserSession } from '../types';
import { DEFAULT_GOOGLE_OAUTH_CLIENT_ID, maskEmail, safeArray, validateChannelHandle } from '../utils/db';
import {
  decodeGoogleIdTokenJwt,
  disableGoogleAutoSelect,
  ensureGoogleIdentityScript,
  getDefaultGoogleOAuthClientId,
  GOOGLE_WEB_CLIENT_ID,
  GoogleGsiGlobal,
  signInWithGoogleAccountPicker,
  signInWithGoogleIdCredential,
  syncUserProfileToCloud,
} from '../utils/firebase';
import { BrandLogo, makeChannelAvatar } from './BrandLogo';
import { SmartImage } from './SmartImage';

interface SignInModalProps {
  open: boolean;
  reason?: string;
  currentUser: UserSession | null;
  savedAccounts: UserSession[];
  existingHandles: string[];
  googleOAuthClientId?: string;
  authLoading?: boolean;
  onClose: () => void;
  onSelectAccount: (user: UserSession) => void;
  onAddAccount: (user: UserSession) => void;
  onSignOut: () => void;
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleOAuth2Global {
  accounts?: {
    oauth2?: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (res: GoogleTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => {
        requestAccessToken: (override?: { prompt?: string }) => void;
      };
    };
  };
}

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.2 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 11.9S6.7 21.5 12 21.5c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
    />
    <path
      fill="#4285F4"
      d="M21.5 12.9c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.2 2.5-2.4 3.2l3.7 2.9c2.2-2 2.8-5 2.8-8.7z"
    />
    <path
      fill="#FBBC05"
      d="M6.1 14.3c-.2-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4L2.3 6.6C1.5 8.2 1.1 10 1.1 11.9s.4 3.7 1.2 5.3l3.8-2.9z"
    />
    <path
      fill="#34A853"
      d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3.7-2.9c-.9.6-2 1-2.7 1-2.5 0-4.6-1.7-5.4-4L2.8 16c1.6 3.2 4.9 5.5 9.2 5.5z"
    />
  </svg>
);

function buildUniqueHandle(seed: string, existingHandles: string[], ownHandle?: string): string {
  const baseRaw = seed
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/^[_.]+|[_.]+$/g, '')
    .slice(0, 24);
  const base = baseRaw.length >= 3 ? baseRaw : `creator${Math.floor(100 + Math.random() * 899)}`;
  let candidate = base;
  let suffix = 1;
  while (!validateChannelHandle(candidate, existingHandles, ownHandle).valid && suffix < 50) {
    candidate = `${base.slice(0, 22)}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export const SignInModal: React.FC<SignInModalProps> = ({
  open,
  reason,
  currentUser,
  savedAccounts,
  existingHandles,
  googleOAuthClientId,
  onClose,
  onSelectAccount,
  onAddAccount,
  onSignOut,
}) => {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const gisBtnRef = useRef<HTMLDivElement>(null);
  const safeSavedAccounts = Array.isArray(savedAccounts) ? savedAccounts : [];
  const safeHandles = safeArray<string>(existingHandles);
  const googleClientId = (
    googleOAuthClientId ||
    GOOGLE_WEB_CLIENT_ID ||
    getDefaultGoogleOAuthClientId() ||
    DEFAULT_GOOGLE_OAUTH_CLIENT_ID
  ).trim();

  const [step, setStep] = useState<'main' | 'accounts' | 'add'>('main');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [customAvatar, setCustomAvatar] = useState('');
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [gisReady, setGisReady] = useState(false);

  const finalizeGoogleSession = (profile: {
    uid?: string;
    sub?: string;
    email?: string;
    name: string;
    picture?: string;
  }): UserSession => {
    const cleanEmail = profile.email ? profile.email.trim().toLowerCase() : undefined;
    const cleanName =
      profile.name.trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
    const stableId = profile.uid || (profile.sub ? `google-${profile.sub}` : undefined);
    const existing = safeSavedAccounts.find(
      (a) =>
        (cleanEmail && a.email && a.email.toLowerCase() === cleanEmail) ||
        (stableId && (a.id === stableId || a.id === `google-${stableId}`))
    );
    const nextHandle = existing?.handle || buildUniqueHandle(cleanName, safeHandles);

    const session: UserSession = existing
      ? {
          ...existing,
          id: stableId || existing.id,
          name: cleanName || existing.name,
          email: cleanEmail || existing.email,
          avatar: profile.picture || existing.avatar,
          signedInAt: new Date().toISOString(),
        }
      : {
          id: stableId || `google-${Date.now()}`,
          name: cleanName,
          handle: nextHandle,
          email: cleanEmail,
          avatar: profile.picture || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
          channelBio: `Official PlayVibe channel for ${cleanName}.`,
          verified: false,
          vibeCount: 0,
          signedInAt: new Date().toISOString(),
        };

    void syncUserProfileToCloud(session).catch(() => {});
    onAddAccount(session);
    setGoogleLoading(false);
    onClose();
    return session;
  };

  const handleGisCredentialRef = useRef<(credential: string) => void>(() => {});
  handleGisCredentialRef.current = (credential: string) => {
    const decoded = decodeGoogleIdTokenJwt(credential);
    if (!decoded) {
      setGoogleLoading(false);
      setError('Could not read Google profile token. Try again below.');
      return;
    }
    const instantSession = finalizeGoogleSession({
      sub: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    });
    void signInWithGoogleIdCredential(credential).then((fbUser) => {
      if (fbUser) {
        const reconciled: UserSession = {
          ...instantSession,
          id: fbUser.uid,
          email: (fbUser.email || instantSession.email || '').toLowerCase() || undefined,
          name: fbUser.displayName || instantSession.name,
          avatar: fbUser.photoURL || instantSession.avatar,
        };
        onAddAccount(reconciled);
        void syncUserProfileToCloud(reconciled).catch(() => {});
      }
    });
  };

  useEffect(() => {
    if (open) {
      setStep('main');
      setError('');
      setGoogleLoading(false);
    }
  }, [open]);

  // Load Google Identity Services & render a native Google Sign-In fallback button
  useEffect(() => {
    if (!open || step !== 'main' || !googleClientId) {
      setGisReady(false);
      return;
    }
    let active = true;
    void ensureGoogleIdentityScript(3500).then((google) => {
      if (!active || !google?.accounts?.id) return;
      try {
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (res) => {
            if (res?.credential) {
              handleGisCredentialRef.current(res.credential);
            }
          },
          auto_select: false,
          use_fedcm_for_prompt: true,
        });
        if (gisBtnRef.current && google.accounts.id.renderButton) {
          gisBtnRef.current.innerHTML = '';
          const targetWidth = Math.min(340, Math.max(240, gisBtnRef.current.clientWidth || 300));
          google.accounts.id.renderButton(gisBtnRef.current, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            shape: 'pill',
            text: 'continue_with',
            width: targetWidth,
          });
          setGisReady(true);
        }
      } catch {
        setGisReady(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, step, googleClientId]);

  if (!open) return null;

  const matchedExistingByEmail = email.trim()
    ? safeSavedAccounts.find(
        (a) => a.email && a.email.toLowerCase() === email.trim().toLowerCase()
      )
    : undefined;

  const suggestedHandle =
    handle.trim() ||
    (name.trim() || email.split('@')[0] || '')
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '');

  const handleCheck = validateChannelHandle(
    suggestedHandle,
    safeHandles,
    matchedExistingByEmail?.handle
  );

  const runPopupFallback = async () => {
    try {
      const fbUser = await signInWithGoogleAccountPicker();
      if (fbUser) {
        finalizeGoogleSession({
          uid: fbUser.uid,
          email: fbUser.email || undefined,
          name:
            fbUser.displayName ||
            (fbUser.email ? fbUser.email.split('@')[0] : 'PlayVibe Creator'),
          picture: fbUser.photoURL || undefined,
        });
      } else {
        setGoogleLoading(false);
      }
    } catch (err: unknown) {
      setGoogleLoading(false);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in was cancelled. Tap "Continue with Google" to pick an account.');
        return;
      }
      if (code === 'auth/network-request-failed') {
        setError('Network unavailable. Connect to internet or use an existing account below.');
        return;
      }
      const win = window as unknown as { google?: GoogleOAuth2Global };
      if (googleClientId && win.google?.accounts?.oauth2) {
        try {
          const tokenClient = win.google.accounts.oauth2.initTokenClient({
            client_id: googleClientId,
            scope: 'openid email profile',
            callback: (tokenResp) => {
              if (!tokenResp.access_token || tokenResp.error) {
                setError('Unable to open Google Account picker. Please check browser popup settings.');
                return;
              }
              fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${tokenResp.access_token}` },
              })
                .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Lookup failed'))))
                .then((info: { sub?: string; email?: string; name?: string; picture?: string }) => {
                  finalizeGoogleSession({
                    sub: info.sub,
                    email: info.email,
                    name: info.name || (info.email ? info.email.split('@')[0] : 'PlayVibe Creator'),
                    picture: info.picture,
                  });
                })
                .catch(() => setError('Could not fetch Google profile details.'));
            },
            error_callback: () =>
              setError('Google popup blocked or domain unauthorized. Allow popups or sign in below.'),
          });
          tokenClient.requestAccessToken({ prompt: 'select_account' });
          return;
        } catch {
          // ignore
        }
      }
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg);
    }
  };

  const triggerGisPromptWithFallback = (google: GoogleGsiGlobal) => {
    let settled = false;
    const promptTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      void runPopupFallback();
    }, 1500);
    const clearPromptTimer = () => {
      if (settled) return false;
      settled = true;
      window.clearTimeout(promptTimer);
      return true;
    };
    try {
      google.accounts?.id?.initialize({
        client_id: googleClientId,
        callback: (res) => {
          window.clearTimeout(promptTimer);
          settled = true;
          if (res?.credential) {
            handleGisCredentialRef.current(res.credential);
          }
        },
        auto_select: false,
        use_fedcm_for_prompt: true,
      });
      google.accounts?.id?.prompt((notification) => {
        if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
          if (clearPromptTimer()) {
            void runPopupFallback();
          }
        } else if (notification.isDismissedMoment?.()) {
          window.clearTimeout(promptTimer);
          settled = true;
          setGoogleLoading(false);
        }
      });
    } catch {
      if (clearPromptTimer()) {
        void runPopupFallback();
      }
    }
  };

  const handleContinueWithGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    const win = window as unknown as { google?: GoogleGsiGlobal };
    if (win.google?.accounts?.id) {
      triggerGisPromptWithFallback(win.google);
      return;
    }
    const loadedGoogle = await ensureGoogleIdentityScript(1800);
    if (loadedGoogle?.accounts?.id) {
      triggerGisPromptWithFallback(loadedGoogle);
      return;
    }
    await runPopupFallback();
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    setError('');
    const localPart = val.split('@')[0]?.trim() || '';
    if (!name.trim() && localPart.length >= 2) {
      const pretty = localPart
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      setName(pretty);
    }
    if (!handle.trim() && localPart.length >= 3) {
      setHandle(localPart.toLowerCase().replace(/[^a-z0-9_.]/g, ''));
    }
  };

  const handleGoogleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter your Gmail address (e.g. name@gmail.com).');
      return;
    }
    if (!cleanName) {
      setError('Please enter your Name / Channel Name.');
      return;
    }
    if (!handleCheck.valid) {
      setError(handleCheck.message);
      return;
    }

    const existing = safeSavedAccounts.find(
      (a) => a.email && a.email.toLowerCase() === cleanEmail
    );
    const session: UserSession = existing
      ? {
          ...existing,
          name: cleanName,
          handle: handleCheck.clean,
          email: cleanEmail,
          avatar: customAvatar || existing.avatar,
          signedInAt: new Date().toISOString(),
        }
      : {
          id: `google-${Date.now()}`,
          name: cleanName,
          handle: handleCheck.clean,
          email: cleanEmail,
          avatar: customAvatar || makeChannelAvatar(cleanName, '#00D2FF', '#8B5CF6'),
          channelBio: `Official PlayVibe channel for ${cleanName}.`,
          verified: false,
          vibeCount: 0,
          signedInAt: new Date().toISOString(),
        };

    onAddAccount(session);
    setEmail('');
    setName('');
    setHandle('');
    setCustomAvatar('');
    setStep('main');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#E5E7EB] dark:border-cyan-500/35 text-[#0F0F0F] dark:text-slate-100 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
          <div className="flex items-center gap-2">
            {step !== 'main' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(step === 'add' && safeSavedAccounts.length > 0 ? 'accounts' : 'main');
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <BrandLogo size="header" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:text-[#0F0F0F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-5 space-y-4">
          {step === 'main' && (
            <>
              <div>
                <h2
                  id="signin-modal-title"
                  className="text-lg font-extrabold tracking-tight text-[#0F0F0F] dark:text-white"
                >
                  {currentUser ? 'Account & Switcher' : 'Sign in to PlayVibe'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {reason
                    ? `Sign in with your Google Account to ${reason}.`
                    : 'Your Google account stays private on this device. Public profiles only show Channel Name & @handle.'}
                </p>
              </div>

              {currentUser && (
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0D1021] border border-[#E5E7EB] dark:border-cyan-500/30 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#E5E7EB] dark:border-white/15"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F0F0F] dark:text-white truncate flex items-center gap-1">
                        <span className="truncate">{currentUser.name}</span>
                        {currentUser.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />}
                      </p>
                      <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                        @{currentUser.handle}
                      </p>
                      {currentUser.email && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          <span className="truncate">{maskEmail(currentUser.email)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-[#00D2FF]/15 border border-cyan-300 dark:border-[#00D2FF]/50 text-[10px] font-extrabold text-[#0284C7] dark:text-[#00D2FF] flex items-center gap-1 shrink-0">
                    <Check className="w-3 h-3" /> Active
                  </span>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleContinueWithGoogle}
                disabled={googleLoading}
                className="w-full h-12 px-4 rounded-full bg-[#FFFFFF] hover:bg-[#F8FAFC] border border-[#DADCE0] text-[#1F1F1F] font-semibold text-sm shadow-sm hover:shadow transition-all flex items-center justify-center gap-3 disabled:opacity-65"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                ) : (
                  <GoogleMark className="w-5 h-5 shrink-0" />
                )}
                <span>
                  {googleLoading ? 'Opening Google Account Picker...' : 'Continue with Google'}
                </span>
              </button>

              <div
                ref={gisBtnRef}
                className={gisReady ? 'flex justify-center min-h-[44px]' : 'hidden'}
              />

              {safeSavedAccounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStep('accounts')}
                  className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#0F0F0F] dark:text-white flex items-center justify-between px-4"
                >
                  <span>Your signed-in accounts on this device ({safeSavedAccounts.length})</span>
                  <span className="text-[#1A73E8] dark:text-[#00D2FF] font-extrabold">Choose</span>
                </button>
              )}
            </>
          )}

          {step === 'accounts' && (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#0D1021] border border-[#DADCE0] dark:border-white/15 overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GoogleMark className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-medium text-[#5F6368] dark:text-slate-300">
                    Your Accounts on This Device
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Private</span>
                </span>
              </div>

              <div className="px-5 pt-4 pb-3 text-center">
                <h2
                  id="signin-modal-title"
                  className="text-lg font-bold tracking-tight text-[#1F1F1F] dark:text-white"
                >
                  Choose an account
                </h2>
                <p className="text-xs text-[#5F6368] dark:text-slate-400 mt-0.5">
                  to continue to{' '}
                  <span className="font-semibold text-[#1A73E8] dark:text-[#00D2FF]">PlayVibe</span>
                </p>
              </div>

              <div className="divide-y divide-[#E5E7EB] dark:divide-white/10 border-t border-[#E5E7EB] dark:border-white/10">
                {safeSavedAccounts.map((acc) => {
                  const isActive = currentUser?.id === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        onSelectAccount(acc);
                        onClose();
                      }}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left bg-[#FFFFFF] dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <SmartImage
                          src={acc.avatar}
                          alt={acc.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#E5E7EB] dark:border-white/15 bg-white"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1F1F1F] dark:text-white truncate flex items-center gap-1">
                            <span className="truncate">{acc.name}</span>
                            {acc.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#00D2FF] shrink-0" />}
                          </p>
                          <p className="text-xs text-[#5F6368] dark:text-slate-400 truncate flex items-center gap-1">
                            <span>@{acc.handle}</span>
                            {acc.email && (
                              <>
                                <span>·</span>
                                <span className="truncate">{maskEmail(acc.email)}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-[#00D2FF]/15 border border-blue-200 dark:border-[#00D2FF]/40 text-[10px] font-bold text-[#1A73E8] dark:text-[#00D2FF] shrink-0">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('add');
                  }}
                  className="w-full px-5 py-3.5 flex items-center gap-3.5 text-left bg-[#FFFFFF] dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-white/5 transition-colors"
                >
                  <span className="w-9 h-9 rounded-full bg-[#F1F3F4] dark:bg-white/10 flex items-center justify-center text-[#5F6368] dark:text-slate-300 shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-medium text-[#1F1F1F] dark:text-white">
                    Sign in with Google Account
                  </span>
                </button>
              </div>
            </div>
          )}

          {step === 'add' && (
            <form
              onSubmit={handleGoogleAccountSubmit}
              className="space-y-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#0D1021] border border-[#DADCE0] dark:border-purple-500/30 p-4 shadow-sm"
            >
              <div className="text-center pb-2 border-b border-[#E5E7EB] dark:border-white/10">
                <div className="mx-auto mb-2 w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-center">
                  <GoogleMark className="w-5 h-5" />
                </div>
                <h2
                  id="signin-modal-title"
                  className="text-base font-bold text-[#1F1F1F] dark:text-white"
                >
                  Sign in with Google Account
                </h2>
                <p className="text-[11px] text-[#5F6368] dark:text-slate-400 mt-0.5">
                  Your email stays strictly private. Publicly, viewers only see your Channel Name &amp; @handle.
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="relative">
                  <SmartImage
                    src={customAvatar || makeChannelAvatar(name || email || 'PV', '#00D2FF', '#8B5CF6')}
                    alt="Channel avatar preview"
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-[#1A73E8]/40 dark:ring-[#00D2FF]/60 bg-white"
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
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full pv-gradient-bg flex items-center justify-center shadow"
                    aria-label="Upload avatar photo"
                  >
                    <Camera className="w-3 h-3 text-white" />
                  </button>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F0F0F] dark:text-white">
                    Channel Avatar (Optional)
                  </p>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="text-[11px] font-semibold text-[#1A73E8] dark:text-[#00D2FF] hover:underline"
                  >
                    Choose photo from gallery
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-300 mb-1">
                  Your Gmail Address (kept private)
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full h-11 rounded-xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#DADCE0] dark:border-white/15 px-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1A73E8] dark:focus:border-[#00D2FF]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-300 mb-1">
                  Name / Channel Name
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter your channel name"
                  className="w-full h-11 rounded-xl bg-[#FFFFFF] dark:bg-[#151932] border border-[#DADCE0] dark:border-white/15 px-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1A73E8] dark:focus:border-[#00D2FF]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-[#0F0F0F] dark:text-slate-300">
                    Channel Handle (@handle)
                  </label>
                  {suggestedHandle && (
                    <span
                      className={`text-[10px] font-bold flex items-center gap-1 ${
                        handleCheck.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {handleCheck.valid ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Available</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3 h-3" />
                          <span>{handleCheck.status === 'taken' ? 'Taken' : 'Invalid'}</span>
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
                  placeholder="@yourhandle"
                  className={`w-full h-11 rounded-xl bg-[#FFFFFF] dark:bg-[#151932] border px-3 text-xs text-[#0F0F0F] dark:text-white placeholder:text-slate-400 focus:outline-none ${
                    suggestedHandle && !handleCheck.valid
                      ? 'border-rose-500'
                      : suggestedHandle && handleCheck.valid
                      ? 'border-emerald-500'
                      : 'border-[#DADCE0] dark:border-white/15 focus:border-[#1A73E8] dark:focus:border-[#00D2FF]'
                  }`}
                />
                {suggestedHandle && (
                  <p className={`text-[10px] mt-1 ${handleCheck.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {handleCheck.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep(safeSavedAccounts.length > 0 ? 'accounts' : 'main');
                  }}
                  className="px-4 h-10 rounded-full text-xs font-semibold text-[#1A73E8] dark:text-[#00D2FF] hover:bg-blue-50 dark:hover:bg-white/10"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!handleCheck.valid || !name.trim()}
                  className="px-5 h-10 rounded-full bg-[#1A73E8] hover:bg-[#1765CC] disabled:opacity-50 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2"
                >
                  <GoogleMark className="w-3.5 h-3.5 bg-white rounded-full p-0.5 shrink-0" />
                  <span>Continue</span>
                </button>
              </div>
            </form>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={() => {
                disableGoogleAutoSelect();
                onSignOut();
                onClose();
              }}
              className="w-full h-11 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
