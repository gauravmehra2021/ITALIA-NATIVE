import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { Play, RefreshCw } from 'lucide-react-native';
import { AudioButton, Button, Muted, Notice } from '../components/ui';
import { useI18n } from '../i18n';
import { Tr } from '../i18n/content';
import { speak, stopSpeaking } from '../lib/speech';
import { colors, font, radius } from '../theme/colors';
import type { LessonBlock } from '../types';
import { bestMatch, normalizeReply, type Reply } from './logic';

/*
 * Speaking practice: a chat-style role-play, a port of the website's components/Roleplay.tsx.
 * The partner's lines play with audio; on the learner's turns the learner taps a suggested reply or types it.
 * (The website also accepts a spoken answer through the browser; the app has no speech recogniser yet.)
 */

type Msg = { from: 'partner' | 'you'; italian: string; english: string; heard?: string };

export function RoleplayBlock({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const lines = block.lines;
  const partner = block.caption || lines.find(l => !l.isLearner)?.speaker || 'Partner';

  const [step, setStep] = useState(0); // index of the next line to handle
  const [messages, setMessages] = useState<Msg[]>([]);
  const [showEnglish, setShowEnglish] = useState(true);
  const [started, setStarted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const alive = useRef(true);
  const scroller = useRef<ScrollViewInstance>(null);

  const current = lines[step];
  const finished = started && step >= lines.length;
  const learnerTurn = started && !!current?.isLearner;

  // All acceptable answers for the current turn (model answer + alternatives), in a stable order.
  const replies: Reply[] = useMemo(() => {
    if (!current?.isLearner) return [];
    const all = [{ italian: current.italian, english: current.english }, ...(current.replies ?? [])];
    return step % 2 === 0 ? all : [...all].reverse();
  }, [current, step]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopSpeaking();
    };
  }, []);

  // Partner lines play automatically, one after another, until it's the learner's turn.
  useEffect(() => {
    if (!started || !current || current.isLearner) return;
    let cancelled = false;
    setMessages(m => [...m, { from: 'partner', italian: current.italian, english: current.english }]);
    // Some phones never report the end of speech: continue after a sensible time anyway.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const maxWait = new Promise<void>(r => {
      timer = setTimeout(r, 1200 + current.italian.split(' ').length * 550);
    });
    void Promise.race([speak(current.italian, { audioUrl: current.audioUrl }), maxWait]).then(() => {
      if (timer) clearTimeout(timer);
      if (!cancelled && alive.current) setStep(s => s + 1);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, step]);

  function answer(reply: Reply, heard?: string) {
    stopSpeaking();
    setNotice(null);
    setTyped('');
    setMessages(m => [...m, { from: 'you', italian: reply.italian, english: reply.english, heard }]);
    setStep(s => s + 1);
  }

  function submitTyped() {
    if (!typed.trim()) return;
    const hit = bestMatch(typed, replies);
    if (hit) answer(hit, typed.trim());
    else setNotice(t('roleplay.notQuite'));
  }

  function restart() {
    stopSpeaking();
    setMessages([]);
    setStep(0);
    setNotice(null);
    setStarted(true);
  }

  return (
    <View style={styles.block}>
      <View style={styles.between}>
        <Text style={[styles.h3, styles.flex]}>🗣️ {block.title || t('roleplay.title')}</Text>
        <Button size="sm" tone="light" title={showEnglish ? t('roleplay.hideEnglish') : t('roleplay.showEnglish')} onPress={() => setShowEnglish(v => !v)} />
      </View>

      {!started ? (
        <View style={styles.card}>
          <View style={styles.avatars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.avatar}><Text style={styles.avatarText}>{partner.slice(0, 1)}</Text></View>
            <View style={[styles.avatar, styles.avatarYou]}><Text style={[styles.avatarText, styles.avatarYouText]}>{t('roleplay.you')}</Text></View>
          </View>
          <Text style={styles.strong}>{t('roleplay.talkWith', { name: partner })}</Text>
          <Muted>{t('app.roleplayIntro', { name: partner })}</Muted>
          <Button tone="success" title={t('roleplay.start')} icon={<Play size={16} color={colors.white} />} onPress={() => setStarted(true)} />
        </View>
      ) : (
        <View style={[styles.card, styles.chat]}>
          <ScrollView ref={scroller} nestedScrollEnabled style={styles.messages} contentContainerStyle={styles.messagesInner}
            onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })} accessibilityLiveRegion="polite">
            {messages.map((m, i) => (
              <View key={i} style={[styles.msg, m.from === 'you' && styles.msgYou]}>
                {m.from === 'partner' && <View style={[styles.avatar, styles.avatarSm]}><Text style={styles.avatarText}>{partner.slice(0, 1)}</Text></View>}
                <View style={[styles.bubble, m.from === 'you' && styles.bubbleYou]}>
                  <View style={styles.rowCenter}>
                    <Text style={[styles.strong, styles.flex]}>{m.italian}</Text>
                    <AudioButton text={m.italian} size="sm" />
                  </View>
                  {showEnglish && <Text style={styles.en}>{m.english}</Text>}
                  {showEnglish && <Tr text={m.english} />}
                  {m.heard && normalizeReply(m.heard) !== normalizeReply(m.italian) ? <Text style={styles.heard}>{t('roleplay.youSaid', { text: m.heard })}</Text> : null}
                </View>
              </View>
            ))}
            {started && current && !current.isLearner && (
              <View style={styles.msg}>
                <View style={[styles.avatar, styles.avatarSm]}><Text style={styles.avatarText}>{partner.slice(0, 1)}</Text></View>
                <View style={[styles.bubble, styles.typing]}><Text style={styles.dots}>• • •</Text></View>
              </View>
            )}
          </ScrollView>

          {learnerTurn && (
            <View style={styles.turn}>
              <Text style={styles.turnLabel}>{t('roleplay.yourTurn')}</Text>
              {replies.map(r => (
                <View key={r.italian} style={styles.reply}>
                  <Pressable accessibilityRole="button" onPress={() => answer(r)} style={({ pressed }) => [styles.replyMain, pressed && styles.pressed]}>
                    <Text style={styles.strong}>{r.italian}</Text>
                    {showEnglish && <Text style={styles.en}>{r.english}</Text>}
                    {showEnglish && <Tr text={r.english} />}
                  </Pressable>
                  <AudioButton text={r.italian} size="sm" />
                </View>
              ))}
              {notice ? <Notice message={notice} /> : null}
              <View style={styles.inputRow}>
                <TextInput
                  value={typed}
                  onChangeText={setTyped}
                  onSubmitEditing={submitTyped}
                  returnKeyType="send"
                  placeholder={t('roleplay.typePlaceholder')}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={t('roleplay.typeLabel')}
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  style={styles.input}
                />
                <Button title={t('roleplay.send')} tone="light" disabled={!typed.trim()} onPress={submitTyped} />
              </View>
            </View>
          )}

          {finished && (
            <View style={styles.done}>
              <Text style={styles.doneIcon}>🎉</Text>
              <View style={styles.flex}>
                <Text style={styles.strong}>{t('roleplay.finished')}</Text>
                <Muted>{t('roleplay.finishedText')}</Muted>
              </View>
              <Button size="sm" tone="light" title={t('roleplay.again')} icon={<RefreshCw size={14} color={colors.ink} />} onPress={restart} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pressed: { opacity: 0.85 },
  block: { gap: 10 },
  h3: { color: colors.ink, fontSize: font.lg, fontWeight: '800' },
  strong: { color: colors.ink, fontSize: font.md, fontWeight: '700' },
  en: { color: colors.muted, fontSize: font.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  chat: { padding: 0, overflow: 'hidden', gap: 0 },
  avatars: { flexDirection: 'row', gap: -8 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blue100, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
  avatarSm: { width: 30, height: 30, borderRadius: 15 },
  avatarYou: { backgroundColor: colors.green600, paddingHorizontal: 2 },
  avatarText: { color: colors.blue700, fontWeight: '800', fontSize: font.xs },
  avatarYouText: { color: colors.white },
  messages: { maxHeight: 380 },
  messagesInner: { padding: 12, gap: 10 },
  msg: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingEnd: 24 },
  msgYou: { justifyContent: 'flex-end', paddingEnd: 0, paddingStart: 40 },
  bubble: { flexShrink: 1, backgroundColor: colors.blue50, borderRadius: radius.md, borderBottomStartRadius: 4, padding: 10, gap: 2 },
  bubbleYou: { backgroundColor: colors.green100, borderBottomStartRadius: radius.md, borderBottomEndRadius: 4 },
  typing: { paddingHorizontal: 16 },
  dots: { color: colors.muted, fontWeight: '800', letterSpacing: 2 },
  heard: { color: colors.muted, fontSize: font.xs, fontStyle: 'italic' },
  turn: { borderTopWidth: 1, borderTopColor: colors.line, padding: 12, gap: 8, backgroundColor: colors.surface2 },
  turnLabel: { color: colors.green600, fontWeight: '800', fontSize: font.sm },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replyMain: { flex: 1, backgroundColor: colors.white, borderRadius: radius.sm, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.lineStrong, padding: 10, minHeight: 48 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.ink, fontSize: font.md },
  done: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.green100 },
  doneIcon: { fontSize: 28 },
});
