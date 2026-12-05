import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { BookOpen, CalendarDays, Check, ChevronRight, FileText, Megaphone, Paperclip, PlayCircle, ShieldCheck, Target, Trash2, type LucideIcon } from 'lucide-react-native';
import type { NotificationItem } from '../types';
import { colors, font, radius } from '../theme/colors';
import { Button, Empty, ErrorState, flipRtl, Loading, Notice } from '../components/ui';
import { useNotifications } from '../notifications/NotificationsContext';
import { notificationTarget, openNotificationTarget } from '../notifications/navigation';
import type { RootStackParamList } from '../navigation/navigationTypes';
import { useI18n } from '../i18n';

const ICONS: Record<string, { Icon: LucideIcon; tint: string; bg: string }> = {
  class: { Icon: CalendarDays, tint: colors.blue700, bg: colors.blue100 },
  test: { Icon: Target, tint: colors.green600, bg: colors.green100 },
  assignment: { Icon: FileText, tint: colors.green600, bg: colors.green100 },
  course: { Icon: BookOpen, tint: colors.blue700, bg: colors.blue100 },
  lesson: { Icon: PlayCircle, tint: colors.blue700, bg: colors.blue100 },
  material: { Icon: Paperclip, tint: '#8a6100', bg: colors.gold100 },
  announcement: { Icon: Megaphone, tint: '#8a6100', bg: colors.gold100 },
  security: { Icon: ShieldCheck, tint: colors.red600, bg: colors.red100 },
};

/** The student's notifications — the same list, read state and deletions as on the website. */
export function NotificationsScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { t, locale } = useI18n();
  const { items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, refresh, loadMore, markRead, markAllRead, remove } = useNotifications();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const shown = useMemo(() => (unreadOnly ? items.filter(n => !n.isRead) : items), [items, unreadOnly]);

  const open = (n: NotificationItem) => {
    if (!n.isRead) void markRead(n.id);
    openNotificationTarget(navigation, n);
  };

  const confirmDelete = (n: NotificationItem) =>
    Alert.alert(t('app.deleteNotification'), n.title, [
      { text: t('app.cancel'), style: 'cancel' },
      { text: t('notifications.delete'), style: 'destructive', onPress: () => void remove(n.id) },
    ]);

  const header = (
    <View style={styles.header}>
      <Text style={styles.subtitle}>{t('notifications.subtitle')}</Text>
      {status === 'reconnecting' || (status === 'disconnected' && items.length > 0) ? <Notice tone="warn" message={t('notifications.offline')} /> : null}
      <View style={styles.toolbar}>
        <View style={styles.filters} accessibilityRole="tablist">
          {[false, true].map(u => (
            <Pressable key={String(u)} onPress={() => setUnreadOnly(u)} accessibilityRole="tab" accessibilityState={{ selected: unreadOnly === u }}
              style={[styles.filter, unreadOnly === u && styles.filterOn]}>
              <Text style={[styles.filterText, unreadOnly === u && styles.filterTextOn]}>{u ? t('notifications.filterUnread') : t('notifications.filterAll')}</Text>
            </Pressable>
          ))}
        </View>
        {unreadCount > 0 ? (
          <Button title={t('notifications.markAll')} tone="ghost" size="sm" onPress={() => void markAllRead()} icon={<Check size={16} color={colors.blue700} />} />
        ) : (
          <Text style={styles.allRead}>{t('notifications.allRead')}</Text>
        )}
      </View>
    </View>
  );

  if (isLoading && items.length === 0) return <SafeAreaView style={styles.safe} edges={['left', 'right']}><Loading label={t('notifications.loading')} /></SafeAreaView>;
  if (error && items.length === 0) return <SafeAreaView style={styles.safe} edges={['left', 'right']}><ErrorState message={error} onRetry={() => void refresh()} /></SafeAreaView>;

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <FlatList
        data={shown}
        keyExtractor={n => n.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.blue600]}
          onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />}
        ListEmptyComponent={unreadOnly
          ? <Empty emoji="✅" title={t('notifications.emptyUnread')} text={t('notifications.emptyUnreadText')} />
          : <Empty emoji="🔔" title={t('notifications.empty')} text={t('notifications.emptyText')} />}
        ListFooterComponent={hasMore && !unreadOnly ? (
          <View style={styles.more}>
            {isLoadingMore ? <ActivityIndicator color={colors.blue600} /> : (
              <Button title={t('notifications.loadMore')} tone="light" size="sm" onPress={() => void loadMore()} />
            )}
          </View>
        ) : undefined}
        renderItem={({ item }) => <Row item={item} locale={locale} onOpen={() => open(item)} onRead={() => void markRead(item.id)} onDelete={() => confirmDelete(item)} />}
      />
    </SafeAreaView>
  );
}

function Row({ item, locale, onOpen, onRead, onDelete }: { item: NotificationItem; locale: string; onOpen: () => void; onRead: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  const kind = String(item.type ?? 'announcement').toLowerCase();
  const { Icon, tint, bg } = ICONS[kind] ?? ICONS.announcement;
  const canOpen = notificationTarget(item) !== null;
  const when = new Date(item.createdAtUtc);
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityHint={canOpen ? t('notifications.open') : undefined}
      style={({ pressed }) => [styles.row, !item.isRead && styles.rowUnread, pressed && styles.rowPressed]}>
      <View style={[styles.icon, { backgroundColor: bg }]}><Icon size={20} color={tint} /></View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          {!item.isRead && <View style={styles.dot} accessibilityLabel={t('notifications.unread')} />}
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        </View>
        <Text style={styles.message}>{item.message}</Text>
        <View style={styles.meta}>
          <Text style={styles.time}>
            {when.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} · {when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
            {item.senderName ? ` · ${item.senderName}` : ''}
          </Text>
          <View style={styles.actions}>
            {!item.isRead && (
              <Pressable onPress={onRead} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('notifications.markRead')} style={styles.action}>
                <Check size={18} color={colors.blue700} />
              </Pressable>
            )}
            <Pressable onPress={onDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('notifications.delete')} style={styles.action}>
              <Trash2 size={18} color={colors.muted} />
            </Pressable>
            {canOpen && <View style={flipRtl}><ChevronRight size={18} color={colors.muted} /></View>}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, paddingBottom: 32, gap: 10, flexGrow: 1 },
  header: { gap: 12, marginBottom: 4 },
  subtitle: { color: colors.muted, fontSize: font.sm, lineHeight: 20 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  filters: { flexDirection: 'row', backgroundColor: '#eef2f8', borderRadius: radius.sm, padding: 3 },
  filter: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: radius.sm - 2 },
  filterOn: { backgroundColor: colors.white },
  filterText: { color: colors.muted, fontWeight: '700', fontSize: font.sm },
  filterTextOn: { color: colors.blue700 },
  allRead: { color: colors.muted, fontSize: font.sm },
  row: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14 },
  rowUnread: { borderColor: colors.blue100, backgroundColor: '#fbfdff' },
  rowPressed: { backgroundColor: colors.surface2 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.blue600 },
  title: { flex: 1, color: colors.ink, fontWeight: '800', fontSize: font.md },
  message: { color: colors.ink2, fontSize: font.sm, lineHeight: 20 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  time: { color: colors.muted, fontSize: font.xs, flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  action: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  more: { paddingVertical: 12, alignItems: 'center' },
});
