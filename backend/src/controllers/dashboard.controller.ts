import type { Request, Response } from 'express';
import {
  getAdminDashboard,
  getTailorDashboard,
  getRecentActivity,
  DashboardError,
} from '../services/dashboard.service.js';

export async function handleGetAdminDashboard(req: Request, res: Response): Promise<void> {
  try {
    const { start_date, end_date } = req.query as {
      start_date?: string;
      end_date?: string;
    };

    const stats = await getAdminDashboard({ start_date, end_date });

    res.status(200).json({
      status: 'success',
      data: stats,
    });
  } catch (err: unknown) {
    if (err instanceof DashboardError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[dashboard admin error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve admin dashboard metrics',
    });
  }
}

export async function handleGetTailorDashboard(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const { start_date, end_date } = req.query as {
      start_date?: string;
      end_date?: string;
    };

    // Scoped strictly to authenticated tailor's ID
    const stats = await getTailorDashboard(req.user.id, { start_date, end_date });

    res.status(200).json({
      status: 'success',
      data: stats,
    });
  } catch (err: unknown) {
    if (err instanceof DashboardError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[dashboard tailor error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve tailor dashboard metrics',
    });
  }
}

export async function handleGetRecentActivity(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
      return;
    }

    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;

    const activity = await getRecentActivity(req.user, limit);

    res.status(200).json({
      status: 'success',
      data: activity,
    });
  } catch (err: unknown) {
    if (err instanceof DashboardError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[dashboard recent activity error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve recent activity',
    });
  }
}
