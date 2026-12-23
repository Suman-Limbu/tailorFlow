/**
 * Authentication & User domain types matching the backend contracts
 */

export type UserRole = 'admin' | 'tailor' | 'customer';

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  full_name: string;
  is_active: boolean;
  customerId?: string | null;
  created_at?: string;
}

export interface AuthResponseData {
  user: AuthUser;
  customerId?: string | null;
  token: string;
}

export interface GetMeResponseData {
  user: AuthUser;
}

export interface LoginInput {
  identifier: string; // Email or phone number
  password: string;
}

export interface RegisterInput {
  full_name: string;
  phone: string;
  password: string;
  email?: string;
}

export interface CreateStaffInput {
  full_name: string;
  password: string;
  role: 'admin' | 'tailor';
  email?: string;
  phone?: string;
}

export interface CreateStaffResponseData {
  staff: AuthUser;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface AuthMessageResponse {
  status: 'success';
  message: string;
}
