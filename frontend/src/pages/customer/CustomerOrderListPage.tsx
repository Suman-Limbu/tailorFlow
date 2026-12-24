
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
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          My orders
        </h1>

        <div className="flex items-center gap-2">
          {isFetching && (
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <Spinner size="sm" />
              Updating...
            </span>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            leftIcon={
              <RotateCcw
                className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
              />
            }
          >
            Refresh
          </Button>
        </div>
      </header>

      {/* Orders List Card */}
      <Card className="space-y-0 overflow-hidden border border-slate-200 bg-white p-0 shadow-none">
        {/* Status Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 p-4">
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
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <Spinner size="lg" />
            <p className="mt-3 text-xs font-medium text-slate-500">
              Loading your orders...
            </p>
          </div>
        ) : isError ? (
          /* Error State */
          <div className="p-8 text-center text-rose-800">
            <AlertCircle className="mx-auto mb-2 h-8 w-8 text-rose-600" />
            <p className="text-sm font-semibold">Failed to Load Orders</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-rose-600">
              {error instanceof Error
                ? error.message
                : 'Could not fetch your orders.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="mt-4"
            >
              Retry
            </Button>
          </div>
        ) : !ordersData || ordersData.orders.length === 0 ? (
          /* Empty State */
          <div className="py-16 text-center text-slate-400">
            <Package className="mx-auto mb-2 h-10 w-10 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              No orders found
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
              {statusFilter
                ? 'No orders found matching the selected status filter.'
                : 'You do not have any active tailoring orders yet. Orders placed at the tailoring shop will automatically show up here.'}
            </p>
          </div>
        ) : (
          /* Orders Table */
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
                    className="cursor-pointer transition-colors hover:bg-slate-50/80"
                  >
                    {/* Order Number */}
                    <TableCell>
                      <span className="block text-xs font-bold text-slate-900 sm:text-sm">
                        {o.order_number}
                      </span>
                      <OrderPriorityBadge priority={o.priority} />
                    </TableCell>

                    {/* Status Badge */}
                    <TableCell>
                      <OrderStatusBadge status={o.status} />
                    </TableCell>

                    {/* Placed Date */}
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {formatDate(o.created_at)}
                    </TableCell>

                    {/* Due Date */}
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{formatDate(o.due_date)}</span>
                      </div>
                    </TableCell>

                    {/* Garments Count */}
                    <TableCell className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {o.item_count}
                      </span>{' '}
                      {o.item_count === 1 ? 'garment' : 'garments'}
                    </TableCell>

                    {/* Net Payable */}
                    <TableCell className="whitespace-nowrap text-right text-xs font-bold text-slate-900 sm:text-sm">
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
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:flex-row">
            <span>
              Showing {ordersData.orders.length} of{' '}
              {ordersData.pagination.total} orders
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
                Page {ordersData.pagination.page} of{' '}
                {ordersData.pagination.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) =>
                    Math.min(ordersData.pagination.totalPages, p + 1),
                  )
                }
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
