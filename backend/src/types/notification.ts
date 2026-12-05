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

export interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  notificationType: NotificationType;
  relatedOrderId?: string | null;
}

export interface NotificationQueryOptions {
  page?: number;
  limit?: number;
  unread_only?: boolean;
}

export interface NotificationListResponse {
  notifications: Notification[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    unreadCount: number;
  };
}
