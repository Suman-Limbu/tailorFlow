import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Package,
  Calendar,
  Ruler,
  AlertCircle,
  Clock,
  CheckCircle2,
  Phone,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { getCustomerOrderById } from '@/api/customerOrder.api';
import type { CustomerOrderDetail } from '@/types/customerOrder';
import type { OrderStatus } from '@/types/order';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  OrderPriorityBadge,
} from '@/components/orders/OrderBadges';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/utils/currency';

const STAGES: { status: OrderStatus; label: string; step: number }[] = [
  { status: 'pending', label: 'Order Placed (Pending)', step: 1 },
  { status: 'working', label: 'In Production (Working)', step: 2 },
  { status: 'completed', label: 'Completed & Ready for Pickup', step: 3 },
];

export const CustomerOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<CustomerOrderDetail>({
    queryKey: ['customer-order', id],
    queryFn: () => {
      if (!id) throw new Error('Order ID is required.');
      return getCustomerOrderById(id);
    },
    enabled: Boolean(id),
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

  const formatDateTime = (isoStr?: string | null) => {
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
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-600 mt-3">Loading order details...</p>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto pb-12">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/customer/orders')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Orders
        </Button>

        <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
          <h2 className="text-base font-semibold">Order Not Found</h2>
          <p className="mt-1 text-xs sm:text-sm text-rose-700 max-w-sm mx-auto">
            {error instanceof Error ? error.message : 'Could not retrieve this order.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Calculate current stage index for progress track
  const isCancelled = order.status.toLowerCase() === 'cancelled';
  const currentStageIndex = isCancelled
    ? -1
    : STAGES.findIndex((s) => s.status.toLowerCase() === order.status.toLowerCase());

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Back Button & Top Navigation */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/customer/orders')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to My Orders
        </Button>

        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <OrderPriorityBadge priority={order.priority} />
        </div>
      </div>

      {/* Main Order Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-7 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-2xs font-semibold uppercase tracking-wider text-indigo-300 block mb-1">
              Order Details & Status
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Order #{order.order_number}
            </h1>
            <p className="text-xs text-indigo-200 mt-1">
              Placed on {formatDateTime(order.created_at)}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <span className="text-xs text-indigo-200">Estimated Pickup / Due Date:</span>
            <span className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-sm border border-white/10">
              <Calendar className="h-4 w-4 text-amber-300" />
              {formatDate(order.due_date)}
            </span>
          </div>
        </div>
      </div>

      {/* Production Workflow Stepper Tracker */}
      {!isCancelled ? (
        <Card className="p-5 sm:p-6 border-slate-200 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-indigo-600" />
            Manufacturing Stage Timeline
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {STAGES.map((stg, idx) => {
              const isPast = idx <= currentStageIndex;
              const isCurrent = idx === currentStageIndex;

              return (
                <div
                  key={stg.status}
                  className={`p-3.5 rounded-sm border transition-colors ${
                    isCurrent
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-xs'
                      : isPast
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-slate-50/60 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-2xs font-bold uppercase ${
                        isCurrent
                          ? 'text-indigo-700'
                          : isPast
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      Stage {stg.step}
                    </span>
                    {isPast && (
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          isCurrent ? 'text-indigo-600' : 'text-emerald-600'
                        }`}
                      />
                    )}
                  </div>
                  <span className="font-bold text-xs text-slate-900 block leading-tight">
                    {stg.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="p-4 bg-rose-50 border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>This order has been cancelled. Please contact the tailoring shop for refunds or questions.</span>
        </Card>
      )}

      {/* Two Column Layout: Left Garment Items, Right Financial Invoice */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Garment Items */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="h-5 w-5 text-indigo-600" />
              Garment Items ({order.items.length})
            </h2>
          </div>

          <div className="space-y-4">
            {order.items.map((item, idx) => (
              <Card key={item.id} className="p-5 border-slate-200 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                    <Badge variant="neutral" size="sm">
                      <span className="capitalize">{item.garment_type}</span>
                    </Badge>
                    <h3 className="font-bold text-sm sm:text-base text-slate-900">
                      {item.item_name}
                    </h3>
                  </div>

                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-sm">
                    Qty: {item.quantity}
                  </span>
                </div>

                {/* Fabric Details & Special Instructions */}
                {(item.fabric_details || item.special_instructions) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-sm border border-slate-200/60">
                    {item.fabric_details && (
                      <div>
                        <span className="font-semibold text-slate-700">Fabric: </span>
                        <span className="text-slate-600">{item.fabric_details}</span>
                      </div>
                    )}
                    {item.special_instructions && (
                      <div>
                        <span className="font-semibold text-slate-700">Instructions: </span>
                        <span className="text-slate-600">{item.special_instructions}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Measurement Specifications Snapshot */}
                <div className="rounded-sm border border-indigo-100 bg-indigo-50/20 p-3 space-y-2">
                  <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <Ruler className="h-3.5 w-3.5 text-indigo-600" />
                    Recorded Measurement Specifications
                  </span>

                  {item.snapshot_data && Object.keys(item.snapshot_data).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                      {Object.entries(item.snapshot_data).map(([dim, val]) => (
                        <div
                          key={dim}
                          className="bg-white border border-slate-200 rounded p-2 text-center shadow-2xs"
                        >
                          <span className="text-2xs text-slate-400 capitalize block truncate">
                            {dim.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold text-xs text-slate-800 mt-0.5 block">
                            {String(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Standard sizing dimensions were used for this garment item.
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Right: Payment & Balance Summary Card */}
        <div className="space-y-6">
          <Card className="p-5 border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Payment Breakdown</h2>
              <PaymentStatusBadge status={order.financials.payment_status} />
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Order Total:</span>
                <span className="font-medium text-slate-800">
                  {formatCurrency(order.financials.total_amount)}
                </span>
              </div>

              {order.financials.discount_amount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount Applied:</span>
                  <span className="font-medium">
                    -{formatCurrency(order.financials.discount_amount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-100">
                <span>Net Payable:</span>
                <span>{formatCurrency(order.financials.net_payable)}</span>
              </div>

              <div className="flex justify-between text-emerald-700 font-bold pb-2 border-b border-slate-100">
                <span>Paid to Date:</span>
                <span>{formatCurrency(order.financials.paid_amount)}</span>
              </div>

              <div className="flex justify-between items-baseline pt-1">
                <span className="font-bold text-slate-900 text-sm">Remaining Balance:</span>
                <span
                  className={`text-base font-extrabold ${
                    order.financials.balance_due > 0 ? 'text-indigo-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(order.financials.balance_due)}
                </span>
              </div>
            </div>

            {order.financials.balance_due > 0 && (
              <p className="text-2xs text-slate-400 pt-2 border-t border-slate-100 leading-relaxed">
                Remaining balances can be settled at the shop counter upon fitting or garment collection.
              </p>
            )}
          </Card>

          {/* Shop Help Contact Card */}
          <Card className="p-5 border-slate-200 bg-slate-50/70 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Shop Assistance
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Need alterations, expedited delivery, or have a question about this order?
            </p>
            <div className="space-y-1.5 text-xs text-slate-700 pt-1 font-medium">
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                <span>+977 9801234567</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                <span>Main Market Road, Tailor Shop</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
