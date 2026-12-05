import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Video from 'react-native-video';
import { WebView } from 'react-native-webview';
import { Notice } from '../components/ui';
import { useI18n } from '../i18n';
import { WEBSITE_URL } from '../config/api';
import { embedUrl, mediaUrl } from '../lib/media';
import { colors, radius } from '../theme/colors';

/**
 * A lesson video, like the website's VideoBlock: YouTube / Vimeo links play in their embedded player,
 * uploaded files in the native player (with controls and full screen).
 */
export function LessonVideo({ url, title }: { url?: string | null; title?: string | null }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const embed = embedUrl(url);
  const src = mediaUrl(url);
  if (!embed && !src) return null;
  if (failed) return <Notice tone="error" message={t('app.videoError')} />;

  return (
    <View style={styles.frame} accessibilityLabel={title ?? t('blocks.video')}>
      {embed ? (
        <WebView
          // The player is wrapped in a page from our site so YouTube gets a referrer (it refuses to play without one).
          source={{ html: embedPage(embed), baseUrl: WEBSITE_URL }}
          style={styles.fill}
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          onLoadEnd={() => setLoading(false)}
          onError={() => setFailed(true)}
          // Only the video player may load inside; links inside it are not followed.
          onShouldStartLoadWithRequest={req => req.url === 'about:blank' || req.url.startsWith(WEBSITE_URL) || /^https:\/\/(www\.youtube-nocookie\.com|www\.youtube\.com|player\.vimeo\.com)\//.test(req.url)}
        />
      ) : (
        <Video
          source={{ uri: src! }}
          style={styles.fill}
          controls
          paused
          resizeMode="contain"
          onLoad={() => setLoading(false)}
          onError={() => setFailed(true)}
        />
      )}
      {loading && <View style={styles.spinner} pointerEvents="none"><ActivityIndicator color={colors.white} /></View>}
    </View>
  );
}

function embedPage(src: string) {
  const safe = src.replace(/"/g, '&quot;');
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head>
<body><iframe src="${safe}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: radius.md, overflow: 'hidden' },
  fill: { flex: 1, backgroundColor: '#000' },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
