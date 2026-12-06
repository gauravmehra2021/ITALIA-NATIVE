import { del, get, post, put, request } from './http';
import { getDeviceId, getDeviceName } from './device';
import type {
  Announcement,
  AuthResponse,
  CourseCard,
  CourseOutline,
  LearnerSummary,
  Lesson,
  LessonResult,
  NotificationBulkResult,
  NotificationItem,
  PagedResult,
  User,
} from '../types';

/**
 * Every call the app makes. These are the student website's own endpoints (ITALIA-STUDENT/src/services/api.ts),
 * so both apps share one account, one set of courses and one progress record.
 */

export const authApi = {
  async login(email: string, password: string) {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: email.trim(), password, deviceId: await getDeviceId(), deviceName: getDeviceName() },
    });
  },
  register: (payload: { email: string; password: string; firstName: string; lastName: string; preferredLanguage: string; phoneNumber: string }) =>
    request<User>('/api/auth/register', { method: 'POST', auth: false, body: { ...payload, email: payload.email.trim() } }),
  async verifyOtp(userId: string, code: string) {
    return request<AuthResponse>('/api/auth/verify-otp', {
      method: 'POST',
      auth: false,
      body: { userId, code, deviceId: await getDeviceId(), deviceName: getDeviceName() },
    });
  },
  forgotPassword: (email: string) =>
    request<{ challengeId: string; expiresAt: string }>('/api/auth/forgot-password', { method: 'POST', auth: false, body: { email: email.trim() } }),
  resetPassword: (payload: { challengeId: string; code: string; newPassword: string }) =>
    request<unknown>('/api/auth/reset-password', { method: 'POST', auth: false, body: payload }),
  me: () => get<User>('/api/auth/me'),
  /** Deletes the student's own account for good (after the password check) and signs it out everywhere. */
  deleteAccount: (password: string) => post<unknown>('/api/account/delete', { password }),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<User>('/api/auth/change-password', { currentPassword, newPassword }),
  /** The student's own details (used for the mobile number; the name stays as it is). */
  updateProfile: (firstName: string, lastName: string, phoneNumber: string | null) =>
    put<User>('/api/account/profile', { firstName, lastName, phoneNumber }),
  /** Signs out of the app only; the website stays signed in. */
  logout: () => post<unknown>('/api/auth/logout'),
};

export const learnApi = {
  me: () => get<LearnerSummary>('/api/learn/me'),
  /** 'English' | 'Punjabi' | 'Hindi' | 'Urdu' — saved on the profile, shared with the website. */
  setLanguage: (language: string) => put<string>('/api/learn/me/language', { language }),
  translations: (language: string, texts: string[]) =>
    post<Record<string, string>>('/api/learn/translations', { language, texts }),
  courses: () => get<CourseCard[]>('/api/learn/courses'),
  course: (id: string) => get<CourseOutline>(`/api/learn/courses/${encodeURIComponent(id)}`),
  enroll: (id: string) => post<CourseOutline>(`/api/learn/courses/${encodeURIComponent(id)}/enroll`),
  lesson: (id: string) => get<Lesson>(`/api/learn/lessons/${encodeURIComponent(id)}`),
  complete: (id: string, scorePercent: number, correctAnswers: number, totalQuestions: number) =>
    post<LessonResult>(`/api/learn/lessons/${encodeURIComponent(id)}/complete`, { scorePercent, correctAnswers, totalQuestions }),
  /** A syllabus PDF link that works for a few minutes, only for students who may see its course. */
  documentLink: (url: string) => post<{ url: string; expiresAtUtc: string }>('/api/documents/link', { url }),
};

/** A weekly live class of one of my batches (days + time in Italy time). The link comes only while it is open. */
export interface DailyClass {
  id: string;
  title: string;
  batchId: string;
  batchName: string;
  mentorName?: string | null;
  days: string[];
  startTime?: string | null;
  endTime?: string | null;
  meetingUrl?: string | null;
  nextStartUtc?: string | null;
  nextEndUtc?: string | null;
  isOpen: boolean;
}

export const dailyClassesApi = {
  mine: () => get<DailyClass[]>('/api/daily-classes/mine'),
};

export const announcementsApi = {
  list: () => get<Announcement[]>('/api/announcements'),
};

export const notificationsApi = {
  /** Latest 50, newest first. */
  list: () => get<NotificationItem[]>('/api/notifications'),
  history: (page: number, pageSize = 20) =>
    get<PagedResult<NotificationItem>>(`/api/notifications/history?page=${page}&pageSize=${pageSize}&unreadOnly=false`),
  unreadCount: () => get<{ unreadCount: number }>('/api/notifications/unread-count'),
  markRead: (id: string) => post<NotificationBulkResult>(`/api/notifications/${encodeURIComponent(id)}/read`),
  markAllRead: () => post<NotificationBulkResult>('/api/notifications/read-all'),
  remove: (id: string) => del<NotificationBulkResult>(`/api/notifications/${encodeURIComponent(id)}`),
  /** This phone's Firebase token: pop-ups while the app is closed. */
  registerAppPush: (token: string) => post<object>('/api/notifications/app-push/register', { token }),
  unregisterAppPush: (token: string) => post<object>('/api/notifications/app-push/unregister', { token }),
};
