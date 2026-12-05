import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  Payment,
  RecordPaymentInput,
  RecordRefundInput,
  OrderPaymentSummary,
} from '@/types/payment';

interface RecordPaymentResponseData {
  payment: Payment;
  order: {
    id: string;
    order_number: string;
    total_amount: number;
    discount_amount: number;
    net_payable: number;
    paid_amount: number;
    balance_due: number;
    payment_status: string;
  };
}

interface RecordRefundResponseData {
  refund: Payment;
  order: {
    id: string;
    order_number: string;
    total_amount: number;
    discount_amount: number;
    net_payable: number;
    paid_amount: number;
    balance_due: number;
    payment_status: string;
  };
}

/**
 * Fetch complete financial balance and payment transactions ledger for an order.
 * Backend endpoint: GET /api/orders/:orderId/payments
 */
export async function getOrderPayments(
  orderId: string
): Promise<OrderPaymentSummary> {
  const response = await apiClient.get<ApiSuccessResponse<OrderPaymentSummary>>(
    `/orders/${orderId}/payments`
  );
  return response.data.data;
}

/**
 * Record a collection payment (advance, installment, or final) for an order (admin only).
 * Backend endpoint: POST /api/orders/:orderId/payments
 */
export async function recordPayment(
  orderId: string,
  data: RecordPaymentInput
): Promise<RecordPaymentResponseData> {
  const response = await apiClient.post<
    ApiSuccessResponse<RecordPaymentResponseData>
  >(`/orders/${orderId}/payments`, data);
  return response.data.data;
}

/**
 * Record a refund against a specific past payment transaction (admin only).
 * Backend endpoint: POST /api/orders/:orderId/payments/:paymentId/refund
 */
export async function recordRefund(
  orderId: string,
  paymentId: string,
  data: RecordRefundInput
): Promise<RecordRefundResponseData> {
  const response = await apiClient.post<
    ApiSuccessResponse<RecordRefundResponseData>
  >(`/orders/${orderId}/payments/${paymentId}/refund`, data);
  return response.data.data;
}
