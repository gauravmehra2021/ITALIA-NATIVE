import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, X } from 'lucide-react-native';
import { useNotifications } from '../notifications/NotificationsContext';
import { useI18n } from '../i18n';
import { colors, font, radius, shadow } from '../theme/colors';
import type { NotificationItem } from '../types';

/** A new notification that arrived while the app is open: a card at the top for a few seconds (like the website's alert). */
export function IncomingBanner({ onOpen }: { onOpen: (n: NotificationItem) => void }) {
  const { incoming, dismissIncoming, markRead } = useNotifications();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!incoming) return undefined;
    const id = setTimeout(dismissIncoming, 8000);
    return () => clearTimeout(id);
  }, [incoming, dismissIncoming]);

  if (!incoming) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${t('notifications.newOne')}: ${incoming.title}. ${incoming.message}`}
        onPress={() => {
          const n = incoming;
          dismissIncoming();
          void markRead(n.id);
          onOpen(n);
        }}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={styles.icon}><Bell size={20} color={colors.blue700} /></View>
        <View style={styles.flex}>
          <Text style={styles.kicker}>{t('notifications.newOne')}</Text>
          <Text style={styles.title} numberOfLines={1}>{incoming.title}</Text>
          <Text style={styles.text} numberOfLines={2}>{incoming.message}</Text>
        </View>
        <Pressable onPress={dismissIncoming} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('notifications.dismiss')} style={styles.close}>
          <X size={18} color={colors.muted} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 90 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.blue100, ...shadow.raised,
  },
  pressed: { opacity: 0.9 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blue50, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  kicker: { color: colors.blue600, fontSize: font.xs, fontWeight: '800', textTransform: 'uppercase' },
  title: { color: colors.ink, fontSize: font.md, fontWeight: '800' },
  text: { color: colors.ink2, fontSize: font.sm },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
