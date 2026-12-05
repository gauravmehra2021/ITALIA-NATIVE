import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Video from 'react-native-video';
import { audioFinished, registerAudioHost } from '../lib/speech';

/** One hidden player for recorded pronunciation files (see lib/speech). Mounted once at the app root. */
export function AudioHost() {
  const [source, setSource] = useState<{ url: string; rate: number; key: number } | null>(null);

  useEffect(() => {
    let key = 0;
    registerAudioHost((url, rate) => setSource(url ? { url, rate, key: ++key } : null));
    return () => registerAudioHost(null);
  }, []);

  if (!source) return null;
  return (
    <View style={styles.hidden} pointerEvents="none">
      <Video
        key={source.key}
        source={{ uri: source.url }}
        rate={source.rate}
        playInBackground={false}
        ignoreSilentSwitch="ignore"
        onEnd={() => { audioFinished(); setSource(null); }}
        onError={() => { audioFinished(); setSource(null); }}
        style={styles.hidden}
      />
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { width: 0, height: 0, position: 'absolute', opacity: 0 } });
