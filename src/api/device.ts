import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const DEVICE_KEY = 'sseuropa.deviceId';
let deviceIdValue: string | null = null;

function randomId(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 32; i++) out += hex[Math.floor(Math.random() * 16)];
  return out;
}

/**
 * This phone's id for sign-in. It starts with "app-": the API keeps one phone-app session and one website
 * session per student, so signing in here does not sign the student out of the website.
 */
export async function getDeviceId(): Promise<string> {
  if (deviceIdValue) return deviceIdValue;
  const stored = await AsyncStorage.getItem(DEVICE_KEY).catch(() => null);
  if (stored && stored.startsWith('app-')) {
    deviceIdValue = stored;
    return stored;
  }
  deviceIdValue = `app-${randomId()}`;
  await AsyncStorage.setItem(DEVICE_KEY, deviceIdValue).catch(() => undefined);
  return deviceIdValue;
}

export function getDeviceName(): string {
  const constants = Platform.constants as { Model?: string; Brand?: string } | undefined;
  const model = [constants?.Brand, constants?.Model].filter(Boolean).join(' ');
  return `SS Europa app · ${Platform.OS}${model ? ` · ${model}` : ''}`.slice(0, 80);
}
