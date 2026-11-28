import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Dashboard: undefined;
  /** Opened from a notification: show this course (and lesson) expanded. */
  Courses: { courseId?: string; lessonId?: string; openedAt?: number } | undefined;
  Quizzes: undefined;
  AITutor: undefined;
  Progress: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<TabParamList> | undefined;
  Login: undefined;
  LiveClasses: undefined;
  Certificates: undefined;
  Notifications: undefined;
  Profile: undefined;
};
