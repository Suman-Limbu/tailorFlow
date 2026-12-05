import type { OrderStatus, OrderPriority, PaymentStatus } from './order.js';
import type { PaymentMethod, PaymentType } from './payment.js';

export interface DashboardDateFilters {
  start_date?: string; // YYYY-MM-DD
  end_date?: string;   // YYYY-MM-DD
}

export interface RecentOrderSummary {
  id: string;
  order_number: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  priority: OrderPriority;
  due_date: string | null;
  total_amount: number;
  discount_amount: number;
  net_payable: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  created_at: string;
}

export interface RecentPaymentSummary {
  id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  amount: number;
  payment_type: PaymentType;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  created_at: string;
}

export interface RecentStatusChangeSummary {
  id: string;
  order_id: string;
  order_number: string;
  previous_status: OrderStatus | null;
  new_status: OrderStatus;
  changed_by_name: string | null;
  comments: string | null;
  created_at: string;
}

export interface AdminDashboardStats {
  orders: {
    total: number;
    today: number;
    pending: number;
    working: number;
    completed: number;
    cancelled: number;
    overdue: number;
  };
  financials: {
    gross_collections: number;
    total_refunds: number;
    net_revenue: number;
    outstanding_balances: number;
  };
  recent_orders: RecentOrderSummary[];
  recent_payments: RecentPaymentSummary[];
}

export interface TailorDashboardStats {
  tailor: {
    id: string;
    full_name: string;
  };
  workload: {
    assigned_orders: number;
    assigned_items: number;
    pending_items: number;
    working_items: number;
    completed_items: number;
    cancelled_items: number;
    overdue_items: number;
  };
  orders_status: {
    pending: number;
    working: number;
    completed: number;
    cancelled: number;
    overdue: number;
  };
  recent_assigned_orders: Array<{
    id: string;
    order_number: string;
    customer_name: string;
    status: OrderStatus;
    priority: OrderPriority;
    due_date: string | null;
    created_at: string;
    my_item_count: number;
  }>;
}

export interface RecentActivityResponse {
  recent_orders: RecentOrderSummary[];
  recent_status_changes: RecentStatusChangeSummary[];
  recent_payments: RecentPaymentSummary[];
}
