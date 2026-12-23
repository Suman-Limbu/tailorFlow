import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorResponse } from '@/types/api';

export const AUTH_TOKEN_KEY = 'tailorflow_token';
export const AUTH_EXPIRED_EVENT = 'tailorflow:auth_expired';

/**
 * Safely retrieve the stored JWT authentication token from localStorage.
 */
export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Store the JWT authentication token in localStorage.
 */
export function setStoredToken(token: string): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch (error) {
    console.error('Failed to store authentication token:', error);
  }
}

/**
 * Remove the JWT authentication token from localStorage.
 */
export function removeStoredToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (error) {
    console.error('Failed to remove authentication token:', error);
  }
}

/**
 * Centralized Axios instance for TailorFlow API requests.
 */
export const apiClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL || ''}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor: Attach JWT bearer token when available.
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getStoredToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error)
);

/**
 * Response interceptor:
 * - Extracts standard backend error messages.
 * - Handles HTTP 401 session expiration (clearing token and notifying app, excluding login/register attempts).
 * - Leaves HTTP 403 (Forbidden) without logging out.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (error.response) {
      const { status, config } = error.response;
      const requestUrl = config?.url || '';

      // Do not clear token or treat invalid credentials / recovery attempts as session expiration
      const isAuthAttempt =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/auth/forgot-password') ||
        requestUrl.includes('/auth/reset-password');

      if (status === 401 && !isAuthAttempt) {
        removeStoredToken();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
        }
      }

      // Standardize the error message from backend envelope
      const backendMessage = error.response.data?.message;
      if (backendMessage) {
        error.message = backendMessage;
      }
    }

    return Promise.reject(error);
  }
);
