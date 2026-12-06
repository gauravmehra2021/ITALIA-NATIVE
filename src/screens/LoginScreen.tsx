import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { authApi } from '../api/services';
import { LEGAL_LINKS } from '../config/api';
import { BrandMark } from '../components/BrandMark';
import { Button, Notice } from '../components/ui';
import { Field, LanguageChips, PasswordField, PhoneField } from '../components/forms';
import { useKeyboardScroll } from '../hooks/useKeyboardScroll';
import { apiFromCode, useI18n } from '../i18n';
import { rememberTemporaryPassword } from './ChangePasswordScreen';
import { colors, font, radius, shadow } from '../theme/colors';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'otp';

const TITLE: Record<Mode, string> = { login: 'login.titleLogin', register: 'login.titleRegister', forgot: 'login.titleForgot', reset: 'login.titleReset', otp: 'login.titleOtp' };
const SUBTITLE: Record<Mode, string> = { login: 'login.subLogin', register: 'login.subRegister', forgot: 'login.subForgot', reset: 'login.subReset', otp: 'login.subOtp' };

/** Sign in / create account / reset password — the same flow as the website's login page. */
export function LoginScreen() {
  const { login, register, verifyOtp, sessionEnded, accountDeleted } = useAuth();
  const { t, lang } = useI18n();
  const keyboardScroll = useKeyboardScroll();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<TextInputInstance>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(accountDeleted ? t('profile.deleted') : sessionEnded ? t('app.sessionEnded') : null);

  function go(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
  }

  async function run(action: () => Promise<void>) {
    if (busy) return; // no double submissions
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.error'));
    } finally {
      setBusy(false);
    }
  }

  const emailOk = /\S+@\S+\.\S+/.test(email.trim());

  const onLogin = () => run(async () => {
    const res = await login(email, password);
    if (res.kind === 'otp') {
      setPendingUserId(res.pendingUserId);
      go('otp');
      setInfo(t('login.otpSent'));
      return;
    }
    // A temporary password from the team: remembered in memory so the next screen doesn't ask again.
    if (res.mustChangePassword) rememberTemporaryPassword(password);
  });

  const onRegister = () => run(async () => {
    await register({ email, password, firstName: firstName.trim(), lastName: lastName.trim(), preferredLanguage: apiFromCode(lang), phoneNumber: phone });
  });

  const onForgot = () => run(async () => {
    const res = await authApi.forgotPassword(email);
    setChallengeId(res.challengeId);
    go('reset');
    setInfo(t('login.resetSent'));
  });

  const onReset = () => run(async () => {
    if (!challengeId) return;
    await authApi.resetPassword({ challengeId, code: code.trim(), newPassword: password });
    go('login');
    setCode('');
    setPassword('');
    setInfo(t('login.pwChanged'));
  });

  const onOtp = () => run(async () => {
    if (!pendingUserId) return;
    await verifyOtp(pendingUserId, code.trim());
  });

  const codeField = (
    <Field
      label={t('login.code')}
      value={code}
      onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      maxLength={6}
      style={styles.code}
    />
  );
  const emailField = (
    <Field
      label={t('login.email')}
      value={email}
      onChangeText={setEmail}
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      textContentType="emailAddress"
      placeholder="you@example.com"
      // Sign in: Next jumps to the password. Forgot password: Go sends the code.
      returnKeyType={mode === 'login' ? 'next' : mode === 'forgot' ? 'go' : 'next'}
      submitBehavior={mode === 'login' ? 'submit' : undefined}
      onSubmitEditing={() => (mode === 'login' ? passwordRef.current?.focus() : mode === 'forgot' && emailOk ? void onForgot() : undefined)}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView {...keyboardScroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <BrandMark size={72} medallion goldRim />
            <Text style={styles.brand}>SS Europa</Text>
            <Text style={styles.heroText}>{t('login.heroTitle')}</Text>
          </View>

          <View style={styles.card}>
            {(mode === 'login' || mode === 'register') && (
              <View style={styles.tabs} accessibilityRole="tablist">
                {(['login', 'register'] as const).map(m => (
                  <Pressable key={m} onPress={() => go(m)} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}
                    style={[styles.tab, mode === m && styles.tabOn]}>
                    <Text style={[styles.tabText, mode === m && styles.tabTextOn]}>{m === 'login' ? t('login.signIn') : t('login.createAccount')}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.head}>
              <Text style={styles.title} accessibilityRole="header">{t(TITLE[mode])}</Text>
              <Text style={styles.sub}>{t(SUBTITLE[mode])}</Text>
            </View>

            {error ? <Notice tone="error" message={error} /> : null}
            {info ? <Notice tone="success" message={info} /> : null}

            {mode === 'login' && (
              <View style={styles.form}>
                {emailField}
                <PasswordField ref={passwordRef} label={t('login.password')} value={password} onChangeText={setPassword} autoComplete="password" textContentType="password"
                  placeholder={t('login.yourPassword')} onSubmitEditing={onLogin} returnKeyType="go" />
                <Pressable onPress={() => go('forgot')} hitSlop={8} accessibilityRole="button" style={styles.linkWrap}>
                  <Text style={styles.link}>{t('login.forgot')}</Text>
                </Pressable>
                <Button title={busy ? t('login.signingIn') : t('login.signIn')} size="lg" loading={busy} disabled={!emailOk || !password} onPress={onLogin} />
              </View>
            )}

            {mode === 'register' && (
              <View style={styles.form}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Field label={t('login.firstName')} value={firstName} onChangeText={setFirstName} autoComplete="name-given" textContentType="givenName" />
                  </View>
                  <View style={styles.flex}>
                    <Field label={t('login.surname')} value={lastName} onChangeText={setLastName} autoComplete="name-family" textContentType="familyName" />
                  </View>
                </View>
                {emailField}
                <PhoneField label={t('login.phone')} hint={t('login.phoneHint')} value={phone} onChange={setPhone} />
                <PasswordField label={t('login.password')} value={password} onChangeText={setPassword} autoComplete="password-new"
                  textContentType="newPassword" placeholder={t('login.minChars')} />
                <Button title={busy ? t('login.creating') : t('login.createAccount')} tone="success" size="lg" loading={busy}
                  disabled={!firstName.trim() || !lastName.trim() || !emailOk || !phone || password.length < 8} onPress={onRegister} />
                <Text style={styles.note}>{t('login.sameAccount')}</Text>
                <Text style={styles.note}>
                  {t('login.agreePrefix')}{' '}
                  <Text style={styles.noteLink} accessibilityRole="link" onPress={() => void Linking.openURL(LEGAL_LINKS.terms)}>{t('legal.terms')}</Text>{' '}
                  {t('login.agreeAnd')}{' '}
                  <Text style={styles.noteLink} accessibilityRole="link" onPress={() => void Linking.openURL(LEGAL_LINKS.privacy)}>{t('legal.privacy')}</Text>
                  {t('login.agreeSuffix')}
                </Text>
              </View>
            )}

            {mode === 'forgot' && (
              <View style={styles.form}>
                {emailField}
                <Button title={busy ? t('login.sending') : t('login.sendCode')} size="lg" loading={busy} disabled={!emailOk} onPress={onForgot} />
                <Button title={t('login.back')} tone="ghost" onPress={() => go('login')} />
              </View>
            )}

            {mode === 'reset' && (
              <View style={styles.form}>
                {codeField}
                <PasswordField label={t('login.newPassword')} value={password} onChangeText={setPassword} autoComplete="password-new"
                  textContentType="newPassword" placeholder={t('login.minChars')} />
                <Button title={busy ? t('login.savingPw') : t('login.changePassword')} size="lg" loading={busy}
                  disabled={code.length !== 6 || password.length < 8} onPress={onReset} />
                <Button title={t('login.back')} tone="ghost" onPress={() => go('login')} />
              </View>
            )}

            {mode === 'otp' && (
              <View style={styles.form}>
                {codeField}
                <Button title={busy ? t('login.checking') : t('login.verify')} size="lg" loading={busy} disabled={code.length !== 6} onPress={onOtp} />
                <Button title={t('login.back')} tone="ghost" onPress={() => go('login')} />
              </View>
            )}
          </View>

          <View style={styles.lang}>
            <LanguageChips compact />
          </View>
          <Text style={styles.foot}>© SS Europa — Sostegno e Soluzioni per l'Europa</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.blue900 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: 18, gap: 18, justifyContent: 'center' },
  hero: { alignItems: 'center', gap: 8, paddingTop: 12 },
  brand: { color: colors.white, fontSize: font.xxl, fontWeight: '800', letterSpacing: -0.3 },
  heroText: { color: 'rgba(255,255,255,0.82)', fontSize: font.md, textAlign: 'center', lineHeight: 22, maxWidth: 320 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 20, gap: 14, ...shadow.raised },
  tabs: { flexDirection: 'row', backgroundColor: '#eef2f8', borderRadius: radius.sm + 2, padding: 4 },
  tab: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.white, ...shadow.card },
  tabText: { fontWeight: '700', color: colors.muted, fontSize: font.sm },
  tabTextOn: { color: colors.blue700 },
  head: { gap: 4 },
  title: { color: colors.ink, fontSize: font.xl, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: font.sm, lineHeight: 20 },
  form: { gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  linkWrap: { alignSelf: 'flex-end' },
  link: { color: colors.blue600, fontWeight: '700', fontSize: font.sm },
  note: { color: colors.muted, fontSize: font.xs, textAlign: 'center', lineHeight: 18 },
  noteLink: { color: colors.blue600, fontWeight: '700', textDecorationLine: 'underline' },
  code: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '800' },
  lang: { backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: radius.md, padding: 12 },
  foot: { color: 'rgba(255,255,255,0.55)', fontSize: font.xs, textAlign: 'center' },
});
