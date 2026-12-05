import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowRight, BarChart3, Check, Clock, Flame, RefreshCw, Star, Target, X, Zap } from 'lucide-react-native';
import { learnApi } from '../api/services';
import { useResource } from '../hooks/useResource';
import { useKeyboardScroll } from '../hooks/useKeyboardScroll';
import { useKeyboardOpen } from '../hooks/useKeyboardOpen';
import { Button, ErrorState, KIND_META, Loading, Muted, ProgressBar, Stars } from '../components/ui';
import { useI18n } from '../i18n';
import { Tr } from '../i18n/content';
import { RichText } from '../lib/RichText';
import { stopSpeaking } from '../lib/speech';
import { LessonBlockView } from '../lesson/Blocks';
import { ExerciseView } from '../lesson/Exercises';
import { passMark, scorePercent } from '../lesson/logic';
import { colors, font, radius } from '../theme/colors';
import type { Lesson, LessonResult } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';

type Props = NativeStackScreenProps<RootStackParamList, 'Lesson'>;
type Phase = 'learn' | 'practice' | 'result';

/** A lesson: study, practise, result — the website's LessonPage (ITALIA-STUDENT/src/pages/LessonPage.tsx). */
export function LessonScreen({ route, navigation }: Props) {
  const { lessonId } = route.params;
  const { t } = useI18n();
  const { data: lesson, error, loading, reload } = useResource(() => learnApi.lesson(lessonId), [lessonId]);

  useEffect(() => () => stopSpeaking(), [lessonId]);

  if (loading && !lesson) {
    return <SafeAreaView style={styles.safe}><Loading label={t('lesson.opening')} /></SafeAreaView>;
  }
  if (error || !lesson) {
    return (
      <SafeAreaView style={[styles.safe, styles.pad]}>
        <ErrorState message={error ?? t('lesson.openError')} onRetry={reload} />
        <Button tone="light" title={t('lesson.backToCourses')} onPress={() => navigation.popTo('Main', { screen: 'Courses' })} />
      </SafeAreaView>
    );
  }
  return <Player key={lesson.id} lesson={lesson} navigation={navigation} />;
}

// Praise stays in Italian in every language — it's part of learning.
const PRAISE = ['Bravo!', 'Perfetto!', 'Ottimo!', 'Esatto!', 'Benissimo!', 'Giusto!'];
const pickPraise = (i: number) => PRAISE[i % PRAISE.length];

function Player({ lesson, navigation }: { lesson: Lesson; navigation: Props['navigation'] }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('learn');
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<{ correct: boolean; answer: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState<LessonResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const keyboardScroll = useKeyboardScroll();
  const keyboardOpen = useKeyboardOpen();
  const scroller = keyboardScroll.ref;
  const finishing = useRef(false);

  const meta = KIND_META[lesson.kind] ?? KIND_META.Vocabulary;
  const total = lesson.exercises.length;
  const exercise = lesson.exercises[index];
  const progress = phase === 'learn' ? 0 : phase === 'result' ? 100 : Math.round(((index + (answered ? 1 : 0)) / Math.max(1, total)) * 100);

  // Leaving in the middle of the practice (back button, swipe, close) asks first: the answers are not saved.
  usePreventRemove(phase === 'practice', ({ data }) => {
    Alert.alert(t('app.leaveTitle'), t('app.leaveText'), [
      { text: t('app.stay'), style: 'cancel' },
      {
        text: t('app.leave'),
        style: 'destructive',
        onPress: () => {
          stopSpeaking();
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  const backToCourse = () => {
    stopSpeaking();
    navigation.popTo('Course', { courseId: lesson.courseId });
  };
  const openLesson = (id: string) => {
    stopSpeaking();
    navigation.replace('Lesson', { lessonId: id });
  };
  const toTop = () => scroller.current?.scrollTo({ y: 0, animated: false });

  async function finish(score: number, correct: number) {
    if (finishing.current) return; // never save twice
    finishing.current = true;
    setPhase('result');
    toTop();
    setSaving(true);
    setSaveError(null);
    try {
      setResult(await learnApi.complete(lesson.id, score, correct, total));
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t('lesson.saveError'));
    } finally {
      setSaving(false);
      finishing.current = false;
    }
  }

  function next() {
    stopSpeaking();
    if (index + 1 >= total) {
      void finish(scorePercent(correctCount, total), correctCount);
      return;
    }
    setIndex(index + 1);
    setAnswered(null);
    toTop();
  }

  function retry() {
    setPhase('practice');
    setIndex(0);
    setCorrectCount(0);
    setAnswered(null);
    setResult(null);
    toTop();
  }

  const top = (step: string) => (
    <View style={styles.top}>
      <Pressable onPress={backToCourse} accessibilityRole="button" accessibilityLabel={t('lesson.close')} hitSlop={10} style={styles.close}>
        <X size={22} color={colors.ink2} />
      </Pressable>
      <View style={styles.flex}><ProgressBar value={step === '🎬' ? 0 : progress} /></View>
      <Text style={styles.step}>{step}</Text>
    </View>
  );

  // The module's video isn't recorded yet: say so and let the student go on.
  if (lesson.videoPending) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        {top('🎬')}
        <ScrollView contentContainerStyle={[styles.body, styles.centerBody]}>
          <Text style={styles.bigEmoji} accessibilityElementsHidden importantForAccessibility="no">🎬</Text>
          <Muted style={styles.center}>{lesson.moduleTitle}</Muted>
          <Tr text={lesson.moduleTitle ?? ''} style={styles.center} />
          <Text style={styles.resultTitle} accessibilityRole="header">{t('lesson.videoSoonTitle')}</Text>
          <Muted style={styles.center}>{t('lesson.videoSoonText')}</Muted>
          <View style={styles.actions}>
            {lesson.nextLessonId ? (
              <Button tone="success" size="lg" title={t('lesson.continueLessons')} iconRight={<ArrowRight size={18} color={colors.white} />}
                onPress={() => openLesson(lesson.nextLessonId!)} />
            ) : null}
            <Button tone="light" size="lg" title={t('lesson.backToCourse')} onPress={backToCourse} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      {top(phase === 'practice' ? `${index + 1} / ${total}` : phase === 'learn' ? t('lesson.learn') : t('lesson.done'))}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">

      <ScrollView {...keyboardScroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {phase === 'learn' && (
          <>
            <View style={styles.intro}>
              <View style={[styles.kind, { backgroundColor: meta.bg }]}>
                <Text style={[styles.kindText, { color: meta.color }]}>{meta.emoji} {t(`kinds.${lesson.kind}`)}</Text>
              </View>
              <Muted>{lesson.unitTitle}</Muted>
              <Tr text={lesson.unitTitle} />
              <Text style={styles.title} accessibilityRole="header">{lesson.title}</Text>
              <Tr text={lesson.title} style={styles.trTitle} />
              {lesson.titleIt ? <Text style={styles.titleIt}>{lesson.titleIt}</Text> : null}
              {lesson.summary ? <Muted>{lesson.summary}</Muted> : null}
              {lesson.summary ? <Tr text={lesson.summary} /> : null}
              <View style={styles.facts}>
                <Fact icon={<Clock size={16} color={colors.muted} />} text={t('course.min', { n: lesson.estimatedMinutes })} />
                <Fact icon={<Target size={16} color={colors.muted} />} text={t('lesson.exercises', { n: total })} />
                <Fact icon={<Zap size={16} color={colors.muted} />} text={`${lesson.xpReward} XP`} />
                {lesson.stars ? <Stars value={lesson.stars} /> : null}
              </View>
            </View>

            <View style={styles.blocks}>
              {lesson.blocks.map(b => <LessonBlockView key={b.id} block={b} />)}
            </View>

            {lesson.homework ? <Homework text={lesson.homework} title={`📝 ${t('lesson.homework')}`} /> : null}
          </>
        )}

        {phase === 'practice' && exercise && (
          <ExerciseView
            key={exercise.id}
            exercise={exercise}
            answered={answered !== null}
            onAnswered={(ok, answer) => {
              setAnswered({ correct: ok, answer });
              if (ok) setCorrectCount(c => c + 1);
            }}
          />
        )}

        {phase === 'result' && (
          <ResultView lesson={lesson} result={result} saving={saving} error={saveError} total={total} correct={correctCount}
            onRetry={retry}
            onNext={() => {
              const id = result?.nextLessonId ?? lesson.nextLessonId;
              if (id) openLesson(id);
              else backToCourse();
            }}
            onCourse={backToCourse} />
        )}
      </ScrollView>

      {/* Bottom action bar: hidden while typing (role-play answer), so it does not cover the field above the keyboard. */}
      {phase === 'learn' && !keyboardOpen && (
        <View style={styles.foot}>
          <Muted style={styles.flex}>{total > 0 ? t('lesson.studiedEverything') : t('lesson.finished')}</Muted>
          {total > 0 ? (
            <Button tone="success" size="lg" title={t('lesson.startPractice')} iconRight={<ArrowRight size={18} color={colors.white} />}
              onPress={() => {
                stopSpeaking();
                setPhase('practice');
                toTop();
              }} />
          ) : (
            <Button tone="success" size="lg" title={t('lesson.completeLesson')} iconRight={<Check size={18} color={colors.white} />}
              loading={saving} onPress={() => void finish(100, 0)} />
          )}
        </View>
      )}

      {phase === 'practice' && answered && (
        <View style={[styles.foot, styles.feedback, answered.correct ? styles.feedbackOk : styles.feedbackBad]} accessibilityLiveRegion="assertive">
          <View style={styles.feedbackRow}>
            <View style={[styles.feedbackIcon, { backgroundColor: answered.correct ? colors.green500 : colors.red500 }]}>
              {answered.correct ? <Check size={20} color={colors.white} /> : <X size={20} color={colors.white} />}
            </View>
            <View style={styles.flex}>
              <Text style={[styles.feedbackTitle, { color: answered.correct ? colors.green600 : colors.red600 }]}>
                {answered.correct ? pickPraise(index) : t('lesson.notQuite')}
              </Text>
              {!answered.correct && answered.answer ? (
                <Text style={styles.feedbackText}>{t('lesson.correctAnswer')} <Text style={styles.bold}>{answered.answer}</Text></Text>
              ) : null}
              {exercise?.explanation ? <Text style={styles.feedbackText}>{exercise.explanation}</Text> : null}
              {exercise?.explanation && !exercise.explanation.includes(' = ') ? <Tr text={exercise.explanation} /> : null}
            </View>
          </View>
          <Button tone={answered.correct ? 'success' : 'danger'} size="lg" title={index + 1 >= total ? t('lesson.seeResults') : t('lesson.continue')} onPress={next} />
        </View>
      )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Fact({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <View style={styles.fact}>{icon}<Text style={styles.factText}>{text}</Text></View>;
}

function Homework({ text, title }: { text: string; title: string }) {
  return (
    <View style={styles.homework}>
      <Text style={styles.homeworkTitle}>{title}</Text>
      <RichText text={text} />
      <Tr text={text} rich />
    </View>
  );
}

function ResultView({ lesson, result, saving, error, total, correct, onRetry, onNext, onCourse }: {
  lesson: Lesson; result: LessonResult | null; saving: boolean; error: string | null; total: number; correct: number;
  onRetry: () => void; onNext: () => void; onCourse: () => void;
}) {
  const { t } = useI18n();
  if (saving) return <Loading label={t('lesson.saving')} />;
  if (error) {
    return (
      <View style={styles.result}>
        <ErrorState message={error} />
        <Button tone="light" title={t('lesson.backToCourse')} onPress={onCourse} />
      </View>
    );
  }
  if (!result) return null;

  const passed = result.stars > 0;
  const isTest = lesson.kind === 'Exam';
  const mark = passMark(lesson.kind);
  const title = result.courseCompleted ? t('lesson.courseCompleted') : result.unitCompleted ? t('lesson.unitCompleted') : result.moduleCompleted ? t('lesson.moduleCompleted')
    : passed ? (isTest ? t('lesson.testPassed') : result.stars === 3 ? 'Perfetto!' : 'Ben fatto!')
    : isTest ? t('lesson.notPassed') : t('lesson.keepPractising');
  const hasNext = passed && !!(result.nextLessonId || lesson.nextLessonId);

  return (
    <View style={styles.result}>
      <View style={styles.bigStars} accessibilityLabel={`${result.stars} / 3`} accessible>
        {[0, 1, 2].map(i => (
          <Star key={i} size={i === 1 ? 80 : 60} color={i < result.stars ? colors.gold500 : colors.lineStrong}
            fill={i < result.stars ? colors.gold500 : colors.line} style={i === 1 ? styles.midStar : undefined} />
        ))}
      </View>
      <Text style={styles.resultTitle} accessibilityRole="header">{title}</Text>
      <Muted style={styles.center}>
        {total > 0 ? t('lesson.youAnswered', { correct, total, score: result.scorePercent }) : t('lesson.lessonCompleted')}
        {!passed ? ` ${isTest ? t('lesson.needToPass', { n: mark }) : t('lesson.needToComplete', { n: mark })}` : ''}
      </Muted>
      <View style={styles.tiles}>
        <Tile icon={<Zap size={22} color={colors.gold500} />} value={`+${result.xpGained}`} label="XP" bg={colors.gold100} />
        <Tile icon={<Flame size={22} color={colors.orange500} />} value={String(result.streakDays)} label={t('lesson.dayStreak')} bg={colors.orange100} />
        <Tile icon={<BarChart3 size={22} color={colors.blue600} />} value={`${result.courseCompletionPercent}%`} label={t('lesson.ofCourse')} bg={colors.blue50} />
      </View>
      {lesson.homework && passed ? <Homework text={lesson.homework} title={`📝 ${isTest ? t('lesson.withTeacher') : t('lesson.homework')}`} /> : null}
      <View style={styles.actions}>
        {hasNext ? (
          <Button tone="success" size="lg" title={t('lesson.nextLesson')} iconRight={<ArrowRight size={18} color={colors.white} />} onPress={onNext} />
        ) : (
          <Button size="lg" title={t('lesson.backToCourse')} onPress={onCourse} />
        )}
        {total > 0 && <Button tone="light" size="lg" title={t('lesson.practiseAgain')} icon={<RefreshCw size={18} color={colors.ink} />} onPress={onRetry} />}
        {hasNext ? (
          <Pressable onPress={onCourse} accessibilityRole="button" hitSlop={8} style={styles.linkBtn}>
            <Text style={styles.linkText}>{t('lesson.backToCourse')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Tile({ icon, value, label, bg }: { icon: React.ReactNode; value: string; label: string; bg: string }) {
  return (
    <View style={[styles.tile, { backgroundColor: bg }]}>
      {icon}
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 16, gap: 12, justifyContent: 'center' },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontWeight: '800' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  step: { minWidth: 48, textAlign: 'right', color: colors.ink2, fontWeight: '800', fontSize: font.sm },
  body: { padding: 16, paddingBottom: 40, gap: 20, flexGrow: 1 },
  centerBody: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  bigEmoji: { fontSize: 72, textAlign: 'center' },
  intro: { gap: 6 },
  kind: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  kindText: { fontWeight: '800', fontSize: font.sm },
  title: { color: colors.ink, fontSize: font.hero, fontWeight: '800', lineHeight: 34 },
  trTitle: { fontSize: font.md, fontWeight: '700' },
  titleIt: { color: colors.green600, fontSize: font.lg, fontStyle: 'italic', fontWeight: '600' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  factText: { color: colors.muted, fontSize: font.sm, fontWeight: '600' },
  blocks: { gap: 24 },
  homework: { backgroundColor: colors.purple100, borderRadius: radius.md, padding: 16, gap: 8, alignSelf: 'stretch' },
  homeworkTitle: { color: colors.purple600, fontSize: font.lg, fontWeight: '800' },
  foot: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line,
  },
  feedback: { flexDirection: 'column', alignItems: 'stretch' },
  feedbackOk: { backgroundColor: colors.green100, borderTopColor: '#b5e8cc' },
  feedbackBad: { backgroundColor: colors.red100, borderTopColor: '#f6c2c7' },
  feedbackRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  feedbackIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  feedbackTitle: { fontSize: font.xl, fontWeight: '800' },
  feedbackText: { color: colors.ink2, fontSize: font.md, lineHeight: 21 },
  result: { alignItems: 'center', gap: 14, paddingTop: 12 },
  bigStars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  midStar: { marginBottom: 14 },
  resultTitle: { color: colors.ink, fontSize: font.hero, fontWeight: '800', textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  tile: { flex: 1, alignItems: 'center', gap: 4, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 6 },
  tileValue: { color: colors.ink, fontSize: font.xl, fontWeight: '800' },
  tileLabel: { color: colors.muted, fontSize: font.xs, fontWeight: '700', textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 6 },
  linkBtn: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  linkText: { color: colors.blue600, fontSize: font.md, fontWeight: '700' },
});
