import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { BrandMark } from '../components/BrandMark';
import { Button, Notice } from '../components/ui';
import { Field, LanguageChips, PasswordField } from '../components/forms';
import { useKeyboardScroll } from '../hooks/useKeyboardScroll';
import { useI18n } from '../i18n';
import { colors, font, radius, shadow } from '../theme/colors';

// The temporary password typed on the sign-in screen, kept in memory only (never stored),
// so the student doesn't type it twice. After the app restarts it is asked again.
let temporaryPassword: string | null = null;
export function rememberTemporaryPassword(value: string) {
  temporaryPassword = value;
}

/**
 * Shown instead of the app when the student signed in with a temporary password from the team
 * (account made in the admin panel, or password reset by the team) — same as the website.
 */
export function ChangePasswordScreen() {
  const { user, changePassword, logout } = useAuth();
  const { t } = useI18n();
  const keyboardScroll = useKeyboardScroll();
  const [current, setCurrent] = useState(temporaryPassword ?? '');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const askCurrent = temporaryPassword === null;
  const nextRef = useRef<TextInputInstance>(null);
  const repeatRef = useRef<TextInputInstance>(null);
  const ready = !!current && next.length >= 8 && !!repeat;

  async function submit() {
    if (busy) return;
    setError(null);
    if (next !== repeat) {
      setError(t('login.pwMismatch'));
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      temporaryPassword = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.error'));
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView {...keyboardScroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.center}><BrandMark size={60} medallion goldRim /></View>
          <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">{t('login.firstTitle')}</Text>
            <Text style={styles.sub}>{t('login.firstSub')}</Text>
            {error ? <Notice tone="error" message={error} /> : null}
            <Field label={t('login.email')} value={user?.email ?? ''} editable={false} />
            {askCurrent && (
              <PasswordField label={t('login.tempPassword')} value={current} onChangeText={setCurrent} autoComplete="password"
                returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => nextRef.current?.focus()} />
            )}
            <PasswordField ref={nextRef} label={t('login.newPassword')} value={next} onChangeText={setNext} autoComplete="password-new" placeholder={t('login.pwRule')}
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => repeatRef.current?.focus()} />
            <PasswordField ref={repeatRef} label={t('login.repeatPassword')} value={repeat} onChangeText={setRepeat} autoComplete="password-new"
              returnKeyType="done" onSubmitEditing={() => ready && void submit()} />
            <Button title={busy ? t('login.savingPw') : t('login.savePassword')} size="lg" loading={busy}
              disabled={!ready} onPress={submit} />
            <Button title={t('nav.signOut')} tone="ghost" onPress={() => void logout()} />
          </View>
          <View style={styles.lang}><LanguageChips compact /></View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.blue900 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: 18, gap: 18, justifyContent: 'center' },
  center: { alignItems: 'center' },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 20, gap: 14, ...shadow.raised },
  title: { color: colors.ink, fontSize: font.xl, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: font.sm, lineHeight: 20 },
  lang: { backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: radius.md, padding: 12 },
});
