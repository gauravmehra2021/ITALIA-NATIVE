import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { I18nProvider } from './src/i18n';
import { LanguageSync } from './src/i18n/LanguageSync';
import { AuthProvider } from './src/auth/AuthContext';
import { NotificationsProvider } from './src/notifications/NotificationsContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AudioHost } from './src/components/AudioHost';
import { OfflineBanner } from './src/components/OfflineBanner';

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar barStyle="dark-content" />
      <I18nProvider>
        <AuthProvider>
          <LanguageSync />
          <NotificationsProvider>
            <RootNavigator />
          </NotificationsProvider>
          <AudioHost />
          <OfflineBanner />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
