import React from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboardScroll } from '../hooks/useKeyboardScroll';
import { colors } from '../theme/colors';

type ScreenProps = React.PropsWithChildren<{
  /** Pull-to-refresh. */
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Safe-area edges this screen must pad itself (screens under a header pad only the bottom). */
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}>;

export function Screen({ children, refreshing = false, onRefresh, scroll = true, contentStyle, edges = ['left', 'right'] }: ScreenProps) {
  const keyboardScroll = useKeyboardScroll();
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {/* Edge-to-edge: Android no longer shrinks the window for the keyboard, so make room for it here. */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
      {scroll ? (
        <ScrollView
          {...keyboardScroll}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.blue600]} tintColor={colors.blue600} /> : undefined}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
      )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, gap: 16, flexGrow: 1 },
  fill: { flex: 1 },
});
