import React from 'react';
import type { OrderStatus, OrderPriority, PaymentStatus } from '@/types/order';
import { Badge } from '@/components/ui/Badge';
import { formatOrderStatusLabel } from '@/utils/orderStatus';

export const OrderStatusBadge: React.FC<{
  status: OrderStatus | string;
  size?: 'sm' | 'md';
}> = ({ status, size = 'sm' }) => {
  const normalized = status.toLowerCase();
  const label = formatOrderStatusLabel(status);

  switch (normalized) {
    case 'pending':
      return <Badge variant="warning" size={size}>{label}</Badge>;
    case 'working':
    case 'on work':
    case 'finishing':
      return <Badge variant="info" size={size}>{label}</Badge>;
    case 'ready for pickup':
    case 'completed':
      return <Badge variant="success" size={size}>{label}</Badge>;
    case 'cancelled':
      return <Badge variant="danger" size={size}>{label}</Badge>;
    default:
      return <Badge variant="neutral" size={size}>{label}</Badge>;
  }
};

export const PaymentStatusBadge: React.FC<{
  status: PaymentStatus;
  size?: 'sm' | 'md';
}> = ({ status, size = 'sm' }) => {
  switch (status) {
    case 'Paid':
      return <Badge variant="success" size={size}>{status}</Badge>;
    case 'Partial':
      return <Badge variant="warning" size={size}>{status}</Badge>;
    case 'Unpaid':
      return <Badge variant="danger" size={size}>{status}</Badge>;
    case 'Refunded':
      return <Badge variant="neutral" size={size}>{status}</Badge>;
    default:
      return <Badge variant="neutral" size={size}>{status}</Badge>;
  }
};

export const OrderPriorityBadge: React.FC<{
  priority: OrderPriority;
  size?: 'sm' | 'md';
}> = ({ priority, size = 'sm' }) => {
  switch (priority) {
    case 'urgent':
      return <Badge variant="danger" size={size}>Urgent</Badge>;
    case 'high':
      return <Badge variant="warning" size={size}>High</Badge>;
    case 'normal':
      return <Badge variant="neutral" size={size}>Normal</Badge>;
    case 'low':
      return <Badge variant="neutral" size={size}>Low</Badge>;
    default:
      return <Badge variant="neutral" size={size}>{priority}</Badge>;
  }
};
