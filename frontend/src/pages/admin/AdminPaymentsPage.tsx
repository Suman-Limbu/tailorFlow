import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CreditCard,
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

  const metrics = [
    { label: 'Net Revenue', value: stats.financials.net_revenue },
    { label: 'Gross Collections', value: stats.financials.gross_collections },
    { label: 'Outstanding Balances', value: stats.financials.outstanding_balances },
    { label: 'Total Refunds', value: stats.financials.total_refunds },
  ];

  return (
    <div className="space-y-5 pb-12">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Payments overview</h1>

        <div className="flex items-center gap-2">
          {isFetching && (
            <span role="status" className="text-xs text-slate-400">
              Updating...
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/orders')}
            leftIcon={<ClipboardList className="h-3.5 w-3.5" />}
            className="!bg-orange-600 hover:!bg-orange-700"
          >
            Manage Order Invoices
          </Button>
        </div>
      </header>

      {/* Financial summary cards */}
      <section aria-label="Financial summary">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="min-w-0 rounded-md border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs font-medium text-slate-500">{m.label}</p>
              <p className="mt-1.5 text-xl sm:text-2xl font-semibold tabular-nums break-words text-slate-900">
                {formatCurrency(m.value)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Notice Card: Order-Level Subresource Architecture */}
      <Card className="p-4 border-slate-200 bg-white shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <p>
            Payments, advance deposits, and refunds are linked to customer orders. To record a
            payment or issue a refund, open the relevant order.
          </p>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:text-orange-700 shrink-0 self-start sm:self-auto"
          >
            Browse Orders
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </Card>

      {/* Recent Transactions Ledger Table */}
      <Card className="p-5 border-slate-200 bg-white shadow-none space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Recent transactions</h2>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            {(['all', 'payment', 'refund'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                  filterType === type
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {type === 'all'
                  ? `All (${stats.recent_payments.length})`
                  : type === 'payment'
                    ? 'Payments'
                    : 'Refunds'}
              </button>
            ))}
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
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {formatDate(p.created_at)}
                      </td>
                      <td className="py-3 px-3 font-semibold whitespace-nowrap">
                        <Link
                          to={`/admin/orders/${p.order_id}`}
                          className="text-slate-900 hover:text-orange-600 hover:underline flex items-center gap-1"
                        >
                          {p.order_number}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-slate-800 font-medium">{p.customer_name}</td>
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
                      <td className="py-3 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                        <span className={isRefund ? 'text-rose-600' : 'text-slate-900'}>
                          {isRefund ? '-' : '+'}
                          {formatCurrency(p.amount)}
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