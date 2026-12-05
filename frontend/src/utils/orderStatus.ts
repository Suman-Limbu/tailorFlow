/**
 * Maps internal order status values (including legacy historical values)
 * to clean human-readable display labels.
 */
export function formatOrderStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'Pending';
    case 'working':
      return 'Working';
    case 'on work':
      return 'On Work';
    case 'finishing':
      return 'Finishing';
    case 'ready for pickup':
      return 'Ready for Pickup';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}
