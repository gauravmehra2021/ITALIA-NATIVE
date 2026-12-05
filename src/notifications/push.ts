/**
 * Push notifications for a closed or backgrounded app (Firebase Cloud Messaging, Android).
 *
 * SignalR (./realtime.ts) delivers while the app is open; FCM shows a system pop-up otherwise.
 * After sign-in the phone's token is sent to the API (/api/notifications/app-push/register), which
 * sends every new notification to it; on sign-out the token is removed and deleted from the phone.
 * The server sends a notification payload, so Android shows the pop-up itself; a tap opens the same
 * place as a tap in the list (notificationTarget in ./navigation.ts).
 */
import { PermissionsAndroid, Platform } from 'react-native';
import {
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { notificationsApi } from '../api/services';

export type PushMessage = {
  notificationId?: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
};

export interface PushProvider {
  /** Asks for permission if needed and returns this device's push token (null: no push on this device). */
  register(): Promise<string | null>;
  /** Called on sign-out: stop receiving pushes for this account on this device. */
  unregister(): Promise<void>;
  /** Push received while the app is in the foreground (the live connection usually shows it already). */
  onMessage(listener: (message: PushMessage) => void): () => void;
  /** The student tapped a push: open the related screen. */
  onOpened(listener: (message: PushMessage) => void): () => void;
}

/** Firebase Cloud Messaging: pop-ups while the app is closed or in the background (Android). */
class FcmPushProvider implements PushProvider {
  private refreshSub: (() => void) | null = null;

  async register() {
    if (Platform.OS !== 'android') return null;
    // Android 13+ asks the student once; older Android allows notifications by default.
    if (Platform.Version >= 33) {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      if (result !== PermissionsAndroid.RESULTS.GRANTED) return null;
    }
    const messaging = getMessaging();
    const token = await getToken(messaging);
    await notificationsApi.registerAppPush(token);
    this.refreshSub?.();
    this.refreshSub = onTokenRefresh(messaging, next => {
      notificationsApi.registerAppPush(next).catch(() => undefined);
    });
    return token;
  }

  async unregister() {
    this.refreshSub?.();
    this.refreshSub = null;
    if (Platform.OS !== 'android') return;
    const messaging = getMessaging();
    try {
      const token = await getToken(messaging);
      await notificationsApi.unregisterAppPush(token);
    } finally {
      // A new token next time, so a later student on this phone never gets the previous one's pushes.
      await deleteToken(messaging).catch(() => undefined);
    }
  }

  onMessage(listener: (message: PushMessage) => void) {
    return onMessage(getMessaging(), m => listener(toMessage(m)));
  }

  onOpened(listener: (message: PushMessage) => void) {
    const messaging = getMessaging();
    // Opened from a pop-up while the app was in the background…
    const unsubscribe = onNotificationOpenedApp(messaging, m => listener(toMessage(m)));
    // …or the pop-up started the app.
    getInitialNotification(messaging)
      .then(m => {
        if (m) listener(toMessage(m));
      })
      .catch(() => undefined);
    return unsubscribe;
  }
}

type RemoteMessage = Parameters<Parameters<typeof onMessage>[1]>[0];

function toMessage(m: RemoteMessage): PushMessage {
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.data ?? {})) if (typeof v === 'string') data[k] = v;
  return { notificationId: data.notificationId, title: m.notification?.title, body: m.notification?.body, data };
}

let provider: PushProvider = new FcmPushProvider();

export function setPushProvider(next: PushProvider) {
  provider = next;
}

export function getPushProvider(): PushProvider {
  return provider;
}
