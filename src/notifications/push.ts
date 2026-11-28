/**
 * Push notifications (for a closed or backgrounded app) — the seam for Firebase Cloud Messaging.
 *
 * SignalR (./realtime.ts) only delivers while the app is open. To also reach students when the app is
 * closed, add an FCM provider here and a matching channel on the server:
 *
 *  App
 *   1. npm i @react-native-firebase/app @react-native-firebase/messaging, add google-services.json.
 *   2. Implement PushProvider with messaging(): requestPermission(), getToken(), onTokenRefresh(),
 *      onMessage() (foreground) and setBackgroundMessageHandler() (background), and call
 *      setPushProvider(new FcmPushProvider()) in index.js before AppRegistry.registerComponent.
 *   3. Send the device token to the API after sign-in, and remove it on sign-out.
 *
 *  Server (ITALIA-backend)
 *   4. Store device tokens per user (e.g. a "device_tokens" collection) with register/unregister endpoints.
 *   5. Add an FcmNotificationChannel : INotificationChannel that sends each saved notification to the
 *      recipient's device tokens. NotificationService already delivers every notification to every
 *      registered channel, so no other server code changes.
 *
 * Push messages should carry the notification id and relatedEntityType / relatedEntityId / courseId so a
 * tap can open the same place as a tap in the list (see notificationTarget in ./navigation.ts).
 */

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

/** Default until FCM is added: no push. In-app notifications still work through SignalR and the API. */
class NoPushProvider implements PushProvider {
  async register() {
    return null;
  }
  async unregister() {}
  onMessage() {
    return () => undefined;
  }
  onOpened() {
    return () => undefined;
  }
}

let provider: PushProvider = new NoPushProvider();

export function setPushProvider(next: PushProvider) {
  provider = next;
}

export function getPushProvider(): PushProvider {
  return provider;
}
