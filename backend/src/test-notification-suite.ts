import http from 'node:http';
import { app } from './app.js';
import { pool, closePool } from './db/pool.js';
import { generateToken, hashPassword } from './utils/security.js';
import { createNotification } from './services/notification.service.js';
import type { Notification, NotificationListResponse } from './types/notification.js';

interface ApiResponse<T = any> {
  status: 'success' | 'error';
  message?: string;
  data?: T;
}

async function runNotificationTestSuite() {
  console.log('\n======================================================');
  console.log('   TAILORFLOW PHASE 2 NOTIFICATIONS & ALERTS TESTS    ');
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
    // SETUP: Create Admin, Tailor 1, Tailor 2, and Linked Customer accounts
    // -----------------------------------------------------------------
    const pwdHash = await hashPassword('TestPass123!');

    // Admin user
    const adminEmail = `admin_notif_${timestamp}@test.com`;
    const adminRes = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Admin Notif Tester', $1, $2, 'admin')
       RETURNING id;`,
      [adminEmail, pwdHash]
    );
    const adminId = adminRes.rows[0].id;
    testUsersToClean.push(adminId);
    const adminToken = generateToken({ userId: adminId, email: adminEmail, role: 'admin' });

    // Tailor 1 user
    const tailor1Email = `tailor1_notif_${timestamp}@test.com`;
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
    const tailor2Email = `tailor2_notif_${timestamp}@test.com`;
    const tailor2Res = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Tailor Two Tester', $1, $2, 'tailor')
       RETURNING id;`,
      [tailor2Email, pwdHash]
    );
    const tailor2Id = tailor2Res.rows[0].id;
    testUsersToClean.push(tailor2Id);
    const tailor2Token = generateToken({ userId: tailor2Id, email: tailor2Email, role: 'tailor' });

    // Linked Customer user
    const customerEmail = `customer_notif_${timestamp}@test.com`;
    const customerUserRes = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Linked Customer Tester', $1, $2, 'customer')
       RETURNING id;`,
      [customerEmail, pwdHash]
    );
    const customerUserId = customerUserRes.rows[0].id;
    testUsersToClean.push(customerUserId);
    const customerToken = generateToken({ userId: customerUserId, email: customerEmail, role: 'customer' });

    // Linked Customer profile
    const linkedCustRes = await pool.query<{ id: string }>(
      `INSERT INTO customers (user_id, full_name, phone, email)
       VALUES ($1, 'Linked Customer Tester', $2, $3)
       RETURNING id;`,
      [customerUserId, `9850${String(timestamp).slice(-6)}`, customerEmail]
    );
    const linkedCustomerId = linkedCustRes.rows[0].id;
    testCustomersToClean.push(linkedCustomerId);

    // Walk-in Customer profile (no user_id)
    const walkinCustRes = await pool.query<{ id: string }>(
      `INSERT INTO customers (user_id, full_name, phone, email)
       VALUES (NULL, 'Walkin Customer Tester', $1, NULL)
       RETURNING id;`,
      [`9851${String(timestamp).slice(-6)}`]
    );
    const walkinCustomerId = walkinCustRes.rows[0].id;
    testCustomersToClean.push(walkinCustomerId);

    // -----------------------------------------------------------------
    // Scenario 1: Authentication & Role Handling
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 1: Authentication & Role Access ---');
    const unauthGet = await apiRequest('/api/notifications');
    assert(unauthGet.status === 401, 'Unauthenticated GET /api/notifications returns 401 Unauthorized');

    const unauthCount = await apiRequest('/api/notifications/unread-count');
    assert(unauthCount.status === 401, 'Unauthenticated GET /api/notifications/unread-count returns 401 Unauthorized');

    const unauthRead = await apiRequest('/api/notifications/00000000-0000-0000-0000-000000000000/read', {
      method: 'PATCH',
    });
    assert(unauthRead.status === 401, 'Unauthenticated PATCH /api/notifications/:id/read returns 401');

    const unauthReadAll = await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    assert(unauthReadAll.status === 401, 'Unauthenticated PATCH /api/notifications/read-all returns 401');

    const custAccess = await apiRequest('/api/notifications', { token: customerToken });
    assert(custAccess.status === 200, 'Customer role can access their notifications (200 OK)');

    const tailorAccess = await apiRequest('/api/notifications', { token: tailor1Token });
    assert(tailorAccess.status === 200, 'Tailor role can access their notifications (200 OK)');

    const adminAccess = await apiRequest('/api/notifications', { token: adminToken });
    assert(adminAccess.status === 200, 'Admin role can access their notifications (200 OK)');

    // -----------------------------------------------------------------
    // Scenario 2: Order Created Event & Walk-in Customer Isolation
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 2: Order Created Event & Walk-in Isolation ---');

    // Create order for linked customer via API
    const orderCreateRes = await apiRequest('/api/orders', {
      method: 'POST',
      token: adminToken,
      body: {
        customer_id: linkedCustomerId,
        assigned_tailor_id: tailor1Id,
        priority: 'urgent',
        due_date: '2026-11-20',
        items: [
          {
            garment_type: 'suit',
            item_name: 'Three-Piece Suit',
            quantity: 1,
            unit_price: 250.00,
            custom_measurements: { chest: 40, waist: 34, length: 30 },
          },
        ],
      },
    });
    assert(orderCreateRes.status === 201, 'Order created successfully for linked customer');
    const orderId = orderCreateRes.body.data.order.id;
    testOrdersToClean.push(orderId);

    // Verify linked customer received 'order_created' notification
    const custNotifs1 = await apiRequest<NotificationListResponse>('/api/notifications', { token: customerToken });
    assert(custNotifs1.status === 200, 'Fetched linked customer notifications');
    const custOrderNotif = custNotifs1.body.data?.notifications.find(
      (n) => n.related_order_id === orderId && n.notification_type === 'order_created'
    );
    assert(!!custOrderNotif, 'Customer received order_created notification');
    assert(custOrderNotif?.title === 'Order Confirmed', 'Notification title is "Order Confirmed"');

    // Verify Tailor 1 received 'tailor_assigned' notification
    const tailor1Notifs1 = await apiRequest<NotificationListResponse>('/api/notifications', { token: tailor1Token });
    const tailorAssignNotif = tailor1Notifs1.body.data?.notifications.find(
      (n) => n.related_order_id === orderId && n.notification_type === 'tailor_assigned'
    );
    assert(!!tailorAssignNotif, 'Tailor 1 received tailor_assigned notification');
    assert(tailorAssignNotif?.title === 'New Order Assignment', 'Tailor notification title is "New Order Assignment"');

    // Create order for walk-in customer (no user_id)
    const walkinOrderRes = await apiRequest('/api/orders', {
      method: 'POST',
      token: adminToken,
      body: {
        customer_id: walkinCustomerId,
        assigned_tailor_id: tailor1Id,
        items: [
          {
            garment_type: 'shirt',
            item_name: 'Cotton Shirt',
            quantity: 1,
            unit_price: 50.00,
            custom_measurements: { chest: 38, length: 28 },
          },
        ],
      },
    });
    assert(walkinOrderRes.status === 201, 'Order created successfully for walk-in customer');
    testOrdersToClean.push(walkinOrderRes.body.data.order.id);

    // Verify no customer notification was generated for walkin (null user_id handled gracefully)
    const allCustNotifs = await pool.query(
      `SELECT COUNT(*)::int AS count FROM notifications WHERE related_order_id = $1 AND user_id = $2;`,
      [walkinOrderRes.body.data.order.id, customerUserId]
    );
    assert(allCustNotifs.rows[0].count === 0, 'No notification dispatched for unlinked walk-in customer');

    // -----------------------------------------------------------------
    // Scenario 3: Garment Item Reassignment Event
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 3: Garment Item Reassignment Event ---');
    const itemId = orderCreateRes.body.data.order.items[0].id;

    // Reassign garment item to Tailor 2
    const reassignRes = await apiRequest(`/api/orders/${orderId}/items/${itemId}/tailor`, {
      method: 'PATCH',
      token: adminToken,
      body: { assigned_tailor_id: tailor2Id },
    });
    assert(reassignRes.status === 200, 'Garment item reassigned to Tailor 2');

    // Verify Tailor 2 received 'tailor_assigned' notification
    const tailor2Notifs = await apiRequest<NotificationListResponse>('/api/notifications', { token: tailor2Token });
    const tailor2ItemNotif = tailor2Notifs.body.data?.notifications.find(
      (n) => n.related_order_id === orderId && n.notification_type === 'tailor_assigned'
    );
    assert(!!tailor2ItemNotif, 'Tailor 2 received garment item assignment notification');
    assert(tailor2ItemNotif?.title === 'Garment Item Assignment', 'Title is "Garment Item Assignment"');

    // -----------------------------------------------------------------
    // Scenario 4: Order Status Changed Event Lifecycle
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 4: Order Status Changed Event Lifecycle ---');

    // Move to 'working'
    const status1Res = await apiRequest(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'working' },
    });
    assert(status1Res.status === 200, 'Order moved to "working"');

    // Move to 'completed'
    const status2Res = await apiRequest(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'completed' },
    });
    assert(status2Res.status === 200, 'Order moved to "completed"');

    // Check Customer notifications for lifecycle events
    const custNotifs2 = await apiRequest<NotificationListResponse>('/api/notifications', { token: customerToken });
    const notifTypes = custNotifs2.body.data?.notifications
      .filter((n) => n.related_order_id === orderId)
      .map((n) => n.notification_type);

    assert(Boolean(notifTypes?.includes('status_changed')), 'Customer received "status_changed" notification (Production Started)');
    assert(Boolean(notifTypes?.includes('order_completed')), 'Customer received "order_completed" notification');

    // Create another order and cancel it to verify 'order_cancelled' event
    const cancelOrderRes = await apiRequest('/api/orders', {
      method: 'POST',
      token: adminToken,
      body: {
        customer_id: linkedCustomerId,
        items: [{ garment_type: 'shirt', item_name: 'To Cancel', quantity: 1, unit_price: 40.00 }],
      },
    });
    assert(cancelOrderRes.status === 201, 'Order created to test cancellation');
    const cancelOrderId = cancelOrderRes.body.data.order.id;
    testOrdersToClean.push(cancelOrderId);

    await apiRequest(`/api/orders/${cancelOrderId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'cancelled' },
    });

    const custCancelNotifs = await apiRequest<NotificationListResponse>('/api/notifications', { token: customerToken });
    const cancelNotif = custCancelNotifs.body.data?.notifications.find(
      (n) => n.related_order_id === cancelOrderId && n.notification_type === 'order_cancelled'
    );
    assert(!!cancelNotif, 'Customer received "order_cancelled" notification');

    // -----------------------------------------------------------------
    // Scenario 5: Payment & Refund Events
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 5: Payment & Refund Events ---');

    // Create fresh order with balance
    const payOrderRes = await apiRequest('/api/orders', {
      method: 'POST',
      token: adminToken,
      body: {
        customer_id: linkedCustomerId,
        items: [{ garment_type: 'suit', item_name: 'Payment Test Suit', quantity: 1, unit_price: 200.00 }],
      },
    });
    assert(payOrderRes.status === 201, 'Order created to test payment and refund');
    const payOrderId = payOrderRes.body.data.order.id;
    testOrdersToClean.push(payOrderId);

    // Record advance payment
    const paymentRecordRes = await apiRequest(`/api/orders/${payOrderId}/payments`, {
      method: 'POST',
      token: adminToken,
      body: {
        amount: 80.00,
        payment_method: 'cash',
        payment_type: 'advance',
      },
    });
    assert(paymentRecordRes.status === 201, 'Payment recorded successfully');
    const paymentId = paymentRecordRes.body.data.payment.id;

    // Verify Customer received 'payment_recorded' notification with safe message
    const custPayNotifs = await apiRequest<NotificationListResponse>('/api/notifications', { token: customerToken });
    const payNotif = custPayNotifs.body.data?.notifications.find(
      (n) => n.related_order_id === payOrderId && n.notification_type === 'payment_recorded'
    );
    assert(!!payNotif, 'Customer received "payment_recorded" notification');
    assert(Boolean(payNotif?.message.includes('$80.00')), 'Notification message mentions payment amount safely');
    assert(Boolean(payNotif?.message.includes('$120.00')), 'Notification message mentions remaining balance safely');

    // Issue refund
    const refundRes = await apiRequest(`/api/orders/${payOrderId}/payments/${paymentId}/refund`, {
      method: 'POST',
      token: adminToken,
      body: { amount: 30.00 },
    });
    assert(refundRes.status === 201, 'Refund recorded successfully');

    // Verify Customer received 'refund_issued' notification
    const custRefundNotifs = await apiRequest<NotificationListResponse>('/api/notifications', { token: customerToken });
    const refundNotif = custRefundNotifs.body.data?.notifications.find(
      (n) => n.related_order_id === payOrderId && n.notification_type === 'refund_issued'
    );
    assert(!!refundNotif, 'Customer received "refund_issued" notification');
    assert(Boolean(refundNotif?.message.includes('$30.00')), 'Notification message mentions refund amount safely');

    // -----------------------------------------------------------------
    // Scenario 6: Pagination & Unread Count
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 6: Pagination & Unread Count ---');

    // Check unread count endpoint
    const unreadCountRes = await apiRequest<{ unread_count: number }>('/api/notifications/unread-count', {
      token: customerToken,
    });
    assert(unreadCountRes.status === 200, 'GET /api/notifications/unread-count returns 200 OK');
    const unreadCount = unreadCountRes.body.data?.unread_count || 0;
    assert(unreadCount >= 4, `Customer has at least 4 unread notifications (${unreadCount})`);

    // Check pagination
    const page1Res = await apiRequest<NotificationListResponse>('/api/notifications?page=1&limit=2', {
      token: customerToken,
    });
    assert(page1Res.status === 200, 'Paginated query returns 200 OK');
    assert(page1Res.body.data?.notifications.length === 2, 'Page limit respected (length === 2)');
    assert(page1Res.body.data?.pagination.page === 1, 'Pagination page === 1');
    assert(page1Res.body.data?.pagination.limit === 2, 'Pagination limit === 2');
    assert(page1Res.body.data?.pagination.totalPages! >= 3, 'Pagination totalPages >= 3');

    // Check unread_only filter
    const unreadOnlyRes = await apiRequest<NotificationListResponse>('/api/notifications?unread_only=true', {
      token: customerToken,
    });
    assert(unreadOnlyRes.status === 200, 'unread_only filter returns 200 OK');
    const allUnread = unreadOnlyRes.body.data?.notifications.every((n) => n.is_read === false);
    assert(allUnread === true, 'All returned notifications have is_read === false');

    // -----------------------------------------------------------------
    // Scenario 7: Read Actions & Cross-User Security
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 7: Read Actions & Cross-User Security ---');

    const notifToRead = custNotifs2.body.data?.notifications[0];
    assert(!!notifToRead, 'Found notification to mark as read');

    // Cross-user test: Tailor 1 attempts to mark Customer's notification as read
    const crossUserRes = await apiRequest(`/api/notifications/${notifToRead?.id}/read`, {
      method: 'PATCH',
      token: tailor1Token,
    });
    assert(
      crossUserRes.status === 404,
      'Cross-user notification mutation prevented (returns 404 Not Found)'
    );

    // Customer marks their own notification as read
    const markReadRes = await apiRequest<Notification>(`/api/notifications/${notifToRead?.id}/read`, {
      method: 'PATCH',
      token: customerToken,
    });
    assert(markReadRes.status === 200, 'PATCH /api/notifications/:id/read returns 200 OK');
    assert(markReadRes.body.data?.is_read === true, 'Notification is_read updated to true');
    assert(!!markReadRes.body.data?.read_at, 'read_at timestamp was set');

    // Verify unread count decreased by 1
    const unreadCountAfter = await apiRequest<{ unread_count: number }>('/api/notifications/unread-count', {
      token: customerToken,
    });
    assert(
      unreadCountAfter.body.data?.unread_count === unreadCount - 1,
      'Unread count decreased by exactly 1'
    );

    // Customer marks all notifications as read
    const markAllRes = await apiRequest<{ marked_count: number }>('/api/notifications/read-all', {
      method: 'PATCH',
      token: customerToken,
    });
    assert(markAllRes.status === 200, 'PATCH /api/notifications/read-all returns 200 OK');
    assert(markAllRes.body.data?.marked_count! >= 4, 'Multiple notifications marked as read');

    // Verify unread count is now 0
    const finalUnread = await apiRequest<{ unread_count: number }>('/api/notifications/unread-count', {
      token: customerToken,
    });
    assert(finalUnread.body.data?.unread_count === 0, 'Unread count is now 0 after read-all');

    // -----------------------------------------------------------------
    // Scenario 8: Transaction Rollback Behavior
    // -----------------------------------------------------------------
    console.log('\n--- Scenario 8: Transaction Rollback Verification ---');

    const client = await pool.connect();
    let rollbackNotifId: string | undefined;
    try {
      await client.query('BEGIN');
      const tempNotif = await createNotification(client, {
        userId: customerUserId,
        title: 'Temporary Rollback Alert',
        message: 'This should be rolled back completely.',
        notificationType: 'general_alert',
      });
      rollbackNotifId = tempNotif?.id;
      // Intentionally abort transaction
      await client.query('ROLLBACK');
    } catch (e) {
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }

    assert(!!rollbackNotifId, 'Notification was created inside transaction');
    const checkRolledBack = await pool.query(
      `SELECT COUNT(*)::int AS count FROM notifications WHERE id = $1;`,
      [rollbackNotifId]
    );
    assert(
      checkRolledBack.rows[0].count === 0,
      'Notification was automatically discarded when transaction rolled back (zero ghost records)'
    );

  } finally {
    // -----------------------------------------------------------------
    // CLEANUP: Clean isolated test records
    // -----------------------------------------------------------------
    console.log('\n--- Cleaning up test records ---');
    try {
      if (testOrdersToClean.length > 0) {
        await pool.query(`UPDATE orders SET status = 'cancelled' WHERE id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM notifications WHERE related_order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM payments WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_status_history WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_measurement_snapshots WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM order_items WHERE order_id = ANY($1::uuid[]);`, [testOrdersToClean]);
        await pool.query(`DELETE FROM orders WHERE id = ANY($1::uuid[]);`, [testOrdersToClean]);
      }
      if (testUsersToClean.length > 0) {
        await pool.query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[]);`, [testUsersToClean]);
      }
      if (testCustomersToClean.length > 0) {
        await pool.query(`DELETE FROM customers WHERE id = ANY($1::uuid[]);`, [testCustomersToClean]);
      }
      if (testUsersToClean.length > 0) {
        await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[]);`, [testUsersToClean]);
      }
      console.log('  Cleaned up all test notifications, orders, payments, customers, and users.');
    } catch (cleanupErr) {
      console.error('  Cleanup warning:', cleanupErr);
    }

    server.close();
    await closePool();
  }

  console.log('\n======================================================');
  console.log(`NOTIFICATION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runNotificationTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
