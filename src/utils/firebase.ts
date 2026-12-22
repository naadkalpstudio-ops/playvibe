import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  ConfirmationResult,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
} from 'firebase/firestore';

setLogLevel('silent');
import { getDownloadURL, getStorage, ref, uploadBytesResumable } from 'firebase/storage';
import bundledConfig from '../../firebase-applet-config.json';
import { CommentItem, CreatorCategory, UserSession, VibePostItem, VideoItem } from '../types';
import { resolveHealthyStreamUrl } from './videoHealing';
import {
  clearExplicitSignOutFlag,
  normalizeCreatorCategory,
  parseFirebaseConfigJson,
  safeArray,
} from './db';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface CharacterItem {
  id: string;
  name: string;
  handle?: string;
  avatar?: string;
  description?: string;
  voiceStyle?: string;
  ownerId: string;
}

export interface CloudPublicUser {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  bannerUrl?: string;
  channelBio?: string;
  country?: string;
  verified?: boolean;
  vibeCount?: number;
}

interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

function getBundledConfig(): ResolvedFirebaseConfig {
  return {
    apiKey: bundledConfig.apiKey,
    authDomain: bundledConfig.authDomain,
    projectId: bundledConfig.projectId,
    storageBucket: bundledConfig.storageBucket,
    messagingSenderId: bundledConfig.messagingSenderId,
    appId: bundledConfig.appId,
    firestoreDatabaseId: bundledConfig.firestoreDatabaseId || '(default)',
  };
}

function createFirestoreInstance(appInstance: FirebaseApp, databaseId?: string): Firestore {
  const targetDbId = databaseId && databaseId !== '(default)' ? databaseId : undefined;
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  try {
    return initializeFirestore(
      appInstance,
      isBrowser
        ? {
            experimentalAutoDetectLongPolling: true,
            ignoreUndefinedProperties: true,
          }
        : {
            ignoreUndefinedProperties: true,
          },
      targetDbId
    );
  } catch {
    return targetDbId ? getFirestore(appInstance, targetDbId) : getFirestore(appInstance);
  }
}

const primaryConfig = getBundledConfig();
const primaryApp: FirebaseApp = getApps()[0] || initializeApp(primaryConfig);
export const auth: Auth = getAuth(primaryApp);
export const db: Firestore = createFirestoreInstance(primaryApp, primaryConfig.firestoreDatabaseId);
const primaryStorage = primaryConfig.storageBucket ? getStorage(primaryApp) : null;

if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {});
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}

export function withRejectTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Request timed out. Please try again.'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export async function ensureBrowserLocalPersistence(): Promise<void> {
  try {
    await withRejectTimeout(
      setPersistence(auth, browserLocalPersistence),
      5000,
      'Persistence setup timed out.'
    );
  } catch {
    // proceed cleanly if storage restricts or stalls persistence
  }
}

export interface CloudStorageUploadProgress {
  pct: number;
  speedMBps: number;
  etaSeconds: number;
  loadedBytes: number;
  totalBytes: number;
}

export function isRemoteHostedMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return false;
  return /^https?:\/\//i.test(trimmed) && trimmed.length <= 2048;
}

let firebaseStorageUnavailableInSession = false;

export function isFirebaseStorageUnavailable(): boolean {
  return firebaseStorageUnavailableInSession;
}

export async function uploadMediaBlobToCloudStorage(
  storagePath: string,
  blob: Blob,
  options?:
    | number
    | {
        stallTimeoutMs?: number;
        onProgress?: (progress: CloudStorageUploadProgress) => void;
      }
): Promise<string | null> {
  if (!primaryStorage || firebaseStorageUnavailableInSession || !blob || blob.size <= 0) return null;
  // Cap direct browser upload size at 250 MB to protect mobile memory
  if (blob.size > 250 * 1024 * 1024) return null;

  const uid = auth.currentUser?.uid || (await ensureFirebaseAuthForPublish());
  if (!uid) return null;

  const stallTimeoutMs =
    typeof options === 'number'
      ? Math.max(25000, options)
      : Math.max(25000, options?.stallTimeoutMs ?? 45000);
  const onProgress = typeof options === 'object' && options ? options.onProgress : undefined;

  const cleanPath = storagePath.replace(/^\/+/, '');
  const storageRef = ref(primaryStorage, cleanPath);
  const totalBytes = Math.max(1, blob.size);
  const startedAt = Date.now();

  return await new Promise<string | null>((resolve) => {
    let settled = false;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;
    const uploadTask = uploadBytesResumable(storageRef, blob, {
      contentType: blob.type || undefined,
    });

    const clearStall = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      clearStall();
      resolve(result);
    };

    const resetStallTimer = () => {
      clearStall();
      stallTimer = setTimeout(() => {
        try {
          uploadTask.cancel();
        } catch {
          // ignore
        }
        finish(null);
      }, stallTimeoutMs);
    };

    resetStallTimer();

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        resetStallTimer();
        const loadedBytes = Math.min(totalBytes, Math.max(0, snapshot.bytesTransferred));
        const pct = Math.min(99, Math.max(1, Math.round((loadedBytes / totalBytes) * 100)));
        const elapsedSec = Math.max(0.2, (Date.now() - startedAt) / 1000);
        const bytesPerSec = loadedBytes / elapsedSec;
        const speedMBps = bytesPerSec / (1024 * 1024);
        const remainingBytes = Math.max(0, totalBytes - loadedBytes);
        const etaSeconds = bytesPerSec > 1024 ? remainingBytes / bytesPerSec : 0;
        onProgress?.({
          pct,
          speedMBps: Number(speedMBps.toFixed(2)),
          etaSeconds,
          loadedBytes,
          totalBytes,
        });
      },
      (err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        if (
          code === 'storage/bucket-not-found' ||
          code === 'storage/project-not-found' ||
          code === 'storage/unauthorized' ||
          msg.includes('404') ||
          msg.includes('not found')
        ) {
          firebaseStorageUnavailableInSession = true;
        }
        finish(null);
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          const finalElapsedSec = Math.max(0.2, (Date.now() - startedAt) / 1000);
          onProgress?.({
            pct: 100,
            speedMBps: Number((totalBytes / (1024 * 1024) / finalElapsedSec).toFixed(2)),
            etaSeconds: 0,
            loadedBytes: totalBytes,
            totalBytes,
          });
          finish(isRemoteHostedMediaUrl(url) ? url : null);
        } catch {
          finish(null);
        }
      }
    );
  });
}

// Optional shared secondary app when Owner overrides Firebase Config JSON in Box 3
let customSyncSignature = '';
let customSyncApp: FirebaseApp | null = null;
let customSyncDb: Firestore | null = null;

function isPlaceholderProjectId(projectId?: string): boolean {
  const clean = (projectId || '').trim().toLowerCase();
  return (
    !clean ||
    clean === 'remixed-project-id' ||
    clean === 'your-project-id' ||
    clean === 'your_project_id' ||
    clean === 'placeholder'
  );
}

export function getActiveSyncFirestore(overrideConfigJson?: string): {
  firestore: Firestore;
  projectId: string;
  isCustom: boolean;
} {
  const parsed = parseFirebaseConfigJson(overrideConfigJson);
  if (
    !parsed ||
    isPlaceholderProjectId(parsed.projectId) ||
    (parsed.projectId === primaryConfig.projectId && parsed.apiKey === primaryConfig.apiKey)
  ) {
    return {
      firestore: db,
      projectId: primaryConfig.projectId,
      isCustom: false,
    };
  }
  const sig = `${parsed.projectId}|${parsed.apiKey}|${parsed.firestoreDatabaseId || ''}`;
  if (!customSyncApp || !customSyncDb || customSyncSignature !== sig) {
    const appName = `playvibe-shared-${parsed.projectId}`;
    const existing = getApps().find((a) => a.name === appName);
    customSyncApp =
      existing ||
      initializeApp(
        {
          apiKey: parsed.apiKey,
          projectId: parsed.projectId,
          authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
          storageBucket: parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`,
          messagingSenderId: parsed.messagingSenderId,
          appId: parsed.appId,
        },
        appName
      );
    customSyncDb = createFirestoreInstance(customSyncApp, parsed.firestoreDatabaseId);
    customSyncSignature = sig;
  }
  return {
    firestore: customSyncDb,
    projectId: parsed.projectId,
    isCustom: true,
  };
}

export function getDefaultFirebaseProjectId(): string {
  return primaryConfig.projectId;
}

export function getDefaultGoogleOAuthClientId(): string {
  return typeof bundledConfig.oAuthClientId === 'string' ? bundledConfig.oAuthClientId.trim() : '';
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code || '') : '';
  const msg = 'message' in error ? String((error as { message?: unknown }).message || '') : '';
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  );
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  silentFallback = false
): void {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  if (isPermissionDeniedError(error) || silentFallback) {
    console.warn('Firestore gracefully handled error: ', JSON.stringify(errInfo));
    return;
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let primaryConnectionVerified = false;
let inFlightConnectionTest: Promise<boolean> | null = null;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testConnection(overrideConfigJson?: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  const { firestore, isCustom } = getActiveSyncFirestore(overrideConfigJson);
  if (!isCustom && primaryConnectionVerified) return true;
  if (!isCustom && inFlightConnectionTest) return inFlightConnectionTest;

  const runCheck = async (): Promise<boolean> => {
    try {
      if (typeof auth.authStateReady === 'function') {
        await withTimeout(auth.authStateReady(), 3000, undefined);
      }
    } catch {
      // proceed with connection check even if auth readiness throws
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timedOut = Symbol('timeout');
      const result = await Promise.race([
        getDocFromServer(doc(firestore, 'test', 'connection')),
        new Promise<typeof timedOut>((resolve) => {
          timer = setTimeout(() => resolve(timedOut), 4500);
        }),
      ]);
      if (result === timedOut) {
        return false;
      }
      if (!isCustom) primaryConnectionVerified = true;
      return true;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (
        (code === 'permission-denied' || code === 'not-found') &&
        !msg.includes('database') &&
        !msg.includes('does not exist')
      ) {
        if (!isCustom) primaryConnectionVerified = true;
        return true;
      }
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  if (!isCustom) {
    inFlightConnectionTest = runCheck().finally(() => {
      inFlightConnectionTest = null;
    });
    return inFlightConnectionTest;
  }
  return runCheck();
}
void testConnection();

export function toValidFirestoreId(raw: string, prefix = 'id'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || fallback;
}

export function isMobileOrStandaloneAuthEnv(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isStandalonePwa =
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    (navigator as { standalone?: boolean }).standalone === true;
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return isStandalonePwa || isMobileDevice;
}

export const GOOGLE_WEB_CLIENT_ID =
  '5807367074-rbrc413b9965fdajmvv33v3or75dntcm.apps.googleusercontent.com';

export interface DecodedGoogleIdProfile {
  sub: string;
  email?: string;
  name: string;
  picture?: string;
}

export interface GoogleGsiPromptNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
  getNotDisplayedReason?: () => string;
  getSkippedReason?: () => string;
}

export interface GoogleGsiGlobal {
  accounts?: {
    id?: {
      initialize: (cfg: {
        client_id: string;
        callback: (res: { credential?: string }) => void;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        use_fedcm_for_prompt?: boolean;
        use_fedcm_for_button?: boolean;
      }) => void;
      prompt: (cb?: (notification: GoogleGsiPromptNotification) => void) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme?: 'outline' | 'filled_blue' | 'filled_black';
          size?: 'large' | 'medium' | 'small';
          type?: 'standard' | 'icon';
          shape?: 'rectangular' | 'pill' | 'circle' | 'square';
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
          logo_alignment?: 'left' | 'center';
          width?: number | string;
        }
      ) => void;
      disableAutoSelect?: () => void;
    };
    oauth2?: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (res: { access_token?: string; error?: string }) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => {
        requestAccessToken: (override?: { prompt?: string }) => void;
      };
    };
  };
}

let fedCmDisabledInSession = true;

export function disableFedCmForSession(): void {
  fedCmDisabledInSession = true;
}

export function isFedCmAllowedInDocument(): boolean {
  // Always use standard Firebase OAuth2 popup / GSI token-client account picker
  // rather than FedCM One Tap so embedded iframes, WebViews, PWAs, and browsers
  // with identity-credentials-get disabled never emit FedCM NotAllowedError.
  if (fedCmDisabledInSession) return false;
  return false;
}

export function decodeGoogleIdTokenJwt(idToken: string): DecodedGoogleIdProfile | null {
  try {
    const parts = idToken.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonStr = new TextDecoder('utf-8').decode(bytes);
    const payload = JSON.parse(jsonStr) as {
      sub?: string;
      email?: string;
      name?: string;
      given_name?: string;
      picture?: string;
    };
    if (!payload.sub && !payload.email) return null;
    const cleanEmail = payload.email ? payload.email.trim().toLowerCase() : undefined;
    const cleanName =
      payload.name?.trim() ||
      payload.given_name?.trim() ||
      (cleanEmail ? cleanEmail.split('@')[0] : 'PlayVibe Creator');
    return {
      sub: payload.sub || cleanEmail || `g-${Date.now()}`,
      email: cleanEmail,
      name: cleanName,
      picture: typeof payload.picture === 'string' && payload.picture ? payload.picture : undefined,
    };
  } catch {
    return null;
  }
}

export function ensureGoogleIdentityScript(timeoutMs = 3500): Promise<GoogleGsiGlobal | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const win = window as unknown as { google?: GoogleGsiGlobal };
  if (win.google?.accounts?.id) {
    return Promise.resolve(win.google);
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (val: GoogleGsiGlobal | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(val);
    };
    const timer = window.setTimeout(() => {
      done(win.google?.accounts?.id ? win.google : null);
    }, timeoutMs);

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      const poll = window.setInterval(() => {
        if (win.google?.accounts?.id) {
          window.clearInterval(poll);
          done(win.google);
        }
      }, 60);
      window.setTimeout(() => window.clearInterval(poll), timeoutMs);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onload = () => done(win.google?.accounts?.id ? win.google : null);
    script.onerror = () => done(null);
    document.head.appendChild(script);
  });
}

export async function signInWithGoogleIdCredential(idToken: string): Promise<FirebaseUser | null> {
  if (!idToken) return null;
  clearExplicitSignOutFlag();
  try {
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(auth, credential);
    return result.user;
  } catch {
    return null;
  }
}

export async function signInWithGoogleAccessToken(accessToken: string): Promise<FirebaseUser | null> {
  if (!accessToken) return null;
  clearExplicitSignOutFlag();
  try {
    const credential = GoogleAuthProvider.credential(null, accessToken);
    const result = await signInWithCredential(auth, credential);
    return result.user;
  } catch {
    return null;
  }
}

export function disableGoogleAutoSelect(): void {
  if (typeof window === 'undefined') return;
  try {
    const win = window as unknown as { google?: GoogleGsiGlobal };
    win.google?.accounts?.id?.disableAutoSelect?.();
  } catch {
    // ignore
  }
}

const GOOGLE_REDIRECT_GUARD_KEY = 'playvibe_google_redirect_attempted';

// ---- Google Auth (Direct Popup Account Picker with Mobile Redirect Fallback) ----
export async function signInWithGoogleAccountPicker(options?: {
  allowRedirectFallback?: boolean;
}): Promise<FirebaseUser | null> {
  clearExplicitSignOutFlag();
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });

  const allowRedirectFallback = options?.allowRedirectFallback ?? true;
  const isMobile =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  await ensureBrowserLocalPersistence();

  if (isMobile) {
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_GUARD_KEY, '1');
    } catch {
      // ignore
    }
    await signInWithRedirect(auth, provider);
    return null;
  }

  try {
    const result = await signInWithPopup(auth, provider);
    try {
      sessionStorage.removeItem(GOOGLE_REDIRECT_GUARD_KEY);
    } catch {
      // ignore
    }
    return result.user;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';

    const shouldFallbackToRedirect = allowRedirectFallback && code === 'auth/popup-blocked';

    let isTopWindow = false;
    try {
      isTopWindow = typeof window !== 'undefined' && window.self === window.top;
    } catch {
      isTopWindow = false;
    }

    let alreadyAttempted = false;
    try {
      alreadyAttempted = sessionStorage.getItem(GOOGLE_REDIRECT_GUARD_KEY) === '1';
    } catch {
      alreadyAttempted = false;
    }

    if (shouldFallbackToRedirect && isTopWindow && !alreadyAttempted) {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_GUARD_KEY, '1');
      } catch {
        // ignore
      }
      await ensureBrowserLocalPersistence();
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

// ---- Email & Password Auth (browserLocalPersistence, 15s timeout, non-blocking profile) ----
export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<FirebaseUser> {
  clearExplicitSignOutFlag();
  await ensureBrowserLocalPersistence();
  const credential = await withRejectTimeout(
    signInWithEmailAndPassword(auth, email.trim(), password),
    15000,
    'Login timed out after 15 seconds. Please check your connection and try again.'
  );
  return credential.user;
}

export async function signUpWithEmailPassword(
  fullName: string,
  email: string,
  password: string
): Promise<FirebaseUser> {
  clearExplicitSignOutFlag();
  await ensureBrowserLocalPersistence();
  const credential = await withRejectTimeout(
    createUserWithEmailAndPassword(auth, email.trim(), password),
    15000,
    'Sign-up timed out after 15 seconds. Please check your connection and try again.'
  );
  const cleanName = fullName.trim();
  if (cleanName) {
    // Never block signup completion on updateProfile.
    void updateProfile(credential.user, { displayName: cleanName }).catch(() => {});
  }
  return credential.user;
}

export async function sendAccountPasswordReset(email: string): Promise<void> {
  await withRejectTimeout(
    sendPasswordResetEmail(auth, email.trim()),
    15000,
    'Password reset request timed out. Please try again.'
  );
}

// ---- Phone Number OTP Auth (RecaptchaVerifier + signInWithPhoneNumber) ----
declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier | null;
  }
}

export function normalizePhoneNumberForOtp(
  rawInput: string,
  defaultCountryCode = '+91'
): string {
  const trimmed = rawInput.trim().replace(/[\s\-()]+/g, '');
  if (!trimmed) {
    throw new Error('Please enter your phone number.');
  }
  let normalized = trimmed;
  if (normalized.startsWith('+')) {
    normalized = `+${normalized.slice(1).replace(/\D/g, '')}`;
  } else {
    const digitsOnly = normalized.replace(/\D/g, '');
    if (!digitsOnly) {
      throw new Error('Please enter a valid phone number.');
    }
    if (defaultCountryCode === '+91' && digitsOnly.length === 10) {
      normalized = `+91${digitsOnly}`;
    } else if (defaultCountryCode === '+91' && digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
      normalized = `+91${digitsOnly.slice(1)}`;
    } else if (defaultCountryCode === '+91' && digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
      normalized = `+${digitsOnly}`;
    } else {
      normalized = `${defaultCountryCode}${digitsOnly}`;
    }
  }
  if (!/^\+\d{10,15}$/.test(normalized)) {
    throw new Error('Enter a valid phone number including country code (e.g. +916303517769).');
  }
  return normalized;
}

export function clearPhoneRecaptcha(containerId = 'recaptcha-container'): void {
  if (typeof window !== 'undefined' && window.recaptchaVerifier) {
    try {
      window.recaptchaVerifier.clear();
    } catch {
      // ignore verifier teardown errors
    }
    window.recaptchaVerifier = null;
  }
  if (typeof document !== 'undefined') {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = '';
    if (containerId !== 'recaptcha-container') {
      const defaultEl = document.getElementById('recaptcha-container');
      if (defaultEl) defaultEl.innerHTML = '';
    }
    // Remove any orphaned full-screen reCAPTCHA challenge overlay left behind on error/timeout.
    for (const child of Array.from(document.body.children)) {
      if (
        child.tagName === 'DIV' &&
        child.id !== 'root' &&
        child.querySelector('iframe[src*="recaptcha/api2/bframe"], iframe[src*="recaptcha/enterprise/bframe"]')
      ) {
        child.remove();
      }
    }
  }
}

export async function sendPhoneOtp(
  rawPhone: string,
  containerId = 'recaptcha-container'
): Promise<{ confirmation: ConfirmationResult; phoneNumber: string }> {
  clearExplicitSignOutFlag();
  const phoneNumber = normalizePhoneNumberForOtp(rawPhone, '+91');
  await ensureBrowserLocalPersistence();

  // Always clear any existing window.recaptchaVerifier and wipe the container DOM first.
  clearPhoneRecaptcha(containerId);

  if (typeof document === 'undefined' || !document.getElementById(containerId)) {
    throw new Error('Verification container is not ready. Please try again.');
  }

  try {
    const containerEl = document.getElementById(containerId);
    if (!containerEl) {
      throw new Error('Verification container is not ready. Please try again.');
    }
    containerEl.innerHTML = '';
    const freshMount = document.createElement('div');
    freshMount.setAttribute('data-recaptcha-mount', String(Date.now()));
    containerEl.appendChild(freshMount);

    const verifier = new RecaptchaVerifier(auth, freshMount, {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => {
        clearPhoneRecaptcha(containerId);
      },
    });
    if (typeof window !== 'undefined') {
      window.recaptchaVerifier = verifier;
    }

    const activeVerifier =
      (typeof window !== 'undefined' && window.recaptchaVerifier) || verifier;

    const confirmation = await withRejectTimeout(
      signInWithPhoneNumber(auth, phoneNumber, activeVerifier),
      45000,
      'auth/timeout: Phone OTP request timed out after 45 seconds. Please check your connection and try again.'
    );
    return { confirmation, phoneNumber };
  } catch (err) {
    clearPhoneRecaptcha(containerId);
    throw err;
  }
}

export async function verifyPhoneOtp(
  confirmation: ConfirmationResult,
  rawCode: string
): Promise<FirebaseUser> {
  const code = rawCode.replace(/\D/g, '').trim();
  if (code.length !== 6) {
    throw new Error('Please enter the 6-digit OTP code.');
  }
  clearExplicitSignOutFlag();
  await ensureBrowserLocalPersistence();
  const credential = await withRejectTimeout(
    confirmation.confirm(code),
    45000,
    'auth/timeout: OTP verification timed out after 45 seconds. Please try again.'
  );
  clearPhoneRecaptcha();
  return credential.user;
}

export async function ensureFirebaseAuthForPublish(): Promise<string | null> {
  try {
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }
  } catch {
    // proceed cleanly
  }
  return auth.currentUser?.uid || null;
}

export async function consumeGoogleRedirectResultDetailed(): Promise<{
  user: FirebaseUser | null;
  errorMessage: string | null;
}> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const res = await Promise.race([
      getRedirectResult(auth),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 8000);
      }),
    ]);
    try {
      sessionStorage.removeItem(GOOGLE_REDIRECT_GUARD_KEY);
    } catch {
      // ignore
    }
    const user = res && typeof res === 'object' && 'user' in res ? res.user || null : null;
    if (user) clearExplicitSignOutFlag();
    return { user, errorMessage: null };
  } catch (err: unknown) {
    try {
      sessionStorage.removeItem(GOOGLE_REDIRECT_GUARD_KEY);
    } catch {
      // ignore
    }
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : 'auth/redirect-error';
    const message =
      err instanceof Error ? err.message : String(err || 'Google redirect sign-in failed.');
    return { user: null, errorMessage: `${code}: ${message}` };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function consumeGoogleRedirectResult(): Promise<FirebaseUser | null> {
  const { user } = await consumeGoogleRedirectResultDetailed();
  return user;
}

export async function signOutFirebase(): Promise<void> {
  disableGoogleAutoSelect();
  try {
    await signOut(auth);
  } catch {
    // ignore signout error if offline
  }
}

export function subscribeFirebaseAuthState(
  onUser: (user: FirebaseUser | null) => void
): () => void {
  return onAuthStateChanged(auth, onUser);
}

async function waitForAuthUid(timeoutMs = 2500): Promise<string | null> {
  if (auth.currentUser?.uid) return auth.currentUser.uid;
  try {
    if (typeof auth.authStateReady === 'function') {
      await withTimeout(auth.authStateReady(), timeoutMs, undefined);
    }
  } catch {
    // proceed
  }
  return auth.currentUser?.uid || null;
}

// ---- User Profile & Private PII Split Sync ----
export async function syncUserProfileToCloud(session: UserSession): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !session) return;
  const safeId = toValidFirestoreId(uid, 'user');
  const publicPath = `users/${safeId}`;
  const privatePath = `users/${safeId}/private/account`;

  try {
    const safeAvatar =
      session.avatar && !session.avatar.startsWith('blob:') && session.avatar.length <= 2048
        ? session.avatar
        : '';
    const safeBanner =
      session.bannerUrl &&
      !session.bannerUrl.startsWith('blob:') &&
      session.bannerUrl.length <= 2048
        ? session.bannerUrl
        : '';
    const rawHandle = clampString((session.handle || '').replace(/^@+/, ''), 32, 'creator');
    const safeHandle = rawHandle.length >= 3 ? rawHandle : `${rawHandle}creator`.slice(0, 32);

    const userDocRef = doc(db, 'users', safeId);
    let docExists = false;
    try {
      const existingSnap = await getDoc(userDocRef);
      docExists = existingSnap.exists();
    } catch {
      docExists = false;
    }

    if (docExists) {
      await updateDoc(userDocRef, {
        uid: safeId,
        name: clampString(session.name, 120, 'PlayVibe Creator'),
        handle: safeHandle,
        ...(safeAvatar ? { avatar: safeAvatar } : {}),
        ...(safeBanner ? { bannerUrl: safeBanner } : {}),
        channelBio: clampString(session.channelBio, 1000, ''),
        country: clampString(session.country, 64, 'India'),
        vibeCount: Math.max(0, Math.floor(Number(session.vibeCount) || 0)),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userDocRef, {
        id: safeId,
        uid: safeId,
        name: clampString(session.name, 120, 'PlayVibe Creator'),
        handle: safeHandle,
        avatar: safeAvatar,
        bannerUrl: safeBanner,
        channelBio: clampString(session.channelBio, 1000, ''),
        country: clampString(session.country, 64, 'India'),
        verified: false,
        vibeCount: Math.max(0, Math.floor(Number(session.vibeCount) || 0)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath, true);
  }

  try {
    await setDoc(
      doc(db, 'users', safeId, 'private', 'account'),
      {
        uid: safeId,
        ...(session.email ? { email: clampString(session.email.toLowerCase(), 254) } : {}),
        ...(session.businessEmail ? { businessEmail: clampString(session.businessEmail, 254) } : {}),
        ...(session.upiId ? { upiId: clampString(session.upiId, 120) } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath, true);
  }
}

function isPublicVisibilityValue(vis: unknown): boolean {
  return vis === 'public' || vis === 'Public 🌐';
}

function extractMillis(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return undefined;
    }
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function getVideoSortTimestamp(
  v: Pick<VideoItem, 'createdAt' | 'timestamp' | 'uploadedAtMs'>
): number {
  const c = v.createdAt as { toMillis?: () => number } | number | string | undefined;
  if (c && typeof c === 'object' && typeof c.toMillis === 'function') {
    try {
      const ms = c.toMillis();
      if (Number.isFinite(ms)) return ms;
    } catch {
      // ignore
    }
  }
  const cMs = extractMillis(c);
  if (cMs && Number.isFinite(cMs)) return cMs;
  if (typeof v.timestamp === 'number' && Number.isFinite(v.timestamp)) return v.timestamp;
  if (typeof v.uploadedAtMs === 'number' && Number.isFinite(v.uploadedAtMs)) return v.uploadedAtMs;
  return 0;
}

// ---- Cloud Video Normalization & Write/Delete ----
function docToVideoItem(raw: Record<string, unknown>, docId: string): VideoItem | null {
  const videoUrl =
    typeof raw.videoUrl === 'string' && raw.videoUrl.trim()
      ? raw.videoUrl.trim()
      : typeof raw.url === 'string' && raw.url.trim()
      ? raw.url.trim()
      : '';
  if (!videoUrl) return null;
  const type = raw.type === 'short' || raw.isShort === true ? 'short' : 'long';
  const category = normalizeCreatorCategory(
    typeof raw.category === 'string' ? raw.category : undefined,
    {
      isShort: type === 'short',
      isLive: Boolean(raw.isLive),
      isFullMovie: Boolean(raw.isFullMovie),
      language: typeof raw.language === 'string' ? raw.language : undefined,
    }
  ) as Exclude<CreatorCategory, 'All'>;

  const creatorUid =
    typeof raw.creatorUid === 'string' && raw.creatorUid
      ? raw.creatorUid
      : typeof raw.ownerId === 'string'
      ? raw.ownerId
      : undefined;
  const creatorName =
    typeof raw.uploaderName === 'string' && raw.uploaderName
      ? raw.uploaderName
      : typeof raw.creatorName === 'string' && raw.creatorName
      ? raw.creatorName
      : typeof raw.channelName === 'string' && raw.channelName
      ? raw.channelName
      : 'Creator';
  const creatorHandle =
    typeof raw.creatorHandle === 'string' && raw.creatorHandle
      ? raw.creatorHandle
      : typeof raw.channelHandle === 'string' && raw.channelHandle
      ? raw.channelHandle
      : 'creator';
  const creatorAvatar =
    typeof raw.uploaderPhoto === 'string' && raw.uploaderPhoto
      ? raw.uploaderPhoto
      : typeof raw.creatorAvatar === 'string' && raw.creatorAvatar
      ? raw.creatorAvatar
      : typeof raw.channelAvatar === 'string'
      ? raw.channelAvatar
      : '';
  const uploadedAtMs =
    extractMillis(raw.createdAt) ??
    extractMillis(raw.timestamp) ??
    (Number.isFinite(Number(raw.uploadedAtMs)) ? Number(raw.uploadedAtMs) : undefined) ??
    extractMillis(raw.updatedAt) ??
    0;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    title: typeof raw.title === 'string' && raw.title ? raw.title : 'Untitled Video',
    description: typeof raw.description === 'string' ? raw.description : '',
    videoUrl: resolveHealthyStreamUrl(videoUrl),
    youtubeId: typeof raw.youtubeId === 'string' ? raw.youtubeId : undefined,
    thumbnailUrl: typeof raw.thumbnailUrl === 'string' ? raw.thumbnailUrl : '',
    durationSec: Number.isFinite(Number(raw.durationSec ?? raw.duration)) && Number(raw.durationSec ?? raw.duration) > 0 ? Number(raw.durationSec ?? raw.duration) : 18,
    durationLabel: typeof raw.durationLabel === 'string' && raw.durationLabel ? raw.durationLabel : '0:18',
    clipDurationSec:
      Number(raw.clipDurationSec) === 15 || Number(raw.clipDurationSec) === 30 || Number(raw.clipDurationSec) === 60
        ? (Number(raw.clipDurationSec) as 15 | 30 | 60)
        : undefined,
    trimStart: Number.isFinite(Number(raw.trimStart)) ? Math.max(0, Number(raw.trimStart)) : undefined,
    trimEnd: Number.isFinite(Number(raw.trimEnd)) && Number(raw.trimEnd) > 0 ? Number(raw.trimEnd) : undefined,
    trimStartSec: Number.isFinite(Number(raw.trimStartSec ?? raw.trimStart)) ? Math.max(0, Number(raw.trimStartSec ?? raw.trimStart)) : undefined,
    trimEndSec: Number.isFinite(Number(raw.trimEndSec ?? raw.trimEnd)) && Number(raw.trimEndSec ?? raw.trimEnd) > 0 ? Number(raw.trimEndSec ?? raw.trimEnd) : undefined,
    type,
    isShort: type === 'short',
    isFullMovie: Boolean(raw.isFullMovie),
    isLive: Boolean(raw.isLive),
    isFeatured: Boolean(raw.isFeatured),
    audioTitle: typeof raw.audioTitle === 'string' ? raw.audioTitle : undefined,
    shortSoundTitle: typeof raw.shortSoundTitle === 'string' ? raw.shortSoundTitle : undefined,
    shortSoundUrl:
      typeof raw.shortSoundUrl === 'string' ? resolveHealthyStreamUrl(raw.shortSoundUrl) : undefined,
    category,
    language: typeof raw.language === 'string' && raw.language ? raw.language : 'English',
    channelId:
      typeof raw.channelId === 'string' && raw.channelId
        ? raw.channelId
        : String(creatorUid || 'ch-creator'),
    channelName: typeof raw.channelName === 'string' && raw.channelName ? raw.channelName : creatorName,
    channelHandle:
      typeof raw.channelHandle === 'string' && raw.channelHandle ? raw.channelHandle : creatorHandle,
    channelAvatar: typeof raw.channelAvatar === 'string' && raw.channelAvatar ? raw.channelAvatar : creatorAvatar,
    channelVerified: Boolean(raw.channelVerified),
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : creatorUid,
    creatorUid,
    creatorName,
    creatorHandle,
    creatorAvatar,
    uploaderName: typeof raw.uploaderName === 'string' && raw.uploaderName ? raw.uploaderName : creatorName,
    uploaderPhoto: typeof raw.uploaderPhoto === 'string' ? raw.uploaderPhoto : creatorAvatar,
    visibility:
      raw.visibility === 'Private 🔒' ||
      raw.visibility === 'private'
        ? 'Private 🔒'
        : raw.visibility === 'Unlisted 🔗' ||
          raw.visibility === 'unlisted'
        ? 'Unlisted 🔗'
        : raw.visibility === 'Schedule ⏰' ||
          raw.visibility === 'scheduled'
        ? 'Schedule ⏰'
        : raw.visibility === 'public'
        ? 'public'
        : 'Public 🌐',
    status:
      raw.status === 'draft' || raw.status === 'scheduled' || raw.status === 'published'
        ? raw.status
        : raw.isDraft
        ? 'draft'
        : 'published',
    scheduledAt: typeof raw.scheduledAt === 'string' ? raw.scheduledAt : undefined,
    views: Number.isFinite(Number(raw.views)) ? Math.max(0, Math.floor(Number(raw.views))) : 0,
    likes: Number.isFinite(Number(raw.likes)) ? Math.max(0, Math.floor(Number(raw.likes))) : 0,
    dislikes: Number.isFinite(Number(raw.dislikes)) ? Math.max(0, Math.floor(Number(raw.dislikes))) : 0,
    fires: Number.isFinite(Number(raw.fires)) ? Math.max(0, Math.floor(Number(raw.fires))) : 0,
    publishedAt: typeof raw.publishedAt === 'string' && raw.publishedAt ? raw.publishedAt : 'Recently',
    uploadedAtMs,
    timestamp: extractMillis(raw.timestamp) ?? uploadedAtMs,
    createdAt: raw.createdAt,
    hashtags: safeArray<string>(raw.hashtags),
    tags: safeArray<string>(raw.tags),
    isAIGenerated: Boolean(raw.isAIGenerated) || raw.contentType === 'ai',
    isKidsSafe: typeof raw.isKidsSafe === 'boolean' ? raw.isKidsSafe : raw.audience === 'kids' ? true : undefined,
    isAgeRestricted: typeof raw.isAgeRestricted === 'boolean' ? raw.isAgeRestricted : undefined,
    audience: raw.audience === 'kids' || raw.audience === 'general' ? raw.audience : raw.isKidsSafe ? 'kids' : 'general',
    contentType: raw.contentType === 'ai' || raw.contentType === 'real' ? raw.contentType : raw.isAIGenerated ? 'ai' : 'real',
    duration: Number.isFinite(Number(raw.duration)) ? Number(raw.duration) : Number.isFinite(Number(raw.durationSec)) ? Number(raw.durationSec) : undefined,
    cloudinaryPublicId: typeof raw.cloudinaryPublicId === 'string' ? raw.cloudinaryPublicId : undefined,
    isUserUpload: raw.isUserUpload !== false,
    isDraft: Boolean(raw.isDraft),
    hasLocalBlob: false,
    hasLocalThumbBlob: false,
    hasLocalSoundBlob: false,
  };
}

export async function pushCloudVideoSDK(
  video: VideoItem,
  overrideConfigJson?: string
): Promise<boolean> {
  const uid = auth.currentUser?.uid || (await ensureFirebaseAuthForPublish());
  if (!uid) return false;
  if (!isRemoteHostedMediaUrl(video.videoUrl)) {
    return false;
  }
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const videoId = toValidFirestoreId(video.id, 'vid');
  const path = `videos/${videoId}`;
  const videoDocRef = doc(firestore, 'videos', videoId);
  const safeUid = toValidFirestoreId(uid, 'user');

  const safeThumb =
    video.thumbnailUrl &&
    !video.thumbnailUrl.startsWith('blob:') &&
    !video.thumbnailUrl.startsWith('data:') &&
    video.thumbnailUrl.length <= 2048
      ? video.thumbnailUrl
      : '';
  const safeAvatar =
    video.channelAvatar &&
    !video.channelAvatar.startsWith('blob:') &&
    video.channelAvatar.length <= 2048
      ? video.channelAvatar
      : '';

  const rawVis = String(video.visibility || '').trim().toLowerCase();
  const isExplicitPrivate = rawVis === 'private' || rawVis.startsWith('private');
  const normalizedVisibility = isExplicitPrivate ? 'Private 🔒' : 'public';
  const normalizedStatus = video.isDraft ? 'draft' : 'published';
  const nowMs = Math.floor(Number(video.timestamp ?? video.uploadedAtMs) || Date.now());

  try {
    let docExists = false;
    let existingOwnerId: string | null = null;
    let hasCreatedAt = false;
    try {
      const existingSnap = await getDoc(videoDocRef);
      if (existingSnap.exists()) {
        docExists = true;
        const d = existingSnap.data();
        hasCreatedAt = Boolean(d?.createdAt);
        existingOwnerId =
          typeof d?.ownerId === 'string' && d.ownerId
            ? d.ownerId
            : typeof d?.creatorUid === 'string' && d.creatorUid
            ? d.creatorUid
            : null;
      }
    } catch {
      docExists = false;
    }

    if (docExists && existingOwnerId && existingOwnerId !== safeUid) {
      return false;
    }

    const creatorName = clampString(
      video.uploaderName || video.creatorName || video.channelName,
      120,
      'Creator'
    );
    const creatorHandle = clampString(
      (video.creatorHandle || video.channelHandle || 'creator').replace(/^@+/, ''),
      64,
      'creator'
    );
    const uploaderPhoto =
      video.uploaderPhoto &&
      !video.uploaderPhoto.startsWith('blob:') &&
      video.uploaderPhoto.length <= 2048
        ? video.uploaderPhoto
        : safeAvatar;

    const mutablePayload = {
      title: clampString(video.title, 200, 'Untitled Video'),
      description: clampString(video.description, 5000, ''),
      videoUrl: clampString(video.videoUrl, 2048),
      ...(video.youtubeId ? { youtubeId: clampString(video.youtubeId, 64) } : {}),
      thumbnailUrl: safeThumb,
      durationSec: Math.min(86400, Math.max(0, Number(video.durationSec) || 18)),
      duration: Math.min(86400, Math.max(0, Number(video.duration ?? video.durationSec) || 18)),
      durationLabel: clampString(video.durationLabel, 32, '0:18'),
      ...(video.clipDurationSec === 15 || video.clipDurationSec === 30 || video.clipDurationSec === 60
        ? { clipDurationSec: video.clipDurationSec }
        : {}),
      ...(typeof video.trimStart === 'number' && Number.isFinite(video.trimStart)
        ? { trimStart: Math.min(86400, Math.max(0, video.trimStart)) }
        : {}),
      ...(typeof video.trimEnd === 'number' && Number.isFinite(video.trimEnd) && video.trimEnd > 0
        ? { trimEnd: Math.min(86400, Math.max(0, video.trimEnd)) }
        : {}),
      type: video.type === 'short' || video.isShort ? 'short' : 'long',
      isShort: Boolean(video.type === 'short' || video.isShort),
      isFullMovie: Boolean(video.isFullMovie),
      isLive: Boolean(video.isLive),
      category: clampString(video.category, 64, 'Vlogs'),
      language: clampString(video.language, 64, 'English'),
      audience: video.audience === 'kids' ? 'kids' : 'general',
      contentType: video.contentType === 'ai' || video.isAIGenerated ? 'ai' : 'real',
      ...(video.cloudinaryPublicId ? { cloudinaryPublicId: clampString(video.cloudinaryPublicId, 256) } : {}),
      channelId: toValidFirestoreId(video.channelId || safeUid, 'ch'),
      channelName: creatorName,
      channelHandle: creatorHandle,
      channelAvatar: safeAvatar,
      channelVerified: Boolean(video.channelVerified),
      creatorName,
      creatorHandle,
      creatorAvatar: safeAvatar,
      uploaderName: creatorName,
      uploaderPhoto,
      visibility: normalizedVisibility,
      status: normalizedStatus,
      ...(video.scheduledAt ? { scheduledAt: clampString(video.scheduledAt, 64) } : {}),
      views: Math.max(0, Math.floor(Number(video.views) || 0)),
      likes: Math.max(0, Math.floor(Number(video.likes) || 0)),
      dislikes: Math.max(0, Math.floor(Number(video.dislikes) || 0)),
      fires: Math.max(0, Math.floor(Number(video.fires) || 0)),
      publishedAt: clampString(video.publishedAt, 64, 'Just now'),
      uploadedAtMs: nowMs,
      timestamp: nowMs,
      hashtags: safeArray<string>(video.hashtags)
        .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
        .slice(0, 20),
      tags: safeArray<string>(video.tags)
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .slice(0, 30),
      isAIGenerated: Boolean(video.isAIGenerated || video.contentType === 'ai'),
      isKidsSafe: Boolean(video.isKidsSafe || video.audience === 'kids'),
      isAgeRestricted: Boolean(video.isAgeRestricted),
      isUserUpload: true,
      isDraft: Boolean(video.isDraft),
      ...(!hasCreatedAt ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    };

    if (docExists) {
      await updateDoc(videoDocRef, mutablePayload);
    } else {
      await setDoc(
        videoDocRef,
        {
          ...mutablePayload,
          id: videoId,
          ownerId: safeUid,
          creatorUid: safeUid,
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, true);
    return false;
  }
}

export async function deleteCloudVideoSDK(
  videoId: string,
  overrideConfigJson?: string
): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !videoId) return;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const safeId = toValidFirestoreId(videoId, 'vid');
  try {
    await deleteDoc(doc(firestore, 'videos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `videos/${safeId}`, true);
  }
}

function isFeedVisibleVideoItem(raw: Record<string, unknown>, item: VideoItem): boolean {
  if (raw.isDraft === true || item.isDraft) return false;
  if (raw.status === 'draft' || item.status === 'draft') return false;
  const rawVis = typeof raw.visibility === 'string' ? raw.visibility.trim().toLowerCase() : '';
  if (rawVis === 'private' || rawVis.startsWith('private')) {
    return false;
  }
  if (item.visibility === 'Private 🔒') return false;
  return true;
}

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

function decodeFirestoreRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('doubleValue' in val) return val.doubleValue;
  if ('integerValue' in val) {
    const n = Number(val.integerValue);
    return Number.isFinite(n) ? n : 0;
  }
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map((v) => decodeFirestoreRestValue(v))
      : [];
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreRestFields(
  fields: Record<string, FirestoreRestValue> | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreRestValue(v);
  }
  return out;
}

async function runFirestoreRestCollectionQuery(
  collectionId: string,
  overrideConfigJson?: string,
  limitCount?: number
): Promise<Array<{ id: string; data: Record<string, unknown> }> | null> {
  if (typeof fetch !== 'function') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const parsed = parseFirebaseConfigJson(overrideConfigJson);
  const useCustom = parsed && !isPlaceholderProjectId(parsed.projectId);
  const projectId = useCustom ? parsed.projectId : primaryConfig.projectId;
  const databaseId =
    (useCustom ? parsed.firestoreDatabaseId : primaryConfig.firestoreDatabaseId) || '(default)';
  const apiKey = useCustom ? parsed.apiKey : primaryConfig.apiKey;
  if (!projectId) return null;

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents:runQuery${
    apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''
  }`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const idToken = !useCustom ? await auth.currentUser?.getIdToken?.() : undefined;
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    } catch {
      // unauthenticated public read
    }

    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId }],
    };
    if (typeof limitCount === 'number' && limitCount > 0) {
      structuredQuery.limit = limitCount;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ structuredQuery }),
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      document?: { name?: string; fields?: Record<string, FirestoreRestValue> };
    }>;
    if (!Array.isArray(rows)) return null;

    const docs: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const row of rows) {
      const docObj = row?.document;
      if (!docObj?.name) continue;
      const parts = docObj.name.split('/');
      const docId = parts[parts.length - 1] || '';
      if (!docId) continue;
      docs.push({
        id: docId,
        data: decodeFirestoreRestFields(docObj.fields),
      });
    }
    return docs;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const PUBLIC_VIDEOS_QUERY_LIMIT = 100;

export async function fetchPublicVideosOnceSDK(
  overrideConfigJson?: string
): Promise<VideoItem[]> {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const byId = new Map<string, VideoItem>();
  let sdkSucceeded = false;

  const collectSnap = (snap: {
    forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
  }) => {
    snap.forEach((d) => {
      const raw = d.data() as Record<string, unknown>;
      const item = docToVideoItem(raw, d.id);
      if (item && isFeedVisibleVideoItem(raw, item) && isRemoteHostedMediaUrl(item.videoUrl)) {
        byId.set(item.id, item);
      }
    });
  };

  try {
    const orderedQuery = query(
      collection(firestore, 'videos'),
      orderBy('createdAt', 'desc'),
      limit(PUBLIC_VIDEOS_QUERY_LIMIT)
    );
    const snap = await withTimeout(getDocs(orderedQuery), 4500, null);
    if (snap) {
      sdkSucceeded = true;
      collectSnap(snap);
    }
    // Also pick up any legacy documents created before `createdAt` was enforced
    const legacySnap = await withTimeout(
      getDocs(query(collection(firestore, 'videos'), limit(PUBLIC_VIDEOS_QUERY_LIMIT))),
      4500,
      null
    );
    if (legacySnap) {
      sdkSucceeded = true;
      legacySnap.forEach((d) => {
        if (byId.has(d.id)) return;
        const raw = d.data() as Record<string, unknown>;
        const item = docToVideoItem(raw, d.id);
        if (item && isFeedVisibleVideoItem(raw, item) && isRemoteHostedMediaUrl(item.videoUrl)) {
          byId.set(item.id, item);
        }
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos', true);
    try {
      const fallbackSnap = await withTimeout(
        getDocs(query(collection(firestore, 'videos'), limit(PUBLIC_VIDEOS_QUERY_LIMIT))),
        4500,
        null
      );
      if (fallbackSnap) {
        sdkSucceeded = true;
        collectSnap(fallbackSnap);
      }
    } catch {
      // fall through to REST backup
    }
  }

  if (!sdkSucceeded) {
    const restDocs = await runFirestoreRestCollectionQuery(
      'videos',
      overrideConfigJson,
      PUBLIC_VIDEOS_QUERY_LIMIT
    );
    if (restDocs) {
      for (const d of restDocs) {
        const item = docToVideoItem(d.data, d.id);
        if (item && isFeedVisibleVideoItem(d.data, item) && isRemoteHostedMediaUrl(item.videoUrl)) {
          byId.set(item.id, item);
        }
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => getVideoSortTimestamp(b) - getVideoSortTimestamp(a)
  );
}

// ---- Real-Time onSnapshot Ecosystem Listeners ----
export function subscribeCloudPublicVideos(
  onVideos: (videos: VideoItem[], meta?: { fromCache: boolean }) => void,
  overrideConfigJson?: string
): () => void {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const legacyById = new Map<string, VideoItem>();
  let latestOrderedById = new Map<string, VideoItem>();
  let activeUnsub: (() => void) | null = null;
  let disposed = false;

  const emitMerged = (fromCache: boolean) => {
    if (disposed) return;
    const byId = new Map<string, VideoItem>();
    legacyById.forEach((item, id) => {
      byId.set(id, item);
    });
    latestOrderedById.forEach((item, id) => {
      byId.set(id, item);
    });
    const merged = Array.from(byId.values()).sort(
      (a, b) => getVideoSortTimestamp(b) - getVideoSortTimestamp(a)
    );
    onVideos(merged, { fromCache });
  };

  // Load any older documents lacking `createdAt` once so they remain visible alongside live ordered feed
  void getDocs(query(collection(firestore, 'videos'), limit(PUBLIC_VIDEOS_QUERY_LIMIT)))
    .then((snap) => {
      if (disposed) return;
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        if (!raw.createdAt) {
          const item = docToVideoItem(raw, d.id);
          if (item && isFeedVisibleVideoItem(raw, item) && isRemoteHostedMediaUrl(item.videoUrl)) {
            legacyById.set(item.id, item);
          }
        }
      });
      if (legacyById.size > 0) emitMerged(false);
    })
    .catch(() => {
      // ignore one-time legacy backfill failure; live ordered listener handles updates
    });

  const parseSnap = (snap: {
    metadata?: { fromCache?: boolean };
    forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
  }) => {
    const nextMap = new Map<string, VideoItem>();
    snap.forEach((d) => {
      const raw = d.data() as Record<string, unknown>;
      const item = docToVideoItem(raw, d.id);
      if (item && isFeedVisibleVideoItem(raw, item) && isRemoteHostedMediaUrl(item.videoUrl)) {
        nextMap.set(item.id, item);
      }
    });
    latestOrderedById = nextMap;
    emitMerged(Boolean(snap.metadata?.fromCache));
  };

  const orderedQuery = query(
    collection(firestore, 'videos'),
    orderBy('createdAt', 'desc'),
    limit(PUBLIC_VIDEOS_QUERY_LIMIT)
  );

  activeUnsub = onSnapshot(orderedQuery, parseSnap, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'videos', true);
    if (disposed) return;
    // Fallback to bounded unordered real-time listener if orderBy fails (e.g. mixed field types)
    const fallbackQuery = query(
      collection(firestore, 'videos'),
      limit(PUBLIC_VIDEOS_QUERY_LIMIT)
    );
    activeUnsub = onSnapshot(fallbackQuery, parseSnap, (fallbackErr) => {
      handleFirestoreError(fallbackErr, OperationType.LIST, 'videos', true);
    });
  });

  return () => {
    disposed = true;
    activeUnsub?.();
  };
}

// ---- Global Vibe Posts Collection (Public Community Posts & Polls) ----
function docToVibePostItem(raw: Record<string, unknown>, docId: string): VibePostItem | null {
  const channelName = typeof raw.channelName === 'string' && raw.channelName ? raw.channelName : 'Creator';
  const channelHandle = typeof raw.channelHandle === 'string' && raw.channelHandle ? raw.channelHandle : 'creator';
  const timestampMs =
    (Number.isFinite(Number(raw.timestampMs)) ? Number(raw.timestampMs) : undefined) ??
    extractMillis(raw.createdAt) ??
    extractMillis(raw.updatedAt) ??
    Date.now();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    channelId: typeof raw.channelId === 'string' && raw.channelId ? raw.channelId : String(raw.creatorUid || 'ch-creator'),
    channelName,
    channelHandle,
    channelAvatar: typeof raw.channelAvatar === 'string' ? raw.channelAvatar : '',
    channelVerified: Boolean(raw.channelVerified),
    authorId: typeof raw.creatorUid === 'string' ? raw.creatorUid : undefined,
    creatorUid: typeof raw.creatorUid === 'string' ? raw.creatorUid : undefined,
    creatorName: channelName,
    creatorHandle: channelHandle,
    creatorAvatar: typeof raw.channelAvatar === 'string' ? raw.channelAvatar : '',
    visibility:
      raw.visibility === 'Vibers Only 🔒'
        ? 'Vibers Only 🔒'
        : raw.visibility === 'public'
        ? 'public'
        : 'Public 🌐',
    status: raw.status === 'draft' ? 'draft' : 'published',
    category: typeof raw.category === 'string' && raw.category ? (raw.category as VibePostItem['category']) : undefined,
    audience: raw.audience === 'kids' || raw.audience === 'general' ? raw.audience : undefined,
    contentType: raw.contentType === 'ai' || raw.contentType === 'real' ? raw.contentType : undefined,
    text: typeof raw.text === 'string' ? raw.text : '',
    imageUrl: typeof raw.imageUrl === 'string' && raw.imageUrl ? raw.imageUrl : undefined,
    hasLocalImageBlob: false,
    linkUrl: typeof raw.linkUrl === 'string' && raw.linkUrl ? raw.linkUrl : undefined,
    linkTitle: typeof raw.linkTitle === 'string' && raw.linkTitle ? raw.linkTitle : undefined,
    pollOptions: Array.isArray(raw.pollOptions)
      ? (raw.pollOptions as VibePostItem['pollOptions'])
      : undefined,
    vibesCount: Number.isFinite(Number(raw.vibesCount)) ? Math.max(0, Math.floor(Number(raw.vibesCount))) : 0,
    cheersCount: Number.isFinite(Number(raw.cheersCount)) ? Math.max(0, Math.floor(Number(raw.cheersCount))) : 0,
    replies: safeArray<VibePostItem['replies'][number]>(raw.replies),
    isFeatured: Boolean(raw.isFeatured),
    createdAt: 'Recently',
    timestampMs,
  };
}

export async function pushCloudPostSDK(
  post: VibePostItem,
  overrideConfigJson?: string
): Promise<boolean> {
  const uid = auth.currentUser?.uid || (await ensureFirebaseAuthForPublish());
  if (!uid || !post.id) return false;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const postId = toValidFirestoreId(post.id, 'vpost');
  const postRef = doc(firestore, 'posts', postId);
  const safeUid = toValidFirestoreId(uid, 'user');
  const safeAvatar =
    post.channelAvatar && !post.channelAvatar.startsWith('blob:') && post.channelAvatar.length <= 2048
      ? post.channelAvatar
      : '';
  const safeImage =
    post.imageUrl &&
    !post.imageUrl.startsWith('blob:') &&
    !post.imageUrl.startsWith('data:') &&
    post.imageUrl.length <= 2048
      ? post.imageUrl
      : '';

  try {
    let docExists = false;
    let existingCreatorUid: string | null = null;
    try {
      const snap = await getDoc(postRef);
      if (snap.exists()) {
        docExists = true;
        const d = snap.data();
        existingCreatorUid = typeof d?.creatorUid === 'string' && d.creatorUid ? d.creatorUid : null;
      }
    } catch {
      docExists = false;
    }

    if (docExists && existingCreatorUid && existingCreatorUid !== safeUid) {
      return false;
    }

    const mutablePayload = {
      channelId: toValidFirestoreId(post.channelId || safeUid, 'ch'),
      channelName: clampString(post.creatorName || post.channelName, 120, 'Creator'),
      channelHandle: clampString((post.creatorHandle || post.channelHandle || 'creator').replace(/^@+/, ''), 64, 'creator'),
      channelAvatar: safeAvatar,
      channelVerified: Boolean(post.channelVerified),
      visibility: post.visibility === 'Vibers Only 🔒' ? 'Vibers Only 🔒' : 'public',
      status: post.status || 'published',
      ...(post.category ? { category: clampString(post.category, 64) } : {}),
      ...(post.audience ? { audience: post.audience } : {}),
      ...(post.contentType ? { contentType: post.contentType } : {}),
      text: clampString(post.text, 4000, ''),
      ...(safeImage ? { imageUrl: safeImage } : {}),
      ...(post.linkUrl && post.linkUrl.length <= 2048 ? { linkUrl: post.linkUrl } : {}),
      ...(post.linkTitle ? { linkTitle: clampString(post.linkTitle, 200) } : {}),
      ...(Array.isArray(post.pollOptions) && post.pollOptions.length > 0
        ? { pollOptions: post.pollOptions.slice(0, 10) }
        : {}),
      vibesCount: Math.max(0, Math.floor(Number(post.vibesCount) || 0)),
      cheersCount: Math.max(0, Math.floor(Number(post.cheersCount) || 0)),
      replies: safeArray(post.replies).slice(0, 100),
      isFeatured: Boolean(post.isFeatured),
      timestampMs: Math.floor(Number(post.timestampMs) || Date.now()),
      updatedAt: serverTimestamp(),
    };

    if (docExists) {
      await updateDoc(postRef, mutablePayload);
    } else {
      await setDoc(postRef, {
        ...mutablePayload,
        id: postId,
        creatorUid: safeUid,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${postId}`, true);
    return false;
  }
}

export async function updateCloudPostFieldsSDK(
  postId: string,
  patch: Partial<Pick<VibePostItem, 'vibesCount' | 'cheersCount' | 'replies' | 'pollOptions'>>,
  overrideConfigJson?: string
): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !postId) return;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const safeId = toValidFirestoreId(postId, 'vpost');
  try {
    await updateDoc(doc(firestore, 'posts', safeId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${safeId}`, true);
  }
}

export async function deleteCloudPostSDK(
  postId: string,
  overrideConfigJson?: string
): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !postId) return;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const safeId = toValidFirestoreId(postId, 'vpost');
  try {
    await deleteDoc(doc(firestore, 'posts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${safeId}`, true);
  }
}

function isFeedVisiblePostItem(raw: Record<string, unknown>, item: VibePostItem): boolean {
  if (raw.status === 'draft' || item.status === 'draft') return false;
  const rawVis = typeof raw.visibility === 'string' ? raw.visibility.trim().toLowerCase() : '';
  if (
    rawVis === 'private' ||
    rawVis.startsWith('private') ||
    rawVis.includes('vibers only')
  ) {
    return false;
  }
  return item.visibility !== 'Vibers Only 🔒';
}

function mapPostDocs(snap: {
  forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
}): VibePostItem[] {
  const items: VibePostItem[] = [];
  snap.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    const item = docToVibePostItem(raw, d.id);
    if (item && isFeedVisiblePostItem(raw, item)) items.push(item);
  });
  items.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  return items;
}

export async function fetchCloudPublicPostsOnceSDK(
  overrideConfigJson?: string
): Promise<VibePostItem[]> {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  try {
    let snap = null;
    try {
      snap = await withTimeout(
        getDocs(query(collection(firestore, 'posts'), orderBy('createdAt', 'desc'), limit(60))),
        4500,
        null
      );
    } catch {
      snap = await withTimeout(
        getDocs(query(collection(firestore, 'posts'), limit(60))),
        4500,
        null
      );
    }
    if (snap) {
      return mapPostDocs(snap);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts', true);
  }

  const restDocs = await runFirestoreRestCollectionQuery('posts', overrideConfigJson, 60);
  if (!restDocs) return [];
  const items: VibePostItem[] = [];
  for (const d of restDocs) {
    const item = docToVibePostItem(d.data, d.id);
    if (item && isFeedVisiblePostItem(d.data, item)) items.push(item);
  }
  items.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  return items;
}

export function subscribeCloudPublicPosts(
  onPosts: (posts: VibePostItem[]) => void,
  overrideConfigJson?: string
): () => void {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  let unsubFallback: (() => void) | null = null;

  const parseSnap = (snap: { forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void }) => {
    onPosts(mapPostDocs(snap));
  };

  const subscribeFallback = () => {
    if (unsubFallback) return;
    const fq = query(collection(firestore, 'posts'), limit(60));
    unsubFallback = onSnapshot(fq, parseSnap, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'posts', true);
    });
  };

  const primaryQ = query(
    collection(firestore, 'posts'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  const unsubPrimary = onSnapshot(primaryQ, parseSnap, (error) => {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'failed-precondition' || code === 'permission-denied') {
      subscribeFallback();
    } else {
      handleFirestoreError(error, OperationType.LIST, 'posts', true);
    }
  });

  return () => {
    unsubPrimary();
    unsubFallback?.();
  };
}

function mapCommentDocs(snap: {
  forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
}): Record<string, CommentItem[]> {
  const map: Record<string, CommentItem[]> = {};
  snap.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    const vidId = typeof raw.videoId === 'string' ? raw.videoId : '';
    if (!vidId) return;
    const item: CommentItem = {
      id: typeof raw.id === 'string' ? raw.id : d.id,
      videoId: vidId,
      authorName: typeof raw.authorName === 'string' ? raw.authorName : 'Viber',
      authorHandle: typeof raw.authorHandle === 'string' ? raw.authorHandle : 'viber',
      authorAvatar: typeof raw.authorAvatar === 'string' ? raw.authorAvatar : '',
      text: typeof raw.text === 'string' ? raw.text : '',
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : 'Just now',
      createdAtMs: Number.isFinite(Number(raw.createdAtMs)) ? Number(raw.createdAtMs) : undefined,
      likes: Number.isFinite(Number(raw.likes)) ? Math.max(0, Number(raw.likes)) : 0,
      creatorHeart: Boolean(raw.creatorHeart),
      pinned: Boolean(raw.pinned),
      isTopFan: Boolean(raw.isTopFan),
      cheerAmount: typeof raw.cheerAmount === 'number' ? raw.cheerAmount : undefined,
      isSuperVibe: Boolean(raw.isSuperVibe),
      boostTierId:
        raw.boostTierId === 'spark' ||
        raw.boostTierId === 'super' ||
        raw.boostTierId === 'mega' ||
        raw.boostTierId === 'legend'
          ? raw.boostTierId
          : undefined,
      boostTierName: typeof raw.boostTierName === 'string' ? raw.boostTierName : undefined,
      replies: safeArray<CommentItem['replies'][number]>(raw.replies),
    };
    if (!map[vidId]) map[vidId] = [];
    map[vidId].push(item);
  });
  for (const list of Object.values(map)) {
    list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }
  return map;
}

export async function fetchCloudCommentsOnceSDK(
  overrideConfigJson?: string
): Promise<Record<string, CommentItem[]>> {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(firestore, 'comments'), limit(100))),
      4500,
      null
    );
    if (snap) return mapCommentDocs(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'comments', true);
  }

  const restDocs = await runFirestoreRestCollectionQuery('comments', overrideConfigJson, 100);
  if (!restDocs) return {};
  return mapCommentDocs({
    forEach: (cb) => {
      for (const d of restDocs) {
        cb({ id: d.id, data: () => d.data });
      }
    },
  });
}

export function subscribeCloudComments(
  onComments: (commentsByVideo: Record<string, CommentItem[]>) => void,
  overrideConfigJson?: string
): () => void {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const q = query(collection(firestore, 'comments'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onComments(mapCommentDocs(snap));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'comments', true);
    }
  );
}

export async function pushCloudCommentSDK(
  comment: CommentItem,
  overrideConfigJson?: string
): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !comment.id || !comment.videoId || !comment.text.trim()) return;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const safeId = toValidFirestoreId(comment.id, 'c');
  const safeVideoId = toValidFirestoreId(comment.videoId, 'vid');
  const safeAvatar =
    comment.authorAvatar && comment.authorAvatar.length <= 2048 ? comment.authorAvatar : '';
  try {
    await setDoc(doc(firestore, 'comments', safeId), {
      id: safeId,
      videoId: safeVideoId,
      authorId: toValidFirestoreId(uid, 'user'),
      authorName: clampString(comment.authorName, 120, 'Viber'),
      authorHandle: clampString(comment.authorHandle, 64, 'viber'),
      authorAvatar: safeAvatar,
      text: clampString(comment.text, 2000),
      createdAt: clampString(comment.createdAt, 64, 'Just now'),
      createdAtMs: Math.floor(Number(comment.createdAtMs) || Date.now()),
      likes: Math.max(0, Math.floor(Number(comment.likes) || 0)),
      creatorHeart: Boolean(comment.creatorHeart),
      pinned: Boolean(comment.pinned),
      isTopFan: Boolean(comment.isTopFan),
      ...(typeof comment.cheerAmount === 'number' ? { cheerAmount: comment.cheerAmount } : {}),
      isSuperVibe: Boolean(comment.isSuperVibe),
      ...(comment.boostTierId ? { boostTierId: comment.boostTierId } : {}),
      ...(comment.boostTierName ? { boostTierName: clampString(comment.boostTierName, 64) } : {}),
      replies: safeArray(comment.replies).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `comments/${safeId}`, true);
  }
}

export async function updateCloudCommentFieldsSDK(
  commentId: string,
  patch: Partial<Pick<CommentItem, 'likes' | 'replies' | 'creatorHeart' | 'pinned'>>,
  overrideConfigJson?: string
): Promise<void> {
  const uid = await waitForAuthUid();
  if (!uid || !commentId) return;
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const safeId = toValidFirestoreId(commentId, 'c');
  try {
    await updateDoc(doc(firestore, 'comments', safeId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `comments/${safeId}`, true);
  }
}

function mapCharacterDocs(snap: {
  forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
}): CharacterItem[] {
  const items: CharacterItem[] = [];
  snap.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    if (typeof raw.name !== 'string') return;
    items.push({
      id: typeof raw.id === 'string' ? raw.id : d.id,
      name: raw.name,
      handle: typeof raw.handle === 'string' ? raw.handle : undefined,
      avatar: typeof raw.avatar === 'string' ? raw.avatar : undefined,
      description: typeof raw.description === 'string' ? raw.description : undefined,
      voiceStyle: typeof raw.voiceStyle === 'string' ? raw.voiceStyle : undefined,
      ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    });
  });
  return items;
}

export async function fetchCloudCharactersOnceSDK(
  overrideConfigJson?: string
): Promise<CharacterItem[]> {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(firestore, 'characters'), limit(50))),
      4500,
      null
    );
    if (snap) return mapCharacterDocs(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'characters', true);
  }
  const restDocs = await runFirestoreRestCollectionQuery('characters', overrideConfigJson, 50);
  if (!restDocs) return [];
  return mapCharacterDocs({
    forEach: (cb) => {
      for (const d of restDocs) {
        cb({ id: d.id, data: () => d.data });
      }
    },
  });
}

export function subscribeCloudCharacters(
  onCharacters: (chars: CharacterItem[]) => void,
  overrideConfigJson?: string
): () => void {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const q = query(collection(firestore, 'characters'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onCharacters(mapCharacterDocs(snap));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'characters', true);
    }
  );
}

function mapCloudUserDocs(snap: {
  forEach: (cb: (d: { id: string; data: () => unknown }) => void) => void;
}): CloudPublicUser[] {
  const items: CloudPublicUser[] = [];
  snap.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    if (typeof raw.name !== 'string' && typeof raw.handle !== 'string') return;
    const name = typeof raw.name === 'string' && raw.name ? raw.name : 'PlayVibe Creator';
    const handle =
      typeof raw.handle === 'string' && raw.handle
        ? raw.handle.replace(/^@+/, '')
        : toValidFirestoreId(d.id, 'creator');
    items.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : d.id,
      name,
      handle,
      avatar: typeof raw.avatar === 'string' ? raw.avatar : undefined,
      bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : undefined,
      channelBio: typeof raw.channelBio === 'string' ? raw.channelBio : undefined,
      country: typeof raw.country === 'string' ? raw.country : undefined,
      verified: Boolean(raw.verified),
      vibeCount: Number.isFinite(Number(raw.vibeCount)) ? Math.max(0, Number(raw.vibeCount)) : 0,
    });
  });
  return items;
}

export async function fetchCloudUsersOnceSDK(
  overrideConfigJson?: string
): Promise<CloudPublicUser[]> {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  try {
    const snap = await withTimeout(
      getDocs(query(collection(firestore, 'users'), limit(60))),
      4500,
      null
    );
    if (snap) return mapCloudUserDocs(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users', true);
  }
  const restDocs = await runFirestoreRestCollectionQuery('users', overrideConfigJson, 60);
  if (!restDocs) return [];
  return mapCloudUserDocs({
    forEach: (cb) => {
      for (const d of restDocs) {
        cb({ id: d.id, data: () => d.data });
      }
    },
  });
}

export function subscribeCloudUsers(
  onUsers: (users: CloudPublicUser[]) => void,
  overrideConfigJson?: string
): () => void {
  const { firestore } = getActiveSyncFirestore(overrideConfigJson);
  const q = query(collection(firestore, 'users'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onUsers(mapCloudUserDocs(snap));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users', true);
    }
  );
}

// ---- Creator Monetization Stats & Interest Persistence ----
export interface CreatorMonetizationStats {
  subscribers: number;
  publicWatchHours: number;
  shortsViews: number;
  uploadsCount: number;
  monetizationInterest: boolean;
}

export async function fetchCreatorMonetizationStatsSDK(
  uid: string
): Promise<CreatorMonetizationStats> {
  const empty: CreatorMonetizationStats = {
    subscribers: 0,
    publicWatchHours: 0,
    shortsViews: 0,
    uploadsCount: 0,
    monetizationInterest: false,
  };
  const safeId = toValidFirestoreId(uid || '', '');
  if (!safeId) return empty;

  let subscribers = 0;
  let monetizationInterest = false;
  try {
    const userSnap = await withTimeout(getDoc(doc(db, 'users', safeId)), 4500, null);
    if (userSnap && userSnap.exists()) {
      const data = userSnap.data() as Record<string, unknown>;
      subscribers = Math.max(0, Math.floor(Number(data.vibeCount ?? 0) || 0));
      monetizationInterest = Boolean(data.monetizationInterest);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${safeId}`, true);
  }

  let publicWatchHours = 0;
  let shortsViews = 0;
  const seenIds = new Set<string>();

  const accumulateDocs = (snap: { forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => void } | null) => {
    if (!snap) return;
    snap.forEach((docSnap) => {
      if (seenIds.has(docSnap.id)) return;
      seenIds.add(docSnap.id);
      const data = docSnap.data() || {};
      const isDraft = Boolean(data.isDraft) || data.status === 'draft';
      const visibility = String(data.visibility || 'public').toLowerCase();
      if (isDraft || visibility === 'private') return;

      const views = Math.max(0, Math.floor(Number(data.views ?? 0) || 0));
      const isShort = Boolean(data.isShort) || data.type === 'short';
      if (isShort) {
        shortsViews += views;
      } else {
        const explicitHours = Number(data.watchHours);
        if (Number.isFinite(explicitHours) && explicitHours > 0) {
          publicWatchHours += explicitHours;
        } else {
          const durationSec = Math.max(0, Number(data.durationSec ?? data.duration ?? 0) || 0);
          publicWatchHours += (views * durationSec) / 3600;
        }
      }
    });
  };

  try {
    const byOwner = await withTimeout(
      getDocs(query(collection(db, 'videos'), where('ownerId', '==', safeId), limit(100))),
      5000,
      null
    );
    accumulateDocs(byOwner as unknown as { forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => void } | null);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos', true);
  }

  try {
    const byCreator = await withTimeout(
      getDocs(query(collection(db, 'videos'), where('creatorUid', '==', safeId), limit(100))),
      5000,
      null
    );
    accumulateDocs(byCreator as unknown as { forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => void } | null);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos', true);
  }

  return {
    subscribers,
    publicWatchHours: Math.round(publicWatchHours * 10) / 10,
    shortsViews,
    uploadsCount: seenIds.size,
    monetizationInterest,
  };
}

export async function saveMonetizationInterestSDK(
  uid: string,
  interested: boolean
): Promise<boolean> {
  const safeId = toValidFirestoreId(uid || '', '');
  if (!safeId || !auth.currentUser) return false;
  const userDocRef = doc(db, 'users', safeId);
  try {
    const snap = await withTimeout(getDoc(userDocRef), 4000, null);
    if (snap && snap.exists()) {
      await updateDoc(userDocRef, {
        monetizationInterest: interested,
        monetizationInterestAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userDocRef,
        {
          id: safeId,
          uid: safeId,
          name: clampString(auth.currentUser.displayName, 120, 'PlayVibe Creator'),
          handle: clampString(
            (auth.currentUser.email || 'creator').split('@')[0].replace(/[^a-zA-Z0-9_]/g, ''),
            32,
            'creator'
          ),
          avatar: clampString(auth.currentUser.photoURL, 2048, ''),
          verified: false,
          vibeCount: 0,
          monetizationInterest: interested,
          monetizationInterestAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeId}`, true);
    return false;
  }
}

export interface RegisteredUserPayload {
  id?: string;
  name: string;
  mobile: string;
  email: string;
  createdAt: string;
}

export async function saveRegisteredUserProfileSDK(
  payload: RegisteredUserPayload
): Promise<'firestore' | 'local'> {
  const currentUid = auth.currentUser?.uid || payload.id || '';
  const safeId = toValidFirestoreId(currentUid, 'user');
  const safeName = clampString(payload.name, 120, 'PlayVibe User');
  const safeMobile = clampString(payload.mobile.replace(/\D/g, ''), 20, '');
  const safeEmail = clampString(payload.email.toLowerCase(), 254, '');
  const rawHandle = safeName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'creator';
  const safeHandle = rawHandle.length >= 3 ? rawHandle : `${rawHandle}pv`;

  try {
    const userDocRef = doc(db, 'users', safeId);
    await setDoc(
      userDocRef,
      {
        id: safeId,
        uid: safeId,
        name: safeName,
        handle: safeHandle,
        mobile: safeMobile,
        email: safeEmail,
        avatar: clampString(auth.currentUser?.photoURL, 2048, ''),
        verified: false,
        vibeCount: 0,
        createdAt: payload.createdAt,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return 'firestore';
  } catch {
    // If Firestore denies unauthenticated write, keep the user logged in locally via localStorage.
    return 'local';
  }
}
