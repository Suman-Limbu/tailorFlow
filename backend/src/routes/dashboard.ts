import { Router } from 'express';
import {
  handleGetAdminDashboard,
  handleGetTailorDashboard,
  handleGetRecentActivity,
} from '../controllers/dashboard.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const dashboardRouter = Router();

// 1. Admin-only dashboard statistics
dashboardRouter.get('/admin', authenticate, requireRole('admin'), handleGetAdminDashboard);

// 2. Tailor-specific workload dashboard
dashboardRouter.get('/tailor', authenticate, requireRole('tailor', 'admin'), handleGetTailorDashboard);

// 3. Staff recent activity feed (scoped by role inside the controller/service)
dashboardRouter.get('/recent-activity', authenticate, requireRole('admin', 'tailor'), handleGetRecentActivity);
