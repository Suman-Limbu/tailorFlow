import type { Request, Response } from 'express';
import {
  getCustomerOrders,
  getCustomerOrderById,
  CustomerOrderError,
} from '../services/customerOrder.service.js';
import type { OrderStatus } from '../types/order.js';

export async function handleGetCustomerOrders(req: Request, res: Response): Promise<void> {
  try {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    const status = req.query.status as OrderStatus | undefined;

    const result = await getCustomerOrders(req.user!.id, { page, limit, status });

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (err: unknown) {
    if (err instanceof CustomerOrderError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[get customer orders error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve your orders due to an internal server error',
    });
  }
}

export async function handleGetCustomerOrderById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const order = await getCustomerOrderById(req.user!.id, id);

    res.status(200).json({
      status: 'success',
      data: {
        order,
      },
    });
  } catch (err: unknown) {
    if (err instanceof CustomerOrderError) {
      res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
      return;
    }

    console.error('[get customer order by id error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve order details due to an internal server error',
    });
  }
}
