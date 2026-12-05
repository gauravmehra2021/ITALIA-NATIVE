import type { NavigatorScreenParams } from '@react-navigation/native';

/** Bottom tabs — the same sections as the student website's menu. */
export type TabParamList = {
  Home: undefined;
  Courses: undefined;
  Live: undefined;
  Progress: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<TabParamList> | undefined;
  Course: { courseId: string };
  Lesson: { lessonId: string };
  Notifications: undefined;
  Pdf: { url: string; title: string };
};
