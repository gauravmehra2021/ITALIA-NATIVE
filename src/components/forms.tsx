import React, { forwardRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown, Eye, EyeOff, Globe, X } from 'lucide-react-native';
import { colors, font, radius } from '../theme/colors';
import { LANGUAGES, useI18n } from '../i18n';
import { useLanguageChoice } from '../i18n/LanguageSync';

export const Field = forwardRef<TextInputInstance, TextInputProps & { label: string; hint?: string; error?: string | null }>(
  function FieldInner({ label, hint, error, style, ...props }, ref) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          ref={ref}
          placeholderTextColor="#98a3b8"
          accessibilityLabel={label}
          style={[styles.input, error ? styles.inputError : null, style]}
          {...props}
        />
        {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    );
  },
);

export const PasswordField = forwardRef<TextInputInstance, TextInputProps & { label: string; hint?: string }>(
  function PasswordFieldInner({ label, hint, ...props }, ref) {
    const { t } = useI18n();
    const [show, setShow] = useState(false);
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <View>
          <TextInput
            ref={ref}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#98a3b8"
            accessibilityLabel={label}
            style={[styles.input, styles.inputWithIcon]}
            {...props}
          />
          <Pressable
            onPress={() => setShow(v => !v)}
            style={styles.eye}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={show ? t('login.hidePassword') : t('login.showPassword')}>
            {show ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
          </Pressable>
        </View>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    );
  },
);

// ── Phone: country code first, then the number. Sent as "+39 3331234567" (same as the website). ──

export const COUNTRY_CODES: { code: string; label: string }[] = [
  { code: '+39', label: 'Italy' }, { code: '+91', label: 'India' }, { code: '+92', label: 'Pakistan' },
  { code: '+880', label: 'Bangladesh' }, { code: '+977', label: 'Nepal' }, { code: '+94', label: 'Sri Lanka' },
  { code: '+44', label: 'United Kingdom' }, { code: '+49', label: 'Germany' }, { code: '+33', label: 'France' },
  { code: '+34', label: 'Spain' }, { code: '+351', label: 'Portugal' }, { code: '+30', label: 'Greece' },
  { code: '+41', label: 'Switzerland' }, { code: '+43', label: 'Austria' }, { code: '+32', label: 'Belgium' },
  { code: '+31', label: 'Netherlands' }, { code: '+971', label: 'UAE' }, { code: '+966', label: 'Saudi Arabia' },
  { code: '+974', label: 'Qatar' }, { code: '+965', label: 'Kuwait' }, { code: '+968', label: 'Oman' },
  { code: '+1', label: 'USA / Canada' }, { code: '+61', label: 'Australia' },
];
const DEFAULT_CODE = '+39';

export function splitPhone(value?: string | null): { code: string; number: string } {
  const text = (value ?? '').trim().replace(/^\[[^\]]*\]\s*/, '');
  if (!text) return { code: DEFAULT_CODE, number: '' };
  if (!text.startsWith('+')) return { code: '', number: text };
  const spaced = /^(\+\d{1,4})\s+(.*)$/.exec(text);
  if (spaced) return { code: spaced[1], number: spaced[2] };
  const known = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length).find(c => text.startsWith(c.code));
  return known ? { code: known.code, number: text.slice(known.code.length) } : { code: '', number: text };
}

export function PhoneField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const initial = splitPhone(value);
  const [code, setCode] = useState(initial.code || DEFAULT_CODE);
  const [number, setNumber] = useState(initial.number);
  const [picking, setPicking] = useState(false);

  const emit = (c: string, n: string) => onChange(n.trim() ? `${c} ${n.trim()}` : '');

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.phoneRow}>
        <Pressable
          onPress={() => setPicking(true)}
          style={[styles.input, styles.codeBtn]}
          accessibilityRole="button"
          accessibilityLabel={`${t('login.countryCode')}: ${code}`}>
          <Text style={styles.codeText}>{code}</Text>
          <ChevronDown size={16} color={colors.muted} />
        </Pressable>
        <TextInput
          style={[styles.input, styles.flex]}
          keyboardType="phone-pad"
          autoComplete="tel"
          value={number}
          placeholder="333 123 4567"
          placeholderTextColor="#98a3b8"
          accessibilityLabel={label}
          onChangeText={v => {
            const clean = v.replace(/[^\d\s\-()]/g, '');
            setNumber(clean);
            emit(code, clean);
          }}
        />
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <Modal visible={picking} animationType="slide" onRequestClose={() => setPicking(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>{t('login.countryCode')}</Text>
            <Pressable onPress={() => setPicking(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('app.cancel')}>
              <X size={24} color={colors.ink} />
            </Pressable>
          </View>
          <FlatList
            data={COUNTRY_CODES}
            keyExtractor={c => c.code + c.label}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [styles.codeRow, pressed && styles.codeRowPressed]}
                accessibilityRole="button"
                onPress={() => {
                  setCode(item.code);
                  emit(item.code, number);
                  setPicking(false);
                }}>
                <Text style={styles.codeRowCode}>{item.code}</Text>
                <Text style={styles.codeRowLabel}>{item.label}</Text>
                {item.code === code ? <Check size={20} color={colors.blue600} /> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

/** The four app languages as chips. Saves to this phone and, when signed in, to the profile. */
export function LanguageChips({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { lang, choose, saving, error } = useLanguageChoice();
  return (
    <View style={{ gap: 8 }}>
      {!compact && (
        <View style={styles.langHead}>
          <Globe size={18} color={colors.blue700} />
          <Text style={styles.label}>{t('language.choose')}</Text>
        </View>
      )}
      <View style={styles.chips} accessibilityRole="radiogroup">
        {LANGUAGES.map(l => {
          const on = l.code === lang;
          return (
            <Pressable
              key={l.code}
              disabled={saving}
              onPress={() => void choose(l.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: saving }}
              style={[styles.chip, on && styles.chipOn]}>
              {/* LRM first: Android takes a line's direction from its first letter, which put "(Urdu)" before "اردو". */}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{'‎' + l.label}</Text>
              {!compact && <Text style={[styles.chipHello, on && styles.chipTextOn]}>{l.hello}</Text>}
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.hint}>{t('language.saveError')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: colors.ink, fontSize: font.sm, fontWeight: '700' },
  input: {
    minHeight: 50, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, backgroundColor: colors.white,
    paddingHorizontal: 14, fontSize: font.md, color: colors.ink,
  },
  inputError: { borderColor: colors.red500 },
  inputWithIcon: { paddingEnd: 48 },
  eye: { position: 'absolute', end: 6, top: 0, bottom: 0, width: 40, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.muted, fontSize: font.xs, lineHeight: 17 },
  error: { color: colors.red600, fontSize: font.xs, fontWeight: '600' },
  phoneRow: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  codeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  codeText: { fontSize: font.md, color: colors.ink, fontWeight: '700' },
  modal: { flex: 1, backgroundColor: colors.white },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: colors.line },
  modalTitle: { fontSize: font.lg, fontWeight: '800', color: colors.ink },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, minHeight: 54, borderBottomWidth: 1, borderColor: colors.line },
  codeRowPressed: { backgroundColor: colors.blue50 },
  codeRowCode: { width: 56, fontSize: font.md, fontWeight: '800', color: colors.ink },
  codeRowLabel: { flex: 1, fontSize: font.md, color: colors.ink2 },
  langHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.white, minHeight: 44, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.blue600, borderColor: colors.blue600 },
  chipText: { color: colors.ink, fontWeight: '700', fontSize: font.sm },
  chipHello: { color: colors.muted, fontSize: font.xs },
  chipTextOn: { color: colors.white },
});
