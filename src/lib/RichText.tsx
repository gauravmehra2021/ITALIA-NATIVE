import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { colors, font } from '../theme/colors';

/**
 * Lesson text, same rules as the website's RichText: paragraphs (blank line), bullet lists ("- "),
 * **bold**, *italic* and single line breaks.
 */
export function RichText({ text, style }: { text?: string | null; style?: StyleProp<TextStyle> }) {
  if (!text) return null;
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <View style={styles.wrap}>
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        const isBullet = (l: string) => /^\s*[-•]\s+/.test(l);
        const firstBullet = lines.findIndex(isBullet);
        const lead = firstBullet > 0 && lines.slice(firstBullet).every(isBullet) ? lines.slice(0, firstBullet) : firstBullet === 0 && lines.every(isBullet) ? [] : lines;
        const bullets = lead === lines ? [] : lines.slice(lead.length);
        return (
          <View key={i} style={styles.block}>
            {lead.length > 0 && <Text style={[styles.p, style]}>{inline(lead.join('\n'))}</Text>}
            {bullets.map((l, j) => (
              <View key={j} style={styles.li}>
                <Text style={[styles.p, style, styles.dot]}>•</Text>
                <Text style={[styles.p, style, styles.liText]}>{inline(l.replace(/^\s*[-•]\s+/, ''))}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

function inline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(m[1] ? <Text key={n++} style={styles.b}>{m[1]}</Text> : <Text key={n++} style={styles.i}>{m[2]}</Text>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  block: { gap: 4 },
  p: { color: colors.ink2, fontSize: font.md, lineHeight: 23 },
  li: { flexDirection: 'row', gap: 8, paddingStart: 4 },
  dot: { color: colors.blue600 },
  liText: { flex: 1 },
  b: { fontWeight: '800', color: colors.ink },
  i: { fontStyle: 'italic' },
});
