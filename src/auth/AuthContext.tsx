import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/services';
import { ApiError } from '../api/http';
import { clearSession, loadSession, onSessionExpired, saveSession, updateSession } from '../api/session';
import { stopSpeaking } from '../lib/speech';
import { clearContentTranslations } from '../i18n/content';
import { getPushProvider } from '../notifications/push';
import type { AuthResponse, User } from '../types';

/**
 * The signed-in student — same account and same rules as the student website (ITALIA-STUDENT/src/hooks/useAuth.tsx).
 */
type SignInResult = { kind: 'signedIn'; mustChangePassword: boolean } | { kind: 'otp'; pendingUserId: string };

type AuthContextValue = {
  booting: boolean;
  bootError: string | null;
  user: User | null;
  /** Set when the server ended the session (shown on the sign-in screen). */
  sessionEnded: boolean;
  /** Set right after the student deleted their own account (shown on the sign-in screen). */
  accountDeleted: boolean;
  login: (email: string, password: string) => Promise<SignInResult>;
  register: (payload: { email: string; password: string; firstName: string; lastName: string; preferredLanguage: string; phoneNumber: string }) => Promise<SignInResult>;
  verifyOtp: (userId: string, code: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateUser: (patch: Partial<User>) => void;
  logout: () => Promise<void>;
  /** Deletes the account for good (password needed); the phone is signed out afterwards. */
  deleteAccount: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);

  // Open with the saved account straight away (works offline), then refresh it from the server.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const session = await loadSession();
        if (!alive) return;
        if (session) {
          setUser(session.user);
          authApi.me()
            .then(fresh => {
              if (!alive) return;
              setUser(fresh);
              void updateSession({ user: fresh });
            })
            .catch(() => undefined); // offline, or signed out (handled by the session-expired event)
        }
      } catch (e) {
        if (alive) setBootError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => onSessionExpired(() => {
    stopSpeaking();
    clearContentTranslations();
    setUser(null);
    setSessionEnded(true);
  }), []);

  const apply = useCallback(async (res: AuthResponse): Promise<SignInResult> => {
    if (res.requiresOtp && res.pendingUserId) return { kind: 'otp', pendingUserId: res.pendingUserId };
    if (!res.accessToken || !res.refreshToken || !res.user) throw new ApiError('The server returned an invalid sign-in.', 500);
    await saveSession({ accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user });
    setSessionEnded(false);
    setAccountDeleted(false);
    setUser(res.user);
    return { kind: 'signedIn', mustChangePassword: !!res.user.mustChangePassword };
  }, []);

  const login = useCallback(async (email: string, password: string) => apply(await authApi.login(email, password)), [apply]);

  const register = useCallback(async (payload: { email: string; password: string; firstName: string; lastName: string; preferredLanguage: string; phoneNumber: string }) => {
    await authApi.register(payload);
    return apply(await authApi.login(payload.email, payload.password));
  }, [apply]);

  const verifyOtp = useCallback(async (userId: string, code: string) => {
    await apply(await authApi.verifyOtp(userId, code));
  }, [apply]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const saved = await authApi.changePassword(currentPassword, newPassword);
    // A password change ends every saved session (this one included), so sign in again with the new password.
    try {
      await apply(await authApi.login(saved.email, newPassword));
    } catch {
      setUser(prev => (prev ? { ...prev, mustChangePassword: false } : prev));
      void updateSession({ user: saved });
    }
  }, [apply]);

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser(prev => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      void updateSession({ user: next });
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    stopSpeaking();
    // Stop pop-ups for this account on this phone (while still signed in, so the API accepts it).
    await getPushProvider().unregister().catch(() => undefined);
    try {
      await authApi.logout(); // ends the app session only; the website stays signed in
    } catch {
      /* offline: the tokens are removed from this phone anyway */
    }
    await clearSession();
    clearContentTranslations();
    setSessionEnded(false);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await authApi.deleteAccount(password); // throws on a wrong password: nothing changes then
    // The server already removed this phone's notification token and ended every session.
    stopSpeaking();
    await clearSession();
    clearContentTranslations();
    setSessionEnded(false);
    setAccountDeleted(true);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    booting, bootError, user, sessionEnded, accountDeleted, login, register, verifyOtp, changePassword, updateUser, logout, deleteAccount,
  }), [booting, bootError, user, sessionEnded, accountDeleted, login, register, verifyOtp, changePassword, updateUser, logout, deleteAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider.');
  return context;
}
