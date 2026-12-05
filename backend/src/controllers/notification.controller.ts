import type { Request, Response } from 'express';
import {
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  NotificationError,
} from '../services/notification.service.js';

export async function handleGetNotifications(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const unread_only = req.query.unread_only === 'true';

    const result = await getUserNotifications(req.user.id, { page, limit, unread_only });

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[notifications get error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve notifications',
    });
  }
}

export async function handleGetUnreadCount(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const count = await getUnreadCount(req.user.id);

    res.status(200).json({
      status: 'success',
      data: {
        unread_count: count,
      },
    });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[notifications unread count error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve unread notification count',
    });
  }
}

export async function handleMarkAsRead(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const notification = await markAsRead(req.user.id, req.params.id);

    res.status(200).json({
      status: 'success',
      message: 'Notification marked as read',
      data: notification,
    });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[notifications mark read error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to mark notification as read',
    });
  }
}

export async function handleMarkAllAsRead(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const result = await markAllAsRead(req.user.id);

    res.status(200).json({
      status: 'success',
      message: 'All notifications marked as read',
      data: result,
    });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[notifications mark all read error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to mark all notifications as read',
    });
  }
}
