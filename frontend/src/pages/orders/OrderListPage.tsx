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
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isTailor ? "Assigned Garments & Orders" : "Order Management"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isTailor
              ? "Track cutting, stitching, and progress for your assigned tailoring orders"
              : "Create, monitor production progress, and track customer orders"}
          </p>
        </div>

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

      {/* Filter and Search Bar */}

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col md:flex-row justify-between md:items-center gap-4 md:gap-0 "
      >
        {/* Search Box */}
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            placeholder="Search by order #, customer, or phone..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className=" h-10 pl-9 pr-9 max-w-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearchQuery("");
                setPage(1);
              }}
              className="absolute right-18 top-1/2 -translate-y-1/2 rounded-full bg-gray-200 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
              title="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex justify-between gap-2 w-full max-w-xs">
          {/* Status Filter */}
          <div className="max-w-1/2 ">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as OrderStatus | "");
                setPage(1);
              }}
              className=" rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 cursor-pointer"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          {/* Priority Filter & Filter Action */}
          <div className="max-w-1/2">
            <Select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as OrderPriority | "");
                setPage(1);
              }}
              className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 cursor-pointer"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            {/* <Button type="submit" variant="secondary" size="md">
            Filter
          </Button> */}
          </div>
        </div>
      </form>

      {isFiltersActive && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Filtered view active</span>
          <button
            type="button"
            onClick={handleClearFilters}
            className="text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      )}

      {/* Orders Container */}
      <div className="space-y-4">
        {/* Loading Spinner */}
        {isLoading && (
          <div className="rounded-sm border border-slate-200 bg-white p-12 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="lg" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Loading orders...
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && isError && (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-6 flex flex-col items-center justify-center text-center text-rose-800">
            <AlertCircle className="h-8 w-8 text-rose-600 mb-2" />
            <p className="font-semibold text-sm">Failed to load orders</p>
            <p className="text-xs text-rose-700 mt-1 max-w-sm">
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
          <div className="rounded-sm border border-slate-200 bg-white p-12 flex flex-col items-center justify-center text-center">
            <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <Package className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              No orders found
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-sm">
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
                  className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                >
                  {/* Order Number & Items */}
                  <TableCell>
                    <div>
                      <p className=" font-bold text-slate-900 hover:text-indigo-600 transition-colors">
                        {order.order_number}
                      </p>
                      <span className="inline-block text-xs text-slate-400 mt-0.5">
                        {order.item_count}{" "}
                        {order.item_count === 1 ? "garment" : "garments"}
                      </span>
                    </div>
                  </TableCell>

                  {/* Customer */}
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800 text-xs sm:text-sm">
                        {order.customer_name}
                      </p>
                      <p className=" text-xs text-slate-400 mt-0.5">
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
                  <TableCell className="text-xs sm:text-sm text-slate-600">
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDate(order.due_date)}
                    </span>
                  </TableCell>

                  {/* Net Amount */}
                  <TableCell className="text-right font-bold text-slate-900 text-xs sm:text-sm">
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-sm transition-colors cursor-pointer"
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
        )}

        {/* Pagination Bar */}
        {!isLoading && !isError && pagination && pagination.totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 py-1 text-xs sm:text-sm text-slate-600">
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

              <span className="text-xs font-medium px-2 text-slate-700">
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
