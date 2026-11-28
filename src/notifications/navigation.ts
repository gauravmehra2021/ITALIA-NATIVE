import type { NavigationProp } from '@react-navigation/native';
import type { StudentNotification } from '../api/types';
import type { RootStackParamList } from '../navigation/navigationTypes';

/** Where a notification leads in the app (null: it has nothing to open). */
export type NotificationTarget =
  | { screen: 'Courses'; courseId: string; lessonId?: string }
  | { screen: 'LiveClasses' }
  | null;

export function notificationTarget(n: StudentNotification): NotificationTarget {
  const type = n.relatedEntityType;
  if (type === 'Class' || (!type && (n.kind === 'class' || n.category === 'class'))) return { screen: 'LiveClasses' };
  const courseId = n.courseId ?? (type === 'Course' ? n.relatedEntityId : null);
  if (!courseId) return null;
  return type === 'Lesson' && n.relatedEntityId ? { screen: 'Courses', courseId, lessonId: n.relatedEntityId } : { screen: 'Courses', courseId };
}

export function openNotificationTarget(navigation: NavigationProp<RootStackParamList>, n: StudentNotification): boolean {
  const target = notificationTarget(n);
  if (!target) return false;
  if (target.screen === 'LiveClasses') {
    navigation.navigate('LiveClasses');
  } else {
    navigation.navigate('Main', {
      screen: 'Courses',
      params: { courseId: target.courseId, lessonId: target.lessonId, openedAt: Date.now() },
    });
  }
  return true;
}
