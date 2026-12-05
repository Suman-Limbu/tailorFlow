import {apiClient} from './client';
import type { StaffQueryOptions, PaginatedStaff } from '../types/staff';

interface ApiResponse<T> {
  status: 'success' | 'error';
  message?: string;
  data: T;
}

export async function getStaff(options?: StaffQueryOptions): Promise<PaginatedStaff> {
  const params: Record<string, string | number | boolean> = {};

  if (options?.page) params.page = options.page;
  if (options?.limit) params.limit = options.limit;
  if (options?.search) params.search = options.search;
  if (options?.role) params.role = options.role;
  if (options?.is_active !== undefined) params.is_active = options.is_active;

  const res = await apiClient.get<ApiResponse<PaginatedStaff>>('/staff', { params });
  return res.data.data;
}
