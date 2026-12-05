import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { BookOpen, CalendarDays, Check, ChevronDown, ChevronRight, FileText, Lock, Play, Target, Video } from 'lucide-react-native';
import { learnApi } from '../api/services';
import { useResource } from '../hooks/useResource';
import { Screen } from '../components/Screen';
import { Badge, Button, Card, ErrorState, flipRtl, H2, KIND_META, Loading, Muted, Notice, ProgressBar, ProgressRing, Stars } from '../components/ui';
import { Tr } from '../i18n/content';
import { useI18n } from '../i18n';
import { mediaUrl } from '../lib/media';
import { colors, font, radius } from '../theme/colors';
import type { CourseOutline, LessonSummary, Module, Unit } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';

type Nav = NavigationProp<RootStackParamList>;

/** One course: units → modules → lessons, with the same locks and progress as the website (CoursePage.tsx). */
export function CourseScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'Course'>>();
  const navigation = useNavigation<Nav>();
  const { t } = useI18n();
  const { data, error, loading, refreshing, reload, refresh, revalidate, setData } = useResource(() => learnApi.course(params.courseId), [params.courseId]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Back from a lesson: new stars, unlocked modules.
  useFocusEffect(useCallback(() => {
    void revalidate();
  }, [revalidate]));

  // Open the unit with the next lesson.
  useEffect(() => {
    if (!data) return;
    const current = data.units.find(u => u.lessons.some(l => l.id === data.nextLessonId)) ?? data.units[0];
    if (current) setOpen(new Set([current.id]));
  }, [data?.course.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (data) navigation.setOptions({ title: data.course.title });
  }, [data, navigation]);

  if (loading && !data) return <Loading label={t('course.loading')} />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { course } = data;

  async function enroll() {
    if (enrolling) return;
    setEnrolling(true);
    setEnrollError(null);
    try {
      setData(await learnApi.enroll(course.id));
    } catch (e) {
      setEnrollError(e instanceof Error ? e.message : t('courses.enrollError'));
    } finally {
      setEnrolling(false);
    }
  }

  const toggle = (id: string) => setOpen(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const objectives = (course.objectives || '').split('\n').map(s => s.trim()).filter(Boolean);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.hero}>
        <View style={styles.rowWrap}>
          <Badge label={t('course.level', { level: course.cefrLevel })} tone="gold" />
          {data.isEnrolled && <Badge label={t('course.enrolled')} tone="green" />}
        </View>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <Text style={styles.heroTitle}>{course.title}</Text>
            <Tr text={course.title} style={styles.onDark} />
          </View>
          <ProgressRing value={data.completionPercent} size={84} stroke={9} light />
        </View>
        <Text style={styles.heroText}>{course.shortDescription || course.description}</Text>
        <View style={styles.rowWrap}>
          <HeroMeta icon={<BookOpen size={15} color="#c9d6f2" />} text={data.units.length === 1 ? t('courses.unitsOne') : t('courses.units', { n: data.units.length })} />
          <HeroMeta icon={<Target size={15} color="#c9d6f2" />} text={t('courses.lessons', { n: data.totalLessons })} />
          {course.durationWeeks > 0 && <HeroMeta icon={<CalendarDays size={15} color="#c9d6f2" />} text={t('courses.weeks', { n: course.durationWeeks })} />}
          <HeroMeta icon={<Video size={15} color="#c9d6f2" />} text={t('course.weeklyLive')} />
        </View>
        <View style={styles.rowWrap}>
          <Stars value={Math.round((data.stars / Math.max(1, data.maxStars)) * 3)} size={18} onDark />
          <Text style={styles.heroSmall}>{t('course.starsXp', { stars: data.stars, max: data.maxStars, xp: data.xpEarned })}</Text>
        </View>
        {data.isEnrolled && data.nextLessonId && (
          <Button title={data.completedLessons === 0 ? t('course.startFirst') : t('course.continueLearning')} tone="success" size="lg"
            icon={<Play size={18} color={colors.white} />} onPress={() => navigation.navigate('Lesson', { lessonId: data.nextLessonId! })} />
        )}
      </View>

      {!data.isEnrolled && (
        <Card style={styles.gap}>
          <H2>{t('course.enrollTitle')}</H2>
          <Muted>{t('course.enrollText')}</Muted>
          {enrollError ? <Notice tone="error" message={enrollError} /> : null}
          <Button title={enrolling ? t('courses.enrolling') : t('course.enrollForFree')} size="lg" loading={enrolling} onPress={enroll} />
        </Card>
      )}

      {objectives.length > 0 && (
        <Card style={styles.gap}>
          <H2>{t('course.whatYouLearn')}</H2>
          {objectives.map(o => (
            <View key={o} style={styles.objective}>
              <Check size={18} color={colors.green600} />
              <View style={styles.flex}><Text style={styles.objectiveText}>{o}</Text><Tr text={o} /></View>
            </View>
          ))}
        </Card>
      )}

      <View style={styles.gap}>
        <View style={styles.between}>
          <H2>{t('course.syllabus')}</H2>
          <Muted>{t('course.completedOf', { done: data.completedLessons, total: data.totalLessons })}</Muted>
        </View>
        {data.units.map(u => <UnitCard key={u.id} unit={u} outline={data} open={open.has(u.id)} onToggle={() => toggle(u.id)} />)}
      </View>
    </Screen>
  );
}

function HeroMeta({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <View style={styles.heroMeta}>{icon}<Text style={styles.heroSmall}>{text}</Text></View>;
}

function UnitCard({ unit, outline, open, onToggle }: { unit: Unit; outline: CourseOutline; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const navigation = useNavigation<Nav>();
  const countable = unit.lessons.filter(l => !l.videoPending).length;
  const percent = countable ? Math.round((unit.completedLessons / countable) * 100) : 0;
  const modules = unit.modules ?? [];
  const defaultModule = modules.find(m => m.lessons.some(l => l.id === outline.nextLessonId)) ?? modules.find(m => !m.locked) ?? modules[0];
  const [selected, setSelected] = useState<string | undefined>(defaultModule?.id);
  const current = modules.find(m => m.id === selected) ?? defaultModule;
  const img = mediaUrl(unit.imageUrl);

  return (
    <View style={[styles.unit, open && styles.unitOpen]}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.unitHead}>
        <View style={styles.unitArt}>{img ? <Image source={{ uri: img }} style={styles.unitImg} resizeMode="contain" /> : <BookOpen size={22} color={colors.blue700} />}</View>
        <View style={styles.flex}>
          <Text style={styles.unitNum}>{t('course.unit', { n: unit.order })}</Text>
          <Text style={styles.unitTitle}>{unit.title}</Text>
          <Tr text={unit.title} />
          {unit.titleIt ? <Text style={styles.it}>{unit.titleIt}</Text> : null}
          <View style={[styles.rowWrap, styles.mt6]}>
            {percent === 100 ? <Badge label={t('course.done')} tone="green" icon={<Check size={12} color={colors.green600} />} /> : <Badge label={`${unit.completedLessons}/${countable}`} />}
            {modules.length > 0 && <Badge label={modules.length === 1 ? t('course.modulesOne') : t('course.modules', { n: modules.length })} tone="blue" />}
            <Stars value={Math.round((unit.stars / Math.max(1, countable * 3)) * 3)} size={14} />
          </View>
        </View>
        {open ? <ChevronDown size={22} color={colors.muted} /> : <View style={flipRtl}><ChevronRight size={22} color={colors.muted} /></View>}
      </Pressable>

      {open && (
        <View style={styles.unitBody}>
          {unit.description ? <View><Muted>{unit.description}</Muted><Tr text={unit.description} /></View> : null}
          <ProgressBar value={percent} />

          {modules.length > 0 ? (
            <>
              {modules.map(m => (
                <ModuleCard key={m.id} module={m} outline={outline} active={current?.id === m.id} onSelect={() => setSelected(m.id)} />
              ))}
              {current && !current.locked && (
                <View style={styles.moduleLessons}>
                  <Text style={styles.moduleLessonsTitle}>{t('course.module', { n: current.order })} · {current.title}</Text>
                  <Muted>{t('course.lessonsInModule')}</Muted>
                  {current.lessons.map(l => <LessonRow key={l.id} lesson={l} isNext={outline.isEnrolled && l.id === outline.nextLessonId} />)}
                </View>
              )}
            </>
          ) : (
            unit.lessons.map(l => <LessonRow key={l.id} lesson={l} isNext={outline.isEnrolled && l.id === outline.nextLessonId} />)
          )}

          {unit.canDo.length > 0 && (
            <View style={styles.aside}>
              <Text style={styles.asideTitle}>🎯 {t('course.youWillBeAble')}</Text>
              {unit.canDo.map(c => <View key={c}><Text style={styles.asideText}>• {c}</Text><Tr text={c} /></View>)}
            </View>
          )}
          {unit.liveClassFocus ? (
            <View style={styles.aside}>
              <Text style={styles.asideTitle}>🎥 {t('course.liveThisWeek')}</Text>
              <Text style={styles.asideText}>{unit.liveClassFocus}</Text>
              <Tr text={unit.liveClassFocus} />
              <Button title={t('course.seeSchedule')} tone="ghost" size="sm" style={styles.selfStart} onPress={() => navigation.navigate('Main', { screen: 'Live' })} />
            </View>
          ) : null}
          {unit.pdfUrl && outline.isEnrolled ? (
            <Button title={t('course.studySheet')} tone="outline" icon={<FileText size={18} color={colors.blue700} />}
              onPress={() => navigation.navigate('Pdf', { url: unit.pdfUrl!, title: t('course.studySheet') })} />
          ) : null}
        </View>
      )}
    </View>
  );
}

const MODULE_EMOJI = ['🎬', '🗣️', '📖', '✍️', '🎧', '🧩', '🏅'];

function ModuleCard({ module, outline, active, onSelect }: { module: Module; outline: CourseOutline; active: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  const navigation = useNavigation<Nav>();
  const locked = !!module.locked;
  const done = !!module.completed;
  const percent = module.totalLessons ? Math.round((module.completedLessons / module.totalLessons) * 100) : 0;
  const isExam = module.isTest || module.lessons.some(l => l.kind === 'Exam');
  // "Start / Continue": the first open lesson not done yet (skipping videos not recorded yet).
  const target = module.lessons.find(l => !l.locked && !l.completed && !l.videoPending) ?? module.lessons.find(l => !l.locked && !l.videoPending);
  const isCurrent = module.lessons.some(l => l.id === outline.nextLessonId);
  const img = mediaUrl(module.imageUrl);

  return (
    <Pressable
      onPress={() => !locked && onSelect()}
      disabled={locked}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked, selected: active }}
      accessibilityHint={locked ? (outline.isEnrolled ? t('course.moduleLocked') : t('course.moduleJoin')) : undefined}
      style={[styles.module, active && styles.moduleActive, isCurrent && !locked && styles.moduleCurrent, locked && styles.moduleLocked]}>
      <View style={styles.moduleTop}>
        <View style={styles.moduleArt}>
          {img ? <Image source={{ uri: img }} style={styles.moduleImg} resizeMode="contain" /> : <Text style={styles.moduleEmoji}>{isExam ? '📝' : MODULE_EMOJI[(module.order - 1) % MODULE_EMOJI.length]}</Text>}
          {locked && <View style={styles.moduleLock}><Lock size={14} color={colors.white} /></View>}
          {done && <View style={styles.moduleTick}><Check size={12} color={colors.white} /></View>}
        </View>
        <View style={styles.flex}>
          <Text style={styles.moduleNum}>{t('course.module', { n: module.order })}</Text>
          <Text style={styles.moduleTitle}>{module.title}</Text>
          <Tr text={module.title} />
        </View>
      </View>
      {module.description ? <Muted numberOfLines={3}>{module.description}</Muted> : null}
      {module.isTest
        ? <Badge label={`📝 ${t('course.testModule')}`} tone="blue" />
        : <Badge label={`🎬 ${module.videoReady ? t('course.videoFirst') : t('course.videoSoon')}`} tone={module.videoReady ? 'blue' : 'gold'} />}
      <ProgressBar value={percent} />
      <Muted>{t('course.lessonsDone', { done: module.completedLessons, total: module.totalLessons })}</Muted>
      {locked ? (
        <View style={styles.rowWrap}>
          <Lock size={15} color={colors.muted} />
          <Text style={styles.lockedText}>{outline.isEnrolled ? t('course.moduleLocked') : t('course.moduleJoin')}</Text>
        </View>
      ) : (
        <View style={styles.between}>
          {done ? <Badge label={t('course.moduleDone')} tone="green" icon={<Check size={12} color={colors.green600} />} /> : <Stars value={Math.round((module.stars / Math.max(1, module.totalLessons * 3)) * 3)} />}
          {target && (
            <Button size="sm" tone={done ? 'light' : 'success'}
              title={done ? t('course.moduleReview') : module.completedLessons === 0 ? t('course.moduleStart') : t('course.moduleContinue')}
              onPress={() => navigation.navigate('Lesson', { lessonId: target.id })} />
          )}
        </View>
      )}
    </Pressable>
  );
}

function LessonRow({ lesson, isNext }: { lesson: LessonSummary; isNext: boolean }) {
  const { t } = useI18n();
  const navigation = useNavigation<Nav>();
  const meta = KIND_META[lesson.kind] ?? KIND_META.Vocabulary;
  const details = [
    lesson.videoPending ? t('course.videoSoon') : t(`kinds.${lesson.kind}`),
    t('course.min', { n: lesson.estimatedMinutes }),
    lesson.vocabularyCount ? t('course.words', { n: lesson.vocabularyCount }) : null,
    lesson.isFreePreview && lesson.locked === false && !lesson.completed ? t('course.freePreview') : null,
  ].filter(Boolean).join(' · ');
  const locked = !!lesson.locked;

  return (
    <Pressable
      disabled={locked}
      onPress={() => navigation.navigate('Lesson', { lessonId: lesson.id })}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      accessibilityHint={locked ? t('course.lockedHint') : undefined}
      style={({ pressed }) => [styles.lesson, isNext && styles.lessonNext, locked && styles.lessonLocked, pressed && styles.pressed]}>
      <View style={[styles.lessonIcon, { backgroundColor: meta.bg }]}>
        {locked ? <Lock size={18} color={meta.color} /> : <Text style={styles.lessonEmoji}>{meta.emoji}</Text>}
        {lesson.completed ? <View style={styles.doneTick}><Check size={10} color={colors.white} /></View> : null}
      </View>
      <View style={styles.flex}>
        <Text style={styles.lessonTitle}>{lesson.title}</Text>
        <Tr text={lesson.title} />
        <Text style={styles.lessonDetails}>{details}</Text>
      </View>
      {lesson.videoPending ? <Badge label="🎬" tone="gold" />
        : lesson.completed ? <Stars value={lesson.stars ?? 0} size={13} />
          : isNext ? <Badge label={t('course.next')} tone="green" />
            : <Badge label={`+${lesson.xpReward} XP`} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 10 },
  mt6: { marginTop: 6 },
  selfStart: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.85 },
  rowWrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hero: { backgroundColor: colors.blue800, borderRadius: radius.lg, padding: 18, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroTitle: { color: colors.white, fontSize: font.xxl, fontWeight: '800' },
  heroText: { color: 'rgba(255,255,255,0.85)', fontSize: font.md, lineHeight: 22 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroSmall: { color: '#c9d6f2', fontSize: font.xs, fontWeight: '700' },
  onDark: { color: colors.gold400 },
  objective: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  objectiveText: { color: colors.ink2, fontSize: font.md, lineHeight: 22 },
  unit: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  unitOpen: { borderColor: colors.blue100 },
  unitHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  unitArt: { width: 54, height: 54, borderRadius: 15, backgroundColor: colors.blue50, alignItems: 'center', justifyContent: 'center' },
  unitImg: { width: 40, height: 40 },
  unitNum: { color: colors.blue600, fontSize: font.xs, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  unitTitle: { color: colors.ink, fontSize: font.md, fontWeight: '800' },
  it: { color: colors.green600, fontSize: font.xs, fontStyle: 'italic', fontWeight: '600' },
  unitBody: { paddingHorizontal: 14, paddingBottom: 16, gap: 12 },
  module: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, padding: 14, gap: 8, backgroundColor: colors.surface2 },
  moduleActive: { borderColor: colors.blue500, backgroundColor: colors.white },
  moduleCurrent: { borderColor: colors.green500 },
  moduleLocked: { opacity: 0.65 },
  moduleTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  moduleArt: { width: 50, height: 50, borderRadius: 14, backgroundColor: colors.blue50, alignItems: 'center', justifyContent: 'center' },
  moduleImg: { width: 50, height: 50, borderRadius: 14 },
  moduleEmoji: { fontSize: 26 },
  moduleLock: { position: 'absolute', bottom: -4, end: -4, backgroundColor: colors.ink2, borderRadius: 10, padding: 3 },
  moduleTick: { position: 'absolute', bottom: -4, end: -4, backgroundColor: colors.green500, borderRadius: 10, padding: 4 },
  moduleNum: { color: colors.muted, fontSize: font.xs, fontWeight: '800', textTransform: 'uppercase' },
  moduleTitle: { color: colors.ink, fontSize: font.md, fontWeight: '800' },
  lockedText: { color: colors.muted, fontSize: font.xs, fontWeight: '600', flex: 1 },
  moduleLessons: { gap: 8, paddingTop: 4 },
  moduleLessonsTitle: { color: colors.ink, fontWeight: '800', fontSize: font.md },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.sm + 2, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, minHeight: 64 },
  lessonNext: { borderColor: colors.green500, backgroundColor: '#f6fdf9' },
  lessonLocked: { backgroundColor: colors.surface2, opacity: 0.7 },
  lessonIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  lessonEmoji: { fontSize: 20 },
  doneTick: { position: 'absolute', bottom: -3, end: -3, backgroundColor: colors.green500, borderRadius: 9, padding: 3 },
  lessonTitle: { color: colors.ink, fontWeight: '700', fontSize: font.sm + 0.5 },
  lessonDetails: { color: colors.muted, fontSize: font.xs, marginTop: 2 },
  aside: { backgroundColor: colors.blue50, borderRadius: radius.sm + 2, padding: 12, gap: 4 },
  asideTitle: { color: colors.ink, fontWeight: '800', fontSize: font.sm },
  asideText: { color: colors.ink2, fontSize: font.sm, lineHeight: 20 },
});
