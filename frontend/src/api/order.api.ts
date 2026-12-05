import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  CreateOrderInput,
  UpdateOrderInput,
  ChangeOrderStatusInput,
  OrderQueryOptions,
  OrderDetail,
  OrderItem,
  PaginatedOrders,
} from '@/types/order';

interface OrderDetailResponseData {
  order: OrderDetail;
}

interface OrderItemResponseData {
  item: OrderItem;
}

/**
 * Fetch a paginated list of orders matching query filters.
 * Backend endpoint: GET /api/orders
 */
export async function getOrders(
  options?: OrderQueryOptions
): Promise<PaginatedOrders> {
  const response = await apiClient.get<ApiSuccessResponse<PaginatedOrders>>(
    '/orders',
    { params: options }
  );
  return response.data.data;
}

/**
 * Fetch full order details by ID.
 * Backend endpoint: GET /api/orders/:id
 */
export async function getOrderById(id: string): Promise<OrderDetail> {
  const response = await apiClient.get<ApiSuccessResponse<OrderDetailResponseData>>(
    `/orders/${id}`
  );
  return response.data.data.order;
}

/**
 * Create a new tailoring order with items and measurement snapshots.
 * Backend endpoint: POST /api/orders
 */
export async function createOrder(
  data: CreateOrderInput
): Promise<OrderDetail> {
  const response = await apiClient.post<ApiSuccessResponse<OrderDetailResponseData>>(
    '/orders',
    data
  );
  return response.data.data.order;
}

/**
 * Update general order specifications (admin only).
 * Backend endpoint: PUT /api/orders/:id
 */
export async function updateOrder(
  id: string,
  data: UpdateOrderInput
): Promise<OrderDetail> {
  const response = await apiClient.put<ApiSuccessResponse<OrderDetailResponseData>>(
    `/orders/${id}`,
    data
  );
  return response.data.data.order;
}

/**
 * Transition order workflow status (pending -> working -> completed, plus exceptional cancellation).
 * Backend endpoint: PATCH /api/orders/:id/status
 */
export async function changeOrderStatus(
  id: string,
  data: ChangeOrderStatusInput
): Promise<OrderDetail> {
  const response = await apiClient.patch<ApiSuccessResponse<OrderDetailResponseData>>(
    `/orders/${id}/status`,
    data
  );
  return response.data.data.order;
}

/**
 * Assign a tailor to an individual garment item (admin only).
 * Backend endpoint: PATCH /api/orders/:id/items/:itemId/tailor
 */
export async function assignItemTailor(
  orderId: string,
  itemId: string,
  assignedTailorId: string | null
): Promise<OrderItem> {
  const response = await apiClient.patch<ApiSuccessResponse<OrderItemResponseData>>(
    `/orders/${orderId}/items/${itemId}/tailor`,
    { assigned_tailor_id: assignedTailorId }
  );
  return response.data.data.item;
}
