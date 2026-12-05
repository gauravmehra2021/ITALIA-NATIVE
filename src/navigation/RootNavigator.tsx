import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DefaultTheme, NavigationContainer, createNavigationContainerRef, type NavigationProp } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart3, BookOpen, House, UserRound, Video, type LucideIcon } from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import { AppHeader } from '../components/AppHeader';
import { IncomingBanner } from '../components/IncomingBanner';
import { getPushProvider, type PushMessage } from '../notifications/push';
import { notificationsApi } from '../api/services';
import { SplashScreen } from '../components/SplashScreen';
import { useI18n } from '../i18n';
import { openNotificationTarget } from '../notifications/navigation';
import { colors, font } from '../theme/colors';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { CourseScreen } from '../screens/CourseScreen';
import { CoursesScreen } from '../screens/CoursesScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LessonScreen } from '../screens/LessonScreen';
import { LiveClassesScreen } from '../screens/LiveClassesScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { PdfScreen } from '../screens/PdfScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ProgressScreen } from '../screens/ProgressScreen';
import type { NotificationItem } from '../types';
import type { RootStackParamList, TabParamList } from './navigationTypes';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const TAB_ICONS: Record<keyof TabParamList, LucideIcon> = {
  Home: House,
  Courses: BookOpen,
  Live: Video,
  Progress: BarChart3,
  Profile: UserRound,
};

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.blue600, background: colors.bg, card: colors.surface, text: colors.ink, border: colors.line },
};

const renderHeader = () => <AppHeader />;

function renderTabIcon(name: keyof TabParamList, color: string, focused: boolean) {
  const Icon = TAB_ICONS[name];
  return <Icon color={color} size={22} strokeWidth={focused ? 2.6 : 2} />;
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const labels: Record<keyof TabParamList, string> = {
    Home: t('nav.home'),
    Courses: t('nav.courses'),
    Live: t('nav.liveShort'),
    Progress: t('nav.progress'),
    Profile: t('app.profileShort'),
  };
  return (
    <Tabs.Navigator
      backBehavior="firstRoute"
      screenOptions={({ route }) => ({
        header: renderHeader,
        tabBarLabel: labels[route.name],
        tabBarAccessibilityLabel: labels[route.name],
        tabBarActiveTintColor: colors.blue600,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: [styles.tabBar, { height: 60 + insets.bottom, paddingBottom: Math.max(insets.bottom, 6) }],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, focused }) => renderTabIcon(route.name, color, focused),
      })}>
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Courses" component={CoursesScreen} />
      <Tabs.Screen name="Live" component={LiveClassesScreen} />
      <Tabs.Screen name="Progress" component={ProgressScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

function StudentStack() {
  const { t } = useI18n();
  return (
    <Stack.Navigator
      screenOptions={{
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800', fontSize: font.lg },
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'slide_from_right',
        statusBarStyle: 'dark',
      }}>
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Course" component={CourseScreen} options={{ title: '' }} />
      <Stack.Screen name="Lesson" component={LessonScreen} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: t('nav.notifications') }} />
      <Stack.Screen name="Pdf" component={PdfScreen} options={{ title: '' }} />
    </Stack.Navigator>
  );
}

const SPLASH_MIN_MS = 1200;

export function RootNavigator() {
  const { booting, bootError, user } = useAuth();
  const { ready: languageReady } = useI18n();
  const [minElapsed, setMinElapsed] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setMinElapsed(true), SPLASH_MIN_MS);
    return () => clearTimeout(id);
  }, []);

  const finishSplash = useCallback(() => setSplashDone(true), []);
  const openFromBanner = useCallback((n: NotificationItem) => {
    if (!navigationRef.isReady()) return;
    if (!openNotificationTarget(navigationRef as unknown as NavigationProp<RootStackParamList>, n)) navigationRef.navigate('Notifications');
  }, []);

  // A tapped pop-up (app closed or in the background) opens its target once the app is ready.
  const [pushOpened, setPushOpened] = useState<PushMessage | null>(null);
  useEffect(() => getPushProvider().onOpened(setPushOpened), []);

  const loading = booting || !languageReady;
  const signedIn = !!user && !user.mustChangePassword;

  useEffect(() => {
    if (!pushOpened || !signedIn || !splashDone || !navigationRef.isReady()) return;
    const d = pushOpened.data ?? {};
    if (pushOpened.notificationId) notificationsApi.markRead(pushOpened.notificationId).catch(() => undefined);
    openFromBanner({
      id: pushOpened.notificationId ?? '', type: d.type ?? '', relatedEntityType: d.relatedEntityType || null,
      relatedEntityId: d.relatedEntityId || null, courseId: d.courseId || null,
    } as NotificationItem);
    setPushOpened(null);
  }, [pushOpened, signedIn, splashDone, openFromBanner]);

  let content: React.ReactNode;
  if (loading) content = <View style={styles.fill} />;
  else if (bootError) {
    content = (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorTitle}>Secure sign-in is unavailable on this phone</Text>
        <Text style={styles.errorText}>{bootError}</Text>
      </SafeAreaView>
    );
  } else if (!user) content = <LoginScreen />;
  else if (user.mustChangePassword) content = <ChangePasswordScreen />;
  else content = <StudentStack />;

  return (
    <View style={styles.fill}>
      <NavigationContainer ref={navigationRef} theme={theme}>
        {content}
      </NavigationContainer>
      {signedIn && splashDone ? <IncomingBanner onOpen={openFromBanner} /> : null}
      {!splashDone ? <SplashScreen readyToDismiss={!loading && minElapsed} onFinish={finishSplash} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: colors.bg, gap: 12 },
  errorTitle: { color: colors.ink, fontSize: font.lg, textAlign: 'center', fontWeight: '800' },
  errorText: { color: colors.muted, fontSize: font.sm, textAlign: 'center' },
  tabBar: { backgroundColor: colors.surface, borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 6 },
  tabLabel: { fontSize: 11.5, fontWeight: '700' },
});
