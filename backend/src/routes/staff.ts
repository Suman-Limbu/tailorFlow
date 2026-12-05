import { Router } from 'express';
import { handleGetStaff } from '../controllers/staff.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const staffRouter = Router();

// Staff directory is strictly restricted to Admin accounts
staffRouter.use(authenticate, requireRole('admin'));

staffRouter.get('/', handleGetStaff);
