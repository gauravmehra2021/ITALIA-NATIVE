import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Bell } from 'lucide-react-native';
import { useNotifications } from '../notifications/NotificationsContext';
import { useI18n } from '../i18n';
import { colors, font } from '../theme/colors';
import type { RootStackParamList } from '../navigation/navigationTypes';
import { BrandMark } from './BrandMark';

/** Top bar of the main tabs: the SS Europa mark and the notifications bell (with the unread count). */
export function AppHeader() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { unreadCount } = useNotifications();
  const label = unreadCount > 0 ? t('notifications.bellUnread', { count: unreadCount }) : t('nav.notifications');

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="SS Europa">
        <BrandMark size={36} />
        <View>
          <Text style={styles.name}>SS Europa</Text>
          <Text style={styles.tag}>{t('common.academy')}</Text>
        </View>
      </View>
      <Pressable
        onPress={() => navigation.navigate('Notifications')}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={6}
        style={({ pressed }) => [styles.bell, pressed && styles.pressed]}>
        <Bell size={22} color={colors.ink} />
        {unreadCount > 0 && (
          <View style={styles.count}>
            <Text style={styles.countText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.blue800, fontSize: font.lg, fontWeight: '800' },
  tag: { color: colors.muted, fontSize: font.xs, fontWeight: '600' },
  bell: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue50 },
  pressed: { opacity: 0.7 },
  count: {
    position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: colors.red600, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface,
  },
  countText: { color: colors.white, fontSize: 10, fontWeight: '800' },
});
