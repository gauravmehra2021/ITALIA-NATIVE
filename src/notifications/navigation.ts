import type { NavigationProp } from '@react-navigation/native';
import type { NotificationItem } from '../types';
import type { RootStackParamList } from '../navigation/navigationTypes';

/** Where a notification leads (same targets as the website); null when it has nothing to open. */
export type NotificationTarget =
  | { screen: 'Lesson'; lessonId: string }
  | { screen: 'Course'; courseId: string }
  | { screen: 'LiveClasses' }
  | null;

export function notificationTarget(n: NotificationItem): NotificationTarget {
  const type = n.relatedEntityType;
  if (type === 'Class' || (!type && String(n.type).toLowerCase() === 'class')) return { screen: 'LiveClasses' };
  if (type === 'Lesson' && n.relatedEntityId) return { screen: 'Lesson', lessonId: n.relatedEntityId };
  const courseId = n.courseId ?? (type === 'Course' ? n.relatedEntityId : null);
  return courseId ? { screen: 'Course', courseId } : null;
}

export function openNotificationTarget(navigation: NavigationProp<RootStackParamList>, n: NotificationItem): boolean {
  const target = notificationTarget(n);
  if (!target) return false;
  if (target.screen === 'LiveClasses') navigation.navigate('Main', { screen: 'Live' });
  else if (target.screen === 'Lesson') navigation.navigate('Lesson', { lessonId: target.lessonId });
  else navigation.navigate('Course', { courseId: target.courseId });
  return true;
}
