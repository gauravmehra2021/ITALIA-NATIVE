import React, { useCallback, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Video } from 'lucide-react-native';
import { dailyClassesApi, type DailyClass } from '../api/services';
import { useResource } from '../hooks/useResource';
import { Screen } from '../components/Screen';
import { Badge, Button, Card, Empty, ErrorState, H1, Loading, Muted, Notice } from '../components/ui';
import { useI18n } from '../i18n';
import { WEEK, dayName, openExternal, shouldBeOpen, useNow } from '../lib/classes';
import { colors, font, radius } from '../theme/colors';

/**
 * My batches' weekly live classes — the website's Live classes page (LiveClassesPage + DailyClasses).
 * Join works from 5 minutes before the start until the end; the API sends the link only while the class is open.
 */
export function LiveClassesScreen() {
  const { t } = useI18n();
  const { data, error, loading, refreshing, reload, refresh, revalidate } = useResource(() => dailyClassesApi.mine());
  const now = useNow(10_000);

  // While this tab is open: fetch again every minute (classes can be added, moved or cancelled).
  useFocusEffect(useCallback(() => {
    void revalidate();
    const id = setInterval(() => void revalidate(), 60_000);
    return () => clearInterval(id);
  }, [revalidate]));

  // The join window just opened (or closed) on this phone's clock: fetch again to get (or drop) the link.
  const items = data ?? [];
  const stale = items.some(d => shouldBeOpen(d, now) !== d.isOpen || (!shouldBeOpen(d, now) && !!d.nextEndUtc && now >= +new Date(d.nextEndUtc)));
  useEffect(() => {
    if (stale) void revalidate();
  }, [stale, revalidate]);

  if (loading && !data) return <Loading label={t('live.loading')} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.head}>
        <H1>{t('live.title')}</H1>
        <Muted>{t('live.subtitle')}</Muted>
      </View>
      <Notice message={t('live.tips')} />
      {items.map(d => <ClassRow key={d.id} item={d} open={shouldBeOpen(d, now) && !!d.meetingUrl} />)}
      {items.length === 0 && (
        <Card><Empty emoji="🗓️" title={t('live.none')} text={t('live.noneEnrolled')} /></Card>
      )}
    </Screen>
  );
}

function ClassRow({ item, open }: { item: DailyClass; open: boolean }) {
  const { t, locale } = useI18n();
  let next = '';
  if (!open && item.nextStartUtc) {
    const s = new Date(item.nextStartUtc);
    const today = new Date().toDateString();
    const tomorrow = new Date(Date.now() + 86_400_000).toDateString();
    const day = s.toDateString() === today ? t('live.today') : s.toDateString() === tomorrow ? t('live.tomorrow')
      : s.toLocaleDateString(locale, { weekday: 'long' });
    next = t('live.nextClass', { day, time: s.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) });
  }
  const days = WEEK.filter(w => item.days.includes(w)).map(d => dayName(d, locale)).join(', ');

  return (
    <View style={[styles.row, open && styles.rowOpen]}>
      <View style={styles.top}>
        <View style={[styles.icon, open && styles.iconOpen]}><Video size={22} color={open ? colors.white : colors.blue700} /></View>
        <View style={styles.flex}>
          <Text style={styles.title}>{item.title}{item.title !== item.batchName ? ` · ${item.batchName}` : ''}</Text>
          {open && <View style={styles.badge}><Badge label={t('live.liveNow')} tone="red" /></View>}
          <Text style={styles.time}>{item.startTime}–{item.endTime} ({t('live.italyTime')}) · {days}</Text>
          <Muted>{open ? item.mentorName ?? '' : next || t('live.joinOpens')}</Muted>
        </View>
      </View>
      {open ? (
        <Button tone="danger" title={t('live.joinNow')} icon={<Video size={18} color={colors.white} />}
          onPress={() => void openExternal(item.meetingUrl, t('live.openError'))} />
      ) : (
        <Button title={t('live.join')} disabled icon={<Video size={18} color={colors.white} />} onPress={() => undefined}
          accessibilityLabel={`${t('live.join')}. ${t('live.joinOpens')}`} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: 4 },
  row: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 14 },
  rowOpen: { borderColor: colors.red500, borderWidth: 2, backgroundColor: '#fff8f8' },
  top: { flexDirection: 'row', gap: 12 },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.blue100, alignItems: 'center', justifyContent: 'center' },
  iconOpen: { backgroundColor: colors.red600 },
  title: { color: colors.ink, fontSize: font.md, fontWeight: '800' },
  badge: { alignSelf: 'flex-start', marginVertical: 4 },
  time: { color: colors.ink2, fontSize: font.sm, fontWeight: '700', marginVertical: 2 },
});
