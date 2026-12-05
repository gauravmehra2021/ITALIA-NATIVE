import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ArrowRight, BookOpen, CalendarDays, Target } from 'lucide-react-native';
import { learnApi } from '../api/services';
import { useResource } from '../hooks/useResource';
import { Screen } from '../components/Screen';
import { Badge, Button, Card, Empty, ErrorState, H1, H2, Loading, Muted, Notice, ProgressBar } from '../components/ui';
import { Tr } from '../i18n/content';
import { useI18n } from '../i18n';
import { mediaUrl } from '../lib/media';
import { colors, font, radius } from '../theme/colors';
import type { CourseCard } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';

const FILTERS = [
  { id: 'All', key: 'filterAll', emoji: '📚' },
  { id: 'Core', key: 'filterCore', emoji: '🎓' },
  { id: 'Work', key: 'filterWork', emoji: '💼' },
  { id: 'Study', key: 'filterStudy', emoji: '🏛️' },
  { id: 'Visit', key: 'filterVisit', emoji: '✈️' },
];
const CATEGORY_KEY: Record<string, string> = { Core: 'courses.catCore', Work: 'courses.catWork', Study: 'courses.catStudy', Visit: 'courses.catVisit' };
// Same colours as the website's course covers.
const COVER_BG: Record<string, string> = { Core: colors.blue700, Work: colors.green600, Study: colors.purple600, Visit: '#e07b00' };

/** Courses of my batches (and open-to-all ones) — the website's Courses page (ITALIA-STUDENT/src/pages/CoursesPage.tsx). */
export function CoursesScreen() {
  const { t } = useI18n();
  const { data, error, loading, refreshing, reload, refresh, revalidate } = useResource(() => learnApi.courses());
  const [filter, setFilter] = useState('All');

  useFocusEffect(useCallback(() => {
    void revalidate();
  }, [revalidate]));

  if (loading && !data) return <Loading label={t('courses.loading')} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const countOf = (id: string) => (id === 'All' ? data.length : data.filter(c => c.course.category === id).length);
  const shown = data.filter(c => filter === 'All' || c.course.category === filter);
  const mine = shown.filter(c => c.isEnrolled);
  const others = shown.filter(c => !c.isEnrolled);
  const active = FILTERS.find(f => f.id === filter) ?? FILTERS[0];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.head}>
        <H1>{t('courses.title')}</H1>
        <Muted>{t('courses.subtitle')}</Muted>
      </View>

      {data.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityRole="tablist">
          {FILTERS.filter(f => countOf(f.id) > 0).map(f => (
            <Pressable key={f.id} onPress={() => setFilter(f.id)} accessibilityRole="tab" accessibilityState={{ selected: filter === f.id }}
              style={[styles.chip, filter === f.id && styles.chipOn]}>
              <Text style={[styles.chipText, filter === f.id && styles.chipTextOn]}>{f.emoji} {t(`courses.${f.key}`)} · {countOf(f.id)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {filter !== 'All' && <Muted>{t(`courses.${active.key}Help`)}</Muted>}

      {data.length === 0 && <Card><Empty emoji="🧑‍🏫" title={t('courses.waitTitle')} text={t('courses.waitText')} /></Card>}

      {mine.length > 0 && (
        <View style={styles.section}>
          <H2>{t('courses.myCourses')}</H2>
          {mine.map(c => <CourseTile key={c.course.id} card={c} onEnrolled={revalidate} />)}
        </View>
      )}
      {others.length > 0 && (
        <View style={styles.section}>
          <H2>{mine.length > 0 ? t('courses.moreCourses') : t('courses.available')}</H2>
          {others.map(c => <CourseTile key={c.course.id} card={c} onEnrolled={revalidate} />)}
        </View>
      )}
    </Screen>
  );
}

function CourseTile({ card, onEnrolled }: { card: CourseCard; onEnrolled: () => void }) {
  const { course } = card;
  const { t } = useI18n();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cover = mediaUrl(course.thumbnailUrl);
  const openCourse = () => navigation.navigate('Course', { courseId: course.id });

  async function enroll() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await learnApi.enroll(course.id);
      onEnrolled();
      openCourse();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('courses.enrollError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.tile}>
      <Pressable onPress={openCourse} accessibilityRole="button" accessibilityLabel={course.title}
        style={[styles.cover, { backgroundColor: COVER_BG[course.category] ?? colors.blue700 }]}>
        {cover ? <Image source={{ uri: cover }} style={styles.coverImg} resizeMode="contain" /> : <Text style={styles.flag}>🇮🇹</Text>}
        <View style={styles.stripe} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.stripePart, styles.stripeGreen]} /><View style={[styles.stripePart, styles.stripeWhite]} /><View style={[styles.stripePart, styles.stripeRed]} />
        </View>
        <View style={styles.coverBadge}>
          <Badge label={`${course.cefrLevel} · ${CATEGORY_KEY[course.category] ? t(CATEGORY_KEY[course.category]) : course.category}`} tone="gold" />
        </View>
      </Pressable>
      <View style={styles.tileBody}>
        <Pressable onPress={openCourse} accessibilityRole="link" hitSlop={6}>
          <Text style={styles.tileTitle}>{course.title}</Text>
          <Tr text={course.title} />
        </Pressable>
        <Muted numberOfLines={3}>{course.shortDescription || course.description}</Muted>
        <View style={styles.meta}>
          <Meta icon={<BookOpen size={15} color={colors.muted} />} text={course.modulesCount === 1 ? t('courses.unitsOne') : t('courses.units', { n: course.modulesCount })} />
          <Meta icon={<Target size={15} color={colors.muted} />} text={t('courses.lessons', { n: card.totalLessons })} />
          {course.durationWeeks > 0 && <Meta icon={<CalendarDays size={15} color={colors.muted} />} text={t('courses.weeks', { n: course.durationWeeks })} />}
        </View>
        {card.isEnrolled ? (
          <View style={styles.gap}>
            <View style={styles.between}>
              <Text style={styles.pct}>{t('courses.complete', { n: card.completionPercent })}</Text>
              <Muted>{card.completedLessons}/{card.totalLessons}</Muted>
            </View>
            <ProgressBar value={card.completionPercent} />
            <Button
              tone="success"
              title={card.completedLessons === 0 ? t('courses.startLearning') : card.nextLessonId ? t('courses.continue') : t('courses.review')}
              iconRight={<ArrowRight size={18} color={colors.white} />}
              onPress={() => (card.nextLessonId ? navigation.navigate('Lesson', { lessonId: card.nextLessonId }) : openCourse())}
            />
          </View>
        ) : (
          <View style={styles.gap}>
            {error ? <Notice tone="error" message={error} /> : null}
            <View style={styles.row}>
              <Button title={t('courses.seeSyllabus')} tone="light" style={styles.flex} onPress={openCourse} />
              <Button title={busy ? t('courses.enrolling') : t('courses.enrollFree')} style={styles.flex} loading={busy} onPress={enroll} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <View style={styles.metaItem}>{icon}<Text style={styles.metaText}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  head: { gap: 4 },
  chips: { gap: 8, paddingEnd: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.lineStrong },
  chipOn: { backgroundColor: colors.blue600, borderColor: colors.blue600 },
  chipText: { color: colors.ink, fontWeight: '700', fontSize: font.sm },
  chipTextOn: { color: colors.white },
  section: { gap: 12 },
  tile: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  cover: { height: 150, alignItems: 'center', justifyContent: 'center' },
  coverImg: { width: 96, height: 96 },
  // A flag: green, white, red from the left also in the right-to-left (Urdu) layout.
  stripe: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, flexDirection: 'row', direction: 'ltr' },
  stripePart: { flex: 1 },
  stripeGreen: { backgroundColor: '#009246' },
  stripeWhite: { backgroundColor: '#ffffff' },
  stripeRed: { backgroundColor: '#ce2b37' },
  coverBadge: { position: 'absolute', top: 10, start: 10 },
  flag: { fontSize: 56 },
  tileBody: { padding: 16, gap: 8 },
  tileTitle: { color: colors.ink, fontSize: font.lg, fontWeight: '800' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { color: colors.muted, fontSize: font.xs, fontWeight: '600' },
  pct: { color: colors.ink, fontWeight: '800', fontSize: font.sm },
});
