import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  Customer,
  CreateCustomerInput,
  UpdateCustomerInput,
  CustomerQueryOptions,
  PaginatedCustomers,
  CustomerResponseData,
} from '@/types/customer';

/**
 * Retrieve paginated customer list with optional search and gender filter.
 * Backend endpoint: GET /api/customers
 */
export async function getCustomers(
  options?: CustomerQueryOptions
): Promise<PaginatedCustomers> {
  const response = await apiClient.get<ApiSuccessResponse<PaginatedCustomers>>(
    '/customers',
    { params: options }
  );
  return response.data.data;
}

/**
 * Retrieve single customer profile by UUID.
 * Backend endpoint: GET /api/customers/:id
 */
export async function getCustomerById(id: string): Promise<Customer> {
  const response = await apiClient.get<ApiSuccessResponse<CustomerResponseData>>(
    `/customers/${id}`
  );
  return response.data.data.customer;
}

/**
 * Create a new walk-in customer profile.
 * Backend endpoint: POST /api/customers
 */
export async function createCustomer(
  data: CreateCustomerInput
): Promise<Customer> {
  const response = await apiClient.post<ApiSuccessResponse<CustomerResponseData>>(
    '/customers',
    data
  );
  return response.data.data.customer;
}

/**
 * Update an existing customer profile.
 * Backend endpoint: PUT /api/customers/:id
 */
export async function updateCustomer(
  id: string,
  data: UpdateCustomerInput
): Promise<Customer> {
  const response = await apiClient.put<ApiSuccessResponse<CustomerResponseData>>(
    `/customers/${id}`,
    data
  );
  return response.data.data.customer;
}
