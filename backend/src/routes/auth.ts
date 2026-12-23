import { Router } from 'express';
import {
  handleRegister,
  handleLogin,
  handleGetMe,
  handleCreateStaff,
  handleForgotPassword,
  handleResetPassword,
} from '../controllers/auth.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  forgotPasswordIpRateLimiter,
  forgotPasswordEmailRateLimiter,
  resetPasswordIpRateLimiter,
} from '../middleware/rateLimit.js';

export const authRouter = Router();

// Public routes
authRouter.post('/register', handleRegister);
authRouter.post('/login', handleLogin);
authRouter.post(
  '/forgot-password',
  forgotPasswordIpRateLimiter,
  forgotPasswordEmailRateLimiter,
  handleForgotPassword
);
authRouter.post('/reset-password', resetPasswordIpRateLimiter, handleResetPassword);

// Protected routes
authRouter.get('/me', authenticate, handleGetMe);

// Admin-only staff provisioning
authRouter.post('/staff', authenticate, requireRole('admin'), handleCreateStaff);
