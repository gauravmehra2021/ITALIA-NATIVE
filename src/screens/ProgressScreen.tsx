import React, { useCallback } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ArrowRight, BookOpen, Flame, Star, Zap } from 'lucide-react-native';
import { learnApi } from '../api/services';
import { useResource } from '../hooks/useResource';
import { Screen } from '../components/Screen';
import { Button, Card, Empty, ErrorState, H1, H2, Loading, Muted, ProgressBar, ProgressRing, Stars } from '../components/ui';
import { useI18n } from '../i18n';
import { Tr } from '../i18n/content';
import { mediaUrl } from '../lib/media';
import { colors, font, radius } from '../theme/colors';
import type { RootStackParamList } from '../navigation/navigationTypes';

/** My progress — the website's Progress page: the same totals and per-course numbers from the same API. */
export function ProgressScreen() {
  const { t } = useI18n();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { data, error, loading, refreshing, reload, refresh, revalidate } = useResource(async () => {
    const summary = await learnApi.me();
    const outlines = await Promise.all(summary.myCourses.map(c => learnApi.course(c.course.id)));
    return { summary, outlines };
  });

  useFocusEffect(useCallback(() => {
    void revalidate();
  }, [revalidate]));

  if (loading && !data) return <Loading label={t('progress.loading')} />;
  if (error && !data) return <ErrorState message={error ?? t('progress.loadError')} onRetry={reload} />;
  if (!data) return null;
  const { summary, outlines } = data;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.head}>
        <H1>{t('progress.title')}</H1>
        <Muted>{t('progress.subtitle')}</Muted>
      </View>

      <View style={styles.grid}>
        <Stat icon={<Flame size={22} color={colors.orange500} />} bg={colors.orange100} value={summary.streakDays} label={t('progress.streak')} />
        <Stat icon={<Zap size={22} color={colors.blue600} />} bg={colors.blue100} value={summary.totalXp} label={t('progress.xp')} />
        <Stat icon={<Star size={22} color={colors.green600} />} bg={colors.green100} value={summary.starsEarned} label={t('progress.stars')} />
        <Stat icon={<BookOpen size={22} color={colors.purple600} />} bg={colors.purple100} value={summary.wordsLearned} label={t('progress.words')} />
      </View>

      {outlines.length === 0 && (
        <Card>
          <Empty emoji="🌱" title={t('progress.empty')}>
            <Button title={t('progress.choose')} onPress={() => navigation.navigate('Main', { screen: 'Courses' })} />
          </Empty>
        </Card>
      )}

      {outlines.map(o => (
        <Card key={o.course.id} style={styles.course}>
          <View style={styles.courseHead}>
            <ProgressRing value={o.completionPercent} size={72} />
            <View style={styles.flex}>
              <H2>{o.course.title}</H2>
              <Tr text={o.course.title} />
              <Muted>{t('progress.summary', { done: o.completedLessons, total: o.totalLessons, stars: o.stars, max: o.maxStars, xp: o.xpEarned })}</Muted>
            </View>
          </View>
          <Button size="sm" tone="light" title={t('progress.open')} iconRight={<ArrowRight size={16} color={colors.ink} />}
            onPress={() => navigation.navigate('Course', { courseId: o.course.id })} />
          <View>
            {o.units.map((u, i) => {
              // Same count as the course page: a module video that is not recorded yet is not a lesson to do.
              const countable = u.lessons.filter(l => !l.videoPending).length;
              const pct = countable ? Math.round((u.completedLessons / countable) * 100) : 0;
              const img = mediaUrl(u.imageUrl);
              return (
                <View key={u.id} style={[styles.unit, i > 0 && styles.unitLine]}>
                  <View style={styles.unitTop}>
                    {img ? <Image source={{ uri: img }} style={styles.unitImg} resizeMode="contain" /> : null}
                    <View style={styles.flex}>
                      <Text style={styles.unitTitle} numberOfLines={2}>{t('progress.unitRow', { n: u.order, title: u.title })}</Text>
                      <Muted>{t('progress.lessons', { done: u.completedLessons, total: countable })}</Muted>
                    </View>
                    <Stars value={Math.round((u.stars / Math.max(1, countable * 3)) * 3)} size={14} />
                  </View>
                  <ProgressBar value={pct} />
                </View>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function Stat({ icon, bg, value, label }: { icon: React.ReactNode; bg: string; value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>{icon}</View>
      <View style={styles.flex}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line,
  },
  statIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: colors.ink, fontSize: font.xl, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: font.xs, fontWeight: '700' },
  course: { gap: 12 },
  courseHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  unit: { gap: 8, paddingVertical: 12 },
  unitLine: { borderTopWidth: 1, borderTopColor: colors.line },
  unitTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  unitImg: { width: 32, height: 32, borderRadius: 8 },
  unitTitle: { color: colors.ink, fontSize: font.sm, fontWeight: '700' },
});
