import { pool } from '../db/pool.js';
import { isValidUuid } from '../utils/validation.js';
import { roundCurrency } from '../utils/currency.js';
import type {
  CustomerOrderQueryOptions,
  PaginatedCustomerOrders,
  CustomerOrderDetail,
  CustomerOrderItem,
} from '../types/customerOrder.js';
import type { OrderStatus } from '../types/order.js';

export class CustomerOrderError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'CustomerOrderError';
  }
}

/**
 * Helper to resolve the authenticated customer's linked customer profile ID.
 */
async function getCustomerIdForUser(userId: string): Promise<string | null> {
  if (!pool) {
    throw new CustomerOrderError(503, 'Database service is currently unavailable.');
  }
  const res = await pool.query<{ id: string }>(
    `SELECT id FROM customers WHERE user_id = $1 LIMIT 1;`,
    [userId]
  );
  return res.rows[0]?.id ?? null;
}

/**
 * List orders for the authenticated customer.
 * Strictly scoped to their linked customer record.
 */
export async function getCustomerOrders(
  userId: string,
  options: CustomerOrderQueryOptions
): Promise<PaginatedCustomerOrders> {
  if (!pool) {
    throw new CustomerOrderError(503, 'Database service is currently unavailable.');
  }

  const customerId = await getCustomerIdForUser(userId);
  if (!customerId) {
    // If the customer profile has not been created/linked yet, return empty list
    return {
      orders: [],
      pagination: {
        total: 0,
        page: 1,
        limit: options.limit || 10,
        totalPages: 1,
      },
    };
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 10));
  const offset = (page - 1) * limit;
  const status = options.status;

  const VALID_STATUSES: OrderStatus[] = ['pending', 'working', 'completed', 'cancelled'];
  if (status && !VALID_STATUSES.includes(status)) {
    throw new CustomerOrderError(400, `Invalid status filter. Allowed values: ${VALID_STATUSES.join(', ')}.`);
  }

  const conditions: string[] = ['o.customer_id = $1'];
  const params: unknown[] = [customerId];

  if (status) {
    if (status === 'cancelled') {
      conditions.push(`o.status IN ('cancelled', 'Cancelled')`);
    } else {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // 1. Total count
  const countRes = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM orders o ${whereClause};`,
    params
  );
  const total = parseInt(countRes.rows[0]?.total || '0', 10);

  // 2. Data rows
  const dataParams = [...params, limit, offset];
  const limitIdx = dataParams.length - 1;
  const offsetIdx = dataParams.length;

  const dataQuery = `
    SELECT 
      o.id,
      o.order_number,
      o.status,
      o.priority,
      o.due_date,
      o.total_amount,
      o.discount_amount,
      (o.total_amount - o.discount_amount) AS net_payable,
      o.paid_amount,
      o.payment_status,
      o.created_at,
      (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count
    FROM orders o
    ${whereClause}
    ORDER BY o.created_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx};
  `;

  const dataRes = await pool.query(dataQuery, dataParams);

  return {
    orders: dataRes.rows.map((row) => ({
      id: row.id,
      order_number: row.order_number,
      status: row.status as OrderStatus,
      priority: row.priority,
      due_date: row.due_date,
      total_amount: Number(row.total_amount),
      discount_amount: Number(row.discount_amount),
      net_payable: roundCurrency(Number(row.net_payable)),
      paid_amount: Number(row.paid_amount),
      payment_status: row.payment_status,
      created_at: row.created_at,
      item_count: parseInt(row.item_count, 10),
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Retrieve single customer order details with items and measurement snapshots.
 * Strictly verifies ownership by customer_id.
 */
export async function getCustomerOrderById(
  userId: string,
  orderId: string
): Promise<CustomerOrderDetail> {
  if (!isValidUuid(orderId)) {
    throw new CustomerOrderError(400, 'Invalid order ID format. Must be a valid UUID.');
  }

  if (!pool) {
    throw new CustomerOrderError(503, 'Database service is currently unavailable.');
  }

  const customerId = await getCustomerIdForUser(userId);
  if (!customerId) {
    throw new CustomerOrderError(404, 'Order not found.');
  }

  // 1. Fetch order, verifying customer ownership
  const orderRes = await pool.query(
    `SELECT 
       o.id,
       o.order_number,
       o.status,
       o.priority,
       o.due_date,
       o.total_amount,
       o.discount_amount,
       (o.total_amount - o.discount_amount) AS net_payable,
       o.paid_amount,
       o.payment_status,
       o.created_at
     FROM orders o
     WHERE o.id = $1 AND o.customer_id = $2;`,
    [orderId, customerId]
  );

  if (orderRes.rows.length === 0) {
    // Generic error to prevent enumeration or revealing existence of another customer's order
    throw new CustomerOrderError(404, 'Order not found.');
  }

  const orderRow = orderRes.rows[0];

  // 2. Fetch items and measurement snapshots
  const itemsRes = await pool.query(
    `SELECT 
       oi.id,
       oi.garment_type,
       oi.item_name,
       oi.quantity,
       oi.item_status,
       oi.fabric_details,
       oi.special_instructions,
       s.snapshot_data
     FROM order_items oi
     LEFT JOIN order_measurement_snapshots s ON s.order_item_id = oi.id
     WHERE oi.order_id = $1
     ORDER BY oi.created_at ASC;`,
    [orderId]
  );

  const items: CustomerOrderItem[] = itemsRes.rows.map((row) => ({
    id: row.id,
    garment_type: row.garment_type,
    item_name: row.item_name,
    quantity: row.quantity,
    item_status: row.item_status as OrderStatus,
    fabric_details: row.fabric_details,
    special_instructions: row.special_instructions,
    snapshot_data: row.snapshot_data || null,
  }));

  const totalAmount = Number(orderRow.total_amount);
  const discountAmount = Number(orderRow.discount_amount);
  const netPayable = roundCurrency(totalAmount - discountAmount);
  const paidAmount = Number(orderRow.paid_amount);
  const balanceDue = roundCurrency(Math.max(0, netPayable - paidAmount));

  return {
    id: orderRow.id,
    order_number: orderRow.order_number,
    status: orderRow.status,
    priority: orderRow.priority,
    due_date: orderRow.due_date,
    created_at: orderRow.created_at,
    items,
    financials: {
      total_amount: totalAmount,
      discount_amount: discountAmount,
      net_payable: netPayable,
      paid_amount: paidAmount,
      payment_status: orderRow.payment_status,
      balance_due: balanceDue,
    },
  };
}
