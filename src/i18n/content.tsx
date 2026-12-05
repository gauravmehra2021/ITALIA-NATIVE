import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { I18nManager, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { learnApi } from '../api/services';
import { RichText } from '../lib/RichText';
import { colors, font } from '../theme/colors';
import { apiFromCode, useI18n, type LangCode } from '.';

// ─────────────────────────────────────────────────────────────────────────────
// Lesson content translations (Punjabi / Hindi / Urdu) managed by the team, as on the website
// (ITALIA-STUDENT/src/i18n/content.tsx). Requests made together are sent in one call and cached.
// ─────────────────────────────────────────────────────────────────────────────

type ContentLang = Exclude<LangCode, 'en'>;
const CONTENT_LANGS: ContentLang[] = ['pa', 'hi', 'ur'];
const cache = Object.fromEntries(CONTENT_LANGS.map(l => [l, new Map<string, string | null>()])) as Record<ContentLang, Map<string, string | null>>;
const queue = Object.fromEntries(CONTENT_LANGS.map(l => [l, new Set<string>()])) as Record<ContentLang, Set<string>>;
const listeners = new Set<() => void>();
let version = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

const notify = () => {
  version++;
  listeners.forEach(l => l());
};

async function flush() {
  timer = null;
  for (const lang of CONTENT_LANGS) {
    const texts = [...queue[lang]];
    queue[lang].clear();
    for (let i = 0; i < texts.length; i += 400) {
      const chunk = texts.slice(i, i + 400);
      try {
        const found = await learnApi.translations(apiFromCode(lang), chunk);
        for (const t of chunk) cache[lang].set(t, found[t] ?? null);
      } catch {
        // Offline: show the original only, and ask again next time this text is shown.
        for (const t of chunk) cache[lang].delete(t);
      }
    }
  }
  notify();
}

function requestText(lang: ContentLang, text: string) {
  if (cache[lang].has(text) || queue[lang].has(text)) return;
  queue[lang].add(text);
  timer ??= setTimeout(() => void flush(), 25);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Forget cached translations (after signing out). */
export function clearContentTranslations() {
  CONTENT_LANGS.forEach(l => cache[l].clear());
  notify();
}

export function useContentTr(text: string | null | undefined): string | null {
  const { lang } = useI18n();
  useSyncExternalStore(subscribe, () => version);
  const key = text?.trim() ?? '';
  useEffect(() => {
    if (lang !== 'en' && key) requestText(lang, key);
  }, [lang, key]);
  if (lang === 'en' || !key) return null;
  return cache[lang].get(key) ?? null;
}

const LtrContext = createContext(false);

/**
 * Lesson material (English and Italian) keeps a left-to-right layout inside the right-to-left Urdu app,
 * so sentences, lists and tables read naturally; the Urdu lines inside still sit on the right.
 */
export function LtrContent({ children }: React.PropsWithChildren) {
  return (
    <LtrContext.Provider value>
      <View style={styles.ltr}>{children}</View>
    </LtrContext.Provider>
  );
}

/**
 * Puts a right-to-left (Urdu) line on the right. In the right-to-left app that is already where text
 * goes (and Android would mirror an explicit "right" to the left), so the style is needed only in
 * left-to-right places: lesson material, or before the app has switched direction.
 */
export function useRtlLineStyle() {
  const { rtl } = useI18n();
  const inLtrContent = useContext(LtrContext);
  return rtl && (inLtrContent || !I18nManager.isRTL) ? styles.rtl : undefined;
}

/** Small translated line under an original text. Renders nothing when there is none. */
export function Tr({ text, rich = false, style }: { text: string | null | undefined; rich?: boolean; style?: StyleProp<TextStyle> }) {
  const lineStyle = useRtlLineStyle();
  const value = useContentTr(text);
  if (!value || value.trim() === text?.trim()) return null;
  if (rich) return <RichText text={value} style={[styles.tr, lineStyle, style]} />;
  return <Text style={[styles.tr, lineStyle, style]}>{value}</Text>;
}

const styles = StyleSheet.create({
  tr: { color: colors.blue700, fontSize: font.sm, lineHeight: 20, marginTop: 2 },
  rtl: { writingDirection: 'rtl', textAlign: 'right' },
  ltr: { direction: 'ltr' },
});
