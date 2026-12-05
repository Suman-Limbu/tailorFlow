import type { UserRole } from './auth.js';

export interface StaffMember {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StaffQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
  role?: 'admin' | 'tailor';
  is_active?: boolean;
}

export interface PaginatedStaff {
  staff: StaffMember[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
