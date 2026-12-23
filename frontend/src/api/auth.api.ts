import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  AuthResponseData,
  GetMeResponseData,
  LoginInput,
  RegisterInput,
  CreateStaffInput,
  CreateStaffResponseData,
  ForgotPasswordInput,
  ResetPasswordInput,
  AuthMessageResponse,
} from '@/types/auth';

/**
 * Log in with email or phone number and password.
 * Backend endpoint: POST /api/auth/login
 */
export async function login(input: LoginInput): Promise<AuthResponseData> {
  const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>('/auth/login', input);
  return response.data.data;
}

/**
 * Register a new customer account.
 * Backend endpoint: POST /api/auth/register
 */
export async function register(input: RegisterInput): Promise<AuthResponseData> {
  const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>('/auth/register', input);
  return response.data.data;
}

/**
 * Fetch current authenticated user profile using stored JWT token.
 * Backend endpoint: GET /api/auth/me
 */
export async function getMe(): Promise<GetMeResponseData> {
  const response = await apiClient.get<ApiSuccessResponse<GetMeResponseData>>('/auth/me');
  return response.data.data;
}

/**
 * Provision a new staff account (Admin only).
 * Backend endpoint: POST /api/auth/staff
 */
export async function createStaff(input: CreateStaffInput): Promise<CreateStaffResponseData> {
  const response = await apiClient.post<ApiSuccessResponse<CreateStaffResponseData>>('/auth/staff', input);
  return response.data.data;
}

/**
 * Request a password reset email (self-service for all roles).
 * Backend endpoint: POST /api/auth/forgot-password
 */
export async function forgotPassword(input: ForgotPasswordInput): Promise<AuthMessageResponse> {
  const response = await apiClient.post<AuthMessageResponse>('/auth/forgot-password', {
    email: input.email,
  });
  return response.data;
}

/**
 * Reset password using a single-use reset token.
 * Backend endpoint: POST /api/auth/reset-password
 */
export async function resetPassword(input: ResetPasswordInput): Promise<AuthMessageResponse> {
  const response = await apiClient.post<AuthMessageResponse>('/auth/reset-password', {
    token: input.token,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  });
  return response.data;
}
