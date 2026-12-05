import type { UserRole } from '@/types/auth';

/**
 * Determine the default landing page based on user role.
 */
export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'tailor':
      return '/tailor';
    case 'customer':
      return '/customer';
    default:
      return '/login';
  }
}
