import type { Request, Response } from 'express';
import { getStaffList, StaffError } from '../services/staff.service.js';

export async function handleGetStaff(req: Request, res: Response): Promise<void> {
  try {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    const search = req.query.search as string | undefined;
    const role = req.query.role as 'admin' | 'tailor' | undefined;
    const is_active =
      req.query.is_active !== undefined ? req.query.is_active === 'true' : undefined;

    const result = await getStaffList({ page, limit, search, role, is_active });

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (err: unknown) {
    if (err instanceof StaffError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[get staff error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve staff accounts due to an internal server error',
    });
  }
}
