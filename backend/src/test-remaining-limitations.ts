import http from 'node:http';
import { app } from './app.js';
import { pool, closePool } from './db/pool.js';
import { generateToken, hashPassword } from './utils/security.js';

interface ApiResponse<T = any> {
  status: 'success' | 'error';
  message?: string;
  data?: T;
}

async function runTestSuite() {
  console.log('\n======================================================');
  console.log('   TAILORFLOW REMAINING LIMITATIONS TEST SUITE        ');
  console.log('======================================================\n');

  if (!pool) {
    throw new Error('Database pool not available.');
  }

  // Spin up test server on an ephemeral port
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

    const body = (await res.json()) as ApiResponse<T>;
    return { status: res.status, body };
  }

  try {
    const timestamp = Date.now();
    const defaultPassword = 'TestPassword123!';
    const passwordHash = await hashPassword(defaultPassword);

    // 1. Setup Test Users
    // Admin
    const adminEmail = `admin_test_${timestamp}@tailorflow.com`;
    const adminRes = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       RETURNING id;`,
      ['Test Admin', adminEmail, `98${timestamp.toString().slice(-8)}`, passwordHash]
    );
    const adminId = adminRes.rows[0].id;
    const adminToken = generateToken({
      userId: adminId,
      email: adminEmail,
      role: 'admin',
      customerId: null,
    });

    // Tailor 1 (will be assigned)
    const tailor1Email = `tailor1_${timestamp}@tailorflow.com`;
    const tailor1Res = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'tailor')
       RETURNING id;`,
      ['Tailor Ram', tailor1Email, `97${timestamp.toString().slice(-8)}`, passwordHash]
    );
    const tailor1Id = tailor1Res.rows[0].id;
    const tailor1Token = generateToken({
      userId: tailor1Id,
      email: tailor1Email,
      role: 'tailor',
      customerId: null,
    });

    // Tailor 2 (unassigned)
    const tailor2Email = `tailor2_${timestamp}@tailorflow.com`;
    const tailor2Res = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'tailor')
       RETURNING id;`,
      ['Tailor Hari', tailor2Email, `96${timestamp.toString().slice(-8)}`, passwordHash]
    );
    const tailor2Id = tailor2Res.rows[0].id;
    const tailor2Token = generateToken({
      userId: tailor2Id,
      email: tailor2Email,
      role: 'tailor',
      customerId: null,
    });

    // Customer 1
    const cust1Email = `cust1_${timestamp}@tailorflow.com`;
    const cust1Phone = `95${timestamp.toString().slice(-8)}`;
    const cust1UserRes = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id;`,
      ['Customer Sita', cust1Email, cust1Phone, passwordHash]
    );
    const cust1UserId = cust1UserRes.rows[0].id;
    const cust1ProfileRes = await pool.query(
      `INSERT INTO customers (user_id, full_name, phone, email)
       VALUES ($1, $2, $3, $4)
       RETURNING id;`,
      [cust1UserId, 'Customer Sita', cust1Phone, cust1Email]
    );
    const cust1ProfileId = cust1ProfileRes.rows[0].id;
    const cust1Token = generateToken({
      userId: cust1UserId,
      email: cust1Email,
      role: 'customer',
      customerId: cust1ProfileId,
    });

    // Customer 2
    const cust2Email = `cust2_${timestamp}@tailorflow.com`;
    const cust2Phone = `94${timestamp.toString().slice(-8)}`;
    const cust2UserRes = await pool.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id;`,
      ['Customer Gita', cust2Email, cust2Phone, passwordHash]
    );
    const cust2UserId = cust2UserRes.rows[0].id;
    const cust2ProfileRes = await pool.query(
      `INSERT INTO customers (user_id, full_name, phone, email)
       VALUES ($1, $2, $3, $4)
       RETURNING id;`,
      [cust2UserId, 'Customer Gita', cust2Phone, cust2Email]
    );
    const cust2ProfileId = cust2ProfileRes.rows[0].id;
    const cust2Token = generateToken({
      userId: cust2UserId,
      email: cust2Email,
      role: 'customer',
      customerId: cust2ProfileId,
    });

    console.log('\n--- 1. Testing Staff Listing (GET /api/staff) ---');

    // 1.1 Admin can list staff
    const adminStaffRes = await apiRequest('/api/staff', { token: adminToken });
    assert(
      adminStaffRes.status === 200 && adminStaffRes.body.status === 'success',
      'GET /api/staff: Admin can list staff members',
      `Expected 200, got ${adminStaffRes.status}`
    );
    assert(
      Array.isArray(adminStaffRes.body.data?.staff) && adminStaffRes.body.data.staff.length >= 3,
      'GET /api/staff: Returns staff array with pagination',
      `Found ${adminStaffRes.body.data?.staff?.length} staff`
    );

    // 1.2 Passwords are not exposed
    const sampleStaff = adminStaffRes.body.data?.staff?.[0];
    assert(
      sampleStaff && !('password_hash' in sampleStaff) && !('password' in sampleStaff),
      'GET /api/staff: Never returns password hashes or sensitive auth credentials'
    );

    // 1.3 Tailor is denied
    const tailorStaffRes = await apiRequest('/api/staff', { token: tailor1Token });
    assert(
      tailorStaffRes.status === 403,
      'GET /api/staff: Tailor is denied (403 Forbidden)',
      `Expected 403, got ${tailorStaffRes.status}`
    );

    // 1.4 Customer is denied
    const customerStaffRes = await apiRequest('/api/staff', { token: cust1Token });
    assert(
      customerStaffRes.status === 403,
      'GET /api/staff: Customer is denied (403 Forbidden)',
      `Expected 403, got ${customerStaffRes.status}`
    );

    // 1.5 Unauthenticated is denied
    const unauthStaffRes = await apiRequest('/api/staff');
    assert(
      unauthStaffRes.status === 401,
      'GET /api/staff: Unauthenticated is denied (401 Unauthorized)',
      `Expected 401, got ${unauthStaffRes.status}`
    );

    // 1.6 Search & Role filtering
    const searchRes = await apiRequest(`/api/staff?search=Hari&role=tailor`, { token: adminToken });
    assert(
      searchRes.status === 200 &&
        searchRes.body.data?.staff?.some((s: any) => s.full_name === 'Tailor Hari'),
      'GET /api/staff: Search by name and role filter works properly'
    );

    console.log('\n--- 2. Testing Order Creation & Tailor Assignment ---');

    // Create an order for Customer 1
    const createOrderRes = await apiRequest('/api/orders', {
      method: 'POST',
      token: adminToken,
      body: {
        customer_id: cust1ProfileId,
        priority: 'high',
        due_date: '2026-12-15',
        notes: 'Customer Sita special order - internal note: VIP fitting',
        items: [
          {
            garment_type: 'suit',
            item_name: 'Two-Piece Formal Suit',
            quantity: 1,
            unit_price: 15000,
            fabric_details: 'Italian Wool Navy Blue',
            special_instructions: 'Double vent jacket, slim cut trousers',
            custom_measurements: { chest: 40, waist: 34, shoulder: 18 },
          },
        ],
      },
    });

    assert(
      createOrderRes.status === 201 && createOrderRes.body.data?.order?.id,
      'POST /api/orders: Admin creates test order for Customer 1'
    );

    const orderId = createOrderRes.body.data.order.id;
    const itemId = createOrderRes.body.data.order.items[0].id;

    // 2.1 Assign Tailor 1 to garment item
    const assignRes = await apiRequest(`/api/orders/${orderId}/items/${itemId}/tailor`, {
      method: 'PATCH',
      token: adminToken,
      body: { assigned_tailor_id: tailor1Id },
    });

    assert(
      assignRes.status === 200 &&
        assignRes.body.data?.item?.assigned_tailor_id === tailor1Id,
      'PATCH /api/orders/:id/items/:itemId/tailor: Successfully assigned Tailor 1 to garment item'
    );

    // 2.2 Check that a notification was created for Tailor 1
    const notifRes = await pool.query(
      `SELECT title, notification_type, related_order_id FROM notifications WHERE user_id = $1 AND related_order_id = $2;`,
      [tailor1Id, orderId]
    );
    assert(
      notifRes.rows.length > 0 && notifRes.rows[0].notification_type === 'tailor_assigned',
      'Notification Service: "tailor_assigned" notification successfully dispatched to Tailor 1'
    );

    console.log('\n--- 3. Testing Tailor Authorization & Scoping ---');

    // 3.1 Assigned Tailor 1 can view order details
    const tailor1OrderRes = await apiRequest(`/api/orders/${orderId}`, { token: tailor1Token });
    assert(
      tailor1OrderRes.status === 200 && tailor1OrderRes.body.data?.order?.id === orderId,
      'GET /api/orders/:id: Assigned Tailor 1 CAN access order details'
    );
    assert(
      tailor1OrderRes.body.data?.order?.customer?.user_id === cust1UserId,
      'GET /api/orders/:id: Online customer order includes customer.user_id'
    );
    assert(
      tailor1OrderRes.body.data?.order?.items?.[0]?.snapshot?.snapshot_data?.chest === 40,
      'GET /api/orders/:id: Tailor 1 receives garment details and immutable measurement snapshot'
    );

    // 3.2 Unassigned Tailor 2 is denied (403 Forbidden)
    const tailor2OrderRes = await apiRequest(`/api/orders/${orderId}`, { token: tailor2Token });
    assert(
      tailor2OrderRes.status === 403,
      'GET /api/orders/:id: Unassigned Tailor 2 is strictly DENIED (403 Forbidden)'
    );

    console.log('\n--- 4. Testing Customer Portal Orders (GET /api/customer/orders) ---');

    // 4.1 Customer 1 can list their own orders
    const cust1OrdersRes = await apiRequest('/api/customer/orders', { token: cust1Token });
    assert(
      cust1OrdersRes.status === 200 && cust1OrdersRes.body.status === 'success',
      'GET /api/customer/orders: Customer 1 successfully lists own orders'
    );
    assert(
      Array.isArray(cust1OrdersRes.body.data?.orders) &&
        cust1OrdersRes.body.data.orders.some((o: any) => o.id === orderId),
      'GET /api/customer/orders: Customer 1 sees their created order in their list'
    );

    // 4.2 Customer 1 can view individual order details
    const cust1OrderDetailRes = await apiRequest(`/api/customer/orders/${orderId}`, {
      token: cust1Token,
    });
    assert(
      cust1OrderDetailRes.status === 200 &&
        cust1OrderDetailRes.body.data?.order?.id === orderId,
      'GET /api/customer/orders/:id: Customer 1 can view own order details'
    );
    assert(
      cust1OrderDetailRes.body.data?.order?.items?.[0]?.item_name === 'Two-Piece Formal Suit',
      'GET /api/customer/orders/:id: Garment items and specifications are returned'
    );
    assert(
      !('notes' in (cust1OrderDetailRes.body.data?.order || {})),
      'GET /api/customer/orders/:id: Sensitive internal staff notes are omitted from customer response'
    );

    // 4.3 Customer 2 CANNOT access Customer 1's order (Ownership check)
    const cust2AccessRes = await apiRequest(`/api/customer/orders/${orderId}`, {
      token: cust2Token,
    });
    assert(
      cust2AccessRes.status === 404,
      'GET /api/customer/orders/:id: Customer 2 CANNOT access Customer 1 order (404 Not Found)'
    );

    // 4.4 Customer 2's order list does not contain Customer 1's order
    const cust2OrdersRes = await apiRequest('/api/customer/orders', { token: cust2Token });
    assert(
      cust2OrdersRes.status === 200 &&
        !cust2OrdersRes.body.data?.orders?.some((o: any) => o.id === orderId),
      'GET /api/customer/orders: Customer 2 order list is isolated and does not leak Customer 1 orders'
    );

    // 4.5 Admin / Tailor cannot call customer endpoints (role boundary)
    const adminCustEndpointRes = await apiRequest('/api/customer/orders', { token: adminToken });
    assert(
      adminCustEndpointRes.status === 403,
      'GET /api/customer/orders: Admin denied (403 Forbidden) enforcing role boundary'
    );

    console.log('\n======================================================');
    console.log(`   TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log('======================================================\n');

    server.close();
    await closePool();

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Unhandled test suite error:', err);
    server.close();
    await closePool();
    process.exit(1);
  }
}

runTestSuite();
