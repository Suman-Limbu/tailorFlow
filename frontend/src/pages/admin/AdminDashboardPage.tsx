import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp,
  Package,
  Clock,
  AlertTriangle,
  Plus,
  Users,
  CreditCard,
  ChevronRight,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { getAdminDashboard } from '@/api/dashboard.api';
import type { AdminDashboardStats } from '@/types/dashboard';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from '@/components/orders/OrderBadges';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/utils/currency';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    data: stats,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<AdminDashboardStats>({
    queryKey: ['admin-dashboard'],
    queryFn: () => getAdminDashboard(),
    refetchInterval: 60000, // Background refresh every 60 seconds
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

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-400">
        <Spinner size="lg" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading shop dashboard analytics...
        </p>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
        <h2 className="text-base font-semibold">Failed to Load Dashboard</h2>
        <p className="mt-1 text-xs sm:text-sm text-rose-700 max-w-sm mx-auto">
          {error instanceof Error ? error.message : 'Could not fetch shop statistics.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Admin Shop Dashboard
            </h1>
            {isFetching && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Spinner size="sm" />
                Updating...
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Real-time shop production metrics, order queue, and revenue overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            title="Refresh statistics"
          >
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/admin/customers')}
            leftIcon={<Users className="h-3.5 w-3.5" />}
          >
            Customers
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/orders/new')}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            New Order
          </Button>
        </div>
      </div>

      {/* Financial Health KPIs Grid */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 text-indigo-600" />
          Financial Summary
        </h2>

      
<div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
  {/* Net Revenue */}
  <Card className="group relative overflow-hidden p-4 sm:p-5 border-slate-200 bg-white transition-colors duration-200 hover:bg-slate-50/70 hover:border-slate-300">
    <span className="text-xs font-medium text-slate-500 block">
      Net Revenue
    </span>
    <span className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 block tabular-nums">
      {formatCurrency(stats.financials.net_revenue)}
    </span>
    <span className="text-xs text-slate-400 mt-1 block">
      Gross minus refunds
    </span>
    <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-slate-500 transition-all duration-300 ease-out group-hover:w-full" />
  </Card>

  {/* Gross Collections */}
  <Card className="group relative overflow-hidden p-4 sm:p-5 border-slate-200 bg-white transition-colors duration-200 hover:bg-emerald-50/30 hover:border-emerald-200">
    <span className="text-xs font-medium text-emerald-700 block">
      Gross Collections
    </span>
    <span className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 block tabular-nums">
      {formatCurrency(stats.financials.gross_collections)}
    </span>
    <span className="text-xs text-slate-400 mt-1 block">
      Total collected to date
    </span>
    <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-emerald-500 transition-all duration-300 ease-out group-hover:w-full" />
  </Card>

  {/* Outstanding Balances */}
  <Card className="group relative overflow-hidden p-4 sm:p-5 border-slate-200 bg-white transition-colors duration-200 hover:bg-amber-50/30 hover:border-amber-200">
    <span className="text-xs font-medium text-amber-700 block">
      Outstanding Balances
    </span>
    <span className="text-xl sm:text-2xl font-bold text-amber-600 mt-1 block tabular-nums">
      {formatCurrency(stats.financials.outstanding_balances)}
    </span>
    <span className="text-xs text-slate-400 mt-1 block">
      Remaining receivables
    </span>
    <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-amber-500 transition-all duration-300 ease-out group-hover:w-full" />
  </Card>

  {/* Total Refunds */}
  <Card className="group relative overflow-hidden p-4 sm:p-5 border-slate-200 bg-white transition-colors duration-200 hover:bg-rose-50/30 hover:border-rose-200">
    <span className="text-xs font-medium text-rose-600 block">
      Total Refunds
    </span>
    <span className="text-xl sm:text-2xl font-bold text-rose-600 mt-1 block tabular-nums">
      {formatCurrency(stats.financials.total_refunds)}
    </span>
    <span className="text-xs text-slate-400 mt-1 block">
      Dispatched reversals
    </span>
    <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-rose-500 transition-all duration-300 ease-out group-hover:w-full" />
  </Card>
</div>

      </div>

      {/* Production & Order Workload KPIs */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
          <Package className="h-3.5 w-3.5 text-indigo-600" />
          Production & Queue Status
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-4 sm:p-5 border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Orders
              </span>
              {stats.orders.today > 0 && (
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                  +{stats.orders.today} today
                </span>
              )}
            </div>
            <span className="text-xl sm:text-2xl font-bold  text-slate-900 mt-1 block">
              {stats.orders.total}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">
              Lifetime shop volume
            </span>
          </Card>

          <Card className="p-4 sm:p-5 border-slate-200 bg-white">
            <span className="text-xs font-medium text-sky-700 block">
              In Production (Working)
            </span>
            <span className="text-xl sm:text-2xl font-bold  text-sky-600 mt-1 block">
              {stats.orders.working}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">
              {stats.orders.pending} Pending &bull; Active tailoring
            </span>
          </Card>

          <Card className="p-4 sm:p-5 border-slate-200 bg-white">
            <span className="text-xs font-medium text-emerald-700 block">
              Completed Orders
            </span>
            <span className="text-xl sm:text-2xl font-bold  text-emerald-700 mt-1 block">
              {stats.orders.completed}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">
              Finished &amp; ready for pickup
            </span>
          </Card>

          <Card className="p-4 sm:p-5 border-slate-200 bg-white">
            <span className="text-xs font-medium text-rose-700 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 text-rose-600" />
              Overdue Orders
            </span>
            <span className="text-xl sm:text-2xl font-bold  text-rose-600 mt-1 block">
              {stats.orders.overdue}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">
              Past scheduled due date
            </span>
          </Card>
        </div>
      </div>

      {/* Production Pipeline Breakdown Strip */}
      <Card className="p-5 border-slate-200">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Manufacturing Pipeline Stages
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-amber-50/70 border border-amber-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-amber-800 font-medium block">Pending</span>
            <span className="text-lg font-bold  text-amber-900 mt-0.5 block">
              {stats.orders.pending}
            </span>
          </div>

          <div className="bg-sky-50/70 border border-sky-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-sky-800 font-medium block">Working</span>
            <span className="text-lg font-bold  text-sky-900 mt-0.5 block">
              {stats.orders.working}
            </span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-emerald-800 font-medium block">Completed</span>
            <span className="text-lg font-bold  text-emerald-900 mt-0.5 block">
              {stats.orders.completed}
            </span>
          </div>

          <div className="bg-rose-50/70 border border-rose-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-rose-800 font-medium block">Cancelled</span>
            <span className="text-lg font-bold  text-rose-900 mt-0.5 block">
              {stats.orders.cancelled}
            </span>
          </div>
        </div>
      </Card>

      {/* Two-Column Recent Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders Table */}
        <Card className="p-5 border-slate-200 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-indigo-600" />
                Recent Orders
              </h3>

              <Link
                to="/admin/orders"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
              >
                View All
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>

            {stats.recent_orders.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-6 text-center">
                No orders registered yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stats.recent_orders.map((o) => (
                  <div
                    key={o.id}
                    onClick={() => navigate(`/admin/orders/${o.id}`)}
                    className="flex items-center justify-between p-2.5 rounded-sm border border-slate-100 hover:border-slate-200 hover:bg-slate-50/60 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className=" font-bold text-xs text-slate-900">
                          {o.order_number}
                        </span>
                        <OrderStatusBadge status={o.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {o.customer_name} &bull; Due {formatDate(o.due_date)}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className=" font-bold text-xs text-slate-900 block">
                        {formatCurrency(o.net_payable)}
                      </span>
                      <PaymentStatusBadge status={o.payment_status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Recent Payments Table */}
        <Card className="p-5 border-slate-200 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Recent Payments
              </h3>

              <Link
                to="/admin/orders"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
              >
                Orders Ledger
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>

            {stats.recent_payments.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-6 text-center">
                No payment transactions recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stats.recent_payments.map((p) => {
                  const isRefund = p.payment_type === 'refund';
                  return (
                    <div
                      key={p.id}
                      onClick={() => navigate(`/admin/orders/${p.order_id}`)}
                      className="flex items-center justify-between p-2.5 rounded-sm border border-slate-100 hover:border-slate-200 hover:bg-slate-50/60 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-slate-900">
                            {p.customer_name}
                          </span>
                          <span className="text-2xs  text-slate-400">
                            #{p.order_number}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 capitalize">
                          {p.payment_method.replace('_', ' ')} &bull; {p.payment_type}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={` font-bold text-xs block ${
                            isRefund ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {isRefund ? `-${formatCurrency(p.amount)}` : `+${formatCurrency(p.amount)}`}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDate(p.created_at)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
