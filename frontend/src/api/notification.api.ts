import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  Notification,
  NotificationListResponse,
  NotificationQueryOptions,
  UnreadCountResponse,
  MarkAllReadResponse,
} from '@/types/notification';

/**
 * Retrieve paginated notifications for the authenticated user.
 * Backend endpoint: GET /api/notifications
 */
export async function getNotifications(
  options?: NotificationQueryOptions
): Promise<NotificationListResponse> {
  const response = await apiClient.get<ApiSuccessResponse<NotificationListResponse>>(
    '/notifications',
    { params: options }
  );
  return response.data.data;
}

/**
 * Get count of unread notifications for the authenticated user.
 * Backend endpoint: GET /api/notifications/unread-count
 */
export async function getUnreadCount(): Promise<number> {
  const response = await apiClient.get<ApiSuccessResponse<UnreadCountResponse>>(
    '/notifications/unread-count'
  );
  return response.data.data.unread_count;
}

/**
 * Mark a single notification as read.
 * Backend endpoint: PATCH /api/notifications/:id/read
 */
export async function markAsRead(id: string): Promise<Notification> {
  const response = await apiClient.patch<ApiSuccessResponse<Notification>>(
    `/notifications/${id}/read`
  );
  return response.data.data;
}

/**
 * Mark all notifications for the authenticated user as read.
 * Backend endpoint: PATCH /api/notifications/read-all
 */
export async function markAllAsRead(): Promise<MarkAllReadResponse> {
  const response = await apiClient.patch<ApiSuccessResponse<MarkAllReadResponse>>(
    '/notifications/read-all'
  );
  return response.data.data;
}
