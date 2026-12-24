
import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Plus,
  ChevronRight,
  ChevronLeft,
  X,
  AlertCircle,
  Package,
  Calendar,
} from "lucide-react";
import { getOrders } from "@/api/order.api";
import type { OrderStatus, OrderPriority } from "@/types/order";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  OrderPriorityBadge,
} from "@/components/orders/OrderBadges";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Input } from "@/components/ui/Input";
import { formatCurrency } from "@/utils/currency";
import { Select } from "@/components/ui/Select";

const STATUS_OPTIONS: { value: OrderStatus | ""; label: string }[] = [
  { value: "", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "working", label: "Working" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const PRIORITY_OPTIONS: { value: OrderPriority | ""; label: string }[] = [
  { value: "", label: "All Priorities" },
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
];

export const OrderListPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Determine current portal base path (/admin or /tailor)
  const isTailor = location.pathname.startsWith("/tailor");
  const basePath = isTailor ? "/tailor" : "/admin";

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<OrderPriority | "">("");

  // TanStack Query for Orders
  const { data, isLoading, isError, error, refetch, isPlaceholderData } =
    useQuery({
      queryKey: [
        "orders",
        {
          page,
          limit,
          search: searchQuery,
          status: statusFilter,
          priority: priorityFilter,
        },
      ],
      queryFn: () =>
        getOrders({
          page,
          limit,
          search: searchQuery || undefined,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
        }),
      placeholderData: (previousData) => previousData,
    });

  const orders = data?.orders ?? [];
  const pagination = data?.pagination;

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setStatusFilter("");
    setPriorityFilter("");
    setPage(1);
  };

  const handleRowClick = (orderId: string) => {
    navigate(`${basePath}/orders/${orderId}`);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const isFiltersActive = Boolean(
    searchQuery || statusFilter || priorityFilter,
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Order overview
        </h1>

        {!isTailor && (
          <Button
            onClick={() => navigate(`${basePath}/orders/new`)}
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            className="self-start sm:self-auto shrink-0"
          >
            Create Order
          </Button>
        )}
      </div>

      {/* Orders Container */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Table Toolbar */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
        >
          {/* Search Box */}
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <Input
              type="text"
              placeholder="Search by order #, customer, or phone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-10 pl-9 pr-9"
            />

            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                title="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* Status Filter */}
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as OrderStatus | "");
                setPage(1);
              }}
              className="w-full cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:w-auto"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            {/* Priority Filter */}
            <Select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as OrderPriority | "");
                setPage(1);
              }}
              className="w-full cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:w-auto"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            {/* Reset Filters */}
            {isFiltersActive && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="whitespace-nowrap px-2 py-2 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
              >
                Reset filters
              </button>
            )}
          </div>
        </form>

        {/* Loading Spinner */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center p-12 text-slate-400">
            <Spinner size="lg" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Loading orders...
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && isError && (
          <div className="flex flex-col items-center justify-center p-6 text-center text-rose-800">
            <AlertCircle className="mb-2 h-8 w-8 text-rose-600" />
            <p className="text-sm font-semibold">Failed to load orders</p>
            <p className="mt-1 max-w-sm text-xs text-rose-700">
              {error instanceof Error ? error.message : "An error occurred."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="mt-4"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !isError && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Package className="h-6 w-6" />
            </div>

            <h3 className="text-base font-semibold text-slate-900">
              No orders found
            </h3>

            <p className="mt-1 max-w-sm text-xs text-slate-500 sm:text-sm">
              {isFiltersActive
                ? "No tailoring orders match your current filter criteria."
                : "No orders have been recorded in the system yet."}
            </p>

            <div className="mt-5 flex gap-2">
              {isFiltersActive ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </Button>
              ) : (
                !isTailor && (
                  <Button
                    onClick={() => navigate(`${basePath}/orders/new`)}
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Create First Order
                  </Button>
                )
              )}
            </div>
          </div>
        )}

        {/* Orders Table */}
        {!isLoading && !isError && orders.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead className="text-right">Net Payable</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {orders.map((order) => (
                  <TableRow
                    key={order.id}
                    onClick={() => handleRowClick(order.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/80"
                  >
                    {/* Order Number & Items */}
                    <TableCell>
                      <div>
                        <p className="font-bold text-slate-900 transition-colors hover:text-indigo-600">
                          {order.order_number}
                        </p>
                        <span className="mt-0.5 inline-block text-xs text-slate-400">
                          {order.item_count}{" "}
                          {order.item_count === 1 ? "garment" : "garments"}
                        </span>
                      </div>
                    </TableCell>

                    {/* Customer */}
                    <TableCell>
                      <div>
                        <p className="text-xs font-semibold text-slate-800 sm:text-sm">
                          {order.customer_name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {order.customer_phone}
                        </p>
                      </div>
                    </TableCell>

                    {/* Workflow Status */}
                    <TableCell>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>

                    {/* Priority */}
                    <TableCell>
                      <OrderPriorityBadge priority={order.priority} />
                    </TableCell>

                    {/* Due Date */}
                    <TableCell className="text-xs text-slate-600 sm:text-sm">
                      <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatDate(order.due_date)}
                      </span>
                    </TableCell>

                    {/* Net Amount */}
                    <TableCell className="text-right text-xs font-bold text-slate-900 sm:text-sm">
                      {formatCurrency(order.net_payable)}
                    </TableCell>

                    {/* Payment Status */}
                    <TableCell>
                      <PaymentStatusBadge status={order.payment_status} />
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <div
                        className="flex items-center justify-end"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleRowClick(order.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 hover:text-indigo-800"
                          title="View Order Details"
                        >
                          <span>Details</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && !isError && pagination && pagination.totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:text-sm">
            <p>
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {(pagination.page - 1) * pagination.limit + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-slate-900">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">
                {pagination.total}
              </span>{" "}
              orders
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={pagination.page <= 1 || isPlaceholderData}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Previous
              </Button>

              <span className="px-2 text-xs font-medium text-slate-700">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((prev) => Math.min(prev + 1, pagination.totalPages))
                }
                disabled={
                  pagination.page >= pagination.totalPages || isPlaceholderData
                }
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
