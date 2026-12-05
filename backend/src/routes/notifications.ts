import { Router } from 'express';
import {
  handleGetNotifications,
  handleGetUnreadCount,
  handleMarkAsRead,
  handleMarkAllAsRead,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';

export const notificationRouter = Router();

// All notification routes require authentication (Admin, Tailor, Customer)
notificationRouter.use(authenticate);

notificationRouter.get('/', handleGetNotifications);
notificationRouter.get('/unread-count', handleGetUnreadCount);
notificationRouter.patch('/:id/read', handleMarkAsRead);
notificationRouter.patch('/read-all', handleMarkAllAsRead);
