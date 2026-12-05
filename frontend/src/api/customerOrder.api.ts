import { apiClient } from './client';
import type {
  CustomerOrderQueryOptions,
  PaginatedCustomerOrders,
  CustomerOrderDetail,
} from '../types/customerOrder';

interface ApiResponse<T> {
  status: 'success' | 'error';
  message?: string;
  data: T;
}

export async function getCustomerOrders(
  options?: CustomerOrderQueryOptions
): Promise<PaginatedCustomerOrders> {
  const params: Record<string, string | number> = {};
  if (options?.page) params.page = options.page;
  if (options?.limit) params.limit = options.limit;
  if (options?.status) params.status = options.status;

  const res = await apiClient.get<ApiResponse<PaginatedCustomerOrders>>(
    '/customer/orders',
    { params }
  );
  return res.data.data;
}

export async function getCustomerOrderById(
  id: string
): Promise<CustomerOrderDetail> {
  const res = await apiClient.get<ApiResponse<{ order: CustomerOrderDetail }>>(
    `/customer/orders/${id}`
  );
  return res.data.data.order;
}
