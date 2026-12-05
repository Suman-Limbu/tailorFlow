import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Clock,
  Sparkles,
  Phone,
  MapPin,
  ChevronRight,
  ShieldCheck,
  Check,
  Package,
  Calendar,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';
import { getCustomerOrders } from '@/api/customerOrder.api';
import type { PaginatedCustomerOrders } from '@/types/customerOrder';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from '@/components/orders/OrderBadges';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/utils/currency';

export const CustomerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    isLoading: notificationsLoading,
    markAsRead,
    markAllAsRead,
    isMarkingAllAsRead,
  } = useNotifications({ limit: 5 });

  const { data: ordersData, isLoading: ordersLoading } = useQuery<PaginatedCustomerOrders>({
    queryKey: ['customer-recent-orders'],
    queryFn: () => getCustomerOrders({ limit: 4 }),
  });

  const formatDate = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-700 via-indigo-800 to-slate-900 p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-100 backdrop-blur-xs mb-3 border border-white/10">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Customer Self-Service Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome, {user?.full_name || 'Customer'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-indigo-200 max-w-xl leading-relaxed">
              Track live garment progress, view shop announcements, and receive readiness alerts for your custom tailoring jobs.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <Badge variant="success" size="md" dot>
              Active Account
            </Badge>
            <span className="text-xs text-indigo-200">
              {user?.phone || user?.email}
            </span>
          </div>
        </div>
      </div>

      {/* Recent Orders Overview Card */}
      <Card className="p-5 sm:p-6 border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="h-4 w-4 text-indigo-600" />
              My Recent Orders
            </h2>
            {ordersData && ordersData.orders.length > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                {ordersData.pagination.total} total
              </span>
            )}
          </div>

          <Link
            to="/customer/orders"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
          >
            All Orders
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {ordersLoading ? (
          <div className="py-8 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="md" />
            <p className="text-xs text-slate-500 mt-2 font-medium">Checking your orders...</p>
          </div>
        ) : !ordersData || ordersData.orders.length === 0 ? (
          <div className="py-8 text-center text-slate-400">
            <Package className="h-8 w-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No tailoring orders yet</p>
            <p className="text-xs text-slate-400 mt-0.5 max-w-sm mx-auto">
              When you place orders at the tailoring shop, their real-time production stages will be tracked here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ordersData.orders.map((o) => (
              <div
                key={o.id}
                onClick={() => navigate(`/customer/orders/${o.id}`)}
                className="p-4 rounded-sm border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all cursor-pointer space-y-2.5 bg-white"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">
                    {o.order_number}
                  </span>
                  <OrderStatusBadge status={o.status} />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="flex items-center gap-1 text-slate-500">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    Due {formatDate(o.due_date)}
                  </span>
                  <span>{o.item_count} {o.item_count === 1 ? 'garment' : 'garments'}</span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    {formatCurrency(o.net_payable)}
                  </span>
                  <PaymentStatusBadge status={o.payment_status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Live Order Alerts & In-App Notifications Feed */}
      <Card className="p-5 sm:p-6 border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600" />
              Live Order Alerts & Readiness
            </h2>
            {unreadCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-600 text-white">
                {unreadCount} new
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead()}
                disabled={isMarkingAllAsRead}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
              >
                Mark all as read
              </button>
            )}

            <Link
              to="/customer/notifications"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
            >
              All Alerts
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {notificationsLoading ? (
          <div className="py-8 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="md" />
            <p className="text-xs text-slate-500 mt-2">Checking notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-8 text-center text-slate-400">
            <Bell className="h-8 w-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No alerts yet</p>
            <p className="text-xs text-slate-400 mt-0.5 max-w-sm mx-auto">
              When master tailors update your garment progress, mark orders ready for pickup, or record payment receipts, notifications will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className={`flex items-start justify-between gap-3 p-3.5 rounded-sm border transition-colors ${
                  notif.is_read
                    ? 'border-slate-100 bg-white text-slate-700'
                    : 'border-indigo-100 bg-indigo-50/40 text-slate-900 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-sm shrink-0 mt-0.5 ${
                      notif.is_read
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                        {notif.title}
                      </h4>
                      {!notif.is_read && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {notif.message}
                    </p>
                    <span className="text-2xs text-slate-400 mt-1 block">
                      {formatDateTime(notif.created_at)}
                    </span>
                  </div>
                </div>

                {!notif.is_read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => markAsRead(notif.id)}
                    leftIcon={<Check className="h-3 w-3" />}
                    className="shrink-0 text-2xs"
                  >
                    Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Production Stages & Workflow Guide */}
      <Card className="p-6 border-slate-200 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
          <Clock className="h-4 w-4 text-indigo-600" />
          Standard Garment Tailoring Stages
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-50 p-3 rounded-sm border border-slate-200/80 text-center">
            <span className="text-xs font-bold text-indigo-700 block">Stage 1</span>
            <span className="text-xs font-semibold text-slate-800 mt-0.5 block">Pending</span>
            <p className="text-2xs text-slate-400 mt-1">Order placed &amp; measurements recorded</p>
          </div>

          <div className="bg-slate-50 p-3 rounded-sm border border-slate-200/80 text-center">
            <span className="text-xs font-bold text-indigo-700 block">Stage 2</span>
            <span className="text-xs font-semibold text-slate-800 mt-0.5 block">Working</span>
            <p className="text-2xs text-slate-400 mt-1">Fabric cutting, stitching &amp; finishing</p>
          </div>

          <div className="bg-emerald-50 p-3 rounded-sm border border-emerald-200 text-center">
            <span className="text-xs font-bold text-emerald-700 block">Stage 3</span>
            <span className="text-xs font-semibold text-emerald-900 mt-0.5 block">Completed</span>
            <p className="text-2xs text-emerald-700 mt-1">Finished &amp; ready for pickup</p>
          </div>
        </div>
      </Card>

      {/* Shop Assistance Card */}
      <Card className="p-6 border-slate-200 bg-slate-50/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              TailorFlow Customer Care
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-lg">
              Have questions regarding garment measurements, fitting adjustments, or scheduled pickup dates? Contact our tailoring shop directly.
            </p>
          </div>

          <div className="flex flex-col gap-1 text-xs text-slate-600 shrink-0 font-medium">
            <span className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              Call Shop: +977 9801234567
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              Shop: Main Market Road
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
};
