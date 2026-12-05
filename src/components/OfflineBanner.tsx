import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { colors, font } from '../theme/colors';

/** A thin bar at the top while the phone has no internet. Screens keep what they already loaded. */
export function OfflineBanner() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);

  useEffect(() => NetInfo.addEventListener(state => {
    // isInternetReachable is null while unknown: only an explicit "no" counts.
    setOffline(state.isConnected === false || state.isInternetReachable === false);
  }), []);

  if (!offline) return null;
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <WifiOff size={16} color={colors.white} />
      <Text style={styles.text}>{t('app.offline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 8, paddingHorizontal: 16 },
  text: { color: colors.white, fontSize: font.sm, fontWeight: '700', flexShrink: 1 },
});
