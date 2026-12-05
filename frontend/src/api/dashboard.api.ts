import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  AdminDashboardStats,
  TailorDashboardStats,
  RecentActivityResponse,
  DashboardDateFilters,
} from '@/types/dashboard';

/**
 * Retrieve shop-wide analytics and order totals (Admin only).
 * Backend endpoint: GET /api/dashboard/admin
 */
export async function getAdminDashboard(
  filters?: DashboardDateFilters
): Promise<AdminDashboardStats> {
  const response = await apiClient.get<ApiSuccessResponse<AdminDashboardStats>>(
    '/dashboard/admin',
    { params: filters }
  );
  return response.data.data;
}

/**
 * Retrieve tailor-specific workload, active items, and assigned orders (Tailor or Admin).
 * Backend endpoint: GET /api/dashboard/tailor
 */
export async function getTailorDashboard(
  filters?: DashboardDateFilters
): Promise<TailorDashboardStats> {
  const response = await apiClient.get<ApiSuccessResponse<TailorDashboardStats>>(
    '/dashboard/tailor',
    { params: filters }
  );
  return response.data.data;
}

/**
 * Retrieve recent shop activity feed (Admin or Tailor).
 * Backend endpoint: GET /api/dashboard/recent-activity
 */
export async function getRecentActivity(
  limit: number = 10
): Promise<RecentActivityResponse> {
  const response = await apiClient.get<ApiSuccessResponse<RecentActivityResponse>>(
    '/dashboard/recent-activity',
    { params: { limit } }
  );
  return response.data.data;
}
