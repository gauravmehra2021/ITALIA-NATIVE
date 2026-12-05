import { AppState, type AppStateStatus, type NativeEventSubscription } from 'react-native';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  HttpTransportType,
  LogLevel,
  type IRetryPolicy,
} from '@microsoft/signalr';
import { API_BASE_URL } from '../config/api';
import { loadSession } from '../api/session';
import { notificationsApi } from '../api/services';
import type { NotificationItem } from '../types';

/**
 * Live notifications over SignalR while the app is open.
 *
 * • Sign-in: the same JWT as the API, sent as ?access_token= on the WebSocket (React Native, like
 *   browsers, uses a plain WebSocket). Before each connect the app makes one API call, which renews an
 *   expired access token through the normal refresh flow, so the hub always gets a valid token.
 * • Reconnects by itself (0 s, 2 s, 5 s, 10 s, then every 30 s) after a network drop.
 * • Disconnects when the app goes to the background (saves battery) and reconnects + reloads when it
 *   comes back, so notifications that arrived meanwhile are shown.
 *
 * SignalR only works while the app is open. Notifications for a closed or backgrounded app need push
 * (Firebase Cloud Messaging): see ./push.ts.
 */

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type RealtimeHandlers = {
  onNotification: (n: NotificationItem) => void;
  onUnreadCount: (count: number) => void;
  /** The sender deleted these notifications. */
  onRemoved?: (ids: string[], unreadCount: number) => void;
  /** Connected (first time or again): reload what may have been missed. */
  onConnected: () => void;
  onStatus: (status: RealtimeStatus) => void;
};

const retryForever: IRetryPolicy = {
  nextRetryDelayInMilliseconds: ctx => [0, 2000, 5000, 10000][ctx.previousRetryCount] ?? 30000,
};

export class NotificationsRealtime {
  private connection: HubConnection | null = null;
  private appState: AppStateStatus = (AppState.currentState as AppStateStatus | null) ?? 'active';
  private appStateSub: NativeEventSubscription | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private readonly handlers: RealtimeHandlers;

  constructor(handlers: RealtimeHandlers) {
    this.handlers = handlers;
  }

  start() {
    this.stopped = false;
    this.appStateSub ??= AppState.addEventListener('change', this.onAppState);
    this.connect();
  }

  async stop() {
    this.stopped = true;
    this.appStateSub?.remove();
    this.appStateSub = null;
    this.clearTimer();
    await this.disconnect();
  }

  private build(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/notifications`, {
        accessTokenFactory: async () => (await loadSession())?.accessToken ?? '',
        // React Native: WebSockets only (no EventSource), and no negotiate round-trip needed.
        transport: HttpTransportType.WebSockets,
        skipNegotiation: true,
      })
      .withAutomaticReconnect(retryForever)
      .configureLogging(__DEV__ ? LogLevel.Information : LogLevel.Warning)
      .build();

    connection.on('notificationReceived', (n: NotificationItem) => this.handlers.onNotification(n));
    connection.on('unreadCountChanged', (c: { unreadCount: number }) => this.handlers.onUnreadCount(c.unreadCount));
    connection.on('notificationsRemoved', (e: { ids: string[]; unreadCount: number }) => this.handlers.onRemoved?.(e.ids, e.unreadCount));
    connection.onreconnecting(() => this.handlers.onStatus('reconnecting'));
    connection.onreconnected(() => {
      this.handlers.onStatus('connected');
      this.handlers.onConnected();
    });
    connection.onclose(() => {
      this.handlers.onStatus('disconnected');
      // Closed by the server (e.g. the access token expired) or retries gave up: try again later.
      this.schedule(15000);
    });
    return connection;
  }

  private connect = async () => {
    if (this.stopped || this.appState !== 'active') return;
    this.connection ??= this.build();
    if (this.connection.state !== HubConnectionState.Disconnected) return;

    this.handlers.onStatus('connecting');
    try {
      // One API call first: renews an expired access token (the http client refreshes on 401) and gives the badge.
      this.handlers.onUnreadCount((await notificationsApi.unreadCount()).unreadCount);
      await this.connection.start();
      this.handlers.onStatus('connected');
      this.handlers.onConnected();
    } catch {
      this.handlers.onStatus('disconnected');
      this.schedule(10000);
    }
  };

  private async disconnect() {
    const c = this.connection;
    this.connection = null;
    if (c) await c.stop().catch(() => undefined);
    this.handlers.onStatus('disconnected');
  }

  private onAppState = (next: AppStateStatus) => {
    const wasActive = this.appState === 'active';
    this.appState = next;
    if (next === 'active' && !wasActive) {
      this.clearTimer();
      this.connect();
    } else if (next !== 'active' && wasActive) {
      this.clearTimer();
      this.disconnect();
    }
  };

  private schedule(ms: number) {
    if (this.stopped) return;
    this.clearTimer();
    this.restartTimer = setTimeout(this.connect, ms);
  }

  private clearTimer() {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
  }
}
