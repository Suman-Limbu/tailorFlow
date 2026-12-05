import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Scissors,
  Package,
  AlertTriangle,
  RotateCcw,
  AlertCircle,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { getTailorDashboard } from '@/api/dashboard.api';
import type { TailorDashboardStats } from '@/types/dashboard';
import {
  OrderStatusBadge,
  OrderPriorityBadge,
} from '@/components/orders/OrderBadges';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

export const TailorDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    data: stats,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<TailorDashboardStats>({
    queryKey: ['tailor-dashboard'],
    queryFn: () => getTailorDashboard(),
    refetchInterval: 60000,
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
          Loading tailor production queue...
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
          {error instanceof Error ? error.message : 'Could not fetch assigned workload.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <Scissors className="h-6 w-6 text-indigo-600" />
              Tailor Workload Dashboard
            </h1>
            {isFetching && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Spinner size="sm" />
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Welcome back, <strong>{stats.tailor.full_name}</strong>. Production tasks and assigned garments.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            onClick={() => navigate('/tailor/orders')}
            leftIcon={<Package className="h-3.5 w-3.5" />}
          >
            View Assigned Orders
          </Button>
        </div>
      </div>

      {/* Production Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <span className="text-xs font-medium text-slate-500 block">
            Assigned Orders
          </span>
          <span className="text-xl sm:text-2xl font-bold  text-slate-900 mt-1 block">
            {stats.workload.assigned_orders}
          </span>
          <span className="text-xs text-slate-400 mt-1 block">
            {stats.workload.assigned_items} total garments
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <span className="text-xs font-medium text-sky-700 block">
            Working Garments
          </span>
          <span className="text-xl sm:text-2xl font-bold  text-sky-600 mt-1 block">
            {stats.workload.working_items}
          </span>
          <span className="text-xs text-slate-400 mt-1 block">
            Active garment tasks
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <span className="text-xs font-medium text-emerald-700 block">
            Completed Garments
          </span>
          <span className="text-xl sm:text-2xl font-bold  text-emerald-600 mt-1 block">
            {stats.workload.completed_items}
          </span>
          <span className="text-xs text-slate-400 mt-1 block">
            Finished &amp; ready for pickup
          </span>
        </Card>

        <Card className="p-4 sm:p-5 border-slate-200 bg-white">
          <span className="text-xs font-medium text-rose-700 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 text-rose-600" />
            Overdue Garments
          </span>
          <span className="text-xl sm:text-2xl font-bold  text-rose-600 mt-1 block">
            {stats.workload.overdue_items}
          </span>
          <span className="text-xs text-slate-400 mt-1 block">
            Garments past due date
          </span>
        </Card>
      </div>

      {/* Garment Stages Strip */}
      <Card className="p-4 sm:p-5 border-slate-200">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Garment Items Stage Breakdown
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-amber-50/70 border border-amber-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-amber-800 font-medium block">Pending</span>
            <span className="text-lg font-bold  text-amber-900 mt-0.5 block">
              {stats.workload.pending_items}
            </span>
          </div>

          <div className="bg-sky-50/70 border border-sky-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-sky-800 font-medium block">Working</span>
            <span className="text-lg font-bold  text-sky-900 mt-0.5 block">
              {stats.workload.working_items}
            </span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-emerald-800 font-medium block">Completed</span>
            <span className="text-lg font-bold  text-emerald-900 mt-0.5 block">
              {stats.workload.completed_items}
            </span>
          </div>

          <div className="bg-rose-50/70 border border-rose-200/60 rounded-sm p-2.5 text-center">
            <span className="text-xs text-rose-800 font-medium block">Cancelled</span>
            <span className="text-lg font-bold  text-rose-900 mt-0.5 block">
              {stats.workload.cancelled_items}
            </span>
          </div>
        </div>
      </Card>

      {/* Production Queue: Recent Assigned Orders */}
      <Card className="p-5 border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-4 w-4 text-indigo-600" />
            Active Production Queue
          </h2>

          <Link
            to="/tailor/orders"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
          >
            All Assigned Orders
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {stats.recent_assigned_orders.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Scissors className="h-8 w-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No assigned orders in queue</p>
            <p className="text-xs text-slate-400 mt-1">
              When master tailor orders or garment items are assigned to you, they will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {stats.recent_assigned_orders.map((o) => (
              <div
                key={o.id}
                onClick={() => navigate(`/tailor/orders/${o.id}`)}
                className="flex items-center justify-between p-3 rounded-sm border border-slate-100 hover:border-slate-200 hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className=" font-bold text-xs text-slate-900">
                      {o.order_number}
                    </span>
                    <OrderStatusBadge status={o.status} />
                    <OrderPriorityBadge priority={o.priority} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Customer: <span className="font-medium text-slate-800">{o.customer_name}</span> &bull; {o.my_item_count} {o.my_item_count === 1 ? 'garment' : 'garments'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right text-xs">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      Due {formatDate(o.due_date)}
                    </span>
                  </div>

                  <span className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5">
                    View
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
