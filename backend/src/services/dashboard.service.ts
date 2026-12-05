import { pool } from '../db/pool.js';
import { isValidDateString, isValidUuid } from '../utils/validation.js';
import { roundCurrency } from '../utils/currency.js';
import type { AuthUser } from '../types/auth.js';
import type {
  DashboardDateFilters,
  AdminDashboardStats,
  TailorDashboardStats,
  RecentActivityResponse,
  RecentOrderSummary,
  RecentPaymentSummary,
  RecentStatusChangeSummary,
} from '../types/dashboard.js';

export class DashboardError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'DashboardError';
  }
}

/**
 * Validates date filter inputs and generates parameterized SQL clauses.
 * Handles boundary conditions: start_date >= date 00:00:00, end_date < date + 1 day 00:00:00
 */
function parseAndValidateDateFilters(
  filters: DashboardDateFilters,
  fieldPrefix: string,
  startParamIndex: number
): {
  clauses: string[];
  params: string[];
  nextParamIndex: number;
} {
  const clauses: string[] = [];
  const params: string[] = [];
  let currentIndex = startParamIndex;

  if (filters.start_date) {
    if (!isValidDateString(filters.start_date)) {
      throw new DashboardError(400, 'Invalid start_date format. Expected YYYY-MM-DD.');
    }
    params.push(filters.start_date.trim());
    clauses.push(`${fieldPrefix} >= $${currentIndex}::date`);
    currentIndex++;
  }

  if (filters.end_date) {
    if (!isValidDateString(filters.end_date)) {
      throw new DashboardError(400, 'Invalid end_date format. Expected YYYY-MM-DD.');
    }
    params.push(filters.end_date.trim());
    clauses.push(`${fieldPrefix} < ($${currentIndex}::date + INTERVAL '1 day')`);
    currentIndex++;
  }

  if (filters.start_date && filters.end_date) {
    const start = new Date(filters.start_date.trim());
    const end = new Date(filters.end_date.trim());
    if (start > end) {
      throw new DashboardError(400, 'start_date cannot be later than end_date.');
    }
  }

  return { clauses, params, nextParamIndex: currentIndex };
}

/**
 * Retrieve comprehensive shop-wide statistics for administrators.
 */
export async function getAdminDashboard(filters: DashboardDateFilters = {}): Promise<AdminDashboardStats> {
  if (!pool) {
    throw new DashboardError(503, 'Database service is currently unavailable.');
  }

  // 1. Build date filter for orders
  const orderDateParsed = parseAndValidateDateFilters(filters, 'o.created_at', 1);
  const orderWhereClause = orderDateParsed.clauses.length > 0
    ? `WHERE ${orderDateParsed.clauses.join(' AND ')}`
    : '';

  // Query order counts and status breakdowns
  const orderStatsRes = await pool.query<{
    total: string;
    today: string;
    pending: string;
    working: string;
    completed: string;
    cancelled: string;
    overdue: string;
  }>(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE o.created_at::date = CURRENT_DATE)::int AS today,
       COUNT(*) FILTER (WHERE o.status = 'pending')::int AS pending,
       COUNT(*) FILTER (WHERE o.status = 'working')::int AS working,
       COUNT(*) FILTER (WHERE o.status = 'completed')::int AS completed,
       COUNT(*) FILTER (WHERE o.status IN ('cancelled', 'Cancelled'))::int AS cancelled,
       COUNT(*) FILTER (WHERE o.due_date < CURRENT_DATE AND o.status NOT IN ('completed', 'cancelled', 'Completed', 'Cancelled'))::int AS overdue
     FROM orders o
     ${orderWhereClause};`,
    orderDateParsed.params
  );

  const orderStats = orderStatsRes.rows[0] || {
    total: '0',
    today: '0',
    pending: '0',
    working: '0',
    completed: '0',
    cancelled: '0',
    overdue: '0',
  };

  // 2. Build date filter for payments (based on p.created_at)
  const paymentDateParsed = parseAndValidateDateFilters(filters, 'p.created_at', 1);
  const paymentWhereClause = paymentDateParsed.clauses.length > 0
    ? `WHERE ${paymentDateParsed.clauses.join(' AND ')}`
    : '';

  // Revenue calculation from payments: Collections - Refunds
  const revenueRes = await pool.query<{
    gross_collections: string;
    total_refunds: string;
    net_revenue: string;
  }>(
    `SELECT
       COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type != 'refund'), 0.00)::numeric(12,2) AS gross_collections,
       COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type = 'refund'), 0.00)::numeric(12,2) AS total_refunds,
       COALESCE(
         SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END),
         0.00
       )::numeric(12,2) AS net_revenue
     FROM payments p
     ${paymentWhereClause};`,
    paymentDateParsed.params
  );

  const revenueRow = revenueRes.rows[0] || {
    gross_collections: '0.00',
    total_refunds: '0.00',
    net_revenue: '0.00',
  };

  // Outstanding balances across active orders: SUM((total - discount) - paid)
  // Excludes cancelled and fully Paid orders
  const outstandingWhereClauses = ["o.status NOT IN ('cancelled', 'Cancelled')", "o.payment_status != 'Paid'"];
  if (orderDateParsed.clauses.length > 0) {
    outstandingWhereClauses.push(...orderDateParsed.clauses);
  }

  const outstandingRes = await pool.query<{ outstanding_balances: string }>(
    `SELECT
       COALESCE(
         SUM(GREATEST(0, (o.total_amount - o.discount_amount) - o.paid_amount)),
         0.00
       )::numeric(12,2) AS outstanding_balances
     FROM orders o
     WHERE ${outstandingWhereClauses.join(' AND ')};`,
    orderDateParsed.params
  );

  const outstandingRow = outstandingRes.rows[0] || { outstanding_balances: '0.00' };

  // 3. Recent 5 orders
  const recentOrdersRes = await pool.query<{
    id: string;
    order_number: string;
    customer_id: string;
    customer_name: string;
    customer_phone: string;
    status: any;
    priority: any;
    due_date: string | null;
    total_amount: string;
    discount_amount: string;
    net_payable: string;
    paid_amount: string;
    payment_status: any;
    created_at: string;
  }>(
    `SELECT
       o.id,
       o.order_number,
       o.customer_id,
       c.full_name AS customer_name,
       c.phone AS customer_phone,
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
     JOIN customers c ON c.id = o.customer_id
     ORDER BY o.created_at DESC
     LIMIT 5;`
  );

  const recentOrders: RecentOrderSummary[] = recentOrdersRes.rows.map((row) => ({
    id: row.id,
    order_number: row.order_number,
    customer_id: row.customer_id,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    status: row.status,
    priority: row.priority,
    due_date: row.due_date,
    total_amount: Number(row.total_amount),
    discount_amount: Number(row.discount_amount),
    net_payable: roundCurrency(Number(row.net_payable)),
    paid_amount: Number(row.paid_amount),
    payment_status: row.payment_status,
    created_at: row.created_at,
  }));

  // 4. Recent 5 payments
  const recentPaymentsRes = await pool.query<{
    id: string;
    order_id: string;
    order_number: string;
    customer_name: string;
    amount: string;
    payment_type: any;
    payment_method: any;
    transaction_reference: string | null;
    created_at: string;
  }>(
    `SELECT
       p.id,
       p.order_id,
       o.order_number,
       c.full_name AS customer_name,
       p.amount,
       p.payment_type,
       p.payment_method,
       p.transaction_reference,
       p.created_at
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     JOIN customers c ON c.id = o.customer_id
     ORDER BY p.created_at DESC
     LIMIT 5;`
  );

  const recentPayments: RecentPaymentSummary[] = recentPaymentsRes.rows.map((row) => ({
    id: row.id,
    order_id: row.order_id,
    order_number: row.order_number,
    customer_name: row.customer_name,
    amount: Number(row.amount),
    payment_type: row.payment_type,
    payment_method: row.payment_method,
    transaction_reference: row.transaction_reference,
    created_at: row.created_at,
  }));

  return {
    orders: {
      total: parseInt(orderStats.total, 10),
      today: parseInt(orderStats.today, 10),
      pending: parseInt(orderStats.pending, 10),
      working: parseInt(orderStats.working, 10),
      completed: parseInt(orderStats.completed, 10),
      cancelled: parseInt(orderStats.cancelled, 10),
      overdue: parseInt(orderStats.overdue, 10),
    },
    financials: {
      gross_collections: roundCurrency(Number(revenueRow.gross_collections)),
      total_refunds: roundCurrency(Number(revenueRow.total_refunds)),
      net_revenue: roundCurrency(Number(revenueRow.net_revenue)),
      outstanding_balances: roundCurrency(Number(outstandingRow.outstanding_balances)),
    },
    recent_orders: recentOrders,
    recent_payments: recentPayments,
  };
}

/**
 * Retrieve workload and order status metrics for an authenticated tailor.
 * Scoped strictly to assignments at order-level or item-level.
 */
export async function getTailorDashboard(
  tailorId: string,
  filters: DashboardDateFilters = {}
): Promise<TailorDashboardStats> {
  if (!isValidUuid(tailorId)) {
    throw new DashboardError(400, 'Invalid tailor user ID format.');
  }

  if (!pool) {
    throw new DashboardError(503, 'Database service is currently unavailable.');
  }

  // 1. Verify user existence
  const userRes = await pool.query<{ id: string; full_name: string; role: string }>(
    `SELECT id, full_name, role FROM users WHERE id = $1;`,
    [tailorId]
  );

  if (userRes.rows.length === 0) {
    throw new DashboardError(404, 'Tailor user account not found.');
  }

  const tailorUser = userRes.rows[0];

  // 2. Date filters on orders (param $1 is tailorId, params start from $2)
  const dateParsed = parseAndValidateDateFilters(filters, 'o.created_at', 2);
  const dateParams = dateParsed.params;
  const dateClause = dateParsed.clauses.length > 0
    ? `AND ${dateParsed.clauses.join(' AND ')}`
    : '';

  // 3. Query assigned orders summary
  // Distinct orders where order.assigned_tailor_id = $1 OR item.assigned_tailor_id = $1
  const ordersSummaryRes = await pool.query<{
    assigned_orders: string;
    pending: string;
    working: string;
    completed: string;
    cancelled: string;
    overdue: string;
  }>(
    `SELECT
       COUNT(*)::int AS assigned_orders,
       COUNT(*) FILTER (WHERE o.status = 'pending')::int AS pending,
       COUNT(*) FILTER (WHERE o.status = 'working')::int AS working,
       COUNT(*) FILTER (WHERE o.status = 'completed')::int AS completed,
       COUNT(*) FILTER (WHERE o.status IN ('cancelled', 'Cancelled'))::int AS cancelled,
       COUNT(*) FILTER (WHERE o.due_date < CURRENT_DATE AND o.status NOT IN ('completed', 'cancelled', 'Completed', 'Cancelled'))::int AS overdue
     FROM orders o
     WHERE (
       o.assigned_tailor_id = $1
       OR EXISTS (
         SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.assigned_tailor_id = $1
       )
     )
     ${dateClause};`,
    [tailorId, ...dateParams]
  );

  const ordersRow = ordersSummaryRes.rows[0] || {
    assigned_orders: '0',
    pending: '0',
    working: '0',
    completed: '0',
    cancelled: '0',
    overdue: '0',
  };

  // 4. Query assigned items summary
  // Item assigned to tailor if oi.assigned_tailor_id = $1 OR (oi.assigned_tailor_id IS NULL AND o.assigned_tailor_id = $1)
  const itemsSummaryRes = await pool.query<{
    assigned_items: string;
    pending_items: string;
    working_items: string;
    completed_items: string;
    cancelled_items: string;
    overdue_items: string;
  }>(
    `SELECT
       COUNT(*)::int AS assigned_items,
       COUNT(*) FILTER (WHERE oi.item_status = 'pending')::int AS pending_items,
       COUNT(*) FILTER (WHERE oi.item_status = 'working')::int AS working_items,
       COUNT(*) FILTER (WHERE oi.item_status = 'completed')::int AS completed_items,
       COUNT(*) FILTER (WHERE oi.item_status IN ('cancelled', 'Cancelled'))::int AS cancelled_items,
       COUNT(*) FILTER (WHERE o.due_date < CURRENT_DATE AND oi.item_status NOT IN ('completed', 'cancelled', 'Completed', 'Cancelled'))::int AS overdue_items
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE COALESCE(oi.assigned_tailor_id, o.assigned_tailor_id) = $1
     ${dateClause};`,
    [tailorId, ...dateParams]
  );

  const itemsRow = itemsSummaryRes.rows[0] || {
    assigned_items: '0',
    pending_items: '0',
    working_items: '0',
    completed_items: '0',
    cancelled_items: '0',
    overdue_items: '0',
  };

  // 5. Recent active assigned orders (top 5, sorted by priority and due date)
  const recentAssignedRes = await pool.query<{
    id: string;
    order_number: string;
    customer_name: string;
    status: any;
    priority: any;
    due_date: string | null;
    created_at: string;
    my_item_count: string;
  }>(
    `SELECT
       o.id,
       o.order_number,
       c.full_name AS customer_name,
       o.status,
       o.priority,
       o.due_date,
       o.created_at,
       COUNT(oi.id) FILTER (WHERE COALESCE(oi.assigned_tailor_id, o.assigned_tailor_id) = $1)::int AS my_item_count
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE (
       o.assigned_tailor_id = $1
       OR EXISTS (
         SELECT 1 FROM order_items oi2 WHERE oi2.order_id = o.id AND oi2.assigned_tailor_id = $1
       )
     )
     AND o.status NOT IN ('completed', 'cancelled', 'Completed', 'Cancelled')
     GROUP BY o.id, o.order_number, c.full_name, o.status, o.priority, o.due_date, o.created_at
     ORDER BY
       CASE o.priority
         WHEN 'urgent' THEN 1
         WHEN 'high' THEN 2
         WHEN 'normal' THEN 3
         WHEN 'low' THEN 4
         ELSE 5
       END,
       o.due_date ASC NULLS LAST,
       o.created_at DESC
     LIMIT 5;`,
    [tailorId]
  );

  return {
    tailor: {
      id: tailorUser.id,
      full_name: tailorUser.full_name,
    },
    workload: {
      assigned_orders: parseInt(ordersRow.assigned_orders, 10),
      assigned_items: parseInt(itemsRow.assigned_items, 10),
      pending_items: parseInt(itemsRow.pending_items, 10),
      working_items: parseInt(itemsRow.working_items, 10),
      completed_items: parseInt(itemsRow.completed_items, 10),
      cancelled_items: parseInt(itemsRow.cancelled_items, 10),
      overdue_items: parseInt(itemsRow.overdue_items, 10),
    },
    orders_status: {
      pending: parseInt(ordersRow.pending, 10),
      working: parseInt(ordersRow.working, 10),
      completed: parseInt(ordersRow.completed, 10),
      cancelled: parseInt(ordersRow.cancelled, 10),
      overdue: parseInt(ordersRow.overdue, 10),
    },
    recent_assigned_orders: recentAssignedRes.rows.map((row) => ({
      id: row.id,
      order_number: row.order_number,
      customer_name: row.customer_name,
      status: row.status,
      priority: row.priority,
      due_date: row.due_date,
      created_at: row.created_at,
      my_item_count: parseInt(row.my_item_count, 10),
    })),
  };
}

/**
 * Retrieve recent activity stream (orders, status changes, payments).
 * If requestingUser is 'tailor', activity is filtered to their assigned orders.
 */
export async function getRecentActivity(
  user: AuthUser,
  limit: number = 10
): Promise<RecentActivityResponse> {
  if (!pool) {
    throw new DashboardError(503, 'Database service is currently unavailable.');
  }

  const safeLimit = Math.max(1, Math.min(50, limit));
  const isTailor = user.role === 'tailor';

  // 1. Recent Orders
  let ordersQuery = `
    SELECT
      o.id,
      o.order_number,
      o.customer_id,
      c.full_name AS customer_name,
      c.phone AS customer_phone,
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
    JOIN customers c ON c.id = o.customer_id
  `;
  const orderQueryParams: unknown[] = [];

  if (isTailor) {
    ordersQuery += `
      WHERE (o.assigned_tailor_id = $1 OR EXISTS (
        SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.assigned_tailor_id = $1
      ))
    `;
    orderQueryParams.push(user.id);
  }

  ordersQuery += ` ORDER BY o.created_at DESC LIMIT $${orderQueryParams.length + 1};`;
  orderQueryParams.push(safeLimit);

  const ordersRes = await pool.query(ordersQuery, orderQueryParams);
  const recentOrders: RecentOrderSummary[] = ordersRes.rows.map((row) => ({
    id: row.id,
    order_number: row.order_number,
    customer_id: row.customer_id,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    status: row.status,
    priority: row.priority,
    due_date: row.due_date,
    total_amount: Number(row.total_amount),
    discount_amount: Number(row.discount_amount),
    net_payable: roundCurrency(Number(row.net_payable)),
    paid_amount: Number(row.paid_amount),
    payment_status: row.payment_status,
    created_at: row.created_at,
  }));

  // 2. Recent Status Changes from order_status_history
  let statusQuery = `
    SELECT
      osh.id,
      osh.order_id,
      o.order_number,
      osh.previous_status,
      osh.new_status,
      u.full_name AS changed_by_name,
      osh.comments,
      osh.created_at
    FROM order_status_history osh
    JOIN orders o ON o.id = osh.order_id
    LEFT JOIN users u ON u.id = osh.changed_by
  `;
  const statusQueryParams: unknown[] = [];

  if (isTailor) {
    statusQuery += `
      WHERE (o.assigned_tailor_id = $1 OR EXISTS (
        SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.assigned_tailor_id = $1
      ))
    `;
    statusQueryParams.push(user.id);
  }

  statusQuery += ` ORDER BY osh.created_at DESC LIMIT $${statusQueryParams.length + 1};`;
  statusQueryParams.push(safeLimit);

  const statusRes = await pool.query(statusQuery, statusQueryParams);
  const recentStatusChanges: RecentStatusChangeSummary[] = statusRes.rows.map((row) => ({
    id: row.id,
    order_id: row.order_id,
    order_number: row.order_number,
    previous_status: row.previous_status,
    new_status: row.new_status,
    changed_by_name: row.changed_by_name,
    comments: row.comments,
    created_at: row.created_at,
  }));

  // 3. Recent Payments
  let paymentsQuery = `
    SELECT
      p.id,
      p.order_id,
      o.order_number,
      c.full_name AS customer_name,
      p.amount,
      p.payment_type,
      p.payment_method,
      p.transaction_reference,
      p.created_at
    FROM payments p
    JOIN orders o ON o.id = p.order_id
    JOIN customers c ON c.id = o.customer_id
  `;
  const paymentQueryParams: unknown[] = [];

  if (isTailor) {
    paymentsQuery += `
      WHERE (o.assigned_tailor_id = $1 OR EXISTS (
        SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.assigned_tailor_id = $1
      ))
    `;
    paymentQueryParams.push(user.id);
  }

  paymentsQuery += ` ORDER BY p.created_at DESC LIMIT $${paymentQueryParams.length + 1};`;
  paymentQueryParams.push(safeLimit);

  const paymentsRes = await pool.query(paymentsQuery, paymentQueryParams);
  const recentPayments: RecentPaymentSummary[] = paymentsRes.rows.map((row) => ({
    id: row.id,
    order_id: row.order_id,
    order_number: row.order_number,
    customer_name: row.customer_name,
    amount: Number(row.amount),
    payment_type: row.payment_type,
    payment_method: row.payment_method,
    transaction_reference: row.transaction_reference,
    created_at: row.created_at,
  }));

  return {
    recent_orders: recentOrders,
    recent_status_changes: recentStatusChanges,
    recent_payments: recentPayments,
  };
}
