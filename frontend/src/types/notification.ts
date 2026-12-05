/**
 * In-app notification types matching the backend contracts
 */

export type NotificationType =
  | 'order_created'
  | 'tailor_assigned'
  | 'status_changed'
  | 'payment_recorded'
  | 'refund_issued'
  | 'ready_for_pickup'
  | 'order_completed'
  | 'order_cancelled'
  | 'general_alert';

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: NotificationType;
  related_order_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationQueryOptions {
  page?: number;
  limit?: number;
  unread_only?: boolean;
}

export interface NotificationPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}

export interface NotificationListResponse {
  notifications: Notification[];
  pagination: NotificationPagination;
}

export interface UnreadCountResponse {
  unread_count: number;
}

export interface MarkAllReadResponse {
  marked_count: number;
}
