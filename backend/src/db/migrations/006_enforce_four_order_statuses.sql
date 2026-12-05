
-- Migration: 006_enforce_four_order_statuses.sql
-- Description: Enforce exactly four supported order statuses.

BEGIN;

-- Normalize order status history.
UPDATE public.order_status_history
SET new_status = CASE
    WHEN LOWER(new_status) = 'pending' THEN 'pending'
    WHEN LOWER(new_status) IN ('on work', 'finishing') THEN 'working'
    WHEN LOWER(new_status) IN ('ready for pickup', 'completed') THEN 'completed'
    WHEN LOWER(new_status) = 'cancelled' THEN 'cancelled'
END
WHERE LOWER(new_status) IN (
    'pending',
    'on work',
    'finishing',
    'ready for pickup',
    'completed',
    'cancelled'
);

-- Normalize previous status while preserving NULL values.
UPDATE public.order_status_history
SET previous_status = CASE
    WHEN LOWER(previous_status) = 'pending' THEN 'pending'
    WHEN LOWER(previous_status) IN ('on work', 'finishing') THEN 'working'
    WHEN LOWER(previous_status) IN ('ready for pickup', 'completed') THEN 'completed'
    WHEN LOWER(previous_status) = 'cancelled' THEN 'cancelled'
END
WHERE previous_status IS NOT NULL
  AND LOWER(previous_status) IN (
      'pending',
      'on work',
      'finishing',
      'ready for pickup',
      'completed',
      'cancelled'
  );

-- Replace orders status constraint.
ALTER TABLE public.orders
    DROP CONSTRAINT IF EXISTS orders_status_check,
    DROP CONSTRAINT IF EXISTS chk_orders_status;

ALTER TABLE public.orders
    ADD CONSTRAINT chk_orders_status
    CHECK (status IN ('pending', 'working', 'completed', 'cancelled'));

-- Replace order items status constraint.
ALTER TABLE public.order_items
    DROP CONSTRAINT IF EXISTS order_items_item_status_check,
    DROP CONSTRAINT IF EXISTS chk_order_items_status;

ALTER TABLE public.order_items
    ADD CONSTRAINT chk_order_items_status
    CHECK (item_status IN ('pending', 'working', 'completed', 'cancelled'));

-- Replace order history new_status constraint.
ALTER TABLE public.order_status_history
    DROP CONSTRAINT IF EXISTS order_status_history_new_status_check,
    DROP CONSTRAINT IF EXISTS chk_order_status_history_new_status;

ALTER TABLE public.order_status_history
    ADD CONSTRAINT chk_order_status_history_new_status
    CHECK (new_status IN ('pending', 'working', 'completed', 'cancelled'));

-- Keep previous_status nullable, but restrict non-null values.
ALTER TABLE public.order_status_history
    ADD CONSTRAINT chk_order_history_previous_status
    CHECK (
        previous_status IS NULL
        OR previous_status IN ('pending', 'working', 'completed', 'cancelled')
    );

COMMIT;
