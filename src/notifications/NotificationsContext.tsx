import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { StudentNotification } from '../api/types';
import { fromLive, notificationsApi } from './notificationsApi';
import { NotificationsRealtime, type RealtimeStatus } from './realtime';
import { getPushProvider } from './push';

const PAGE_SIZE = 20;

type NotificationsState = {
  items: StudentNotification[];
  unreadCount: number;
  status: RealtimeStatus;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const Ctx = createContext<NotificationsState | undefined>(undefined);

/**
 * The student's notifications for the whole app: the header badge and the Notifications screen share it.
 * Live while the app is open (SignalR); reloaded from the API on every (re)connect and when the app
 * returns to the foreground, so nothing sent while offline is missed.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<StudentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const page = useRef(1);

  const refresh = useCallback(async () => {
    try {
      const [first, count] = await Promise.all([notificationsApi.page(1, PAGE_SIZE), notificationsApi.unreadCount()]);
      page.current = 1;
      setItems(first);
      setHasMore(first.length === PAGE_SIZE);
      setUnreadCount(count);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Unable to load notifications.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    setIsLoading(true);
    const realtime = new NotificationsRealtime({
      onNotification: live => {
        const n = fromLive(live);
        setItems(list => (list.some(x => x.id === n.id) ? list : [n, ...list]));
        if (!n.read) setUnreadCount(c => c + 1);
      },
      onUnreadCount: setUnreadCount,
      onRemoved: (ids, count) => {
        setItems(list => list.filter(n => !ids.includes(n.id)));
        setUnreadCount(count);
      },
      onConnected: () => { refresh(); },
      onStatus: setStatus,
    });
    realtime.start();
    refresh();
    // Push (closed app) is not set up yet; this is where its device token would be registered.
    getPushProvider().register().catch(() => null);
    return () => {
      realtime.stop();
    };
  }, [isAuthenticated, refresh]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const next = await notificationsApi.page(page.current + 1, PAGE_SIZE);
      page.current += 1;
      setItems(list => [...list, ...next.filter(n => !list.some(x => x.id === n.id))]);
      setHasMore(next.length === PAGE_SIZE);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Unable to load older notifications.'));
    } finally {
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingMore]);

  const markRead = useCallback(async (id: string) => {
    let changed = false;
    setItems(list => list.map(n => {
      if (n.id !== id || n.read) return n;
      changed = true;
      return { ...n, read: true };
    }));
    if (changed) setUnreadCount(c => Math.max(0, c - 1));
    try {
      await notificationsApi.markRead(id);
    } catch {
      refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setItems(list => list.map(n => (n.read ? n : { ...n, read: true })));
    setUnreadCount(0);
    try {
      setUnreadCount(await notificationsApi.markAllRead());
    } catch {
      refresh();
    }
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    let wasUnread = false;
    setItems(list => list.filter(n => {
      if (n.id === id && !n.read) wasUnread = true;
      return n.id !== id;
    }));
    if (wasUnread) setUnreadCount(c => Math.max(0, c - 1));
    try {
      await notificationsApi.remove(id);
    } catch {
      refresh();
    }
  }, [refresh]);

  const value = useMemo<NotificationsState>(
    () => ({ items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, refresh, loadMore, markRead, markAllRead, remove }),
    [items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, refresh, loadMore, markRead, markAllRead, remove],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): NotificationsState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationsProvider');
  return ctx;
}
