import { Router } from 'express';
import {
  handleGetCustomerOrders,
  handleGetCustomerOrderById,
} from '../controllers/customerOrder.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const customerOrderRouter = Router();

// Strictly restricted to authenticated customers
customerOrderRouter.use(authenticate, requireRole('customer'));

customerOrderRouter.get('/', handleGetCustomerOrders);
customerOrderRouter.get('/:id', handleGetCustomerOrderById);
