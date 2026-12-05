import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CreditCard,
  TrendingUp,
  AlertTriangle,
  RotateCcw,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ClipboardList,
} from 'lucide-react';
import { getAdminDashboard } from '@/api/dashboard.api';
import type { AdminDashboardStats } from '@/types/dashboard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/utils/currency';

export const AdminPaymentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [filterType, setFilterType] = useState<'all' | 'payment' | 'refund'>('all');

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
    refetchInterval: 60000,
  });

  const formatDate = (isoStr?: string | null) => {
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

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-400">
        <Spinner size="lg" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading payment ledger & financial summaries...
        </p>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
        <h2 className="text-base font-semibold">Failed to Load Payments Ledger</h2>
        <p className="mt-1 text-xs sm:text-sm text-rose-700 max-w-sm mx-auto">
          {error instanceof Error ? error.message : 'Could not fetch payments data.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  const filteredPayments = stats.recent_payments.filter((p) => {
    if (filterType === 'all') return true;
    return p.payment_type === filterType;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Payments & Financial Ledger
            </h1>
            {isFetching && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Spinner size="sm" />
                Updating...
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Shop revenue summaries, collection metrics, and recent transaction audit trail
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            leftIcon={<RotateCcw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/orders')}
            leftIcon={<ClipboardList className="h-3.5 w-3.5" />}
          >
            Manage Order Invoices
          </Button>
        </div>
      </div>

      {/* Financial Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Net Revenue
            </span>
            <span className="p-2 rounded-full bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <span className="text-2xl font-extrabold text-slate-900 mt-2 block">
            {formatCurrency(stats.financials.net_revenue)}
          </span>
          <span className="text-xs text-slate-400 mt-1 block">
            Gross minus refunds
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
              Outstanding Balance
            </span>
            <span className="p-2 rounded-full bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <span className="text-2xl font-extrabold text-amber-800 mt-2 block">
            {formatCurrency(stats.financials.outstanding_balances)}
          </span>
          <span className="text-xs text-amber-600 mt-1 block">
            Awaiting customer payment
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">
              Gross Collections
            </span>
            <span className="p-2 rounded-full bg-indigo-50 text-indigo-600">
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <span className="text-2xl font-extrabold text-indigo-900 mt-2 block">
            {formatCurrency(stats.financials.gross_collections)}
          </span>
          <span className="text-xs text-indigo-500 mt-1 block">
            Total collected to date
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
              Refunds Issued
            </span>
            <span className="p-2 rounded-full bg-rose-50 text-rose-600">
              <RotateCcw className="h-4 w-4" />
            </span>
          </div>
          <span className="text-2xl font-extrabold text-rose-700 mt-2 block">
            {formatCurrency(stats.financials.total_refunds)}
          </span>
          <span className="text-xs text-rose-500 mt-1 block">
            Returned to customers
          </span>
        </Card>
      </div>

      {/* Notice Card: Order-Level Subresource Architecture */}
      <Card className="p-4 bg-indigo-50/60 border-indigo-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-indigo-900">
          <div>
            <span className="font-bold block text-sm mb-0.5 text-indigo-950">
              Order-Linked Accounting Model
            </span>
            <span>
              All payments, advance deposits, and refunds in TailorFlow are linked to specific customer orders.
              To record a new payment or issue a refund, open the relevant order from the list below or from the Orders page.
            </span>
          </div>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900 shrink-0 self-start sm:self-auto"
          >
            Browse Orders
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </Card>

      {/* Recent Transactions Ledger Table */}
      <Card className="p-5 border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-600" />
            Recent Transaction Activity
          </h2>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                filterType === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({stats.recent_payments.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('payment')}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                filterType === 'payment'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Payments
            </button>
            <button
              type="button"
              onClick={() => setFilterType('refund')}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                filterType === 'refund'
                  ? 'bg-rose-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Refunds
            </button>
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <CreditCard className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-600">
              No transactions match the selected filter.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Payments and refunds recorded on orders will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3">Date & Time</th>
                  <th className="py-3 px-3">Order</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => {
                  const isRefund = p.payment_type === 'refund';
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {formatDate(p.created_at)}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                        <Link
                          to={`/admin/orders/${p.order_id}`}
                          className="text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1"
                        >
                          {p.order_number}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-slate-800 font-medium">
                        {p.customer_name}
                      </td>
                      <td className="py-3 px-3">
                        <span className="capitalize text-slate-700 bg-slate-100 px-2 py-0.5 rounded-sm text-2xs font-medium">
                          {p.payment_method.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={isRefund ? 'danger' : 'success'} size="sm">
                          {p.payment_type}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap font-bold">
                        <span className={isRefund ? 'text-rose-600' : 'text-emerald-700'}>
                          {isRefund ? `-${formatCurrency(p.amount)}` : `+${formatCurrency(p.amount)}`}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/admin/orders/${p.order_id}`)}
                          className="text-2xs"
                        >
                          View Order
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
