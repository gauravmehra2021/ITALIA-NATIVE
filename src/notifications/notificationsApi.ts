import { apiEndpoints } from '../config/api';
import { apiRequest } from '../api/httpClient';
import { parseApiResponse, responseContracts } from '../api/contracts';
import type { StudentNotification } from '../api/types';

/**
 * The student's own notifications (/api/v1/students/me/notifications…).
 * No offline or demo fallback on purpose: a student must only ever see their real notifications.
 * Errors are thrown so screens can show "try again".
 */
export const notificationsApi = {
  /** Latest 50, newest first. */
  async latest(): Promise<StudentNotification[]> {
    return parseApiResponse(await apiRequest<unknown>(apiEndpoints.notifications), responseContracts.notifications);
  },
  /** One page of the full history (pageSize 1–100). */
  async page(page: number, pageSize = 20): Promise<StudentNotification[]> {
    return parseApiResponse(await apiRequest<unknown>(apiEndpoints.notificationsPage(page, pageSize)), responseContracts.notifications);
  },
  async unreadCount(): Promise<number> {
    return parseApiResponse(await apiRequest<unknown>(apiEndpoints.notificationsUnreadCount), responseContracts.unreadCount).unreadCount;
  },
  async markRead(id: string): Promise<void> {
    await apiRequest<void>(apiEndpoints.notificationRead(id), { method: 'POST' });
  },
  async markAllRead(): Promise<number> {
    const res = await apiRequest<unknown>(apiEndpoints.notificationsReadAll, { method: 'POST' });
    return parseApiResponse(res, responseContracts.unreadCount).unreadCount;
  },
  async remove(id: string): Promise<void> {
    await apiRequest<void>(apiEndpoints.notification(id), { method: 'DELETE' });
  },
};

/** The live (SignalR) event carries the web shape; this turns it into the app's shape. Same mapping as the server's mobile API. */
export type LiveNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAtUtc: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  courseId?: string | null;
};

export function fromLive(n: LiveNotification): StudentNotification {
  const kind = String(n.type ?? 'announcement').toLowerCase();
  const category: StudentNotification['category'] =
    kind === 'class' ? 'class' : kind === 'test' || kind === 'assignment' ? 'test' : kind === 'security' ? 'security' : 'announcement';
  return {
    id: n.id,
    category,
    kind,
    title: n.title,
    message: n.message,
    createdAt: n.createdAtUtc,
    read: n.isRead,
    relatedEntityType: n.relatedEntityType ?? null,
    relatedEntityId: n.relatedEntityId ?? null,
    courseId: n.courseId ?? null,
  };
}
