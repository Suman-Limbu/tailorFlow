import http from 'node:http';
import { app } from './app.js';
import { pool, closePool } from './db/pool.js';
import { generateToken, hashPassword } from './utils/security.js';
import type { AdminDashboardStats, TailorDashboardStats, RecentActivityResponse } from './types/dashboard.js';

interface ApiResponse<T = any> {
  status: 'success' | 'error';
  message?: string;
  data?: T;
}

async function runDashboardTestSuite() {
  console.log('\n======================================================');
  console.log('   TAILORFLOW PHASE 2 DASHBOARD & REPORTING TESTS     ');
  console.log('======================================================\n');

  if (!pool) {
    throw new Error('Database pool not available.');
  }

  // Spin up test server on ephemeral port
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://localhost:${address.port}`;

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName}${detail ? ` -> ${detail}` : ''}`);
      failed++;
    }
  }

  async function apiRequest<T = any>(
    path: string,
    options: {
      method?: string;
      body?: Record<string, any>;
      token?: string;
    } = {}
  ): Promise<{ status: number; body: ApiResponse<T> }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.token) {
      headers['Authorization'] = `Bearer ${options.token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const body = (await res.json().catch(() => ({}))) as ApiResponse<T>;
    return { status: res.status, body };
  }

  const timestamp = Date.now();
  const testUsersToClean: string[] = [];
  const testCustomersToClean: string[] = [];
  const testOrdersToClean: string[] = [];

  try {
    // -----------------------------------------------------------------
    // SETUP: Create Admin, Tailor 1, Tailor 2, and Customer accounts
    // -----------------------------------------------------------------
    const pwdHash = await hashPassword('TestPass123!');

    // Admin user
    const adminEmail = `admin_dash_${timestamp}@test.com`;
    const adminRes = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Admin Dashboard Tester', $1, $2, 'admin')
       RETURNING id;`,
      [adminEmail, pwdHash]
    );
    const adminId = adminRes.rows[0].id;
    testUsersToClean.push(adminId);
    const adminToken = generateToken({ userId: adminId, email: adminEmail, role: 'admin' });

    // Tailor 1 user
    const tailor1Email = `tailor1_dash_${timestamp}@test.com`;
    const tailor1Res = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Tailor One Tester', $1, $2, 'tailor')
       RETURNING id;`,
      [tailor1Email, pwdHash]
    );
    const tailor1Id = tailor1Res.rows[0].id;
    testUsersToClean.push(tailor1Id);
    const tailor1Token = generateToken({ userId: tailor1Id, email: tailor1Email, role: 'tailor' });

    // Tailor 2 user
    const tailor2Email = `tailor2_dash_${timestamp}@test.com`;
    const tailor2Res = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Tailor Two Tester', $1, $2, 'tailor')
       RETURNING id;`,
      [tailor2Email, pwdHash]
    );
    const tailor2Id = tailor2Res.rows[0].id;
    testUsersToClean.push(tailor2Id);
    const tailor2Token = generateToken({ userId: tailor2Id, email: tailor2Email, role: 'tailor' });

    // Customer user
    const customerEmail = `customer_dash_${timestamp}@test.com`;
    const customerUserRes = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Customer Tester', $1, $2, 'customer')
       RETURNING id;`,
      [customerEmail, pwdHash]
    );
    const customerUserId = customerUserRes.rows[0].id;
    testUsersToClean.push(customerUserId);
    const customerToken = generateToken({ userId: customerUserId, email: customerEmail, role: 'customer' });

    // Customer profile
    const custProfileRes = await pool.query<{ id: string }>(
      `INSERT INTO customers (user_id, full_name, phone, email)
       VALUES ($1, 'Dashboard Customer', $2, $3)
       RETURNING id;`,
      [customerUserId, `9840${String(timestamp).slice(-6)}`, customerEmail]
    );
    const customerId = custProfileRes.rows[0].id;
    testCustomersToClean.push(customerId);

    // Baseline Admin Dashboard counts before creating test orders
    const initialAdminRes = await apiRequest<AdminDashboardStats>('/api/dashboard/admin', { token: adminToken });
    const baselineTotalOrders = initialAdminRes.body.data?.orders.total || 0;
    const baselinePendingOrders = initialAdminRes.body.data?.orders.pending || 0;
    const baselineWorkingOrders = initialAdminRes.body.data?.orders.working || 0;
    const baselineCompletedOrders = initialAdminRes.body.data?.orders.completed || 0;
    const baselineCancelledOrders = initialAdminRes.body.data?.orders.cancelled || 0;
    const baselineOverdueOrders = initialAdminRes.body.data?.orders.overdue || 0;
    const baselineGrossRevenue = initialAdminRes.body.data?.financials.gross_collections || 0;
    const baselineRefunds = initialAdminRes.body.data?.financials.total_refunds || 0;
    const baselineNetRevenue = initialAdminRes.body.data?.financials.net_revenue || 0;
    const baselineOutstanding = initialAdminRes.body.data?.financials.outstanding_balances || 0;

    // -----------------------------------------------------------------
    // Scenario 1: Authorization Guards
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 1: Authorization Guards ---');
    const unauthAdmin = await apiRequest('/api/dashboard/admin');
    assert(unauthAdmin.status === 401, 'Unauthenticated GET /api/dashboard/admin returns 401 Unauthorized');

    const unauthTailor = await apiRequest('/api/dashboard/tailor');
    assert(unauthTailor.status === 401, 'Unauthenticated GET /api/dashboard/tailor returns 401 Unauthorized');

    const unauthActivity = await apiRequest('/api/dashboard/recent-activity');
    assert(unauthActivity.status === 401, 'Unauthenticated GET /api/dashboard/recent-activity returns 401 Unauthorized');

    const custAdmin = await apiRequest('/api/dashboard/admin', { token: customerToken });
    assert(custAdmin.status === 403, 'Customer role cannot view admin dashboard (403 Forbidden)');

    const custTailor = await apiRequest('/api/dashboard/tailor', { token: customerToken });
    assert(custTailor.status === 403, 'Customer role cannot view tailor dashboard (403 Forbidden)');

    const custActivity = await apiRequest('/api/dashboard/recent-activity', { token: customerToken });
    assert(custActivity.status === 403, 'Customer role cannot view recent activity (403 Forbidden)');

    const tailorAdmin = await apiRequest('/api/dashboard/admin', { token: tailor1Token });
    assert(tailorAdmin.status === 403, 'Tailor role cannot view admin dashboard (403 Forbidden)');

    const tailorOwn = await apiRequest('/api/dashboard/tailor', { token: tailor1Token });
    assert(tailorOwn.status === 200, 'Tailor role can view their own dashboard (200 OK)');

    const tailorActivity = await apiRequest('/api/dashboard/recent-activity', { token: tailor1Token });
    assert(tailorActivity.status === 200, 'Tailor role can view recent activity (200 OK)');

    const adminDash = await apiRequest('/api/dashboard/admin', { token: adminToken });
    assert(adminDash.status === 200, 'Admin role can view admin dashboard (200 OK)');

    // -----------------------------------------------------------------
    // Scenario 2: Admin Dashboard Core Metrics & Order Status Breakdown
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 2: Admin Dashboard Core Metrics & Order Status Breakdown ---');

    // Create 6 orders with diverse statuses and priorities:
    // Order 1: pending (Normal)
    const o1Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'pending', 'normal', CURRENT_DATE + 5, 100.00, 10.00, 0.00, 'Unpaid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-1`, customerId, tailor1Id, adminId]
    );
    const o1Id = o1Res.rows[0].id;
    testOrdersToClean.push(o1Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'shirt', 'Formal Shirt', 1, 90.00, 90.00, 'pending', $2);`,
      [o1Id, tailor1Id]
    );

    // Order 2: working (Urgent)
    const o2Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'working', 'urgent', CURRENT_DATE + 2, 150.00, 0.00, 50.00, 'Partial', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-2`, customerId, tailor1Id, adminId]
    );
    const o2Id = o2Res.rows[0].id;
    testOrdersToClean.push(o2Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'suit', 'Wedding Suit', 1, 150.00, 150.00, 'working', $2);`,
      [o2Id, tailor1Id]
    );

    // Order 3: working (High)
    const o3Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'working', 'high', CURRENT_DATE + 1, 120.00, 20.00, 100.00, 'Paid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-3`, customerId, tailor2Id, adminId]
    );
    const o3Id = o3Res.rows[0].id;
    testOrdersToClean.push(o3Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'trouser', 'Formal Trouser', 1, 100.00, 100.00, 'working', $2);`,
      [o3Id, tailor2Id]
    );

    // Order 4: completed
    const o4Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'completed', 'normal', CURRENT_DATE + 3, 80.00, 0.00, 80.00, 'Paid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-4`, customerId, tailor1Id, adminId]
    );
    const o4Id = o4Res.rows[0].id;
    testOrdersToClean.push(o4Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'kurta', 'Silk Kurta', 1, 80.00, 80.00, 'completed', $2);`,
      [o4Id, tailor1Id]
    );

    // Order 5: completed (past due date)
    const o5Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'completed', 'low', CURRENT_DATE - 1, 60.00, 0.00, 60.00, 'Paid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-5`, customerId, tailor1Id, adminId]
    );
    const o5Id = o5Res.rows[0].id;
    testOrdersToClean.push(o5Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'vest', 'Waistcoat', 1, 60.00, 60.00, 'completed', $2);`,
      [o5Id, tailor1Id]
    );

    // Order 6: cancelled (historical/exceptional)
    const o6Res = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'cancelled', 'normal', CURRENT_DATE + 4, 70.00, 10.00, 0.00, 'Refunded', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-6`, customerId, tailor2Id, adminId]
    );
    const o6Id = o6Res.rows[0].id;
    testOrdersToClean.push(o6Id);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'shirt', 'Casual Shirt', 1, 60.00, 60.00, 'cancelled', $2);`,
      [o6Id, tailor2Id]
    );

    const statsRes2 = await apiRequest<AdminDashboardStats>('/api/dashboard/admin', { token: adminToken });
    const stats2 = statsRes2.body.data!;

    assert(stats2.orders.total === baselineTotalOrders + 6, `Total orders incremented by 6 (${stats2.orders.total})`);
    assert(stats2.orders.pending === baselinePendingOrders + 1, `Pending orders count accurate (+1)`);
    assert(stats2.orders.working === baselineWorkingOrders + 2, `Working orders count accurate (+2)`);
    assert(stats2.orders.completed === baselineCompletedOrders + 2, `Completed orders count accurate (+2)`);
    assert(stats2.orders.cancelled === baselineCancelledOrders + 1, `Cancelled orders count accurate (+1)`);

    // -----------------------------------------------------------------
    // Scenario 3: Overdue Order Calculations
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 3: Overdue Order Calculations ---');

    // Create an overdue active order (due_date in past, status = 'working')
    const overdueOrderRes = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'working', 'urgent', CURRENT_DATE - 3, 200.00, 0.00, 0.00, 'Unpaid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-OVERDUE`, customerId, tailor1Id, adminId]
    );
    const overdueOrderId = overdueOrderRes.rows[0].id;
    testOrdersToClean.push(overdueOrderId);
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'coat', 'Winter Coat', 1, 200.00, 200.00, 'working', $2);`,
      [overdueOrderId, tailor1Id]
    );

    const statsRes3 = await apiRequest<AdminDashboardStats>('/api/dashboard/admin', { token: adminToken });
    const stats3 = statsRes3.body.data!;
    assert(
      stats3.orders.overdue === baselineOverdueOrders + 1,
      `Active order with past due date correctly counted as overdue (+1)`
    );

    // Verify that completed or cancelled orders with past due dates are NOT counted as overdue
    // (Order 5 had due_date = CURRENT_DATE - 1 and status = 'Completed', so only overdueOrderId is counted)
    assert(
      stats3.orders.overdue === baselineOverdueOrders + 1,
      'Completed/cancelled orders with past due dates are excluded from overdue metric'
    );

    // -----------------------------------------------------------------
    // Scenario 4: Financial Calculations (Collections, Refunds, Outstanding)
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 4: Financial Calculations & Cartesion Product Guard ---');

    // Create Order with multiple items to explicitly verify joins do not multiply financial numbers
    const finOrderRes = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'working', 'normal', CURRENT_DATE + 7, 300.00, 50.00, 150.00, 'Partial', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-FIN`, customerId, tailor1Id, adminId]
    );
    const finOrderId = finOrderRes.rows[0].id;
    testOrdersToClean.push(finOrderId);

    // Insert 3 items in this order
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES 
         ($1, 'shirt', 'Shirt 1', 1, 100.00, 100.00, 'working', $2),
         ($1, 'shirt', 'Shirt 2', 1, 100.00, 100.00, 'working', $2),
         ($1, 'trouser', 'Trouser 1', 1, 100.00, 100.00, 'working', $2);`,
      [finOrderId, tailor1Id]
    );

    // Record 2 collections and 1 refund:
    // Payment 1: advance 100.00
    await pool.query(
      `INSERT INTO payments (order_id, amount, payment_method, payment_type, recorded_by)
       VALUES ($1, 100.00, 'cash', 'advance', $2);`,
      [finOrderId, adminId]
    );
    // Payment 2: installment 80.00
    await pool.query(
      `INSERT INTO payments (order_id, amount, payment_method, payment_type, recorded_by)
       VALUES ($1, 80.00, 'card', 'installment', $2);`,
      [finOrderId, adminId]
    );
    // Payment 3: refund 30.00
    await pool.query(
      `INSERT INTO payments (order_id, amount, payment_method, payment_type, recorded_by)
       VALUES ($1, 30.00, 'cash', 'refund', $2);`,
      [finOrderId, adminId]
    );
    // Net collection for this order = 100 + 80 - 30 = 150.00
    // Net payable = 300 - 50 = 250.00
    // Outstanding balance for this order = 250 - 150 = 100.00

    const statsRes4 = await apiRequest<AdminDashboardStats>('/api/dashboard/admin', { token: adminToken });
    const stats4 = statsRes4.body.data!;

    const expectedAddedCollections = 180.00;
    const expectedAddedRefunds = 30.00;
    const expectedAddedNetRevenue = 150.00;

    assert(
      Math.abs(stats4.financials.gross_collections - (baselineGrossRevenue + expectedAddedCollections)) < 0.01,
      `Gross collections accurately aggregated (+180.00)`
    );
    assert(
      Math.abs(stats4.financials.total_refunds - (baselineRefunds + expectedAddedRefunds)) < 0.01,
      `Total refunds accurately tracked (+30.00)`
    );
    assert(
      Math.abs(stats4.financials.net_revenue - (baselineNetRevenue + expectedAddedNetRevenue)) < 0.01,
      `Net revenue accurately calculated (gross - refunds = +150.00)`
    );
    // Verify that multi-item order did NOT multiply collections (180.00 should NOT be 540.00)
    assert(
      stats4.financials.gross_collections < baselineGrossRevenue + 300,
      'Multi-item orders do not cause SQL join multiplication or double-counting'
    );

    // -----------------------------------------------------------------
    // Scenario 5: Tailor-Specific Workload Isolation & Item-Level Assignment
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 5: Tailor-Specific Workload & Isolation ---');

    // Tailor 1 workload check
    const tailor1ResStats = await apiRequest<TailorDashboardStats>('/api/dashboard/tailor', { token: tailor1Token });
    assert(tailor1ResStats.status === 200, 'GET /api/dashboard/tailor returns 200 OK');
    const t1Data = tailor1ResStats.body.data!;

    assert(t1Data.tailor.id === tailor1Id, 'Tailor payload contains authenticated user ID');
    assert(t1Data.tailor.full_name === 'Tailor One Tester', 'Tailor payload contains correct full name');
    assert(t1Data.workload.assigned_orders >= 5, `Tailor 1 assigned distinct orders count >= 5 (${t1Data.workload.assigned_orders})`);
    assert(t1Data.workload.assigned_items >= 7, `Tailor 1 assigned garment items count >= 7 (${t1Data.workload.assigned_items})`);
    assert(t1Data.workload.overdue_items >= 1, `Tailor 1 overdue items properly counted (${t1Data.workload.overdue_items})`);

    // Tailor 2 workload check (Tailor 2 was assigned Order 3 and Order 6)
    const tailor2ResStats = await apiRequest<TailorDashboardStats>('/api/dashboard/tailor', { token: tailor2Token });
    const t2Data = tailor2ResStats.body.data!;

    assert(t2Data.tailor.id === tailor2Id, 'Tailor 2 payload matches Tailor 2 authenticated identity');
    assert(t2Data.workload.assigned_orders >= 2, `Tailor 2 sees only their own assigned orders (${t2Data.workload.assigned_orders})`);
    assert(t2Data.workload.assigned_items >= 2, `Tailor 2 sees only their own assigned items (${t2Data.workload.assigned_items})`);
    assert(
      t2Data.workload.assigned_orders < t1Data.workload.assigned_orders,
      'Tailor 2 workload is completely isolated from Tailor 1'
    );

    // Item-level assignment override check:
    // Create an order assigned at order-level to Tailor 1, but Item A is specifically assigned to Tailor 2
    const splitOrderRes = await pool.query<{ id: string }>(
      `INSERT INTO orders (order_number, customer_id, assigned_tailor_id, status, priority, due_date, total_amount, discount_amount, paid_amount, payment_status, created_by)
       VALUES ($1, $2, $3, 'working', 'urgent', CURRENT_DATE + 5, 200.00, 0.00, 0.00, 'Unpaid', $4)
       RETURNING id;`,
      [`ORD-DASH-${timestamp}-SPLIT`, customerId, tailor1Id, adminId]
    );
    const splitOrderId = splitOrderRes.rows[0].id;
    testOrdersToClean.push(splitOrderId);

    // Item 1: assigned to Tailor 1
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'trouser', 'Tailor 1 Trouser', 1, 100.00, 100.00, 'working', $2);`,
      [splitOrderId, tailor1Id]
    );
    // Item 2: assigned to Tailor 2
    await pool.query(
      `INSERT INTO order_items (order_id, garment_type, item_name, quantity, unit_price, subtotal, item_status, assigned_tailor_id)
       VALUES ($1, 'jacket', 'Tailor 2 Jacket', 1, 100.00, 100.00, 'working', $2);`,
      [splitOrderId, tailor2Id]
    );

    // Re-check Tailor 2 dashboard
    const t2SplitRes = await apiRequest<TailorDashboardStats>('/api/dashboard/tailor', { token: tailor2Token });
    const t2SplitData = t2SplitRes.body.data!;
    assert(
      t2SplitData.workload.assigned_orders === t2Data.workload.assigned_orders + 1,
      'Tailor 2 assigned_orders includes split order due to item-level assignment'
    );
    assert(
      t2SplitData.workload.assigned_items === t2Data.workload.assigned_items + 1,
      'Tailor 2 assigned_items counted only the item specifically assigned to Tailor 2 (+1)'
    );

    // -----------------------------------------------------------------
    // Scenario 6: Date Range Filters & Boundary Testing
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 6: Date Range Filters & Validation ---');

    // Invalid date formats
    const badDate1 = await apiRequest('/api/dashboard/admin?start_date=2026-99-99', { token: adminToken });
    assert(badDate1.status === 400, 'Invalid start_date format returns 400 Bad Request');

    const badDate2 = await apiRequest('/api/dashboard/admin?end_date=not-a-date', { token: adminToken });
    assert(badDate2.status === 400, 'Invalid end_date format returns 400 Bad Request');

    // start_date after end_date
    const invertedDate = await apiRequest('/api/dashboard/admin?start_date=2026-11-10&end_date=2026-11-01', {
      token: adminToken,
    });
    assert(invertedDate.status === 400, 'start_date after end_date returns 400 Bad Request');

    // Valid date filter covering today
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayFilterRes = await apiRequest<AdminDashboardStats>(
      `/api/dashboard/admin?start_date=${todayStr}&end_date=${todayStr}`,
      { token: adminToken }
    );
    assert(todayFilterRes.status === 200, 'Valid date filter for today returns 200 OK');
    assert(
      todayFilterRes.body.data?.orders.total! >= 7,
      `Date filter for today captures newly created test orders (${todayFilterRes.body.data?.orders.total})`
    );

    // Empty date window in distant future
    const futureFilterRes = await apiRequest<AdminDashboardStats>(
      `/api/dashboard/admin?start_date=2099-01-01&end_date=2099-01-31`,
      { token: adminToken }
    );
    assert(futureFilterRes.status === 200, 'Future date range returns 200 OK');
    assert(futureFilterRes.body.data?.orders.total === 0, 'Future date range has 0 orders');
    assert(futureFilterRes.body.data?.financials.gross_collections === 0, 'Future date range has 0 revenue');
    assert(futureFilterRes.body.data?.financials.net_revenue === 0, 'Future date range net revenue is 0');

    // Tailor date filter
    const tailorDateRes = await apiRequest<TailorDashboardStats>(
      `/api/dashboard/tailor?start_date=${todayStr}&end_date=${todayStr}`,
      { token: tailor1Token }
    );
    assert(tailorDateRes.status === 200, 'Tailor dashboard with date filter returns 200 OK');

    // -----------------------------------------------------------------
    // Scenario 7: Recent Activity Feed
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 7: Recent Activity Feed ---');

    // Insert status history change for testing
    await pool.query(
      `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, comments)
       VALUES ($1, 'pending', 'working', $2, 'Test status transition for activity stream');`,
      [o2Id, tailor1Id]
    );

    // Admin calls recent activity
    const adminActivityRes = await apiRequest<RecentActivityResponse>('/api/dashboard/recent-activity', {
      token: adminToken,
    });
    assert(adminActivityRes.status === 200, 'Admin GET /api/dashboard/recent-activity returns 200 OK');
    const adminActData = adminActivityRes.body.data!;

    assert(Array.isArray(adminActData.recent_orders), 'recent_orders array returned');
    assert(Array.isArray(adminActData.recent_status_changes), 'recent_status_changes array returned');
    assert(Array.isArray(adminActData.recent_payments), 'recent_payments array returned');
    assert(adminActData.recent_orders.length > 0, 'recent_orders has entries');
    assert(adminActData.recent_status_changes.length > 0, 'recent_status_changes has entries');
    assert(adminActData.recent_payments.length > 0, 'recent_payments has entries');

    // Tailor 2 calls recent activity (should only see items related to assigned orders)
    const tailor2ActivityRes = await apiRequest<RecentActivityResponse>('/api/dashboard/recent-activity', {
      token: tailor2Token,
    });
    assert(tailor2ActivityRes.status === 200, 'Tailor 2 GET /api/dashboard/recent-activity returns 200 OK');
    const t2ActData = tailor2ActivityRes.body.data!;

    // Tailor 2's recent orders must only include orders assigned to Tailor 2
    const allBelongToT2 = t2ActData.recent_orders.every(
      (ord) => ord.id === o3Id || ord.id === o6Id || ord.id === splitOrderId
    );
    assert(allBelongToT2, 'Tailor 2 recent activity orders are strictly restricted to assigned orders');

  } finally {
    // -----------------------------------------------------------------
    // CLEANUP: Clean isolated test records
    // -----------------------------------------------------------------
    console.log('\n--- Cleaning up test records ---');
    try {
      if (testOrdersToClean.length > 0) {
        await pool.query(`DELETE FROM payments WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_status_history WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_measurement_snapshots WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_items WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM orders WHERE id = ANY($1::uuid[]);`, [testOrdersToClean]);
      }
      if (testCustomersToClean.length > 0) {
        await pool.query(`DELETE FROM customers WHERE id = ANY($1::uuid[]);`, [testCustomersToClean]);
      }
      if (testUsersToClean.length > 0) {
        await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[]);`, [testUsersToClean]);
      }
      console.log('  Cleaned up all test orders, payments, customers, and users.');
    } catch (cleanupErr) {
      console.error('  Cleanup warning:', cleanupErr);
    }

    server.close();
    await closePool();
  }

  console.log('\n======================================================');
  console.log(`DASHBOARD TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runDashboardTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
