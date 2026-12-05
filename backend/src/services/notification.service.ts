import type pg from 'pg';
import { pool } from '../db/pool.js';
import { isValidUuid } from '../utils/validation.js';
import type {
  Notification,
  NotificationType,
  CreateNotificationInput,
  NotificationQueryOptions,
  NotificationListResponse,
} from '../types/notification.js';

export class NotificationError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'NotificationError';
  }
}

/**
 * Creates an in-app notification within an active database transaction (or standard pool).
 * Coordinated with the parent business transaction so if the transaction rolls back,
 * the notification is automatically discarded.
 */
export async function createNotification(
  client: pg.PoolClient | pg.Pool,
  input: CreateNotificationInput
): Promise<Notification | null> {
  if (!input.userId || !isValidUuid(input.userId)) {
    // If recipient is null or invalid (e.g. unlinked walk-in customer), skip safely without breaking transaction
    return null;
  }

  const title = input.title?.trim();
  const message = input.message?.trim();

  if (!title || !message) {
    throw new NotificationError(400, 'Notification title and message are required.');
  }

  const res = await client.query<Notification>(
    `INSERT INTO notifications (
       user_id, title, message, notification_type, related_order_id, is_read
     ) VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING id, user_id, title, message, notification_type, related_order_id, is_read, read_at, created_at;`,
    [
      input.userId,
      title,
      message,
      input.notificationType,
      input.relatedOrderId || null,
    ]
  );

  return res.rows[0];
}

/**
 * Retrieve paginated notifications for the authenticated user.
 */
export async function getUserNotifications(
  userId: string,
  options: NotificationQueryOptions = {}
): Promise<NotificationListResponse> {
  if (!isValidUuid(userId)) {
    throw new NotificationError(400, 'Invalid user ID format.');
  }

  if (!pool) {
    throw new NotificationError(503, 'Database service is currently unavailable.');
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
  const offset = (page - 1) * limit;
  const unreadOnly = options.unread_only === true || String(options.unread_only) === 'true';

  const conditions = ['user_id = $1'];
  const params: unknown[] = [userId];

  if (unreadOnly) {
    conditions.push('is_read = FALSE');
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // 1. Total matching count
  const countRes = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::int AS total FROM notifications ${whereClause};`,
    params
  );
  const total = parseInt(countRes.rows[0]?.total || '0', 10);

  // 2. Total unread count for this user
  const unreadRes = await pool.query<{ unread: string }>(
    `SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND is_read = FALSE;`,
    [userId]
  );
  const unreadCount = parseInt(unreadRes.rows[0]?.unread || '0', 10);

  // 3. Paginated list
  const dataParams = [...params, limit, offset];
  const limitIdx = dataParams.length - 1;
  const offsetIdx = dataParams.length;

  const listRes = await pool.query<Notification>(
    `SELECT id, user_id, title, message, notification_type, related_order_id, is_read, read_at, created_at
     FROM notifications
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx};`,
    dataParams
  );

  return {
    notifications: listRes.rows,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      unreadCount,
    },
  };
}

/**
 * Get count of unread notifications for a user.
 */
export async function getUnreadCount(userId: string): Promise<number> {
  if (!isValidUuid(userId)) {
    throw new NotificationError(400, 'Invalid user ID format.');
  }

  if (!pool) {
    throw new NotificationError(503, 'Database service is currently unavailable.');
  }

  const res = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE;`,
    [userId]
  );

  return parseInt(res.rows[0]?.count || '0', 10);
}

/**
 * Mark a single notification as read.
 * Scoped strictly to the requesting user to prevent cross-user mutations.
 */
export async function markAsRead(userId: string, notificationId: string): Promise<Notification> {
  if (!isValidUuid(userId) || !isValidUuid(notificationId)) {
    throw new NotificationError(400, 'Invalid user or notification ID format.');
  }

  if (!pool) {
    throw new NotificationError(503, 'Database service is currently unavailable.');
  }

  const res = await pool.query<Notification>(
    `UPDATE notifications
     SET is_read = TRUE, read_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, title, message, notification_type, related_order_id, is_read, read_at, created_at;`,
    [notificationId, userId]
  );

  if (res.rows.length === 0) {
    throw new NotificationError(404, 'Notification not found.');
  }

  return res.rows[0];
}

/**
 * Mark all notifications for the user as read.
 */
export async function markAllAsRead(userId: string): Promise<{ marked_count: number }> {
  if (!isValidUuid(userId)) {
    throw new NotificationError(400, 'Invalid user ID format.');
  }

  if (!pool) {
    throw new NotificationError(503, 'Database service is currently unavailable.');
  }

  const res = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = NOW()
     WHERE user_id = $1 AND is_read = FALSE;`,
    [userId]
  );

  return {
    marked_count: res.rowCount || 0,
  };
}
