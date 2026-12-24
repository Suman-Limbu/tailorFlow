import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, RotateCcw } from 'lucide-react';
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

interface Metric {
  label: string;
  value: React.ReactNode;
  hint?: string;
  alert?: boolean;
}

// A right-aligned heading above a grid of separate cards
const MetricPanel: React.FC<{ title: string; columns: string; metrics: Metric[] }> = ({
  title,
  columns,
  metrics,
}) => (
  <section aria-label={title}>
    <h2 className="mb-3 text-left text-sm font-semibold text-slate-900">{title}</h2>
    <div className={`grid gap-4 ${columns}`}>
      {metrics.map((m) => (
        // An odd last item fills the row on mobile
        <div
          key={m.label}
          className="min-w-0 rounded-md border border-slate-200 bg-white p-4 sm:p-5 last:odd:col-span-2 lg:last:odd:col-span-1"
        >
          <p className="text-xs font-medium text-slate-500">{m.label}</p>
          <p
            className={`mt-1.5 text-xl sm:text-2xl font-semibold tabular-nums break-words ${
              m.alert ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {m.value}
          </p>
          {m.hint && <p className="mt-0.5 text-xs text-slate-400">{m.hint}</p>}
        </div>
      ))}
    </div>
  </section>
);

const ActivityCard: React.FC<{
  title: string;
  linkLabel: string;
  emptyText: string;
  isEmpty: boolean;
  children: React.ReactNode;
}> = ({ title, linkLabel, emptyText, isEmpty, children }) => (
  <Card className="p-0 overflow-hidden border-slate-200 bg-white shadow-none">
    <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <Link to="/admin/orders" className="text-xs font-medium text-slate-500 hover:text-orange-600">
        {linkLabel}
      </Link>
    </div>
    {isEmpty ? (
      <p className="py-10 text-center text-sm text-slate-400">{emptyText}</p>
    ) : (
      <ul className="divide-y divide-slate-100">{children}</ul>
    )}
  </Card>
);

const rowClass =
  'flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50 transition-colors';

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

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16">
        <Spinner size="lg" />
        <p className="mt-3 text-sm text-slate-500">Loading dashboard...</p>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-base font-semibold text-slate-900">Failed to load dashboard</h2>
        <p className="mt-1 text-sm text-rose-600">
          {error instanceof Error ? error.message : 'Could not fetch shop statistics.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  const { financials, orders, recent_orders, recent_payments } = stats;

  return (
    <div className="space-y-5 pb-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Sales overview</h1>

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
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/orders/new')}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            className="!bg-orange-600 hover:!bg-orange-700"
          >
            New Order
          </Button>
        </div>
      </header>

      <MetricPanel
        title="Financial summary"
        columns="grid-cols-2 lg:grid-cols-4"
        metrics={[
          { label: 'Net Revenue', value: formatCurrency(financials.net_revenue) },
          { label: 'Gross Collections', value: formatCurrency(financials.gross_collections) },
          { label: 'Outstanding Balances', value: formatCurrency(financials.outstanding_balances) },
          { label: 'Total Refunds', value: formatCurrency(financials.total_refunds) },
        ]}
      />

      <MetricPanel
        title="Order status"
        columns="grid-cols-2 lg:grid-cols-5"
        metrics={[
          {
            label: 'Total Orders',
            value: orders.total,
            hint: orders.today > 0 ? `+${orders.today} today` : undefined,
          },
          { label: 'Pending', value: orders.pending },
          { label: 'Working', value: orders.working },
          { label: 'Completed', value: orders.completed },
          { label: 'Overdue', value: orders.overdue, alert: orders.overdue > 0 },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <ActivityCard
          title="Recent Orders"
          linkLabel="View all"
          emptyText="No orders registered yet."
          isEmpty={recent_orders.length === 0}
        >
          {recent_orders.map((o) => (
            <li key={o.id}>
              <Link to={`/admin/orders/${o.id}`} className={rowClass}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{o.customer_name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {o.order_number}, due {formatDate(o.due_date)}
                  </p>
                  <div className="mt-1">
                    <OrderStatusBadge status={o.status} />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="mb-1 text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(o.net_payable)}
                  </p>
                  <PaymentStatusBadge status={o.payment_status} />
                </div>
              </Link>
            </li>
          ))}
        </ActivityCard>

        <ActivityCard
          title="Recent Payments"
          linkLabel="Orders ledger"
          emptyText="No payment transactions recorded yet."
          isEmpty={recent_payments.length === 0}
        >
          {recent_payments.map((p) => {
            const isRefund = p.payment_type === 'refund';
            return (
              <li key={p.id}>
                <Link to={`/admin/orders/${p.order_id}`} className={rowClass}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{p.customer_name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.order_number}, <span className="capitalize">{p.payment_method.replace('_', ' ')}</span>{' '}
                      ({p.payment_type})
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        isRefund ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {isRefund ? '-' : '+'}
                      {formatCurrency(p.amount)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{formatDate(p.created_at)}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ActivityCard>
      </div>
    </div>
  );
};