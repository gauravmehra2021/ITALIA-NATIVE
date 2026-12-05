import AsyncStorage from '@react-native-async-storage/async-storage';
import { DevSettings, I18nManager, NativeModules } from 'react-native';

const LAST_RESTART_KEY = 'sseuropa.directionRestartAt';
let pendingSave: Promise<unknown> = Promise.resolve();
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** The language is being saved to the account: a reload waits for it, or the old profile language would come back. */
export function trackLanguageSave(save: Promise<unknown>) {
  pendingSave = save.catch(() => undefined);
}

/** Never restart twice within this time, so a phone that will not switch direction can't loop. */
const MIN_GAP_MS = 5_000;

/**
 * Lays the whole app out right to left for Urdu and left to right for the other languages, like the
 * website. Android takes a new direction only when React starts, so when it changes the app reloads
 * once (the saved language is read again on start). Also turns off the phone's own right-to-left
 * setting for the other languages, so an English app stays English-shaped on an Urdu phone.
 */
export async function applyDirection(rtl: boolean): Promise<void> {
  if (I18nManager.isRTL === rtl) return;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);

  const last = Number(await AsyncStorage.getItem(LAST_RESTART_KEY).catch(() => null)) || 0;
  if (Date.now() - last < MIN_GAP_MS) return;
  await AsyncStorage.setItem(LAST_RESTART_KEY, String(Date.now())).catch(() => undefined);

  // Let the choice be saved first (account, then the account copy on this phone).
  await Promise.race([pendingSave, wait(8000)]);
  await wait(600);
  const restart = NativeModules.AppRestart?.restart as (() => void) | undefined;
  if (restart) restart();
  else if (__DEV__) DevSettings.reload();
}
