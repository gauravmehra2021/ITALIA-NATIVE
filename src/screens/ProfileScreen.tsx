import React, { useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { FileText, Lock, LogOut, Trash2 } from 'lucide-react-native';
import { authApi } from '../api/services';
import { useAuth } from '../auth/AuthContext';
import { Screen } from '../components/Screen';
import { Button, Card, H1, H2, Muted, Notice } from '../components/ui';
import { LanguageChips, PasswordField, PhoneField } from '../components/forms';
import { APP_VERSION, LEGAL_LINKS } from '../config/api';
import { useI18n } from '../i18n';
import { colors, font } from '../theme/colors';

/** The student's own account — the website's Profile page: details, phone, language, password; plus signing out. */
export function ProfileScreen() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [signingOut, setSigningOut] = useState(false);
  const initials = (user?.fullName || user?.email || '?').split(' ').filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase();

  function confirmSignOut() {
    Alert.alert(t('nav.signOut'), t('app.signOutConfirm'), [
      { text: t('app.cancel'), style: 'cancel' },
      {
        text: t('nav.signOut'),
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          await logout();
        },
      },
    ]);
  }

  return (
    <Screen>
      <View style={styles.head}>
        <H1>{t('profile.title')}</H1>
        <Muted>{t('profile.subtitle')}</Muted>
      </View>

      <Card style={styles.card}>
        <View style={styles.id}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
          <View style={styles.flex}>
            <Text style={styles.name}>{user?.fullName || t('common.student')}</Text>
            <Muted>{user?.email}</Muted>
          </View>
        </View>
        <Row label={t('profile.name')} value={user?.fullName ?? ''} />
        <Row label={t('profile.email')} value={user?.email ?? ''} />
        <Muted>{t('profile.detailsHint')}</Muted>
        <View style={styles.divider} />
        <PhoneRow />
        <View style={styles.divider} />
        <Text style={styles.label}>{t('profile.language')}</Text>
        <LanguageChips compact />
      </Card>

      <ChangePasswordCard />

      <PrivacyAccountCard />

      <Button tone="outline" title={t('nav.signOut')} icon={<LogOut size={18} color={colors.red600} />} loading={signingOut} onPress={confirmSignOut} />
      <Muted style={styles.version}>SS Europa · {t('app.version', { v: APP_VERSION })}</Muted>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} selectable>{value}</Text>
    </View>
  );
}

/** The student's mobile / WhatsApp number: country code first, then the number. */
function PhoneRow() {
  const { user, updateUser } = useAuth();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(user?.phoneNumber ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    if (!user || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await authApi.updateProfile(user.firstName, user.lastName, value.trim() || null);
      updateUser({ phoneNumber: updated.phoneNumber ?? null });
      setEditing(false);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.gap}>
      <Text style={styles.label}>{t('profile.phone')}</Text>
      {saved && !editing ? <Notice tone="success" message={t('profile.phoneSaved')} /> : null}
      {!editing ? (
        <View style={styles.phoneLine}>
          <Text style={[styles.value, styles.flex, !user?.phoneNumber && styles.none]}>{user?.phoneNumber || t('profile.phoneNone')}</Text>
          <Button size="sm" tone="light" title={user?.phoneNumber ? t('profile.editPhone') : t('profile.addPhone')}
            onPress={() => {
              setValue(user?.phoneNumber ?? '');
              setSaved(false);
              setEditing(true);
            }} />
        </View>
      ) : (
        <View style={styles.gap}>
          {error ? <Notice tone="error" message={error} /> : null}
          <PhoneField label={t('profile.phone')} value={value} onChange={setValue} />
          <View style={styles.buttons}>
            <Button size="sm" title={t('profile.savePhone')} loading={busy} disabled={!value.trim()} onPress={save} />
            <Button size="sm" tone="light" title={t('profile.cancel')} disabled={busy} onPress={() => {
              setEditing(false);
              setError(null);
            }} />
          </View>
        </View>
      )}
    </View>
  );
}

/** Privacy policy / terms links, and deleting the account for good (password needed). */
function PrivacyAccountCard() {
  const { t } = useI18n();
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function confirmDelete() {
    if (busy || !password) return;
    Alert.alert(t('profile.deleteTitle'), t('profile.deleteWarning'), [
      { text: t('app.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteConfirm'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            await deleteAccount(password); // signs the phone out: the sign-in screen says the account was deleted
          } catch (e) {
            setError(e instanceof Error ? e.message : t('login.error'));
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <FileText size={18} color={colors.ink} />
        <H2>{t('profile.privacyTitle')}</H2>
      </View>
      <View style={styles.links}>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(LEGAL_LINKS.privacy)}>
          <Text style={styles.link}>{t('legal.privacy')}</Text>
        </Pressable>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(LEGAL_LINKS.terms)}>
          <Text style={styles.link}>{t('legal.terms')}</Text>
        </Pressable>
      </View>
      <View style={styles.divider} />
      <Text style={styles.danger}>{t('profile.deleteTitle')}</Text>
      <Muted>{t('profile.deleteHint')}</Muted>
      {!open ? (
        <Button tone="outline" title={t('profile.deleteButton')} icon={<Trash2 size={18} color={colors.red600} />} onPress={() => setOpen(true)} />
      ) : (
        <View style={styles.gap}>
          <Notice tone="error" message={t('profile.deleteWarning')} />
          {error ? <Notice tone="error" message={error} /> : null}
          <PasswordField label={t('profile.deletePassword')} value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password"
            returnKeyType="done" onSubmitEditing={confirmDelete} />
          <View style={styles.buttons}>
            <Button size="sm" tone="danger" title={busy ? t('profile.deleting') : t('profile.deleteConfirm')} loading={busy} disabled={!password} onPress={confirmDelete} />
            <Button size="sm" tone="light" title={t('profile.cancel')} disabled={busy} onPress={() => {
              setOpen(false);
              setPassword('');
              setError(null);
            }} />
          </View>
        </View>
      )}
    </Card>
  );
}

function ChangePasswordCard() {
  const { t } = useI18n();
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const nextRef = useRef<TextInputInstance>(null);
  const repeatRef = useRef<TextInputInstance>(null);
  const ready = !!current && !!next && !!repeat;

  async function submit() {
    if (busy) return;
    setError(null);
    setDone(false);
    if (next !== repeat) {
      setError(t('login.pwMismatch'));
      return;
    }
    setBusy(true);
    try {
      // Changes the password on the account (website + app) and keeps this phone signed in with the new one.
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setRepeat('');
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Lock size={18} color={colors.ink} />
        <H2>{t('profile.changePassword')}</H2>
      </View>
      <Muted>{t('profile.changePasswordHint')}</Muted>
      {done ? <Notice tone="success" message={t('profile.passwordChanged')} /> : null}
      {error ? <Notice tone="error" message={error} /> : null}
      <PasswordField label={t('profile.currentPassword')} value={current} onChangeText={setCurrent} autoComplete="current-password" textContentType="password"
        returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => nextRef.current?.focus()} />
      <PasswordField ref={nextRef} label={t('login.newPassword')} value={next} onChangeText={setNext} autoComplete="new-password" textContentType="newPassword" placeholder={t('login.pwRule')}
        returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => repeatRef.current?.focus()} />
      <PasswordField ref={repeatRef} label={t('login.repeatPassword')} value={repeat} onChangeText={setRepeat} autoComplete="new-password" textContentType="newPassword"
        returnKeyType="done" onSubmitEditing={() => ready && void submit()} />
      <Button title={busy ? t('login.savingPw') : t('profile.savePassword')} loading={busy} disabled={!ready} onPress={submit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 8 },
  head: { gap: 4 },
  card: { gap: 12 },
  id: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.blue600, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: font.xl, fontWeight: '800' },
  name: { color: colors.ink, fontSize: font.lg, fontWeight: '800' },
  row: { gap: 2 },
  label: { color: colors.muted, fontSize: font.xs, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  value: { color: colors.ink, fontSize: font.md, fontWeight: '600' },
  none: { color: colors.muted, fontWeight: '400' },
  divider: { height: 1, backgroundColor: colors.line },
  phoneLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  buttons: { flexDirection: 'row', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  version: { textAlign: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  link: { color: colors.blue600, fontSize: font.md, fontWeight: '700' },
  danger: { color: colors.red600, fontSize: font.md, fontWeight: '800' },
});
