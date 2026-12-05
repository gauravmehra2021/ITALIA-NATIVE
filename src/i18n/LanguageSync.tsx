import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { learnApi } from '../api/services';
import { setApiMessages } from '../api/http';
import { apiFromCode, codeFromApi, useI18n, type LangCode } from '.';
import { trackLanguageSave } from './direction';

/**
 * Keeps the app language and the profile in step, like the website (ITALIA-STUDENT/src/i18n/LanguagePicker.tsx):
 * a language saved on the profile wins; if the profile still has English but the student picked another
 * language on this phone, that choice is saved to the profile.
 */
export function LanguageSync() {
  const { user, updateUser } = useAuth();
  const { lang, setLang, t, ready } = useI18n();
  const synced = useRef<string | null>(null);

  useEffect(() => {
    setApiMessages({ network: t('common.networkError') });
  }, [t]);

  useEffect(() => {
    if (!ready || !user || synced.current === user.id) return;
    synced.current = user.id;
    const profile = codeFromApi(user.preferredLanguage);
    if (profile && profile !== 'en') {
      if (profile !== lang) setLang(profile);
    } else if (lang !== 'en') {
      learnApi.setLanguage(apiFromCode(lang)).then(saved => updateUser({ preferredLanguage: saved })).catch(() => undefined);
    }
  }, [ready, user, lang, setLang, updateUser]);

  useEffect(() => {
    if (!user) synced.current = null;
  }, [user]);

  return null;
}

/** Changes the language on screen, on this phone and (signed in) on the profile. */
export function useLanguageChoice() {
  const { lang, setLang } = useI18n();
  const { user, updateUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const choose = useCallback(async (code: LangCode) => {
    const save = user
      ? learnApi.setLanguage(apiFromCode(code)).then(saved => updateUser({ preferredLanguage: saved }))
      : Promise.resolve();
    trackLanguageSave(save);
    setLang(code);
    setError(false);
    if (!user) return true;
    setSaving(true);
    try {
      await save;
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setSaving(false);
    }
  }, [setLang, user, updateUser]);

  return { lang, choose, saving, error };
}
