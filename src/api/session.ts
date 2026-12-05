import * as Keychain from 'react-native-keychain';
import type { User } from '../types';

/**
 * The signed-in student's tokens (and their account, so the app opens offline) in the Android Keystore /
 * iOS Keychain. Nothing here is ever written to plain storage or logs.
 */
const SERVICE = 'com.sseuropa.student.session.v2';
const ACCOUNT = 'student';

export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  user: User;
};

let cached: StoredSession | null | undefined;

export async function loadSession(): Promise<StoredSession | null> {
  if (cached !== undefined) return cached;
  const credentials = await Keychain.getGenericPassword({ service: SERVICE });
  if (!credentials) {
    cached = null;
    return null;
  }
  try {
    const value = JSON.parse(credentials.password) as Partial<StoredSession>;
    if (typeof value.accessToken === 'string' && typeof value.refreshToken === 'string' && value.user && typeof value.user.id === 'string') {
      cached = value as StoredSession;
      return cached;
    }
  } catch {
    /* unreadable: start again */
  }
  await clearSession();
  return null;
}

export async function saveSession(session: StoredSession): Promise<void> {
  cached = session;
  await Keychain.setGenericPassword(ACCOUNT, JSON.stringify(session), {
    service: SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function updateSession(patch: Partial<StoredSession>): Promise<void> {
  const current = await loadSession();
  if (current) await saveSession({ ...current, ...patch });
}

export async function clearSession(): Promise<void> {
  cached = null;
  await Keychain.resetGenericPassword({ service: SERVICE });
}

// ── Session ended on the server (refresh refused): the app returns to sign-in. ──

const expiredListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

export function notifySessionExpired(): void {
  expiredListeners.forEach(listener => listener());
}
