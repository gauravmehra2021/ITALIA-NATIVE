import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { notificationsApi } from '../api/services';
import type { NotificationItem } from '../types';
import { NotificationsRealtime, type RealtimeStatus } from './realtime';
import { getPushProvider } from './push';

const PAGE_SIZE = 20;

type NotificationsState = {
  items: NotificationItem[];
  unreadCount: number;
  status: RealtimeStatus;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  /** The newest notification that arrived live while the app was open (for the in-app banner). */
  incoming: NotificationItem | null;
  dismissIncoming: () => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const Ctx = createContext<NotificationsState | undefined>(undefined);

/**
 * The student's notifications — the same list as on the website (/api/notifications).
 * Live while the app is open (SignalR); reloaded on every (re)connect and when the app returns to the
 * foreground, so nothing sent meanwhile is missed. Reading or deleting here also changes it on the website.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user && !user.mustChangePassword ? user.id : null;
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<NotificationItem | null>(null);
  const page = useRef(1);

  const refresh = useCallback(async () => {
    try {
      const [first, count] = await Promise.all([notificationsApi.history(1, PAGE_SIZE), notificationsApi.unreadCount()]);
      page.current = 1;
      setItems(first.items);
      setHasMore(first.page < first.totalPages);
      setUnreadCount(count.unreadCount);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      setUnreadCount(0);
      setIncoming(null);
      return;
    }
    setIsLoading(true);
    const realtime = new NotificationsRealtime({
      onNotification: n => {
        setItems(list => (list.some(x => x.id === n.id) ? list : [n, ...list]));
        if (!n.isRead) {
          setUnreadCount(c => c + 1);
          setIncoming(n);
        }
      },
      onUnreadCount: setUnreadCount,
      onRemoved: (ids, count) => {
        setItems(list => list.filter(n => !ids.includes(n.id)));
        setIncoming(cur => (cur && ids.includes(cur.id) ? null : cur));
        setUnreadCount(count);
      },
      onConnected: () => {
        void refresh();
      },
      onStatus: setStatus,
    });
    realtime.start();
    void refresh();
    // Pop-ups while the app is closed (Firebase): asks permission once, then sends this phone's token to the API.
    getPushProvider().register().catch(() => null);
    return () => {
      void realtime.stop();
    };
  }, [userId, refresh]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const next = await notificationsApi.history(page.current + 1, PAGE_SIZE);
      page.current = next.page;
      setItems(list => [...list, ...next.items.filter(n => !list.some(x => x.id === n.id))]);
      setHasMore(next.page < next.totalPages);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoadingMore]);

  const markRead = useCallback(async (id: string) => {
    let changed = false;
    setItems(list => list.map(n => {
      if (n.id !== id || n.isRead) return n;
      changed = true;
      return { ...n, isRead: true };
    }));
    if (changed) setUnreadCount(c => Math.max(0, c - 1));
    try {
      setUnreadCount((await notificationsApi.markRead(id)).unreadCount);
    } catch {
      void refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setItems(list => list.map(n => (n.isRead ? n : { ...n, isRead: true })));
    setUnreadCount(0);
    try {
      setUnreadCount((await notificationsApi.markAllRead()).unreadCount);
    } catch {
      void refresh();
    }
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    let wasUnread = false;
    setItems(list => list.filter(n => {
      if (n.id === id && !n.isRead) wasUnread = true;
      return n.id !== id;
    }));
    if (wasUnread) setUnreadCount(c => Math.max(0, c - 1));
    try {
      setUnreadCount((await notificationsApi.remove(id)).unreadCount);
    } catch {
      void refresh();
    }
  }, [refresh]);

  const dismissIncoming = useCallback(() => setIncoming(null), []);

  const value = useMemo<NotificationsState>(
    () => ({ items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, incoming, dismissIncoming, refresh, loadMore, markRead, markAllRead, remove }),
    [items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, incoming, dismissIncoming, refresh, loadMore, markRead, markAllRead, remove],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): NotificationsState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationsProvider');
  return ctx;
}
