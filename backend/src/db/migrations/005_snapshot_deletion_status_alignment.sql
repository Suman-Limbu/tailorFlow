-- TailorFlow Native SQL Migration: 005_snapshot_deletion_status_alignment.sql
-- Description: Updates prevent_measurement_snapshot_deletion() trigger function to recognize
--              simplified lowercase statuses ('pending', 'cancelled') alongside legacy values,
--              and ensures any remaining legacy order/item statuses are normalized.

CREATE OR REPLACE FUNCTION prevent_measurement_snapshot_deletion()
RETURNS TRIGGER AS $$
DECLARE
    v_order_status VARCHAR(50);
BEGIN
    SELECT status INTO v_order_status FROM orders WHERE id = OLD.order_id;
    IF v_order_status IS NOT NULL AND v_order_status NOT IN ('pending', 'cancelled', 'Pending', 'Cancelled') THEN
        RAISE EXCEPTION 'Cannot delete measurement snapshot for active or fulfilled order % (current status: %)', OLD.order_id, v_order_status;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Idempotent normalization safeguard for active tables
UPDATE orders SET status = 'pending' WHERE status = 'Pending';
UPDATE orders SET status = 'working' WHERE status IN ('on work', 'Finishing', 'Working');
UPDATE orders SET status = 'completed' WHERE status IN ('Ready for Pickup', 'Completed');
UPDATE orders SET status = 'cancelled' WHERE status = 'Cancelled';

UPDATE order_items SET item_status = 'pending' WHERE item_status = 'Pending';
UPDATE order_items SET item_status = 'working' WHERE item_status IN ('on work', 'Finishing', 'Working');
UPDATE order_items SET item_status = 'completed' WHERE item_status IN ('Ready for Pickup', 'Completed');
UPDATE order_items SET item_status = 'cancelled' WHERE item_status = 'Cancelled';
