import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Calendar,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { getCustomerOrders } from '@/api/customerOrder.api';
import type { PaginatedCustomerOrders } from '@/types/customerOrder';
import type { OrderStatus } from '@/types/order';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  OrderPriorityBadge,
} from '@/components/orders/OrderBadges';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { formatCurrency } from '@/utils/currency';

const STATUS_FILTERS: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: 'All Orders' },
  { value: 'pending', label: 'Pending' },
  { value: 'working', label: 'Working' },
  { value: 'completed', label: 'Completed' },
];

export const CustomerOrderListPage: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: ordersData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<PaginatedCustomerOrders>({
    queryKey: ['customer-orders', { page, limit, status: statusFilter }],
    queryFn: () =>
      getCustomerOrders({
        page,
        limit,
        status: statusFilter || undefined,
      }),
  });

  const formatDate = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <Package className="h-6 w-6 text-indigo-600" />
              My Orders & Garments
            </h1>
            {isFetching && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Spinner size="sm" />
                Updating...
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Track live manufacturing progress, view garment specifications, and check balance receipts
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          leftIcon={<RotateCcw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />}
        >
          Refresh
        </Button>
      </div>

      {/* Status Filter Tab Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((tab) => {
          const isActive = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Orders List Card */}
      <Card className="p-5 border-slate-200 space-y-4">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="lg" />
            <p className="text-xs text-slate-500 mt-3 font-medium">Loading your orders...</p>
          </div>
        ) : isError ? (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
            <p className="text-sm font-semibold">Failed to Load Orders</p>
            <p className="text-xs text-rose-600 mt-1 max-w-sm mx-auto">
              {error instanceof Error ? error.message : 'Could not fetch your orders.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
              Retry
            </Button>
          </div>
        ) : !ordersData || ordersData.orders.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Package className="mx-auto h-10 w-10 text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No orders found</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
              {statusFilter
                ? 'No orders found matching the selected status filter.'
                : 'You do not have any active tailoring orders yet. Orders placed at the tailoring shop will automatically show up here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order Number</TableHead>
                  <TableHead>Production Stage</TableHead>
                  <TableHead>Placed Date</TableHead>
                  <TableHead>Target Due Date</TableHead>
                  <TableHead>Garments</TableHead>
                  <TableHead className="text-right">Net Payable</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordersData.orders.map((o) => (
                  <TableRow
                    key={o.id}
                    onClick={() => navigate(`/customer/orders/${o.id}`)}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    {/* Order Number */}
                    <TableCell>
                      <span className="font-bold text-slate-900 block text-xs sm:text-sm">
                        {o.order_number}
                      </span>
                      <OrderPriorityBadge priority={o.priority} />
                    </TableCell>

                    {/* Status Badge */}
                    <TableCell>
                      <OrderStatusBadge status={o.status} />
                    </TableCell>

                    {/* Placed Date */}
                    <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(o.created_at)}
                    </TableCell>

                    {/* Due Date */}
                    <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{formatDate(o.due_date)}</span>
                      </div>
                    </TableCell>

                    {/* Garments Count */}
                    <TableCell className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">{o.item_count}</span>{' '}
                      {o.item_count === 1 ? 'garment' : 'garments'}
                    </TableCell>

                    {/* Net Payable */}
                    <TableCell className="text-right font-bold text-xs sm:text-sm text-slate-900 whitespace-nowrap">
                      {formatCurrency(o.net_payable)}
                    </TableCell>

                    {/* Payment Status */}
                    <TableCell>
                      <PaymentStatusBadge status={o.payment_status} />
                    </TableCell>

                    {/* Action */}
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/customer/orders/${o.id}`);
                        }}
                        className="text-xs text-indigo-600 hover:text-indigo-800"
                        rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination Controls */}
        {ordersData && ordersData.pagination.totalPages > 1 && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {ordersData.orders.length} of {ordersData.pagination.total} orders
            </span>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Previous
              </Button>

              <span className="font-medium text-slate-700">
                Page {ordersData.pagination.page} of {ordersData.pagination.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(ordersData.pagination.totalPages, p + 1))}
                disabled={page >= ordersData.pagination.totalPages}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
