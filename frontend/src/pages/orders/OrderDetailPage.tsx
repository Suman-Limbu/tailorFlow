import React, { useState } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  AlertCircle,
  Ruler,
  CheckCircle2,
  ChevronRight,
  User,
  Phone,
  Mail,
  ShieldAlert,
  CreditCard,
  Plus,
  RotateCcw,
  UserMinus,
  ChevronLeft,
  Pencil,
  MessageCircle,
} from "lucide-react";
import {
  getOrderById,
  changeOrderStatus,
  assignItemTailor,
} from "@/api/order.api";
import { getOrderPayments } from "@/api/payment.api";
import type { OrderStatus, OrderDetail } from "@/types/order";
import type { OrderPaymentSummary, Payment } from "@/types/payment";
import { useAuth } from "@/context/AuthContext";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  OrderPriorityBadge,
} from "@/components/orders/OrderBadges";
import { formatOrderStatusLabel } from "@/utils/orderStatus";
import { RecordPaymentModal } from "@/components/payments/RecordPaymentModal";
import { RecordRefundModal } from "@/components/payments/RecordRefundModal";
import { AssignTailorModal } from "@/components/orders/AssignTailorModal";
import { formatCurrency } from "@/utils/currency";
import { buildWhatsAppOrderCompletedUrl } from "@/utils/whatsapp";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/Table";

// State machine definition matching backend rules
const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["working", "cancelled"],
  working: ["completed", "pending", "cancelled"],
  completed: [],
  cancelled: [],
};

function formatPaymentMethod(method: string): string {
  switch (method) {
    case "cash":
      return "Cash";
    case "card":
      return "Credit / Debit Card";
    case "upi_qr":
      return "UPI / QR";
    case "bank_transfer":
      return "Bank Transfer";
    case "other":
      return "Other";
    default:
      return method;
  }
}

export const OrderDetailPage: React.FC = () => {
  const { id: orderId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  // Base Path
  const isTailor = location.pathname.startsWith("/tailor");
  const basePath = isTailor ? "/tailor" : "/admin";

  // Status transition modal state
  const [transitionTarget, setTransitionTarget] = useState<OrderStatus | null>(
    null,
  );
  const [transitionComment, setTransitionComment] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  // Payment modals state
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [refundPayment, setRefundPayment] = useState<Payment | null>(null);

  // Tailor Assignment modal state
  const [assignModalItem, setAssignModalItem] = useState<{
    id: string;
    name: string;
    tailorId?: string | null;
    tailorName?: string | null;
  } | null>(null);

  // 1. Fetch Order Details
  const {
    data: order,
    isLoading: orderLoading,
    isError: orderError,
    error: orderErrObj,
    refetch: refetchOrder,
  } = useQuery<OrderDetail>({
    queryKey: ["order", orderId],
    queryFn: () => {
      if (!orderId) throw new Error("Order ID is required.");
      return getOrderById(orderId);
    },
    enabled: Boolean(orderId),
  });

  // 2. Fetch Payment Summary & Transactions Ledger
  const {
    data: paymentSummary,
    isLoading: paymentsLoading,
    isError: paymentsError,
    error: paymentsErrObj,
    refetch: refetchPayments,
  } = useQuery<OrderPaymentSummary>({
    queryKey: ["order-payments", orderId],
    queryFn: () => {
      if (!orderId) throw new Error("Order ID is required.");
      return getOrderPayments(orderId);
    },
    enabled: Boolean(orderId),
  });

  // Mutation: Change Order Status
  const statusMutation = useMutation({
    mutationFn: async ({
      status,
      comments,
    }: {
      status: OrderStatus;
      comments?: string;
    }) => {
      if (!orderId) throw new Error("Order ID is required.");
      return changeOrderStatus(orderId, {
        status,
        comments: comments?.trim() || null,
      });
    },
    onSuccess: () => {
      setActionError(null);
      setTransitionTarget(null);
      setTransitionComment("");
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : "Failed to update order status.";
      setActionError(message);
    },
  });

  // Mutation: Unassign Tailor from Garment Item
  const unassignMutation = useMutation({
    mutationFn: async (itemId: string) => {
      if (!orderId) throw new Error("Order ID is required.");
      return assignItemTailor(orderId, itemId, null);
    },
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : "Failed to unassign tailor.";
      setActionError(message);
    },
  });

  const handleOpenTransitionModal = (target: OrderStatus) => {
    setActionError(null);
    setTransitionComment("");
    setTransitionTarget(target);
  };

  const handleConfirmTransition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transitionTarget) return;

    statusMutation.mutate({
      status: transitionTarget,
      comments: transitionComment,
    });
  };

  const formatDate = (date?: string | null) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDateTime = (date?: string | null) => {
    if (!date) return "—";

    return new Date(date).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // -------------------------------------------------------------------------
  // Loading State
  // -------------------------------------------------------------------------
  if (orderLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-400">
        <Spinner size="lg" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading order details...
        </p>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Error State
  // -------------------------------------------------------------------------
  if (orderError || !order) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`${basePath}/orders`)}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Orders
        </Button>
        <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
          <h2 className="text-base font-semibold">Order Not Found</h2>
          <p className="mt-1 text-xs sm:text-sm text-rose-700 max-w-sm mx-auto">
            {orderErrObj instanceof Error
              ? orderErrObj.message
              : "Could not retrieve this order."}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchOrder()}
            className="mt-4"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
  const isCancelled = order.status.toLowerCase() === "cancelled";
  const balanceDue = paymentSummary
    ? Number(paymentSummary.balance_due)
    : Math.max(0, Number(order.net_payable) - Number(order.paid_amount));
  const paidAmount = paymentSummary
    ? Number(paymentSummary.paid_amount)
    : Number(order.paid_amount);
  const isWalkInCustomer = order.customer.user_id === null;
  const whatsappUrl =
    order.status === "completed" && isWalkInCustomer
      ? buildWhatsAppOrderCompletedUrl({
          phone: order.customer.phone,
          customerName: order.customer.full_name,
          orderNumber: order.order_number,
          balanceDue,
        })
      : null;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`${basePath}/orders`)}
            aria-label="Back to orders"
            className="text-gray-500 hover:text-primary cursor-pointer"
          >
            <ChevronLeft size={24} strokeWidth={1} />
          </button>

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h1 className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-slate-800">
                {order.order_number}
              </h1>
              <div className="flex gap-2">
                <OrderStatusBadge status={order.status} />
                <OrderPriorityBadge priority={order.priority} />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Placed on {formatDateTime(order.created_at)}
              {order.created_by_name && ` by ${order.created_by_name}`}
            </p>
          </div>
        </div>

        {/* Action Buttons for Allowed Transitions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {allowedTransitions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {allowedTransitions.map((nextStatus) => {
                const isCancel = nextStatus === "cancelled";
                return (
                  <Button
                    key={nextStatus}
                    type="button"
                    variant={isCancel ? "danger" : "primary"}
                    size="sm"
                    onClick={() => handleOpenTransitionModal(nextStatus)}
                    className="font-bold "
                  >
                    {isCancel
                      ? "Cancel Order"
                      : `Move to: ${formatOrderStatusLabel(nextStatus)}`}
                  </Button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2">
                {isCancelled ? (
                  <>
                    <AlertCircle className="h-4 w-4 text-rose-600" />
                    <span className="text-xs font-semibold text-slate-600">
                      Order cancelled
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-semibold text-slate-600">
                      All steps completed
                    </span>
                  </>
                )}
              </div>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Notify via WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action Error Banner */}
      {actionError && (
        <div className="flex items-center gap-2 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* Two-column layout: main content (left) + summary sidebar (right)    */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* ================================================================= */}
        {/* LEFT COLUMN                                                       */}
        {/* ================================================================= */}
        <div className="lg:col-span-2 space-y-8 min-w-0">
          {/* PART A: Garment Items, Progress & Tailor Assignment */}
          <div className="space-y-4">
            <div className="space-y-4">
              {order.items.map((item, idx) => (
                <Card key={item.id} className="p-5 border-slate-200 space-y-4">
                  <div className="flex justify-between">
                    <h2 className="text-lg font-bold text-slate-800">
                      Garment {order.items.length > 1 ? "Items" : "Item"}
                    </h2>

                    {/* Item-level Workflow Status & Tailor Assignment Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* <OrderStatusBadge status={item.item_status} /> */}

                      {/* Tailor Assignment Status */}
                      {item.assigned_tailor_name ? (
                        <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
                          <span className="text-xs text-slate-500">
                            Tailor:
                          </span>

                          <span className="text-xs font-semibold text-slate-800">
                            {item.assigned_tailor_name}
                          </span>

                          {isAdmin && (
                            <div className="flex items-center gap-0.5 ml-1 border-l border-slate-200 pl-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setAssignModalItem({
                                    id: item.id,
                                    name: item.item_name,
                                    tailorId: item.assigned_tailor_id,
                                    tailorName: item.assigned_tailor_name,
                                  })
                                }
                                className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                                title="Change tailor"
                                aria-label="Change tailor"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => unassignMutation.mutate(item.id)}
                                disabled={unassignMutation.isPending}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Unassign tailor"
                                aria-label="Unassign tailor"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Badge variant="neutral" size="sm">
                            Unassigned
                          </Badge>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              type="button"
                              onClick={() =>
                                setAssignModalItem({
                                  id: item.id,
                                  name: item.item_name,
                                  tailorId: null,
                                  tailorName: null,
                                })
                              }
                              className="text-emerald-600 hover:text-emerald-800 rounded-sm hover:bg-emerald-50 transition-colors cursor-pointer leading-none text-xs"
                              title="Assign tailor to this garment"
                            >
                              Assign
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex justify-between w-full">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-800">
                          {idx + 1}.
                        </span>
                        <div className="flex  gap-2">
                          <Badge variant="neutral" size="sm">
                            <span className="capitalize">
                              {item.garment_type}
                            </span>
                          </Badge>
                          <h3 className="font-semibold text-base text-slate-800">
                            {item.item_name}
                          </h3>
                        </div>
                      </div>

                      <p className="text-xs font-semibold tracking-wide text-slate-600 mt-1">
                        Qty:{" "}
                        <span className="font-normal text-slate-800">
                          {item.quantity}
                        </span>{" "}
                      </p>
                    </div>
                  </div>

                  {/* Fabric & Instructions */}
                  {(item.fabric_details || item.special_instructions) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-sm border border-slate-200/60">
                      {item.fabric_details && (
                        <div>
                          <span className="font-semibold text-slate-700">
                            Fabric:{" "}
                          </span>
                          <span className="text-slate-600">
                            {item.fabric_details}
                          </span>
                        </div>
                      )}
                      {item.special_instructions && (
                        <div>
                          <span className="font-semibold text-slate-700">
                            Instructions:{" "}
                          </span>
                          <span className="text-slate-600">
                            {item.special_instructions}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Immutable Measurement Snapshot */}
                  <div className="rounded-sm border border-indigo-100 bg-indigo-50/20 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-semibold text-slate-800 flex items-center gap-1.5">
                        <Ruler className="h-3.5 w-3.5 text-slate-600" />
                        Measurements
                      </span>
                      {item.snapshot?.captured_at && (
                        <span className="text-xs text-slate-400">
                          Captured: {formatDate(item.snapshot.captured_at)}
                        </span>
                      )}
                    </div>

                    {item.snapshot && item.snapshot.snapshot_data ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                        {Object.entries(item.snapshot.snapshot_data).map(
                          ([dim, val]) => (
                            <div
                              key={dim}
                              className="bg-white border border-slate-200 rounded p-2 text-center shadow-2xs"
                            >
                              <span className="text-xs text-slate-500 capitalize block truncate">
                                {dim.replace(/_/g, " ")}
                              </span>
                              <span className="font-bold text-sm text-slate-800 mt-0.5 block">
                                {val}
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        No custom measurement profile or snapshot was attached
                        to this item.
                      </p>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* PART B: Payments & Refunds Ledger */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    Payments & Financial Ledger
                  </h2>
                  {paymentSummary?.payments && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                      {paymentSummary.payments.length}
                    </span>
                  )}
                </div>
              </div>

              {isAdmin && balanceDue > 0 && !isCancelled && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setRecordPaymentOpen(true)}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Record Payment
                </Button>
              )}
            </div>

            {/* Financial Metrics Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card className="p-3.5 border-slate-200 bg-white">
                <span className="text-xs font-medium text-slate-500 block">
                  Net Payable
                </span>
                <span className="font-bold text-base sm:text-lg text-slate-800 mt-0.5 block">
                  {formatCurrency(
                    paymentSummary?.net_payable ?? order.net_payable,
                  )}
                </span>
              </Card>

              <Card className="p-3.5 border-slate-200 bg-white">
                <span className="text-xs font-medium text-emerald-700 block">
                  Gross Collected
                </span>
                <span className="font-bold text-base sm:text-lg text-emerald-700 mt-0.5 block">
                  {formatCurrency(
                    paymentSummary?.gross_collected ?? order.paid_amount,
                  )}
                </span>
              </Card>

              <Card className="p-3.5 border-slate-200 bg-white">
                <span className="text-xs font-medium text-rose-600 block">
                  Total Refunded
                </span>
                <span className="font-bold text-base sm:text-lg text-rose-600 mt-0.5 block">
                  {formatCurrency(paymentSummary?.total_refunded ?? 0)}
                </span>
              </Card>

              <Card className="p-3.5 border-slate-200 bg-indigo-50/50">
                <span className="text-xs font-medium text-indigo-900 block">
                  Balance Due
                </span>
                <span className="font-bold text-base sm:text-lg text-indigo-700 mt-0.5 block">
                  {formatCurrency(balanceDue)}
                </span>
              </Card>
            </div>

            {/* Payments Table / Loading / Empty State */}
            {paymentsLoading ? (
              <div className="rounded-sm border border-slate-200 bg-white p-8 flex flex-col items-center justify-center text-slate-400">
                <Spinner size="md" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  Loading payment transactions...
                </p>
              </div>
            ) : paymentsError ? (
              <div className="rounded-sm border border-rose-200 bg-rose-50 p-6 text-center text-rose-800">
                <AlertCircle className="mx-auto h-6 w-6 text-rose-600 mb-1" />
                <p className="text-sm font-semibold">
                  Failed to load payment history
                </p>
                <p className="text-xs text-rose-600 mt-0.5">
                  {paymentsErrObj instanceof Error
                    ? paymentsErrObj.message
                    : "Could not fetch payments."}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetchPayments()}
                  className="mt-3"
                >
                  Retry
                </Button>
              </div>
            ) : !paymentSummary || paymentSummary.payments.length === 0 ? (
              <div className="rounded-sm border border-dashed border-slate-300 bg-white p-8 flex flex-col items-center justify-center text-center">
                <CreditCard className="h-8 w-8 text-slate-300 mb-2" />
                <h3 className="text-sm font-semibold text-slate-800">
                  No payments recorded yet
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 max-w-sm">
                  This order currently has no recorded deposits or payments.
                </p>
                {isAdmin && balanceDue > 0 && !isCancelled && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRecordPaymentOpen(true)}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    className="mt-3"
                  >
                    Record First Payment
                  </Button>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Recorded By</TableHead>
                    {isAdmin && (
                      <TableHead className="text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentSummary.payments.map((p) => {
                    const isRefund = p.payment_type === "refund";
                    const formattedAmt = isRefund
                      ? `-${formatCurrency(p.amount)}`
                      : `+${formatCurrency(p.amount)}`;

                    return (
                      <TableRow key={p.id}>
                        {/* Timestamp */}
                        <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(p.created_at)}
                        </TableCell>

                        {/* Classification */}
                        <TableCell>
                          <span
                            className={`inline-block px-2 py-0.5 text-xs font-semibold rounded capitalize ${
                              isRefund
                                ? "bg-rose-500/10 text-rose-600 rounded-full"
                                : p.payment_type === "final"
                                  ? "bg-emerald-500/10 text-emerald-600 rounded-full"
                                  : "bg-indigo-500/10 text-indigo-600 rounded-full"
                            }`}
                          >
                            {p.payment_type}
                          </span>
                        </TableCell>

                        {/* Amount */}
                        <TableCell
                          className={`text-right font-bold text-xs sm:text-sm ${
                            isRefund ? "text-rose-600" : "text-emerald-700"
                          }`}
                        >
                          {formattedAmt}
                        </TableCell>

                        {/* Method */}
                        <TableCell className="text-xs text-slate-700">
                          {formatPaymentMethod(p.payment_method)}
                        </TableCell>

                        {/* Reference */}
                        <TableCell className="text-xs text-slate-500">
                          {p.transaction_reference || "—"}
                        </TableCell>

                        {/* Recorded By */}
                        <TableCell className="text-xs text-slate-600">
                          {p.recorded_by_name || "Staff User"}
                        </TableCell>

                        {/* Actions: Issue Refund */}
                        {isAdmin && (
                          <TableCell className="text-right">
                            {!isRefund && paidAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => setRefundPayment(p)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 px-2 py-1 rounded transition-colors cursor-pointer"
                                title="Issue refund against this transaction"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Refund</span>
                              </button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Production Audit Trail & Status History */}
          {order.status_history && order.status_history.length > 0 && (
            <Card className="p-5 border-slate-200 space-y-3">
              <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
                Production Audit{" "}
                {order.status_history.length > 1 ? "Trails" : "Trail"}
              </h2>

              <div className="space-y-3">
                {order.status_history.map((hist) => (
                  <div
                    key={hist.id}
                    className="flex items-start justify-between gap-3 text-xs pb-3 border-b border-slate-100 last:border-b-0"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        {hist.previous_status && (
                          <>
                            <span className="text-slate-500 line-through">
                              {formatOrderStatusLabel(hist.previous_status)}
                            </span>
                            <span className="text-slate-400">&rarr;</span>
                          </>
                        )}
                        <span className="font-bold text-slate-800">
                          {formatOrderStatusLabel(hist.new_status)}
                        </span>
                      </div>

                      {hist.comments && (
                        <p className="text-slate-600 mt-1 italic">
                          &ldquo;{hist.comments}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0 text-slate-400">
                      <p className="font-medium text-slate-600">
                        {hist.changed_by_name || "Staff User"}
                      </p>
                      <p className="mt-0.5">
                        {formatDateTime(hist.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* ================================================================= */}
        {/* RIGHT COLUMN (sidebar): customer, financials, notes               */}
        {/* ================================================================= */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          {/* Customer & Tailor Card */}
          <Card className="p-5 border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className=" text-base font-semibold text-slate-800 ">
                Customer Info
              </h2>

              <Link
                to={`${basePath}/customers/${order.customer.id}`}
                className="text-xs font-medium  flex items-center gap-0.5"
              >
                View Profile
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <p className="flex items-center gap-2 text-slate-600 text-base">
                <User className="h-4 w-4" />
                {order.customer.full_name}
              </p>

              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="h-3.5 w-3.5 " />
                <a
                  href={`tel:${order.customer.phone}`}
                  className=" hover:underline"
                >
                  {order.customer.phone}
                </a>
              </div>

              {order.customer.email && (
                <div className="flex items-center gap-2 text-slate-600">
                  <Mail className="h-3.5 w-3.5 " />
                  <a
                    href={`mailto:${order.customer.email}`}
                    className=" hover:underline break-all"
                  >
                    {order.customer.email}
                  </a>
                </div>
              )}

              {order.assigned_tailor_name && (
                <div className="pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-400">Order Master Tailor: </span>
                  <span className="font-semibold text-slate-800">
                    {order.assigned_tailor_name}
                  </span>
                </div>
              )}
            </div>
          </Card>

          {/* Financial & Schedule Breakdown Card */}
          <Card className="p-5 border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-800 flex items-center gap-1.5">
                Financial & Due Dates
              </h2>
              <PaymentStatusBadge status={order.payment_status} />
            </div>

            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-3 text-slate-600">
                <span>Due Date:</span>
                <span className="font-medium text-slate-800">
                  {formatDate(order.due_date)}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-slate-600">
                <span>Order Subtotal:</span>
                <span className="font-medium text-slate-800">
                  {formatCurrency(order.total_amount)}
                </span>
              </div>

              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between gap-3 text-rose-600">
                  <span>Discount Applied:</span>
                  <span className="font-medium">
                    -{formatCurrency(order.discount_amount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between gap-3 text-slate-800 font-bold border-t border-slate-100 pt-2">
                <span>Net Payable:</span>
                <span>{formatCurrency(order.net_payable)}</span>
              </div>

              <div className="flex justify-between gap-3 text-emerald-700 font-bold pb-3 border-b border-slate-100">
                <span>Paid Amount:</span>
                <span className="font-semibold">
                  {formatCurrency(paidAmount)}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-slate-800 font-bold ">
                <span>Remaining Balance:</span>
                <span className="text-indigo-700">
                  {formatCurrency(balanceDue)}
                </span>
              </div>
            </div>
          </Card>

          {/* General Notes if present */}
          {order.notes && (
            <Card className="p-4 border-slate-200 bg-amber-50/40">
              <h3 className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-1">
                Order Notes / Special Requests
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {order.notes}
              </p>
            </Card>
          )}
        </aside>
      </div>

      {/* =================================================================== */}
      {/* Modals & Dialogs                                                    */}
      {/* =================================================================== */}

      {/* Status Transition Modal */}
      <Modal
        isOpen={Boolean(transitionTarget)}
        onClose={() => setTransitionTarget(null)}
        title={`Confirm Status Transition: ${transitionTarget ? formatOrderStatusLabel(transitionTarget) : ""}`}
        description="Advance or adjust the tailoring workflow status of this order."
        size="md"
      >
        <form onSubmit={handleConfirmTransition} className="space-y-4">
          {actionError && (
            <div className="flex items-center gap-2 rounded bg-rose-50 p-2.5 text-xs text-rose-700 border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          {transitionTarget === "cancelled" && (
            <div className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
              <span>
                Warning: Cancelling this order is a terminal action. Active
                garment work will be halted.
              </span>
            </div>
          )}

          <div className="w-full flex flex-col gap-1.5 text-left">
            <label
              htmlFor="transition-comment"
              className="text-sm font-medium text-slate-700"
            >
              Transition Note / Comments (Optional)
            </label>
            <textarea
              id="transition-comment"
              rows={3}
              placeholder="e.g. Cutting phase completed; moving fabric to master tailor for stitching..."
              value={transitionComment}
              onChange={(e) => setTransitionComment(e.target.value)}
              className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTransitionTarget(null)}
              disabled={statusMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={transitionTarget === "cancelled" ? "danger" : "primary"}
              isLoading={statusMutation.isPending}
              disabled={statusMutation.isPending}
            >
              Confirm Transition
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      {orderId && (
        <RecordPaymentModal
          isOpen={recordPaymentOpen}
          onClose={() => setRecordPaymentOpen(false)}
          orderId={orderId}
          orderNumber={order.order_number}
          balanceDue={balanceDue}
          currentPaid={paidAmount}
        />
      )}

      {/* Record Refund Modal */}
      {orderId && (
        <RecordRefundModal
          isOpen={Boolean(refundPayment)}
          onClose={() => setRefundPayment(null)}
          orderId={orderId}
          payment={refundPayment}
          orderPaidAmount={paidAmount}
        />
      )}

      {/* Assign Tailor Modal */}
      {assignModalItem && order && (
        <AssignTailorModal
          isOpen={Boolean(assignModalItem)}
          onClose={() => setAssignModalItem(null)}
          orderId={order.id}
          itemId={assignModalItem.id}
          itemName={assignModalItem.name}
          currentTailorId={assignModalItem.tailorId}
          currentTailorName={assignModalItem.tailorName}
        />
      )}
    </div>
  );
};
