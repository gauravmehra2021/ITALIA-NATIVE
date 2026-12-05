import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { RefreshCw, Star, Volume2 } from 'lucide-react-native';
import { colors, font, radius, shadow } from '../theme/colors';
import { useI18n } from '../i18n';
import { speak, stopSpeaking } from '../lib/speech';
import type { LessonKind } from '../types';

/** Forward arrows and chevrons point the other way when the app is right to left (Urdu), like the website's flip-rtl. */
export const flipRtl: ViewStyle | undefined = I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined;

// ── Text ──────────────────────────────────────────────────────────────────

export function H1({ children, style }: React.PropsWithChildren<{ style?: StyleProp<TextStyle> }>) {
  return <Text accessibilityRole="header" style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: React.PropsWithChildren<{ style?: StyleProp<TextStyle> }>) {
  return <Text accessibilityRole="header" style={[styles.h2, style]}>{children}</Text>;
}
export function Muted({ children, style, numberOfLines }: React.PropsWithChildren<{ style?: StyleProp<TextStyle>; numberOfLines?: number }>) {
  return <Text numberOfLines={numberOfLines} style={[styles.muted, style]}>{children}</Text>;
}

// ── Button ────────────────────────────────────────────────────────────────

export type ButtonTone = 'primary' | 'success' | 'danger' | 'light' | 'ghost' | 'outline';

export function Button({
  title, onPress, tone = 'primary', size = 'md', disabled, loading, icon, iconRight, style, accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  tone?: ButtonTone;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const off = disabled || loading;
  const dark = tone === 'primary' || tone === 'success' || tone === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      hitSlop={size === 'sm' ? 6 : 0}
      style={({ pressed }) => [styles.btn, styles[`btn_${size}`], styles[`btn_${tone}`], pressed && !off && styles.pressed, off && styles.disabled, style]}>
      {loading ? (
        <ActivityIndicator color={dark ? colors.white : colors.blue700} />
      ) : (
        <>
          {icon}
          <Text style={[styles.btnText, size === 'sm' && styles.btnTextSm, { color: dark ? colors.white : tone === 'ghost' ? colors.blue700 : colors.ink }]} numberOfLines={2}>
            {title}
          </Text>
          {iconRight ? <View style={flipRtl}>{iconRight}</View> : null}
        </>
      )}
    </Pressable>
  );
}

// ── Surfaces ──────────────────────────────────────────────────────────────

export function Card({ children, style, onPress, accessibilityLabel }: React.PropsWithChildren<{ style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }>) {
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export type BadgeTone = 'blue' | 'green' | 'gold' | 'red' | 'gray' | 'purple';
const BADGE: Record<BadgeTone, [string, string]> = {
  blue: [colors.blue100, colors.blue700],
  green: [colors.green100, colors.green600],
  gold: [colors.gold100, '#8a6100'],
  red: [colors.red100, colors.red600],
  gray: ['#eef1f6', colors.ink2],
  purple: [colors.purple100, colors.purple600],
};
export function Badge({ label, tone = 'gray', icon }: { label: string; tone?: BadgeTone; icon?: React.ReactNode }) {
  const [bg, fg] = BADGE[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon}
      <Text style={[styles.badgeText, { color: fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

// ── Progress ──────────────────────────────────────────────────────────────

export function ProgressBar({ value, tone = 'green', label }: { value: number; tone?: 'green' | 'blue' | 'white'; label?: string }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const fill = tone === 'blue' ? colors.blue600 : tone === 'white' ? colors.gold400 : colors.green500;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(v) }}
      style={[styles.bar, tone === 'white' && styles.barOnDark]}>
      <View style={[styles.barFill, { width: `${v}%`, backgroundColor: fill }]} />
    </View>
  );
}

export function ProgressRing({ value, size = 64, stroke = 7, light = false }: { value: number; size?: number; stroke?: number; light?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(v) }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={light ? 'rgba(255,255,255,0.22)' : '#e8edf6'} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={light ? colors.gold400 : colors.green500} strokeWidth={stroke} fill="none"
          strokeDasharray={`${c}`} strokeDashoffset={c - (v / 100) * c} strokeLinecap="round" />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.ringCenter}>
          <Text style={{ fontWeight: '800', fontSize: size / 4.4, color: light ? colors.white : colors.ink }}>{Math.round(v)}%</Text>
        </View>
      </View>
    </View>
  );
}

export function Stars({ value, max = 3, size = 16, onDark = false }: { value: number; max?: number; size?: number; onDark?: boolean }) {
  const { t } = useI18n();
  // On a dark card an empty star must read as empty: a faint outline, not a light-grey (white-looking) star.
  const emptyStroke = onDark ? 'rgba(255,255,255,0.45)' : colors.lineStrong;
  const emptyFill = onDark ? 'rgba(255,255,255,0.12)' : colors.lineStrong;
  return (
    <View style={styles.stars} accessible accessibilityLabel={t('common.stars', { value, max })}>
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} size={size} color={i < value ? colors.gold500 : emptyStroke} fill={i < value ? colors.gold500 : emptyFill} />
      ))}
    </View>
  );
}

// ── States ────────────────────────────────────────────────────────────────

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <View style={styles.state} accessibilityRole="progressbar" accessibilityLabel={label ?? t('common.loading')}>
      <ActivityIndicator size="large" color={colors.blue600} />
      <Muted style={styles.stateText}>{label ?? t('common.loading')}</Muted>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.state} accessibilityRole="alert">
      <Text style={styles.stateEmoji}>😕</Text>
      <Text style={styles.stateTitle}>{t('common.somethingWrong')}</Text>
      <Muted style={styles.stateText}>{message}</Muted>
      {onRetry && <Button title={t('common.tryAgain')} tone="light" size="sm" onPress={onRetry} icon={<RefreshCw size={16} color={colors.ink} />} />}
    </View>
  );
}

export function Empty({ emoji = '📭', title, text, children }: React.PropsWithChildren<{ emoji?: string; title: string; text?: string }>) {
  return (
    <View style={styles.state}>
      <Text style={styles.stateEmoji}>{emoji}</Text>
      <Text style={styles.stateTitle}>{title}</Text>
      {text ? <Muted style={styles.stateText}>{text}</Muted> : null}
      {children}
    </View>
  );
}

export function Notice({ message, tone = 'info' }: { message: string; tone?: 'info' | 'error' | 'success' | 'warn' }) {
  const bg = tone === 'error' ? colors.red100 : tone === 'success' ? colors.green100 : tone === 'warn' ? colors.gold100 : colors.blue50;
  const fg = tone === 'error' ? colors.red600 : tone === 'success' ? colors.green600 : tone === 'warn' ? '#7a5600' : colors.blue800;
  return (
    <View style={[styles.notice, { backgroundColor: bg }]} accessibilityRole={tone === 'error' ? 'alert' : undefined} accessibilityLiveRegion="polite">
      <Text style={[styles.noticeText, { color: fg }]}>{message}</Text>
    </View>
  );
}

// ── Audio ─────────────────────────────────────────────────────────────────

export function AudioButton({ text, audioUrl, size = 'md', label, slow }: { text: string; audioUrl?: string | null; size?: 'sm' | 'md' | 'lg'; label?: string; slow?: boolean }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => {
    alive.current = false;
  }, []);
  const dims = size === 'lg' ? 76 : size === 'sm' ? 36 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? t('common.listenTo', { text })}
      hitSlop={size === 'sm' ? 8 : 4}
      onPress={async () => {
        if (playing) {
          stopSpeaking();
          return;
        }
        setPlaying(true);
        await speak(text, { audioUrl, slow });
        if (alive.current) setPlaying(false);
      }}
      style={({ pressed }) => [styles.audio, { width: dims, height: dims, borderRadius: dims / 2 }, playing && styles.audioOn, pressed && styles.pressed]}>
      <Volume2 size={size === 'lg' ? 34 : size === 'sm' ? 17 : 21} color={playing ? colors.white : colors.blue700} />
    </Pressable>
  );
}

export const KIND_META: Record<LessonKind, { emoji: string; color: string; bg: string }> = {
  Vocabulary: { emoji: '📸', color: '#1450b8', bg: '#e3edff' },
  Dialogue: { emoji: '💬', color: '#00894a', bg: '#dcf5e8' },
  Grammar: { emoji: '📘', color: '#7a3cc8', bg: '#efe4ff' },
  Review: { emoji: '🏆', color: '#b07400', bg: '#fff4cf' },
  Video: { emoji: '🎬', color: '#c8202e', bg: '#fde4e6' },
  Exam: { emoji: '📝', color: '#0f1b33', bg: '#eef1f6' },
  Conversation: { emoji: '🗣️', color: '#0f766e', bg: '#ccfbf1' },
};

const styles = StyleSheet.create({
  h1: { color: colors.ink, fontSize: font.xxl, fontWeight: '800', letterSpacing: -0.3 },
  h2: { color: colors.ink, fontSize: font.lg, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: font.sm, lineHeight: 20 },

  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.sm + 2 },
  btn_sm: { minHeight: 40, paddingHorizontal: 14 },
  btn_md: { minHeight: 48, paddingHorizontal: 18 },
  btn_lg: { minHeight: 54, paddingHorizontal: 22, borderRadius: radius.md },
  btn_primary: { backgroundColor: colors.blue600 },
  btn_success: { backgroundColor: colors.green500 },
  btn_danger: { backgroundColor: colors.red600 },
  btn_light: { backgroundColor: '#eef2f8' },
  btn_ghost: { backgroundColor: 'transparent' },
  btn_outline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.lineStrong },
  btnText: { fontSize: font.md, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  btnTextSm: { fontSize: font.sm },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.5 },

  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, ...shadow.card },
  cardPressed: { backgroundColor: colors.surface2, transform: [{ scale: 0.995 }] },

  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: font.xs, fontWeight: '800' },

  bar: { height: 8, borderRadius: 8, backgroundColor: '#e8edf6', overflow: 'hidden' },
  barOnDark: { backgroundColor: 'rgba(255,255,255,0.22)' },
  barFill: { height: '100%', borderRadius: 8 },
  ringCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 2 },

  state: { alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10, minHeight: 220 },
  stateEmoji: { fontSize: 42 },
  stateTitle: { color: colors.ink, fontSize: font.lg, fontWeight: '800', textAlign: 'center' },
  stateText: { textAlign: 'center', maxWidth: 320 },

  notice: { borderRadius: radius.sm, paddingVertical: 11, paddingHorizontal: 14 },
  noticeText: { fontSize: font.sm, lineHeight: 20, fontWeight: '600' },

  audio: { backgroundColor: colors.blue100, alignItems: 'center', justifyContent: 'center' },
  audioOn: { backgroundColor: colors.blue600 },
});
