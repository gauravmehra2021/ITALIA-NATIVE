import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { BookOpen, CalendarDays, Check, ChevronRight, FileText, Megaphone, Paperclip, PlayCircle, ShieldCheck, Target, X, type LucideIcon } from 'lucide-react-native';
import type { StudentNotification } from '../api/types';
import { colors } from '../theme/colors';
import { InlineNotice, EmptyState, ErrorState, LoadingState } from '../components/Feedback';
import { PageHeading } from '../components/PageHeading';
import { Screen } from '../components/Screen';
import { useNotifications } from '../notifications/NotificationsContext';
import { notificationTarget, openNotificationTarget } from '../notifications/navigation';
import type { RootStackParamList } from '../navigation/navigationTypes';

type Filter = 'all' | 'unread' | 'learning' | 'class' | 'announcement';
const filters: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'learning', label: 'Learning' },
  { id: 'class', label: 'Classes' },
  { id: 'announcement', label: 'News' },
];

const LEARNING_KINDS = new Set(['course', 'lesson', 'assignment', 'material', 'test']);
const kindOf = (n: StudentNotification) => n.kind ?? n.category;

function matches(n: StudentNotification, f: Filter) {
  switch (f) {
    case 'unread': return !n.read;
    case 'learning': return LEARNING_KINDS.has(kindOf(n));
    case 'class': return kindOf(n) === 'class';
    case 'announcement': return kindOf(n) === 'announcement' || kindOf(n) === 'system';
    default: return true;
  }
}

export function NotificationsScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { items, unreadCount, status, isLoading, isLoadingMore, hasMore, error, refresh, loadMore, markRead, markAllRead, remove } = useNotifications();
  const [filter, setFilter] = useState<Filter>('all');
  const [actionError, setActionError] = useState<string | null>(null);
  const filtered = useMemo(() => items.filter(n => matches(n, filter)), [items, filter]);

  const open = (n: StudentNotification) => {
    if (!n.read) markRead(n.id);
    if (!openNotificationTarget(navigation, n) && n.read) setActionError(null);
  };

  const onDelete = async (n: StudentNotification) => {
    try {
      await remove(n.id);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to delete this notification.');
    }
  };

  return (
    <Screen>
      <PageHeading title="Notifications" subtitle="Classes, new lessons, assignments and news from your teachers." />
      {status === 'reconnecting' || (status === 'disconnected' && items.length > 0) ? (
        <InlineNotice message="Live updates paused. Reconnecting…" onDismiss={() => { refresh(); }} />
      ) : null}
      {actionError ? <InlineNotice message={actionError} onDismiss={() => setActionError(null)} /> : null}

      <View style={styles.toolbar}>
        <Text style={styles.count}>{unreadCount ? `${unreadCount} unread` : 'All read'}</Text>
        {unreadCount > 0 ? (
          <Pressable onPress={() => { markAllRead(); }} style={styles.markAll} accessibilityRole="button">
            <Check color={colors.blue} size={14} /><Text style={styles.markAllText}>Mark all as read</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filters}>
        {filters.map(item => (
          <Pressable key={item.id} onPress={() => setFilter(item.id)} style={[styles.filter, filter === item.id && styles.filterActive]} accessibilityRole="tab" accessibilityState={{ selected: filter === item.id }}>
            <Text style={[styles.filterText, filter === item.id && styles.filterTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {isLoading && items.length === 0 ? (
        <LoadingState label="Loading notifications..." />
      ) : error && items.length === 0 ? (
        <ErrorState message={error.message} onRetry={() => { refresh(); }} />
      ) : !filtered.length ? (
        <EmptyState
          title={filter === 'unread' ? 'Nothing unread' : 'You’re all caught up'}
          description="New classes, lessons, assignments and announcements will appear here."
        />
      ) : (
        <>
          {filtered.map(item => (
            <NotificationCard key={item.id} item={item} onPress={() => open(item)} onMarkRead={() => { markRead(item.id); }} onDelete={() => { onDelete(item); }} />
          ))}
          {hasMore && filter === 'all' ? (
            <Pressable onPress={() => { loadMore(); }} style={styles.more} disabled={isLoadingMore} accessibilityRole="button">
              <Text style={styles.moreText}>{isLoadingMore ? 'Loading…' : 'Show older notifications'}</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const ICONS: Record<string, { Icon: LucideIcon; tint: string; background: string }> = {
  class: { Icon: CalendarDays, tint: colors.blue, background: colors.paleBlue },
  test: { Icon: Target, tint: colors.green, background: colors.paleGreen },
  assignment: { Icon: FileText, tint: colors.green, background: colors.paleGreen },
  course: { Icon: BookOpen, tint: colors.blue, background: colors.paleBlue },
  lesson: { Icon: PlayCircle, tint: colors.blue, background: colors.paleBlue },
  material: { Icon: Paperclip, tint: '#A87400', background: colors.paleGold },
  announcement: { Icon: Megaphone, tint: '#A87400', background: colors.paleGold },
  security: { Icon: ShieldCheck, tint: colors.red, background: '#FFF0F0' },
};

function NotificationCard({ item, onPress, onMarkRead, onDelete }: { item: StudentNotification; onPress: () => void; onMarkRead: () => void; onDelete: () => void }) {
  const { Icon, tint, background } = ICONS[kindOf(item)] ?? ICONS[item.category] ?? ICONS.announcement;
  const canOpen = notificationTarget(item) !== null;
  return (
    <Pressable onPress={onPress} style={[styles.card, !item.read && styles.unread]} accessibilityRole="button" accessibilityLabel={`${item.read ? '' : 'Unread: '}${item.title}`}>
      <View style={[styles.icon, { backgroundColor: background }]}><Icon color={tint} size={17} /></View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{item.title}</Text>
          {!item.read ? <View style={styles.unreadDot} /> : null}
        </View>
        <Text style={styles.message}>{item.message}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{kindOf(item).toUpperCase()} · {new Date(item.createdAt).toLocaleString()}</Text>
          {canOpen ? <View style={styles.openRow}><Text style={styles.open}>Open</Text><ChevronRight color={colors.blue} size={12} /></View> : null}
        </View>
      </View>
      <View style={styles.tools}>
        {!item.read ? (
          <Pressable onPress={onMarkRead} hitSlop={8} style={styles.tool} accessibilityRole="button" accessibilityLabel="Mark as read"><Check color={colors.blue} size={14} /></Pressable>
        ) : null}
        <Pressable onPress={onDelete} hitSlop={8} style={styles.tool} accessibilityRole="button" accessibilityLabel="Delete notification"><X color={colors.muted} size={14} /></Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  count: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  markAll: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6 },
  markAllText: { color: colors.blue, fontSize: 10, fontWeight: '800' },
  filters: { flexDirection: 'row', backgroundColor: '#E9EEF6', padding: 4, borderRadius: 13, marginBottom: 13 },
  filter: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  filterActive: { backgroundColor: colors.white },
  filterText: { color: colors.muted, fontSize: 8, fontWeight: '700' },
  filterTextActive: { color: colors.navy, fontWeight: '900' },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: 12, flexDirection: 'row', marginBottom: 9 },
  unread: { borderColor: '#C6D9F5', backgroundColor: '#F7FAFF' },
  icon: { width: 37, height: 37, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  copy: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  title: { color: colors.ink, fontSize: 11, fontWeight: '800', flex: 1 },
  unreadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blue },
  message: { color: colors.muted, fontSize: 9, lineHeight: 14, marginTop: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 7 },
  meta: { color: colors.blue, fontSize: 7, fontWeight: '900', letterSpacing: 0.5, flexShrink: 1 },
  openRow: { flexDirection: 'row', alignItems: 'center' },
  open: { color: colors.blue, fontSize: 9, fontWeight: '800' },
  tools: { marginLeft: 8, gap: 8, alignItems: 'center' },
  tool: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' },
  more: { alignItems: 'center', paddingVertical: 12 },
  moreText: { color: colors.blue, fontSize: 10, fontWeight: '800' },
});
