import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import type { DailyClass } from '../api/services';

/** Join opens 5 minutes before the start and stays open until the end (same rule as the website and the API). */
export const OPENS_BEFORE_MS = 5 * 60_000;
export const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function shouldBeOpen(d: DailyClass, now: number): boolean {
  return !!d.nextStartUtc && !!d.nextEndUtc && now >= +new Date(d.nextStartUtc) - OPENS_BEFORE_MS && now < +new Date(d.nextEndUtc);
}

/** The class happening now, else the next one. */
export function nextClassOf(classes: DailyClass[]): DailyClass | undefined {
  return classes.filter(c => c.nextStartUtc).sort((a, b) => +new Date(a.nextStartUtc!) - +new Date(b.nextStartUtc!))[0];
}

/** The day name in the student's language (any date that falls on that weekday). */
export function dayName(day: string, locale: string, style: 'short' | 'long' = 'short'): string {
  const i = WEEK.indexOf(day);
  if (i < 0) return day;
  return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(locale, { weekday: style, timeZone: 'UTC' }); // 1 Jan 2024 was a Monday
}

/** Current time, ticking every `ms` (so buttons turn live without a reload). */
export function useNow(ms = 10_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Opens an https link (meeting, website) outside the app. Anything else is refused. */
export async function openExternal(url: string | null | undefined, errorText: string): Promise<void> {
  if (!url || !/^https:\/\//i.test(url.trim())) {
    Alert.alert(errorText);
    return;
  }
  try {
    await Linking.openURL(url.trim());
  } catch {
    Alert.alert(errorText);
  }
}
