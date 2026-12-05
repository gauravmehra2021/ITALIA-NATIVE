import React, { useCallback } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ArrowRight, BookOpen, CalendarDays, Check, Clock, Flame, Languages, Play, Video, Zap } from 'lucide-react-native';
import { announcementsApi, dailyClassesApi, learnApi, type DailyClass } from '../api/services';
import { useAuth } from '../auth/AuthContext';
import { useResource } from '../hooks/useResource';
import { Screen } from '../components/Screen';
import { Badge, Button, Card, ErrorState, H1, H2, Loading, Muted, ProgressBar, ProgressRing } from '../components/ui';
import { LanguageChips } from '../components/forms';
import { Tr } from '../i18n/content';
import { useI18n } from '../i18n';
import { mediaUrl } from '../lib/media';
import { nextClassOf, openExternal, shouldBeOpen, useNow } from '../lib/classes';
import { colors, font, radius } from '../theme/colors';
import type { Announcement, LearnerSummary } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';

function greeting() {
  const h = new Date().getHours();
  if (h < 13) return 'Buongiorno';
  if (h < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}

const METHODS = [
  { e: '📸', k: 'Words' },
  { e: '💬', k: 'Dialogue' },
  { e: '📘', k: 'Grammar' },
  { e: '🎥', k: 'Live' },
];

/** Home — same content and rules as the website's dashboard (ITALIA-STUDENT/src/pages/HomePage.tsx). */
export function HomeScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { data, error, loading, refreshing, reload, refresh, revalidate } = useResource(async () => {
    const [summary, classes, notes, available] = await Promise.all([
      learnApi.me(),
      dailyClassesApi.mine().catch(() => [] as DailyClass[]),
      announcementsApi.list().catch(() => [] as Announcement[]),
      // Courses this student may open (their batch's courses). Empty = not placed in a batch yet.
      learnApi.courses().then(c => c.length).catch(() => 1),
    ]);
    return { summary, classes, notes, available };
  });

  // Coming back from a lesson: show the new XP, streak and progress.
  useFocusEffect(useCallback(() => {
    void revalidate();
  }, [revalidate]));

  if (loading && !data) return <Loading label={t('home.loading')} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { summary, classes, notes, available } = data;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.hello}>
        <Text style={styles.helloIt}>{greeting()}, {user?.firstName || t('home.defaultName')}! 👋</Text>
        <H1>{summary.myCourses.length === 0 ? t('home.titleNew') : t('home.titleReturning')}</H1>
      </View>

      <Stats summary={summary} />

      {summary.continueCourse ? (
        <ContinueCard summary={summary} onLesson={id => navigation.navigate('Lesson', { lessonId: id })} onCourse={id => navigation.navigate('Course', { courseId: id })} />
      ) : available === 0 ? (
        <Card style={styles.start}>
          <Text style={styles.startArt}>🧑‍🏫</Text>
          <H2>{t('courses.waitTitle')}</H2>
          <Muted>{t('courses.waitText')}</Muted>
        </Card>
      ) : (
        <Card style={styles.start}>
          <Text style={styles.startArt}>🇮🇹</Text>
          <H2>{t('home.chooseFirst')}</H2>
          <Muted>{t('home.chooseFirstText')}</Muted>
          <Button title={t('home.browse')} onPress={() => navigation.navigate('Main', { screen: 'Courses' })} iconRight={<ArrowRight size={18} color={colors.white} />} />
        </Card>
      )}

      <NextClassCard session={nextClassOf(classes)} onSchedule={() => navigation.navigate('Main', { screen: 'Live' })} />

      {summary.myCourses.length > 1 && (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <H2>{t('home.myCourses')}</H2>
            <Button title={t('home.allCourses')} tone="ghost" size="sm" onPress={() => navigation.navigate('Main', { screen: 'Courses' })} />
          </View>
          {summary.myCourses.map(c => (
            <Card key={c.course.id} onPress={() => navigation.navigate('Course', { courseId: c.course.id })} accessibilityLabel={c.course.title} style={styles.mini}>
              <Thumb url={c.course.thumbnailUrl} />
              <View style={styles.flex}>
                <Text style={styles.miniTitle} numberOfLines={2}>{c.course.title}</Text>
                <Tr text={c.course.title} />
                <ProgressBar value={c.completionPercent} />
                <Muted>{t('home.lessonsOf', { done: c.completedLessons, total: c.totalLessons })}</Muted>
              </View>
            </Card>
          ))}
        </View>
      )}

      <Card style={styles.gap}>
        <View style={styles.row}>
          <Languages size={20} color={colors.blue700} />
          <H2>{t('language.choose')}</H2>
        </View>
        <Muted>{t('language.help')}</Muted>
        <LanguageChips compact />
      </Card>

      <Card style={styles.gap}>
        <H2>📢 {t('home.news')}</H2>
        {notes.length === 0 ? <Muted>{t('home.noNews')}</Muted> : notes.slice(0, 3).map(n => (
          <View key={n.id} style={styles.news}>
            <Text style={styles.newsTitle}>{n.title}</Text>
            <Muted>{n.body}</Muted>
          </View>
        ))}
      </Card>

      <View style={styles.section}>
        <H2>{t('home.howYouLearn')}</H2>
        <View style={styles.methods}>
          {METHODS.map(m => (
            <View key={m.k} style={styles.method}>
              <Text style={styles.methodEmoji}>{m.e}</Text>
              <Text style={styles.methodTitle}>{t(`home.method${m.k}`)}</Text>
              <Muted style={styles.center}>{t(`home.method${m.k}Text`)}</Muted>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

function Thumb({ url }: { url?: string | null }) {
  const src = mediaUrl(url);
  return (
    <View style={styles.thumb}>
      {src ? <Image source={{ uri: src }} style={styles.thumbImg} resizeMode="contain" /> : <BookOpen size={22} color={colors.blue700} />}
    </View>
  );
}

function Stats({ summary }: { summary: LearnerSummary }) {
  const { t } = useI18n();
  const items = [
    { icon: <Flame size={20} color={colors.orange500} />, bg: colors.orange100, value: summary.streakDays, label: t('home.statStreak') },
    { icon: <Zap size={20} color={colors.blue600} />, bg: colors.blue100, value: summary.totalXp, label: t('home.statXp') },
    { icon: <Check size={20} color={colors.green600} />, bg: colors.green100, value: summary.lessonsCompleted, label: t('home.statLessons') },
    { icon: <Text style={styles.wordsIcon}>Aa</Text>, bg: colors.purple100, value: summary.wordsLearned, label: t('home.statWords') },
  ];
  return (
    <View style={styles.stats}>
      {items.map(s => (
        <View key={s.label} style={styles.stat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
          <View style={[styles.statIcon, { backgroundColor: s.bg }]}>{s.icon}</View>
          <View style={styles.flex}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel} numberOfLines={2}>{s.label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function ContinueCard({ summary, onLesson, onCourse }: { summary: LearnerSummary; onLesson: (id: string) => void; onCourse: (id: string) => void }) {
  const { t } = useI18n();
  const c = summary.continueCourse!;
  const done = c.completionPercent >= 100;
  return (
    <View style={styles.continue}>
      <View style={styles.continueTop}>
        <View style={styles.flex}>
          <Badge label={`${c.course.cefrLevel} · ${t('home.continueLearning')}`} tone="gold" />
          <Text style={styles.continueTitle}>{c.course.title}</Text>
          <Tr text={c.course.title} style={styles.onDark} />
        </View>
        <ProgressRing value={c.completionPercent} size={76} stroke={8} light />
      </View>
      {done ? (
        <Text style={styles.continueText}>🎉 {t('home.courseDone')}</Text>
      ) : (
        <Text style={styles.continueText}>{t('home.nextLesson')} <Text style={styles.bold}>{c.nextLessonTitle}</Text></Text>
      )}
      <View style={styles.gapSm}>
        <ProgressBar value={c.completionPercent} tone="white" />
        <Text style={styles.continueSmall}>{t('home.lessonsShort', { done: c.completedLessons, total: c.totalLessons })}</Text>
      </View>
      <View style={styles.row}>
        {c.nextLessonId && !done ? (
          <Button title={t('home.startLesson')} tone="success" size="lg" style={styles.flex} onPress={() => onLesson(c.nextLessonId!)} icon={<Play size={18} color={colors.white} />} />
        ) : null}
        <Button title={t('home.viewCourse')} tone="light" size="lg" style={styles.flex} onPress={() => onCourse(c.course.id)} />
      </View>
    </View>
  );
}

function NextClassCard({ session, onSchedule }: { session?: DailyClass; onSchedule: () => void }) {
  const { t, locale } = useI18n();
  const now = useNow();
  if (!session) {
    return (
      <Card style={styles.gap}>
        <View style={styles.row}><Video size={20} color={colors.blue700} /><H2>{t('home.liveClasses')}</H2></View>
        <Muted>{t('home.noClass')}</Muted>
        <Button title={t('home.seeSchedule')} tone="light" size="sm" onPress={onSchedule} style={styles.selfStart} />
      </Card>
    );
  }
  const when = new Date(session.nextStartUtc!);
  const live = shouldBeOpen(session, now);
  return (
    <Card style={[styles.gap, live && styles.liveCard]}>
      <View style={styles.row}>
        <Video size={20} color={live ? colors.red600 : colors.blue700} />
        <H2 style={styles.flex}>{t('home.nextClass')}</H2>
        {live && <Badge label={t('live.liveNow')} tone="red" />}
      </View>
      <View>
        <Text style={styles.classTitle}>{session.title}</Text>
        <Muted>{session.startTime}–{session.endTime} ({t('live.italyTime')}){session.mentorName ? ` · ${t('home.withTeacher', { name: session.mentorName })}` : ''}</Muted>
      </View>
      <View style={styles.rowWrap}>
        <CalendarDays size={17} color={colors.ink2} />
        <Text style={styles.when}>{when.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Clock size={17} color={colors.ink2} />
        <Text style={styles.when}>{when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</Text>
      </View>
      {live && session.meetingUrl ? (
        <Button title={t('home.joinClass')} tone="danger" size="lg" onPress={() => void openExternal(session.meetingUrl, t('app.openLinkError'))} icon={<Video size={18} color={colors.white} />} />
      ) : live ? (
        // Opened before the class: the link comes with the Live classes screen.
        <Button title={t('home.joinClass')} tone="danger" size="lg" onPress={onSchedule} icon={<Video size={18} color={colors.white} />} />
      ) : (
        <Button title={t('home.viewDetails')} onPress={onSchedule} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  gap: { gap: 10 },
  gapSm: { gap: 6 },
  selfStart: { alignSelf: 'flex-start' },
  hello: { gap: 4 },
  helloIt: { color: colors.blue700, fontSize: font.md, fontWeight: '700' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12 },
  statIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: colors.ink, fontSize: font.xl, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: font.xs, fontWeight: '600' },
  wordsIcon: { color: colors.purple600, fontWeight: '900', fontSize: font.md },
  start: { gap: 10, alignItems: 'flex-start' },
  startArt: { fontSize: 44 },
  continue: { backgroundColor: colors.blue800, borderRadius: radius.lg, padding: 18, gap: 14 },
  continueTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  continueTitle: { color: colors.white, fontSize: font.xl, fontWeight: '800', marginTop: 8 },
  continueText: { color: 'rgba(255,255,255,0.88)', fontSize: font.md, lineHeight: 22 },
  continueSmall: { color: 'rgba(255,255,255,0.75)', fontSize: font.xs, fontWeight: '700' },
  onDark: { color: colors.gold400 },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  miniTitle: { color: colors.ink, fontWeight: '800', fontSize: font.md, marginBottom: 6 },
  thumb: { width: 50, height: 50, borderRadius: 14, backgroundColor: colors.blue50, alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: 36, height: 36 },
  liveCard: { borderColor: colors.red500, borderWidth: 2 },
  classTitle: { color: colors.ink, fontWeight: '800', fontSize: font.lg },
  when: { color: colors.ink2, fontWeight: '700', fontSize: font.sm },
  news: { gap: 2, paddingTop: 8, borderTopWidth: 1, borderColor: colors.line },
  newsTitle: { color: colors.ink, fontWeight: '800', fontSize: font.md },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  method: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, alignItems: 'center', gap: 4 },
  methodEmoji: { fontSize: 30 },
  methodTitle: { color: colors.ink, fontWeight: '800', fontSize: font.md },
});
