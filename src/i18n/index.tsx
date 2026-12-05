import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { en, type Dict } from './en';
import { pa } from './pa';
import { hi } from './hi';
import { ur } from './ur';
import { appStrings } from './appStrings';
import { applyDirection } from './direction';

// ─────────────────────────────────────────────────────────────────────────────
// App languages — the same four as the student website, with the same texts and rules
// (ported from ITALIA-STUDENT/src/i18n/index.tsx). The choice is kept on this phone and on
// the student's profile, so it follows them to the website. Italian is never translated.
// Urdu text starts with an invisible right-to-left mark so it reads right to left.
// ─────────────────────────────────────────────────────────────────────────────

export type LangCode = 'en' | 'pa' | 'hi' | 'ur';

export interface LanguageInfo {
  code: LangCode;
  api: string;
  label: string;
  hello: string;
  rtl: boolean;
  locale: string;
}

export const LANGUAGES: LanguageInfo[] = [
  { code: 'en', api: 'English', label: 'English', hello: 'Hello', rtl: false, locale: 'en-GB' },
  { code: 'pa', api: 'Punjabi', label: 'Punjabi', hello: 'Sat Sri Akal', rtl: false, locale: 'en-IN' },
  { code: 'hi', api: 'Hindi', label: 'हिंदी (Hindi)', hello: 'नमस्ते', rtl: false, locale: 'hi-IN' },
  { code: 'ur', api: 'Urdu', label: 'اردو (Urdu)', hello: 'السلام علیکم', rtl: true, locale: 'ur-PK' },
];

const DICTS: Record<LangCode, Dict> = { en, pa, hi, ur };
const STORAGE_KEY = 'sseuropa.language';
const info = (code: LangCode) => LANGUAGES.find(l => l.code === code)!;

export const isRtl = (code: LangCode) => info(code).rtl;
export const apiFromCode = (code: LangCode) => info(code).api;

/** "Punjabi" (from the API) → "pa". Unknown values → null. */
export function codeFromApi(value?: string | null): LangCode | null {
  const v = (value ?? '').toLowerCase();
  return LANGUAGES.find(l => l.api.toLowerCase() === v || l.code === v)?.code ?? null;
}

type Vars = Record<string, string | number>;

function lookup(dict: unknown, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) node = (node as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof node === 'string' ? node : undefined;
}

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;

/** Translate function for a language. "app.*" keys are the app-only texts. Falls back to English, then the key. */
export function makeT(code: LangCode) {
  const mark = isRtl(code) ? '‏' : '';
  return (key: string, vars?: Vars) => {
    const text = key.startsWith('app.')
      ? lookup(appStrings[code], key.slice(4)) ?? lookup(appStrings.en, key.slice(4))
      : lookup(DICTS[code], key) ?? lookup(en, key);
    return mark + fill(text ?? key, vars);
  };
}

export type TFunction = ReturnType<typeof makeT>;

interface I18nState {
  lang: LangCode;
  locale: string;
  rtl: boolean;
  t: TFunction;
  setLang: (code: LangCode) => void;
  /** False until the saved choice was read from the phone. */
  ready: boolean;
}

const I18nContext = createContext<I18nState>({
  lang: 'en', locale: 'en-GB', rtl: false, t: makeT('en'), setLang: () => undefined, ready: false,
});

export function I18nProvider({ children }: React.PropsWithChildren) {
  const [lang, setLangState] = useState<LangCode>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(v => {
        const code = codeFromApi(v);
        if (code) setLangState(code);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  // Urdu lays the app out right to left (Android needs one reload when the direction changes).
  useEffect(() => {
    if (ready) void applyDirection(isRtl(lang));
  }, [lang, ready]);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    AsyncStorage.setItem(STORAGE_KEY, code).catch(() => undefined);
  }, []);

  const value = useMemo<I18nState>(
    () => ({ lang, locale: info(lang).locale, rtl: isRtl(lang), t: makeT(lang), setLang, ready }),
    [lang, setLang, ready],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

// ── Standard instructions from the course content (same table as the website) ──

const EXACT: Record<string, string> = {
  'Listen and choose the right picture': 'ex.listenPicture',
  'Listen and choose the word you hear': 'ex.listenWord',
  'Listen: which word do you hear?': 'ex.listenWhichWord',
  'Listen and choose the number': 'ex.listenNumber',
  'Listen and choose the sentence you hear': 'ex.listenSentence',
  'Listen and choose what you hear': 'ex.listenWhat',
  'Listen and choose the time': 'ex.listenTime',
  'Listen: what time is it?': 'ex.listenWhatTime',
  'Listen and choose the price or weight': 'ex.listenPrice',
  'Listen: how much is it?': 'ex.listenHowMuch',
  'What is this in Italian?': 'ex.whatInItalian',
  'What does it mean?': 'ex.whatMeans',
  'Match the Italian words with their meaning': 'ex.matchWords',
  'Match each Italian word with its meaning': 'ex.matchEach',
  'Match each word with its meaning': 'ex.matchEachWord',
  'Match each expression with its meaning': 'ex.matchExpression',
  'Choose the missing word': 'ex.missingWord',
  'True or false?': 'ex.trueFalse',
  'Choose the correct sentence': 'ex.correctSentence',
  'Choose the correct sentence:': 'ex.correctSentence',
  'Choose the correct form:': 'ex.correctForm',
  'New words': 'blocks.newWords',
  'Key phrases': 'blocks.keyPhrases',
  'Useful phrases': 'blocks.usefulPhrases',
  'Examples': 'blocks.examples',
  'The situation': 'blocks.situation',
  'Good to know': 'blocks.goodToKnow',
  'What you can do now': 'blocks.canDoNow',
  'Unit study sheet (PDF)': 'blocks.unitSheet',
  'All the words, dialogues and grammar of this unit on one printable sheet.': 'blocks.unitSheetText',
  'Course phrasebook (PDF)': 'blocks.phrasebook',
  'The slides your teacher uses in class. Open them on your phone or print them.': 'blocks.slidesText',
};

const PATTERNS: [RegExp, string][] = [
  [/^True or false\? \((.+)\)$/s, 'ex.trueFalseAbout'],
  [/^Put the words in order: "(.+)"$/s, 'ex.wordOrder'],
  [/^They say: “(.+)” — what do you answer\?$/s, 'ex.theySay'],
  [/^Write the number in Italian: (.+)$/s, 'ex.writeNumber'],
  [/^Make it negative: "(.+)"$/s, 'ex.makeNegative'],
  [/^Class slides: (.+) \(PDF\)$/s, 'blocks.classSlides'],
];

/** Translates a standard instruction or block title from the course content ("1A · Listen…" keeps its number). */
export function translateContent(text: string | null | undefined, t: TFunction, lang: LangCode): string {
  if (!text || lang === 'en') return text ?? '';
  const prefix = /^(\d+[A-Z]? · )/.exec(text)?.[1] ?? '';
  const body = text.slice(prefix.length);
  const exact = EXACT[body];
  if (exact) return prefix + t(exact);
  for (const [re, key] of PATTERNS) {
    const m = re.exec(body);
    if (m) return prefix + t(key, { text: m[1], name: m[1] });
  }
  return text;
}

export function useTc() {
  const { t, lang } = useI18n();
  return useCallback((text: string | null | undefined) => translateContent(text, t, lang), [t, lang]);
}
