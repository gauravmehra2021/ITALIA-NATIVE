import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Turtle } from 'lucide-react-native';
import { AudioButton, Button, Muted } from '../components/ui';
import { useI18n, useTc } from '../i18n';
import { Tr } from '../i18n/content';
import { mediaUrl } from '../lib/media';
import { splitMeaning } from '../lib/meaning';
import { speak } from '../lib/speech';
import { colors, font, radius } from '../theme/colors';
import type { Exercise } from '../types';
import { normalizeSentence, shuffled, wordTokens } from './logic';

/**
 * The practice exercises — a port of the website's components/Exercises.tsx.
 * Same types, same scoring, same answers, so a lesson gives the same result on the phone and the website.
 */

/** Called once per exercise: whether it was answered correctly on the first try, and the right answer to show. */
export type OnAnswered = (correct: boolean, correctAnswer: string) => void;

export function ExerciseView({ exercise, onAnswered, answered }: { exercise: Exercise; onAnswered: OnAnswered; answered: boolean }) {
  switch (exercise.type) {
    case 'MatchPairs':
      return <MatchPairs exercise={exercise} onAnswered={onAnswered} />;
    case 'WordOrder':
      return <WordOrder exercise={exercise} onAnswered={onAnswered} answered={answered} />;
    default:
      return <Choice exercise={exercise} onAnswered={onAnswered} answered={answered} />;
  }
}

// ── Multiple choice (listen & pick, picture → word, translation, fill the gap, true/false) ──

type OptState = '' | 'correct' | 'wrong' | 'dim' | 'selected';

function Choice({ exercise, onAnswered, answered }: { exercise: Exercise; onAnswered: OnAnswered; answered: boolean }) {
  const { t } = useI18n();
  const tc = useTc();
  const [picked, setPicked] = useState<number | null>(null);
  const isListen = exercise.type === 'ListenPick';
  // Options are English meanings in "What does it mean?" questions: show their translation too.
  const englishOptions = exercise.type === 'PickTranslation' && /What does it mean\?$/.test(exercise.prompt);
  const imageOptions = exercise.options.some(o => o.imageUrl);
  const correctText = exercise.options[exercise.correctIndex]?.text ?? '';
  const picture = mediaUrl(exercise.imageUrl);

  useEffect(() => {
    setPicked(null);
    if (isListen && exercise.italian) {
      const timer = setTimeout(() => void speak(exercise.italian!), 350);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(i: number) {
    if (answered || picked !== null) return;
    setPicked(i);
    const ok = i === exercise.correctIndex;
    if (ok && exercise.type === 'PickWord') void speak(correctText); // reinforce the Italian word
    const full = exercise.type === 'FillBlank' && exercise.italian ? exercise.italian.replace('___', correctText) : correctText;
    if (exercise.type === 'FillBlank' && exercise.italian) void speak(full);
    onAnswered(ok, full);
  }

  const stateOf = (i: number): OptState => {
    if (picked === null) return '';
    if (i === exercise.correctIndex) return 'correct';
    if (i === picked) return 'wrong';
    return 'dim';
  };

  return (
    <View style={styles.ex}>
      <Text style={styles.prompt} accessibilityRole="header">{tc(exercise.prompt)}</Text>
      <PromptTr prompt={exercise.prompt} />

      {isListen && (
        <View style={styles.listen}>
          <AudioButton text={exercise.italian ?? ''} size="lg" label={t('ex.playAgain')} />
          <Button title={t('ex.slower')} tone="ghost" size="sm" icon={<Turtle size={18} color={colors.blue700} />}
            onPress={() => void speak(exercise.italian ?? '', { slow: true })} />
        </View>
      )}

      {exercise.type === 'PickWord' && picture && (
        <View style={styles.picture}><Image source={{ uri: picture }} style={styles.pictureImg} resizeMode="contain" accessibilityIgnoresInvertColors /></View>
      )}

      {!isListen && exercise.italian && exercise.type !== 'FillBlank' && (
        <View style={styles.italian}>
          <AudioButton text={exercise.italian} size="md" />
          <Text style={styles.italianText}>{exercise.italian}</Text>
        </View>
      )}

      {exercise.type === 'FillBlank' && exercise.italian && (
        <Text style={styles.sentence}>
          {exercise.italian.split('___').map((part, i, arr) => (
            <Text key={i}>
              {part}
              {i < arr.length - 1 && (
                <Text style={[styles.gap, picked !== null && (picked === exercise.correctIndex ? styles.gapOk : styles.gapBad)]}>
                  {picked !== null ? ` ${exercise.options[picked].text} ` : '     '}
                </Text>
              )}
            </Text>
          ))}
        </Text>
      )}

      <View style={[styles.options, (imageOptions || exercise.type === 'TrueFalse') && styles.optionsGrid]}>
        {exercise.options.map((o, i) => {
          const state = stateOf(i);
          const img = mediaUrl(o.imageUrl);
          // Listening: hide the word until answered so the student must listen.
          const label = picked !== null || !isListen ? o.text : '';
          return (
            <Pressable
              key={i}
              onPress={() => choose(i)}
              disabled={picked !== null || answered}
              accessibilityRole="button"
              accessibilityLabel={label || t('ex.playAgain')}
              accessibilityState={{ disabled: picked !== null || answered, selected: picked === i }}
              style={({ pressed }) => [
                styles.opt,
                (imageOptions || exercise.type === 'TrueFalse') && styles.optHalf,
                imageOptions && styles.optImage,
                optStyle[state || 'none'],
                pressed && styles.pressed,
              ]}>
              {imageOptions ? (
                <>
                  {img ? <Image source={{ uri: img }} style={styles.optImg} resizeMode="contain" /> : null}
                  <Text style={[styles.optLabel, textStyle[state || 'none']]}>{label || ' '}</Text>
                </>
              ) : (
                <>
                  <View style={[styles.optKey, keyStyle[state || 'none']]}><Text style={[styles.optKeyText, textStyle[state || 'none']]}>{i + 1}</Text></View>
                  <View style={styles.flex}>
                    <Text style={[styles.optText, textStyle[state || 'none']]}>{o.text}</Text>
                    {englishOptions && <Tr text={o.text} />}
                  </View>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Under a prompt: the translation of a custom question, or of the English sentence inside
 * a standard one (True or false? (…) / Put the words in order: "…").
 */
function PromptTr({ prompt }: { prompt: string }) {
  const inner = /True or false\? \(([\s\S]+)\)$/.exec(prompt)?.[1] ?? /Put the words in order: "([\s\S]+)"$/.exec(prompt)?.[1];
  return <Tr text={inner ?? prompt} style={styles.promptTr} />;
}

// ── Match pairs ───────────────────────────────────────────────────────────

function MatchPairs({ exercise, onAnswered }: { exercise: Exercise; onAnswered: OnAnswered }) {
  const { t } = useI18n();
  const tc = useTc();
  const left = useMemo(() => shuffled(exercise.pairs.map(p => p.left), exercise.id + 'L'), [exercise]);
  const right = useMemo(() => shuffled(exercise.pairs.map(p => p.right), exercise.id + 'R'), [exercise]);
  const [selLeft, setSelLeft] = useState<string | null>(null);
  const [selRight, setSelRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reported = useRef(false);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (selLeft === null || selRight === null) return;
    const pair = exercise.pairs.find(p => p.left === selLeft);
    if (pair?.right === selRight) {
      const next = new Set(matched).add(selLeft);
      setMatched(next);
      if (next.size === exercise.pairs.length && !reported.current) {
        reported.current = true;
        onAnswered(mistakes === 0, '');
      }
    } else {
      setMistakes(m => m + 1);
      setWrong(selLeft + '|' + selRight);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setWrong(null), 500);
    }
    setSelLeft(null);
    setSelRight(null);
  }, [selLeft, selRight]); // eslint-disable-line react-hooks/exhaustive-deps

  const rightMatched = (r: string) => exercise.pairs.some(p => p.right === r && matched.has(p.left));

  return (
    <View style={styles.ex}>
      <Text style={styles.prompt} accessibilityRole="header">{tc(exercise.prompt)}</Text>
      <View style={styles.match}>
        <View style={styles.matchCol}>
          {left.map(l => {
            const state: OptState = matched.has(l) ? 'correct' : wrong?.startsWith(l + '|') ? 'wrong' : selLeft === l ? 'selected' : '';
            return (
              <Pressable key={l} disabled={matched.has(l)} accessibilityRole="button" accessibilityState={{ selected: selLeft === l, disabled: matched.has(l) }}
                onPress={() => {
                  setSelLeft(l);
                  void speak(l);
                }}
                style={({ pressed }) => [styles.opt, styles.matchItem, optStyle[state || 'none'], pressed && styles.pressed]}>
                <Text style={[styles.matchText, textStyle[state || 'none']]}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.matchCol}>
          {right.map(r => {
            const done = rightMatched(r);
            const state: OptState = done ? 'correct' : wrong?.endsWith('|' + r) ? 'wrong' : selRight === r ? 'selected' : '';
            // "Thank you · Dhanvad": the English, then the meaning in the student's language.
            const [en] = splitMeaning(r);
            return (
              <Pressable key={r} disabled={done} accessibilityRole="button" accessibilityState={{ selected: selRight === r, disabled: done }}
                onPress={() => setSelRight(r)}
                style={({ pressed }) => [styles.opt, styles.matchItem, optStyle[state || 'none'], pressed && styles.pressed]}>
                <View>
                  <Text style={[styles.matchText, textStyle[state || 'none']]}>{en}</Text>
                  <Tr text={en} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Muted style={styles.center}>{t('ex.matchHint')}</Muted>
    </View>
  );
}

// ── Word order ────────────────────────────────────────────────────────────

function WordOrder({ exercise, onAnswered, answered }: { exercise: Exercise; onAnswered: OnAnswered; answered: boolean }) {
  const { t } = useI18n();
  const tc = useTc();
  const answer = exercise.answer ?? '';
  const tokens = useMemo(() => wordTokens(answer, exercise.id), [exercise.id, answer]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [result, setResult] = useState<'ok' | 'bad' | null>(null);
  const wordOf = (id: number) => tokens.find(x => x.id === id)?.w ?? '';
  const built = chosen.map(wordOf).join(' ');

  function check() {
    if (answered || result) return;
    const ok = normalizeSentence(built) === normalizeSentence(answer);
    setResult(ok ? 'ok' : 'bad');
    void speak(answer);
    onAnswered(ok, answer);
  }

  return (
    <View style={styles.ex}>
      <Text style={styles.prompt} accessibilityRole="header">{tc(exercise.prompt)}</Text>
      <PromptTr prompt={exercise.prompt} />
      <View style={[styles.woAnswer, result === 'ok' && styles.woOk, result === 'bad' && styles.woBad]}>
        {chosen.length === 0 && <Muted>{t('ex.tapWords')}</Muted>}
        {chosen.map(id => (
          <Pressable key={id} disabled={answered} accessibilityRole="button" onPress={() => setChosen(c => c.filter(x => x !== id))}
            style={({ pressed }) => [styles.token, pressed && styles.pressed]}>
            <Text style={styles.tokenText}>{wordOf(id)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.bank}>
        {tokens.map(tok => {
          const used = chosen.includes(tok.id);
          return (
            <Pressable key={tok.id} disabled={used || answered} accessibilityRole="button" accessibilityState={{ disabled: used || answered }}
              onPress={() => setChosen(c => [...c, tok.id])}
              style={({ pressed }) => [styles.token, used && styles.tokenUsed, pressed && styles.pressed]}>
              <Text style={[styles.tokenText, used && styles.tokenTextUsed]}>{tok.w}</Text>
            </Pressable>
          );
        })}
      </View>
      {!answered && (
        <Button title={t('ex.check')} size="lg" disabled={chosen.length !== tokens.length} onPress={check} />
      )}
    </View>
  );
}

const optStyle = StyleSheet.create({
  none: {},
  selected: { borderColor: colors.blue600, backgroundColor: colors.blue50 },
  correct: { borderColor: colors.green500, backgroundColor: colors.green100 },
  wrong: { borderColor: colors.red500, backgroundColor: colors.red100 },
  dim: { opacity: 0.55 },
});
const textStyle = StyleSheet.create({
  none: {},
  selected: { color: colors.blue700 },
  correct: { color: colors.green600 },
  wrong: { color: colors.red600 },
  dim: {},
});
const keyStyle = StyleSheet.create({
  none: {},
  selected: { borderColor: colors.blue600 },
  correct: { borderColor: colors.green500 },
  wrong: { borderColor: colors.red500 },
  dim: {},
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  ex: { gap: 16 },
  prompt: { color: colors.ink, fontSize: font.xl, fontWeight: '800', lineHeight: 28 },
  promptTr: { marginTop: -10 },
  listen: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  picture: { alignSelf: 'center', width: 180, height: 180, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  pictureImg: { width: '100%', height: '100%' },
  italian: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12 },
  italianText: { flex: 1, color: colors.ink, fontSize: font.lg, fontWeight: '700' },
  sentence: { color: colors.ink, fontSize: font.xl, lineHeight: 34, fontWeight: '600', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14 },
  gap: { backgroundColor: colors.blue50, color: colors.blue700, textDecorationLine: 'underline', fontWeight: '800' },
  gapOk: { backgroundColor: colors.green100, color: colors.green600 },
  gapBad: { backgroundColor: colors.red100, color: colors.red600 },
  options: { gap: 10 },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  opt: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: radius.md, borderWidth: 2, borderColor: colors.lineStrong, borderBottomWidth: 4, backgroundColor: colors.white,
  },
  optHalf: { flexBasis: '47%', flexGrow: 1, justifyContent: 'center' },
  optImage: { flexDirection: 'column', paddingVertical: 12 },
  optImg: { width: '100%', height: 96 },
  optLabel: { color: colors.ink, fontSize: font.md, fontWeight: '700', textAlign: 'center' },
  optKey: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  optKeyText: { color: colors.muted, fontSize: font.xs, fontWeight: '800' },
  optText: { color: colors.ink, fontSize: font.md, fontWeight: '700' },
  match: { flexDirection: 'row', gap: 10 },
  matchCol: { flex: 1, gap: 10 },
  matchItem: { justifyContent: 'center' },
  matchText: { color: colors.ink, fontSize: font.md, fontWeight: '700', textAlign: 'center' },
  woAnswer: {
    minHeight: 72, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 12,
    borderRadius: radius.md, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.lineStrong, backgroundColor: colors.white,
  },
  woOk: { borderColor: colors.green500, backgroundColor: colors.green100, borderStyle: 'solid' },
  woBad: { borderColor: colors.red500, backgroundColor: colors.red100, borderStyle: 'solid' },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  token: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.lineStrong, backgroundColor: colors.white },
  tokenUsed: { backgroundColor: colors.line, borderColor: colors.line },
  tokenText: { color: colors.ink, fontSize: font.md, fontWeight: '700' },
  tokenTextUsed: { color: 'transparent' },
});
