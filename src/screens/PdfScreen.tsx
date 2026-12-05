import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { learnApi } from '../api/services';
import { useAuth } from '../auth/AuthContext';
import { ErrorState, Loading } from '../components/ui';
import { useI18n } from '../i18n';
import { mediaUrl } from '../lib/media';
import { colors, font } from '../theme/colors';
import type { RootStackParamList } from '../navigation/navigationTypes';

type Props = NativeStackScreenProps<RootStackParamList, 'Pdf'>;
type State = { kind: 'link' } | { kind: 'open'; link: string } | { kind: 'error' };

const VIEWER = 'file:///android_asset/pdfviewer/viewer.html';

/**
 * A syllabus PDF inside the app — the website's PdfViewer: pages are drawn as pictures with the student's
 * name and email across every page, nothing to download or print, and the file is fetched through a link
 * the API gives (for a few minutes) only to students who may see the course.
 */
export function PdfScreen({ route, navigation }: Props) {
  const { url, title } = route.params;
  const { t } = useI18n();
  const { user } = useAuth();
  const [state, setState] = useState<State>({ kind: 'link' });
  const [pages, setPages] = useState(0);
  const [drawing, setDrawing] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const mark = [`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim(), user?.email].filter(Boolean).join(' · ') || 'SS Europa';

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'link' });
    setPages(0);
    setDrawing(true);
    learnApi.documentLink(url)
      .then(res => {
        const link = mediaUrl(res.url);
        if (!cancelled) setState(link ? { kind: 'open', link } : { kind: 'error' });
      })
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [url, attempt]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type: string; pages?: number };
      if (msg.type === 'ready') setPages(msg.pages ?? 0);
      else if (msg.type === 'done') setDrawing(false);
      else if (msg.type === 'error') setState({ kind: 'error' });
    } catch {
      // ignore anything that is not ours
    }
  }, []);

  if (state.kind === 'error') {
    return <View style={styles.fill}><ErrorState message={t('blocks.pdfError')} onRetry={() => setAttempt(a => a + 1)} /></View>;
  }
  if (state.kind === 'link') return <View style={styles.fill}><Loading label={t('blocks.pdfLoading')} /></View>;

  const config = `window.__SSE = ${JSON.stringify({ url: state.link, mark })}; true;`;
  return (
    <View style={styles.fill}>
      <View style={styles.bar}>
        <Text style={styles.barText} numberOfLines={2}>
          {pages > 0 ? `${t('blocks.pdfPages', { n: pages })} · ` : ''}{t('blocks.pdfNote')}
        </Text>
      </View>
      <WebView
        key={attempt}
        source={{ uri: VIEWER }}
        originWhitelist={['file://*']}
        injectedJavaScriptBeforeContentLoaded={config}
        onMessage={onMessage}
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        javaScriptEnabled
        domStorageEnabled={false}
        cacheEnabled={false}
        incognito
        setBuiltInZoomControls
        setDisplayZoomControls={false}
        setSupportMultipleWindows={false}
        // Stay on the viewer page: no links, downloads or other pages.
        onShouldStartLoadWithRequest={(req): boolean => req.url === VIEWER}
        onFileDownload={(): void => undefined}
        onError={() => setState({ kind: 'error' })}
        style={styles.web}
      />
      {(pages === 0 || drawing) && (
        <View style={pages === 0 ? styles.overlay : styles.drawing} pointerEvents="none">
          <Loading label={t('blocks.pdfLoading')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  web: { flex: 1, backgroundColor: '#e9edf5' },
  bar: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.gold100, borderBottomWidth: 1, borderBottomColor: '#f3dc8f' },
  barText: { color: colors.ink2, fontSize: font.xs, fontWeight: '600' },
  overlay: { ...StyleSheet.absoluteFill, top: 40, backgroundColor: colors.bg },
  drawing: { position: 'absolute', bottom: 16, left: 0, right: 0, height: 80 },
});
