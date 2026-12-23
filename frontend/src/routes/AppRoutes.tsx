import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute';
import { getDefaultRouteForRole } from '@/utils/navigation';
import { useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui/Spinner';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { CustomerListPage } from '@/pages/customers/CustomerListPage';
import { CustomerDetailPage } from '@/pages/customers/CustomerDetailPage';
import { OrderListPage } from '@/pages/orders/OrderListPage';
import { OrderCreatePage } from '@/pages/orders/OrderCreatePage';
import { OrderDetailPage } from '@/pages/orders/OrderDetailPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { StaffManagementPage } from '@/pages/admin/StaffManagementPage';
import { AdminPaymentsPage } from '@/pages/admin/AdminPaymentsPage';
import { TailorDashboardPage } from '@/pages/tailor/TailorDashboardPage';
import { CustomerDashboardPage } from '@/pages/customer/CustomerDashboardPage';
import { CustomerNotificationsPage } from '@/pages/customer/CustomerNotificationsPage';
import { CustomerOrderListPage } from '@/pages/customer/CustomerOrderListPage';
import { CustomerOrderDetailPage } from '@/pages/customer/CustomerOrderDetailPage';


// 404 Fallback
const NotFoundPage: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
    <h1 className="text-4xl font-extrabold text-slate-800">404</h1>
    <p className="mt-2 text-slate-600">Page not found.</p>
    <Link to="/" className="mt-4 text-sm font-semibold text-indigo-600 hover:text-indigo-500">
      Return Home
    </Link>
  </div>
);

// =========================================================================
// Root Redirect Component
// =========================================================================

const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-50">
        <Spinner size="lg" label="Loading session..." />
      </div>
    );
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return <Navigate to="/login" replace />;
};

// =========================================================================
// Main AppRoutes Component
// =========================================================================

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root route: intelligent redirect */}
      <Route path="/" element={<RootRedirect />} />

      {/* Guest/Public auth routes (outside DashboardLayout) */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      {/* Reset password stays accessible even if a user already has an active session */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* ================================================================= */}
      {/* Admin Routes (Restricted to 'admin' + Wrapped in DashboardLayout)   */}
      {/* ================================================================= */}
      <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<AdminDashboardPage />} />

          {/* Orders Management */}
          <Route path="orders" element={<OrderListPage />} />
          <Route path="orders/new" element={<OrderCreatePage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />

          {/* Customer Registry */}
          <Route path="customers" element={<CustomerListPage />} />
          <Route path="customers/:id" element={<CustomerDetailPage />} />

          {/* Staff Account Management */}
          <Route path="staff" element={<StaffManagementPage />} />

          {/* Payments & Financial Ledger */}
          <Route path="payments" element={<AdminPaymentsPage />} />

          {/* Unmatched admin routes redirect to admin dashboard */}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      {/* ================================================================= */}
      {/* Tailor Routes (Restricted to 'tailor' + Wrapped in DashboardLayout) */}
      {/* ================================================================= */}
      <Route path="/tailor" element={<ProtectedRoute allowedRoles={['tailor']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<TailorDashboardPage />} />

          {/* Tailor Assigned Orders */}
          <Route path="orders" element={<OrderListPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />

          {/* Tailor Customer Lookup */}
          <Route path="customers" element={<CustomerListPage />} />
          <Route path="customers/:id" element={<CustomerDetailPage />} />

          {/* Unmatched tailor routes redirect to tailor dashboard */}
          <Route path="*" element={<Navigate to="/tailor" replace />} />
        </Route>
      </Route>

      {/* ================================================================= */}
      {/* Customer Routes (Restricted to 'customer' + Wrapped in DashboardLayout) */}
      {/* ================================================================= */}
      <Route path="/customer" element={<ProtectedRoute allowedRoles={['customer']} />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<CustomerDashboardPage />} />
          <Route path="orders" element={<CustomerOrderListPage />} />
          <Route path="orders/:id" element={<CustomerOrderDetailPage />} />
          <Route path="notifications" element={<CustomerNotificationsPage />} />

          {/* Unmatched customer routes redirect to customer dashboard */}
          <Route path="*" element={<Navigate to="/customer" replace />} />
        </Route>
      </Route>

      {/* Fallback route for unmatched paths */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
