import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmationResult } from 'firebase/auth';
import { UserSession } from '../types';
import { maskEmail, safeArray, validateChannelHandle } from '../utils/db';
import {
  clearPhoneRecaptcha,
  disableGoogleAutoSelect,
  saveRegisteredUserProfileSDK,
  sendAccountPasswordReset,
  sendPhoneOtp,
  signInWithEmailPassword,
  signInWithGoogleAccountPicker,
  signUpWithEmailPassword,
  syncUserProfileToCloud,
  verifyPhoneOtp,
} from '../utils/firebase';
import { BrandLogoSVG, makeChannelAvatar } from './BrandLogo';
import { SmartImage } from './SmartImage';

interface SignInModalProps {
  open: boolean;
  reason?: string;
  currentUser: UserSession | null;
  savedAccounts: UserSession[];
  existingHandles: string[];
  googleOAuthClientId?: string;
  authLoading?: boolean;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onClose: () => void;
  onSelectAccount: (user: UserSession) => void;
  onAddAccount: (user: UserSession) => void;
  onSignOut: () => void;
  onToast?: (message: string) => void;
}

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function formatFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  const rawMsg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: string }).message)
      : '';

  if (code === 'auth/operation-not-allowed') {
    const base = rawMsg ? (rawMsg.includes(code) ? rawMsg : `${code}: ${rawMsg}`) : `${code}: This sign-in method is disabled.`;
    return `${base} (Enable this sign-in method in Firebase Console → Authentication → Sign-in method.)`;
  }
  if (code && rawMsg) {
    return rawMsg.includes(code) ? rawMsg : `${code}: ${rawMsg}`;
  }
  if (rawMsg) return rawMsg;
  if (code) return `${code}: ${fallback}`;
  return fallback;
}

export const SignInModal: React.FC<SignInModalProps> = ({
  open,
  reason,
  currentUser,
  savedAccounts,
  existingHandles,
  externalError,
  onClearExternalError,
  onClose,
  onSelectAccount,
  onAddAccount,
  onSignOut,
  onToast,
}) => {
  const [view, setView] = useState<'login' | 'signup' | 'accounts'>('login');
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [signUpFieldErrors, setSignUpFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
  }>({});

  const [phoneInput, setPhoneInput] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [phoneLoading, setPhoneLoading] = useState(false);

  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const safeSavedAccounts = safeArray(savedAccounts);
  const safeHandles = safeArray(existingHandles);

  const notify = (msg: string) => {
    if (onToast) onToast(msg);
  };

  const finalizeSession = (profile: {
    uid: string;
    email?: string;
    mobile?: string;
    name: string;
    picture?: string;
    isNewSignup?: boolean;
  }): UserSession => {
    const cleanEmail = profile.email ? profile.email.trim().toLowerCase() : undefined;
    const cleanMobile = profile.mobile ? profile.mobile.trim() : undefined;
    const cleanName =
      profile.name.trim() ||
      (cleanEmail ? cleanEmail.split('@')[0] : cleanMobile ? `User ${cleanMobile.slice(-4)}` : 'PlayVibe Creator');
    const existing = safeSavedAccounts.find(
      (a) =>
        (cleanEmail && a.email && a.email.toLowerCase() === cleanEmail) ||
        (cleanMobile && a.mobile && a.mobile === cleanMobile) ||
        a.id === profile.uid ||
        a.id === `google-${profile.uid}`
    );
    const nextHandle = existing?.handle || buildUniqueHandle(cleanName, safeHandles);
    const createdAt = new Date().toISOString();

    const session: UserSession = existing
      ? {
          ...existing,
          id: profile.uid,
          name: cleanName || existing.name,
          email: cleanEmail || existing.email,
          mobile: cleanMobile || existing.mobile,
          avatar: profile.picture || existing.avatar,
          signedInAt: createdAt,
        }
      : {
          id: profile.uid,
          name: cleanName,
          handle: nextHandle,
          email: cleanEmail,
          mobile: cleanMobile,
          avatar: profile.picture || makeChannelAvatar(cleanName, '#2563EB', '#06B6D4'),
          channelBio: `Official PlayVibe channel for ${cleanName}.`,
          verified: false,
          vibeCount: 0,
          signedInAt: createdAt,
        };

    try {
      localStorage.setItem('playvibe_user', JSON.stringify(session));
    } catch {
      // ignore storage quota errors
    }
    onAddAccount(session);

    // Sync profile to Firestore strictly in the background so UI never blocks.
    void (async () => {
      try {
        await syncUserProfileToCloud(session);
      } catch {
        // non-fatal background sync
      }
      if (profile.isNewSignup || cleanMobile) {
        try {
          await saveRegisteredUserProfileSDK({
            id: profile.uid,
            name: cleanName,
            mobile: cleanMobile || '',
            email: cleanEmail || '',
            createdAt,
          });
        } catch {
          // non-fatal background sync
        }
      }
    })();

    return session;
  };

  useEffect(() => {
    if (open) {
      setView('login');
      setAuthMethod('email');
      setError('');
      setStatusMessage('');
      setSignUpFieldErrors({});
      setEmailLoading(false);
      setResetLoading(false);
      setGoogleLoading(false);
      setPhoneLoading(false);
      setOtpCode('');
      setOtpConfirmation(null);
      setOtpSentTo('');
      setShowPassword(false);
      setShowSignUpPassword(false);
    } else {
      clearPhoneRecaptcha();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      clearPhoneRecaptcha();
    };
  }, []);

  if (!open) return null;

  const displayedError = error || externalError || '';
  const clearAllErrors = () => {
    if (error) setError('');
    if (externalError) onClearExternalError?.();
  };

  const isBusy = emailLoading || resetLoading || googleLoading || phoneLoading;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllErrors();
    setStatusMessage('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setEmailLoading(true);
    try {
      const fbUser = await signInWithEmailPassword(trimmedEmail, password);
      finalizeSession({
        uid: fbUser.uid,
        email: fbUser.email || trimmedEmail,
        name: fbUser.displayName || trimmedEmail.split('@')[0] || 'PlayVibe Creator',
        picture: fbUser.photoURL || undefined,
      });
      notify('Welcome back to PlayVibe!');
      onClose();
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Could not sign in. Please try again.');
      setError(msg);
      notify(msg);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    clearAllErrors();
    setStatusMessage('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      const msg = 'Enter your email address above first to receive a password reset link.';
      setError(msg);
      notify(msg);
      return;
    }
    setResetLoading(true);
    try {
      await sendAccountPasswordReset(trimmedEmail);
      const okMsg = `Password reset link sent to ${trimmedEmail}. Check your inbox or spam folder.`;
      setStatusMessage(okMsg);
      notify(okMsg);
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Could not send password reset email.');
      setError(msg);
      notify(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllErrors();
    setStatusMessage('');
    const cleanName = fullName.trim();
    const cleanEmail = signUpEmail.trim();
    const nextFieldErrors: { fullName?: string; email?: string; password?: string } = {};

    if (!cleanName) {
      nextFieldErrors.fullName = 'Full name is required.';
    }
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      nextFieldErrors.email = 'Please enter a valid email address.';
    }
    if (!signUpPassword || signUpPassword.length < 6) {
      nextFieldErrors.password = 'Password must be at least 6 characters.';
    }
    setSignUpFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setEmailLoading(true);
    try {
      const fbUser = await signUpWithEmailPassword(cleanName, cleanEmail, signUpPassword);
      finalizeSession({
        uid: fbUser.uid,
        email: fbUser.email || cleanEmail,
        name: cleanName,
        picture: fbUser.photoURL || undefined,
        isNewSignup: true,
      });
      notify(`Account created! Welcome, ${cleanName}.`);
      onClose();
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Could not create your account.');
      setError(msg);
      notify(msg);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleSendOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllErrors();
    setStatusMessage('');
    setPhoneLoading(true);
    try {
      const { confirmation, phoneNumber } = await sendPhoneOtp(
        phoneInput,
        'recaptcha-container'
      );
      setOtpConfirmation(confirmation);
      setOtpSentTo(phoneNumber);
      setOtpCode('');
      setStatusMessage(`6-digit OTP sent to ${phoneNumber}.`);
      notify(`OTP sent to ${phoneNumber}`);
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Failed to send OTP. Please try again.');
      setError(msg);
      notify(msg);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation) return;
    clearAllErrors();
    setStatusMessage('');
    setPhoneLoading(true);
    try {
      const fbUser = await verifyPhoneOtp(otpConfirmation, otpCode);
      const resolvedPhone = fbUser.phoneNumber || otpSentTo || phoneInput.trim();
      finalizeSession({
        uid: fbUser.uid,
        mobile: resolvedPhone,
        email: fbUser.email || undefined,
        name: fbUser.displayName || `Creator ${resolvedPhone.slice(-4)}`,
        picture: fbUser.photoURL || undefined,
      });
      notify('Logged in with Phone OTP!');
      onClose();
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Invalid OTP code. Please try again.');
      setError(msg);
      notify(msg);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleContinueWithGoogle = async () => {
    clearAllErrors();
    setStatusMessage('');
    setGoogleLoading(true);
    try {
      const fbUser = await signInWithGoogleAccountPicker();
      if (fbUser) {
        finalizeSession({
          uid: fbUser.uid,
          email: fbUser.email || undefined,
          name:
            fbUser.displayName ||
            (fbUser.email ? fbUser.email.split('@')[0] : 'PlayVibe Creator'),
          picture: fbUser.photoURL || undefined,
        });
        notify('Signed in with Google!');
        onClose();
      }
      // On mobile redirect, browser navigates away while keeping loader visible.
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err, 'Google sign-in failed.');
      setError(msg);
      notify(msg);
      setGoogleLoading(false);
    }
  };

  const switchView = (next: 'login' | 'signup' | 'accounts') => {
    clearAllErrors();
    setStatusMessage('');
    setSignUpFieldErrors({});
    if (next === 'accounts') {
      clearPhoneRecaptcha();
    }
    if (next === 'signup' && email.trim() && !signUpEmail.trim()) {
      setSignUpEmail(email.trim());
    }
    setView(next);
  };

  const switchAuthMethod = (next: 'email' | 'phone') => {
    if (next === authMethod) return;
    clearAllErrors();
    setStatusMessage('');
    if (next !== 'phone') {
      clearPhoneRecaptcha();
      setOtpConfirmation(null);
      setOtpCode('');
    }
    setAuthMethod(next);
  };

  return (
    <div
      className="fixed inset-0 z-[96] w-full h-full min-h-[100dvh] overflow-y-auto overscroll-contain bg-gradient-to-b from-[#DBEAFE] via-[#EFF6FF] via-[34%] to-[#FFFFFF] text-[#0F172A] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      {/* Top minimal navigation bar inside the light-blue gradient */}
      <div className="w-full max-w-[460px] mx-auto px-4 pt-3 pb-1 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            if (view !== 'login') {
              switchView('login');
            } else {
              onClose();
            }
          }}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-600 hover:text-[#0F172A] hover:bg-blue-950/5 transition-colors"
          aria-label={view !== 'login' ? 'Back to login' : 'Back to PlayVibe'}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-500 hover:text-[#0F172A] hover:bg-blue-950/5 transition-colors"
          aria-label="Close sign in page"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Full-screen centered login content */}
      <main className="w-full max-w-[420px] mx-auto px-6 pb-10 pt-2 flex-1 flex flex-col justify-center">
        {/* Top Section: Centered PlayVibe logo, Heading & Subtitle */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center gap-2.5 select-none mb-5">
            <BrandLogoSVG className="w-11 h-11" />
            <span className="font-display font-extrabold tracking-tight leading-none text-[26px] text-[#0F172A] whitespace-nowrap">
              Play<span className="pv-gradient-text">Vibe</span>
            </span>
          </div>

          <h1
            id="signin-modal-title"
            className="font-display text-[30px] sm:text-[32px] font-extrabold tracking-tight leading-tight text-[#0F172A]"
          >
            {view === 'login'
              ? 'Welcome back'
              : view === 'signup'
              ? 'Create your account'
              : 'Choose an account'}
          </h1>
          <p className="text-[14.5px] text-slate-600 mt-2 leading-snug">
            {view === 'login'
              ? reason
                ? `Sign in to continue to ${reason}.`
                : 'Sign in to continue watching and uploading.'
              : view === 'signup'
              ? 'Join PlayVibe to start watching and uploading.'
              : 'Switch between your saved PlayVibe accounts.'}
          </p>
        </div>

        {/* Form & Actions */}
        <div className="space-y-4">
          {/* Active account banner if already logged in */}
          {currentUser && view === 'login' && (
            <div className="rounded-2xl bg-white/90 border border-slate-200 p-3 flex items-center justify-between gap-2.5 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <SmartImage
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 bg-white"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate flex items-center gap-1">
                    <span className="truncate">{currentUser.name}</span>
                    {currentUser.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    @{currentUser.handle}
                    {currentUser.email ? ` · ${maskEmail(currentUser.email)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  <span>Active</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    disableGoogleAutoSelect();
                    onSignOut();
                    onClose();
                  }}
                  className="min-h-[36px] px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 inline-flex items-center gap-1 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* Error & Confirmation banners */}
          {displayedError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 break-words leading-snug"
            >
              {displayedError}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 break-words leading-snug"
            >
              {statusMessage}
            </div>
          )}

          {(view === 'login' || view === 'signup') && (
            <div
              role="tablist"
              aria-label="Sign-in method"
              className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMethod === 'email'}
                disabled={isBusy}
                onClick={() => switchAuthMethod('email')}
                className={`h-10 rounded-xl text-[13.5px] font-bold transition-all disabled:opacity-60 ${
                  authMethod === 'email'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Email
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMethod === 'phone'}
                disabled={isBusy}
                onClick={() => switchAuthMethod('phone')}
                className={`h-10 rounded-xl text-[13.5px] font-bold transition-all disabled:opacity-60 ${
                  authMethod === 'phone'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Phone
              </button>
            </div>
          )}

          {(view === 'login' || view === 'signup') && authMethod === 'phone' && (
            <>
              {!otpConfirmation ? (
                <form onSubmit={handleSendOtpSubmit} noValidate className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pv-login-phone"
                      className="block text-xs font-semibold text-slate-700 pl-1"
                    >
                      Phone Number
                    </label>
                    <input
                      id="pv-login-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        clearAllErrors();
                      }}
                      disabled={isBusy}
                      className="w-full h-12 px-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[15px] font-medium tracking-wide text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60"
                    />
                    <p className="text-[11.5px] text-slate-500 pl-1">
                      Default country code <span className="font-semibold text-slate-700">+91</span>{' '}
                      (India). We&apos;ll send a 6-digit SMS OTP.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full h-12 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white font-bold text-[15px] shadow-sm shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-65"
                  >
                    {phoneLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{phoneLoading ? 'Sending OTP...' : 'Send OTP'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtpSubmit} noValidate className="space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1">
                      <label
                        htmlFor="pv-login-otp"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Enter 6-digit OTP
                      </label>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          clearPhoneRecaptcha();
                          setOtpConfirmation(null);
                          setOtpCode('');
                          clearAllErrors();
                          setStatusMessage('');
                        }}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        Change number
                      </button>
                    </div>
                    <input
                      id="pv-login-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="123456"
                      value={otpCode}
                      onChange={(e) => {
                        setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearAllErrors();
                      }}
                      disabled={isBusy}
                      className="w-full h-12 px-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[18px] font-bold tracking-[0.35em] text-center text-[#0F172A] placeholder:text-slate-300 transition-colors disabled:opacity-60"
                    />
                    <p className="text-[11.5px] text-slate-500 pl-1">
                      Sent to <span className="font-semibold text-slate-700">{otpSentTo}</span>
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy || otpCode.length !== 6}
                    className="w-full h-12 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white font-bold text-[15px] shadow-sm shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-65"
                  >
                    {phoneLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{phoneLoading ? 'Verifying OTP...' : 'Verify & Log in'}</span>
                  </button>
                </form>
              )}

              <div id="recaptcha-container" />

              {/* Divider with "or" */}
              <div className="flex items-center gap-3 py-0.5" aria-hidden="true">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={() => void handleContinueWithGoogle()}
                disabled={isBusy}
                className="w-full h-12 px-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-[14.5px] shadow-xs transition-colors flex items-center justify-center gap-3 disabled:opacity-65"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                ) : (
                  <GoogleMark className="w-5 h-5 shrink-0" />
                )}
                <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>
            </>
          )}

          {view === 'login' && authMethod === 'email' && (
            <>
              <form onSubmit={handleLoginSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pv-login-email"
                    className="block text-xs font-semibold text-slate-700 pl-1"
                  >
                    Email
                  </label>
                  <input
                    id="pv-login-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearAllErrors();
                    }}
                    disabled={isBusy}
                    className="w-full h-12 px-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[14.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pv-login-password"
                    className="block text-xs font-semibold text-slate-700 pl-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="pv-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearAllErrors();
                      }}
                      disabled={isBusy}
                      className="w-full h-12 pl-4 pr-12 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[14.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end -mt-1">
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={isBusy}
                    className="text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline py-1 transition-colors disabled:opacity-60"
                  >
                    {resetLoading ? 'Sending link...' : 'Forgot password?'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full h-12 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white font-bold text-[15px] shadow-sm shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-65"
                >
                  {emailLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{emailLoading ? 'Logging in...' : 'Log in'}</span>
                </button>
              </form>

              {/* Divider with "or" */}
              <div className="flex items-center gap-3 py-0.5" aria-hidden="true">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              {/* White bordered Continue with Google button */}
              <button
                type="button"
                onClick={() => void handleContinueWithGoogle()}
                disabled={isBusy}
                className="w-full h-12 px-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-[14.5px] shadow-xs transition-colors flex items-center justify-center gap-3 disabled:opacity-65"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                ) : (
                  <GoogleMark className="w-5 h-5 shrink-0" />
                )}
                <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              {safeSavedAccounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => switchView('accounts')}
                  className="w-full h-11 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-between px-4 transition-colors"
                >
                  <span>Saved accounts on this device ({safeSavedAccounts.length})</span>
                  <span className="text-[#2563EB] font-bold">Switch</span>
                </button>
              )}

              {/* Footer Create one link */}
              <p className="text-center text-[13.5px] text-slate-600 pt-1">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchView('signup')}
                  className="font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline transition-colors"
                >
                  Create one
                </button>
              </p>
            </>
          )}

          {view === 'signup' && authMethod === 'email' && (
            <>
              <form onSubmit={handleSignUpSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pv-signup-name"
                    className="block text-xs font-semibold text-slate-700 pl-1"
                  >
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="pv-signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setSignUpFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                    }}
                    disabled={isBusy}
                    className={`w-full h-12 px-4 rounded-2xl bg-white border outline-none text-[14.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60 ${
                      signUpFieldErrors.fullName
                        ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20'
                    }`}
                  />
                  {signUpFieldErrors.fullName && (
                    <p className="text-[11.5px] font-medium text-red-600 pl-1">
                      {signUpFieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pv-signup-email"
                    className="block text-xs font-semibold text-slate-700 pl-1"
                  >
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="pv-signup-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={signUpEmail}
                    onChange={(e) => {
                      setSignUpEmail(e.target.value);
                      setSignUpFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    disabled={isBusy}
                    className={`w-full h-12 px-4 rounded-2xl bg-white border outline-none text-[14.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60 ${
                      signUpFieldErrors.email
                        ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20'
                    }`}
                  />
                  {signUpFieldErrors.email && (
                    <p className="text-[11.5px] font-medium text-red-600 pl-1">
                      {signUpFieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pv-signup-password"
                    className="block text-xs font-semibold text-slate-700 pl-1"
                  >
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="pv-signup-password"
                      type={showSignUpPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={signUpPassword}
                      onChange={(e) => {
                        setSignUpPassword(e.target.value);
                        setSignUpFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }}
                      disabled={isBusy}
                      className={`w-full h-12 pl-4 pr-12 rounded-2xl bg-white border outline-none text-[14.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors disabled:opacity-60 ${
                        signUpFieldErrors.password
                          ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                          : 'border-slate-200 hover:border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((prev) => !prev)}
                      aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  </div>
                  {signUpFieldErrors.password && (
                    <p className="text-[11.5px] font-medium text-red-600 pl-1">
                      {signUpFieldErrors.password}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full h-12 mt-1 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white font-bold text-[15px] shadow-sm shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-65"
                >
                  {emailLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{emailLoading ? 'Creating account...' : 'Create account'}</span>
                </button>
              </form>

              <div className="flex items-center gap-3 py-0.5" aria-hidden="true">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={() => void handleContinueWithGoogle()}
                disabled={isBusy}
                className="w-full h-12 px-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-[14.5px] shadow-xs transition-colors flex items-center justify-center gap-3 disabled:opacity-65"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                ) : (
                  <GoogleMark className="w-5 h-5 shrink-0" />
                )}
                <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              <p className="text-center text-[13.5px] text-slate-600 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline transition-colors"
                >
                  Log in
                </button>
              </p>
            </>
          )}

          {view === 'accounts' && (
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-semibold text-slate-600">Saved on this device</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Private</span>
                </span>
              </div>

              <div className="divide-y divide-slate-100">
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
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SmartImage
                          src={acc.avatar}
                          alt={acc.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 bg-white"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A] truncate flex items-center gap-1">
                            <span className="truncate">{acc.name}</span>
                            {acc.verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                            )}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            @{acc.handle}
                            {acc.email ? ` · ${maskEmail(acc.email)}` : ''}
                          </p>
                        </div>
                      </div>
                      {isActive && (
                        <span className="text-[11px] font-bold text-[#2563EB] shrink-0">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    switchView('login');
                    void handleContinueWithGoogle();
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-medium text-[#0F172A]">
                    Sign in with another Google account
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
