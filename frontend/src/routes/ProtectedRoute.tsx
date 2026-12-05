import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/auth';
import { Spinner } from '@/components/ui/Spinner';
import { getDefaultRouteForRole } from '@/utils/navigation';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}

/**
 * Route guard that requires authentication and verifies allowed roles.
 * - Shows a centered loading spinner while the session is rehydrating.
 * - Redirects unauthenticated users to /login, preserving their intended destination in location state.
 * - Redirects users lacking the required role to their authorized dashboard.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-50">
        <Spinner size="lg" label="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export interface PublicOnlyRouteProps {
  children?: React.ReactNode;
}

/**
 * Route guard for guest/public-only routes (e.g. /login, /register).
 * Redirects already-authenticated users to their role-specific dashboard.
 */
export const PublicOnlyRoute: React.FC<PublicOnlyRouteProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-50">
        <Spinner size="lg" label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
