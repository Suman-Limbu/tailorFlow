-- TailorFlow Native SQL Migration: 004_status_workflow_simplification.sql
-- Description: Simplifies active order status workflow to three states:
--              1. pending (Order created, waiting to start)
--              2. working (In production/tailoring)
--              3. completed (Finished and ready for pickup)
--              Preserves 'cancelled' for exceptional cancellation and retains
--              legacy values in check constraints to protect historical audit trails.

-- 1. Orders table: Update status check constraint and default
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_orders_status;

ALTER TABLE orders ADD CONSTRAINT chk_orders_status CHECK (
    status IN (
        'pending', 'working', 'completed', 'cancelled',
        'Pending', 'Working', 'Completed', 'Cancelled',
        'on work', 'Finishing', 'Ready for Pickup'
    )
);

ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'pending';

-- 2. Order items table: Update item_status check constraint and default
ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_item_status_check;
ALTER TABLE order_items DROP CONSTRAINT IF EXISTS chk_order_items_status;

ALTER TABLE order_items ADD CONSTRAINT chk_order_items_status CHECK (
    item_status IN (
        'pending', 'working', 'completed', 'cancelled',
        'Pending', 'Working', 'Completed', 'Cancelled',
        'on work', 'Finishing', 'Ready for Pickup'
    )
);

ALTER TABLE order_items ALTER COLUMN item_status SET DEFAULT 'pending';

-- 3. Order status history: Update new_status check constraint
ALTER TABLE order_status_history DROP CONSTRAINT IF EXISTS order_status_history_new_status_check;
ALTER TABLE order_status_history DROP CONSTRAINT IF EXISTS chk_order_status_history_new_status;

ALTER TABLE order_status_history ADD CONSTRAINT chk_order_status_history_new_status CHECK (
    new_status IN (
        'pending', 'working', 'completed', 'cancelled',
        'Pending', 'Working', 'Completed', 'Cancelled',
        'on work', 'Finishing', 'Ready for Pickup'
    )
);

-- 4. Safe migration of existing orders
UPDATE orders SET status = 'pending' WHERE status = 'Pending';
UPDATE orders SET status = 'working' WHERE status IN ('on work', 'Finishing', 'Working');
UPDATE orders SET status = 'completed' WHERE status IN ('Ready for Pickup', 'Completed');
UPDATE orders SET status = 'cancelled' WHERE status = 'Cancelled';

-- 5. Safe migration of existing order items
UPDATE order_items SET item_status = 'pending' WHERE item_status = 'Pending';
UPDATE order_items SET item_status = 'working' WHERE item_status IN ('on work', 'Finishing', 'Working');
UPDATE order_items SET item_status = 'completed' WHERE item_status IN ('Ready for Pickup', 'Completed');
UPDATE order_items SET item_status = 'cancelled' WHERE item_status IN ('Cancelled');
