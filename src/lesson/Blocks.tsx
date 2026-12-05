import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { FileText, Play, Volume2 } from 'lucide-react-native';
import { AudioButton, Button, Muted } from '../components/ui';
import { useI18n, useTc } from '../i18n';
import { LtrContent, Tr, useContentTr, useRtlLineStyle } from '../i18n/content';
import { RichText } from '../lib/RichText';
import { mediaUrl } from '../lib/media';
import { LANGUAGE_NAME, meaningColumns, splitMeaning } from '../lib/meaning';
import { speak, stopSpeaking } from '../lib/speech';
import { colors, font, radius } from '../theme/colors';
import type { DialogueLine, LessonBlock, VocabularyItem } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';
import { LessonVideo } from './LessonVideo';
import { RoleplayBlock } from './Roleplay';

/** The study part of a lesson — a port of the website's components/LessonBlocks.tsx (same blocks, same language rules). */
/** One block of lesson material (laid out left to right also in the Urdu app). */
export function LessonBlockView({ block }: { block: LessonBlock }) {
  return <LtrContent><BlockContent block={block} /></LtrContent>;
}

function BlockContent({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const tc = useTc();
  switch (block.type) {
    case 'Vocabulary':
      return <VocabularyBlock block={block} />;
    case 'Dialogue':
      return <DialogueBlock block={block} />;
    case 'Roleplay':
      return <RoleplayBlock block={block} />;
    case 'Table':
      return <TableBlock block={block} />;
    case 'Tip':
      return (
        <View style={styles.tip}>
          <Text style={styles.tipIcon} accessibilityElementsHidden importantForAccessibility="no">💡</Text>
          <View style={styles.flex}>
            <Text style={styles.h3}>{tc(block.title) || t('blocks.goodToKnow')}</Text>
            {tc(block.title) === block.title && <Tr text={block.title} />}
            <RichText text={block.body} />
            <Tr text={block.body} rich />
          </View>
        </View>
      );
    case 'Video':
      return (
        <View style={styles.block}>
          {block.title ? <Text style={styles.h3}>🎬 {block.title}</Text> : null}
          <LessonVideo url={block.mediaUrl} title={block.title} />
          {block.caption ? <Muted>{block.caption}</Muted> : null}
        </View>
      );
    case 'Audio':
      return (
        <View style={[styles.block, styles.card]}>
          {block.title ? <Text style={styles.h3}>{block.title}</Text> : null}
          {mediaUrl(block.mediaUrl) ? (
            <View style={styles.rowCenter}>
              <AudioButton text="" audioUrl={block.mediaUrl} size="md" label={block.title ?? t('blocks.listenText')} />
              <Muted style={styles.flex}>{block.caption ?? t('blocks.listenText')}</Muted>
            </View>
          ) : null}
        </View>
      );
    case 'Image': {
      const src = mediaUrl(block.mediaUrl);
      return (
        <View style={styles.block}>
          {src ? <AspectImage uri={src} label={block.caption ?? block.title ?? ''} /> : null}
          {block.caption || block.title ? <Muted style={styles.center}>{block.caption || block.title}</Muted> : null}
        </View>
      );
    }
    case 'Pdf':
      return <PdfBlock block={block} />;
    default:
      return <TextBlock block={block} />;
  }
}

/** A picture at its own proportions, full width. */
function AspectImage({ uri, label }: { uri: string; label: string }) {
  const [ratio, setRatio] = useState(4 / 3);
  useEffect(() => {
    let alive = true;
    Image.getSize(uri, (w, h) => alive && w > 0 && h > 0 && setRatio(w / h), () => undefined);
    return () => {
      alive = false;
    };
  }, [uri]);
  return <Image source={{ uri }} style={[styles.image, { aspectRatio: ratio }]} resizeMode="contain" accessibilityLabel={label} accessible={!!label} />;
}

function TextBlock({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const tc = useTc();
  const [showTranslation, setShowTranslation] = useState(false);
  // A text block with a caption is a reading: Italian body + English translation.
  const isReading = Boolean(block.caption);
  return (
    <View style={[styles.block, isReading && styles.card]}>
      {block.title ? (
        <View style={styles.between}>
          <View style={styles.flex}>
            <Text style={styles.h3}>{tc(block.title)}</Text>
            {tc(block.title) === block.title && <Tr text={block.title} />}
          </View>
          {isReading && <AudioButton text={block.body ?? ''} size="sm" label={t('blocks.listenText')} />}
        </View>
      ) : null}
      <RichText text={block.body} style={isReading ? styles.readingIt : undefined} />
      {!isReading && <Tr text={block.body} rich />}
      {isReading && (
        <>
          <Pressable onPress={() => setShowTranslation(v => !v)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>{showTranslation ? t('blocks.hideTranslation') : t('blocks.showTranslation')}</Text>
          </Pressable>
          {showTranslation && <RichText text={block.caption} style={styles.readingEn} />}
          {showTranslation && <Tr text={block.caption} rich />}
        </>
      )}
    </View>
  );
}

/** A syllabus PDF: opens in the in-app viewer (no download). */
function PdfBlock({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const tc = useTc();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  if (!block.mediaUrl) return null;
  const title = tc(block.title) || t('blocks.openPdf');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${t('blocks.openPdf')}`}
      onPress={() => {
        stopSpeaking();
        navigation.navigate('Pdf', { url: block.mediaUrl!, title });
      }}
      style={({ pressed }) => [styles.card, styles.pdf, pressed && styles.pressed]}>
      <View style={styles.pdfIcon}><FileText size={26} color={colors.red600} /></View>
      <View style={styles.flex}>
        <Text style={styles.strong}>{title}</Text>
        {tc(block.title) === block.title && <Tr text={block.title} />}
        {block.body ? <Muted>{tc(block.body)}</Muted> : null}
      </View>
      <Text style={styles.pdfOpen}>{t('blocks.openPdf')}</Text>
    </Pressable>
  );
}

function VocabularyBlock({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const tc = useTc();
  const withImages = block.items.some(i => i.imageUrl);
  return (
    <View style={styles.block}>
      {block.title ? (
        <View style={styles.between}>
          <View style={styles.flex}>
            <Text style={styles.h3}>{tc(block.title)}</Text>
            {tc(block.title) === block.title && <Tr text={block.title} />}
          </View>
          <Muted>{withImages ? t('blocks.tapCard') : t('blocks.tapPlay')}</Muted>
        </View>
      ) : null}
      {withImages ? (
        <View style={styles.vocabGrid}>
          {block.items.map(item => <VocabCard key={item.id} item={item} />)}
        </View>
      ) : (
        <View style={styles.phraseList}>
          {block.items.map((item, i) => <PhraseRow key={item.id} item={item} last={i === block.items.length - 1} />)}
        </View>
      )}
    </View>
  );
}

/** The Punjabi written in the lesson is shown only to students who chose Punjabi. */
const showsLessonPunjabi = (lang: string) => lang === 'pa';

/** The Punjabi written on the word (Punjabi learners), or the translation (Hindi, Urdu); nothing in English. */
function Meaning({ item }: { item: VocabularyItem }) {
  const { lang } = useI18n();
  if (item.punjabi && showsLessonPunjabi(lang)) return <Text style={styles.pa}><Text style={styles.paTag}>PA </Text>{item.punjabi}</Text>;
  return <Tr text={item.english} />;
}

function VocabCard({ item }: { item: VocabularyItem }) {
  const { t } = useI18n();
  const [flipped, setFlipped] = useState(false);
  const img = mediaUrl(item.imageUrl);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.italian}: ${item.english}`}
      accessibilityHint={t('blocks.tapCard')}
      onPress={() => {
        setFlipped(f => !f);
        void speak(item.italian, { audioUrl: item.audioUrl });
      }}
      style={({ pressed }) => [styles.vocabCard, flipped && styles.vocabFlipped, pressed && styles.pressed]}>
      {!flipped ? (
        <>
          <View style={styles.vocabImg}>
            {img ? <Image source={{ uri: img }} style={styles.fillImg} resizeMode="contain" /> : <Text style={styles.vocabEmoji}>🔤</Text>}
          </View>
          <Text style={styles.vocabIt}>{item.italian}</Text>
          {item.pronunciation ? <Text style={styles.pron}>{item.pronunciation}</Text> : null}
          <View style={styles.rowCenter}><Volume2 size={14} color={colors.muted} /><Text style={styles.hint}>{t('blocks.tap')}</Text></View>
        </>
      ) : (
        <View style={styles.vocabBack}>
          <Text style={styles.vocabEn}>{item.english}</Text>
          <Meaning item={item} />
          <Text style={styles.vocabItSmall}>{item.italian}</Text>
          {item.example ? (
            <View style={styles.example}>
              <Text style={styles.exampleIt}>{item.example}</Text>
              {item.exampleEnglish ? <Text style={styles.exampleEn}>{item.exampleEnglish}</Text> : null}
              <Tr text={item.exampleEnglish} />
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

function PhraseRow({ item, last }: { item: VocabularyItem; last: boolean }) {
  return (
    <View style={[styles.phrase, !last && styles.phraseLine]}>
      <AudioButton text={item.italian} audioUrl={item.audioUrl} size="sm" />
      <View style={styles.flex}>
        <Text style={styles.strong}>{item.italian}</Text>
        <Text style={styles.muted}>{item.english}</Text>
        <Meaning item={item} />
      </View>
      {item.pronunciation ? <Text style={styles.pron}>{item.pronunciation}</Text> : null}
    </View>
  );
}

function DialogueBlock({ block }: { block: LessonBlock }) {
  const { t } = useI18n();
  const [showEnglish, setShowEnglish] = useState(true);
  const [playing, setPlaying] = useState<number | null>(null);
  const stopped = useRef(false);
  const alive = useRef(true);
  const speakers = [...new Set(block.lines.map(l => l.speaker))];

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopped.current = true;
    };
  }, []);

  async function playAll() {
    stopped.current = false;
    for (let i = 0; i < block.lines.length; i++) {
      if (stopped.current || !alive.current) break;
      setPlaying(i);
      await speak(block.lines[i].italian, { audioUrl: block.lines[i].audioUrl });
    }
    if (alive.current) setPlaying(null);
  }

  return (
    <View style={styles.block}>
      <View style={styles.between}>
        <Text style={[styles.h3, styles.flex]}>💬 {block.title || t('blocks.dialogue')}</Text>
        <View style={styles.row}>
          <Button size="sm" tone="light" title={showEnglish ? t('blocks.hide') : t('blocks.show')} onPress={() => setShowEnglish(v => !v)} />
          {playing === null ? (
            <Button size="sm" tone="success" title={t('blocks.playAll')} icon={<Play size={14} color={colors.white} />} onPress={() => void playAll()} />
          ) : (
            <Button size="sm" tone="light" title={t('blocks.stop')} onPress={() => {
              stopped.current = true;
              stopSpeaking();
              setPlaying(null);
            }} />
          )}
        </View>
      </View>
      <View style={styles.dialogue}>
        {block.lines.map((line, i) => (
          <DialogueBubble key={i} line={line} right={speakers.indexOf(line.speaker) % 2 === 1} active={playing === i} showEnglish={showEnglish} />
        ))}
      </View>
    </View>
  );
}

function DialogueBubble({ line, right, active, showEnglish }: { line: DialogueLine; right: boolean; active: boolean; showEnglish: boolean }) {
  const { lang } = useI18n();
  const punjabi = showEnglish && !!line.punjabi && showsLessonPunjabi(lang);
  return (
    <View style={[styles.dl, right && styles.dlRight]}>
      <View style={[styles.avatar, right && styles.avatarRight]}><Text style={styles.avatarText}>{line.speaker.slice(0, 1)}</Text></View>
      <View style={[styles.bubble, right && styles.bubbleRight, active && styles.bubbleActive]}>
        <Text style={styles.speaker}>{line.speaker}</Text>
        <View style={styles.rowCenter}>
          <Text style={[styles.strong, styles.flex]}>{line.italian}</Text>
          <AudioButton text={line.italian} audioUrl={line.audioUrl} size="sm" />
        </View>
        {showEnglish && <Text style={styles.muted}>{line.english}</Text>}
        {punjabi && <Text style={styles.pa}><Text style={styles.paTag}>PA </Text>{line.punjabi}</Text>}
        {showEnglish && !punjabi && <Tr text={line.english} />}
      </View>
    </View>
  );
}

/** The translation of an English meaning in the student's language (Hindi / Urdu table cells). */
function TranslatedCell({ text }: { text: string | undefined }) {
  const lineStyle = useRtlLineStyle();
  const value = useContentTr(text);
  return <Text style={[styles.td, lineStyle]}>{value ?? ''}</Text>;
}

/**
 * Grammar table. A Punjabi meaning column is shown in the student's language: Punjabi as written,
 * Hindi / Urdu as the translation of the English meaning, and not at all in English.
 */
function TableBlock({ block }: { block: LessonBlock }) {
  const tc = useTc();
  const { lang } = useI18n();
  const [head, ...rows] = block.table;
  if (!head) return null;
  const { english, punjabi, mixed } = meaningColumns(head);
  const separate = english >= 0 && punjabi >= 0;
  const translated = lang === 'hi' || lang === 'ur';
  // A Punjabi column without English (older content) only means something to Punjabi learners.
  const hidden = (j: number) => j === punjabi && lang !== 'pa' && (!separate || lang === 'en');
  const columns = head.map((_, j) => j).filter(j => !hidden(j));
  const width = (j: number) => (j === 0 ? 120 : 150);

  const header = (h: string, j: number) => {
    if (separate && j === punjabi && translated) return <Text style={styles.th}>{LANGUAGE_NAME[lang]}</Text>;
    if (j === mixed) return <Text style={styles.th}>{lang === 'pa' ? h : translated ? `English · ${LANGUAGE_NAME[lang]}` : 'English'}</Text>;
    return <View><Text style={styles.th}>{h}</Text><Tr text={h} style={styles.trSmall} /></View>;
  };
  const cell = (row: string[], j: number) => {
    const c = row[j] ?? '';
    if (separate && j === punjabi && translated) return <TranslatedCell text={row[english]} />;
    if (j === mixed) {
      const [en] = splitMeaning(c);
      if (lang === 'pa') return <Text style={styles.td}>{c}</Text>;
      return <View><Text style={styles.td}>{en}</Text><Tr text={en} style={styles.trSmall} /></View>;
    }
    return <Text style={[styles.td, j === 1 && styles.tdEm]}>{c}</Text>;
  };

  return (
    <View style={styles.block}>
      {block.title ? <Text style={styles.h3}>{tc(block.title)}</Text> : null}
      {block.title && tc(block.title) === block.title ? <Tr text={block.title} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.tableScroll}>
        <View style={styles.table}>
          <View style={[styles.tr, styles.thead]}>
            {columns.map(j => <View key={j} style={[styles.cell, { width: width(j) }]}>{header(head[j], j)}</View>)}
          </View>
          {rows.map((r, i) => (
            <View key={i} style={[styles.tr, i % 2 === 1 && styles.trAlt]}>
              {columns.map(j => <View key={j} style={[styles.cell, { width: width(j) }]}>{cell(r, j)}</View>)}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.85 },
  block: { gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  h3: { color: colors.ink, fontSize: font.lg, fontWeight: '800' },
  strong: { color: colors.ink, fontSize: font.md, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.sm, lineHeight: 20 },
  link: { color: colors.blue600, fontWeight: '700', fontSize: font.sm, paddingVertical: 4 },
  readingIt: { fontSize: font.lg, lineHeight: 26, color: colors.ink },
  readingEn: { color: colors.ink2 },
  pa: { color: colors.purple600, fontSize: font.sm, fontWeight: '600', marginTop: 2 },
  paTag: { fontSize: font.xs, fontWeight: '800' },
  tip: { flexDirection: 'row', gap: 12, backgroundColor: colors.gold100, borderRadius: radius.md, borderWidth: 1, borderColor: '#f3dc8f', padding: 16 },
  tipIcon: { fontSize: 26 },
  image: { width: '100%', borderRadius: radius.md, backgroundColor: colors.white },
  pdf: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pdfIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.red100, alignItems: 'center', justifyContent: 'center' },
  pdfOpen: { color: colors.blue600, fontWeight: '800', fontSize: font.sm },
  vocabGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  vocabCard: {
    flexBasis: '47%', flexGrow: 1, minHeight: 190, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 12,
    backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.line,
  },
  vocabFlipped: { backgroundColor: colors.blue50, borderColor: colors.blue100 },
  vocabImg: { width: '100%', height: 96, alignItems: 'center', justifyContent: 'center' },
  fillImg: { width: '100%', height: '100%' },
  vocabEmoji: { fontSize: 40 },
  vocabIt: { color: colors.ink, fontSize: font.lg, fontWeight: '800', textAlign: 'center' },
  pron: { color: colors.muted, fontSize: font.xs, fontStyle: 'italic' },
  hint: { color: colors.muted, fontSize: font.xs },
  vocabBack: { alignItems: 'center', gap: 4 },
  vocabEn: { color: colors.blue700, fontSize: font.lg, fontWeight: '800', textAlign: 'center' },
  vocabItSmall: { color: colors.muted, fontSize: font.sm, fontWeight: '600' },
  example: { marginTop: 6, alignItems: 'center', gap: 2 },
  exampleIt: { color: colors.ink, fontSize: font.sm, fontStyle: 'italic', textAlign: 'center' },
  exampleEn: { color: colors.muted, fontSize: font.xs, textAlign: 'center' },
  phraseList: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12 },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  phraseLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  dialogue: { gap: 12 },
  dl: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingEnd: 28 },
  dlRight: { flexDirection: 'row-reverse', paddingEnd: 0, paddingStart: 28 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.blue100, alignItems: 'center', justifyContent: 'center' },
  avatarRight: { backgroundColor: colors.green100 },
  avatarText: { color: colors.blue700, fontWeight: '800' },
  bubble: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderBottomStartRadius: 4, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 2 },
  bubbleRight: { backgroundColor: '#f0fbf5', borderBottomStartRadius: radius.md, borderBottomEndRadius: 4 },
  bubbleActive: { borderColor: colors.blue500, borderWidth: 2 },
  speaker: { color: colors.muted, fontSize: font.xs, fontWeight: '800', textTransform: 'uppercase' },
  tableScroll: { paddingBottom: 4 },
  table: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', backgroundColor: colors.white },
  tr: { flexDirection: 'row' },
  thead: { backgroundColor: colors.blue50 },
  trAlt: { backgroundColor: colors.surface2 },
  cell: { padding: 10, borderRightWidth: 1, borderRightColor: colors.line, borderTopWidth: 1, borderTopColor: colors.line },
  th: { color: colors.blue700, fontWeight: '800', fontSize: font.sm },
  td: { color: colors.ink, fontSize: font.sm, lineHeight: 20 },
  tdEm: { fontWeight: '700' },
  trSmall: { fontSize: font.xs, lineHeight: 16 },
});
