import type { OrderStatus, OrderPriority, PaymentStatus } from './order.js';

export interface CustomerOrderSummary {
  id: string;
  order_number: string;
  status: OrderStatus;
  priority: OrderPriority;
  due_date: string | null;
  total_amount: number;
  discount_amount: number;
  net_payable: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  created_at: string;
  item_count: number;
}

export interface CustomerOrderItem {
  id: string;
  garment_type: string;
  item_name: string;
  quantity: number;
  item_status: OrderStatus;
  fabric_details: string | null;
  special_instructions: string | null;
  snapshot_data: Record<string, string | number> | null;
}

export interface CustomerOrderDetail {
  id: string;
  order_number: string;
  status: OrderStatus;
  priority: OrderPriority;
  due_date: string | null;
  created_at: string;
  items: CustomerOrderItem[];
  financials: {
    total_amount: number;
    discount_amount: number;
    net_payable: number;
    paid_amount: number;
    payment_status: PaymentStatus;
    balance_due: number;
  };
}

export interface CustomerOrderQueryOptions {
  page?: number;
  limit?: number;
  status?: OrderStatus;
}

export interface PaginatedCustomerOrders {
  orders: CustomerOrderSummary[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
