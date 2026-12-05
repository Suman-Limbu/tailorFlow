import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { recordRefund } from '@/api/payment.api';
import type { Payment, PaymentMethod } from '@/types/payment';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/currency';

export interface RecordRefundModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  payment: Payment | null;
  orderPaidAmount: number;
  onSuccess?: () => void;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Credit / Debit Card' },
  { value: 'upi_qr', label: 'UPI / QR Code' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'other', label: 'Other' },
];

interface FormProps {
  orderId: string;
  payment: Payment;
  orderPaidAmount: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const RefundForm: React.FC<FormProps> = ({
  orderId,
  payment,
  orderPaidAmount,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();

  // Max refundable is capped at the original payment amount and the order's currently paid total
  const maxRefundable = Math.min(Number(payment.amount), orderPaidAmount);

  const [amount, setAmount] = useState<string>(maxRefundable.toFixed(2));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    payment.payment_method
  );
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState<{ amount?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};
    const parsed = parseFloat(amount);

    if (amount.trim() === '' || Number.isNaN(parsed) || parsed <= 0) {
      errors.amount = 'Refund amount must be a positive number greater than 0.';
    } else if (parsed > maxRefundable) {
      errors.amount = `Refund amount (${formatCurrency(parsed)}) cannot exceed maximum eligible amount (${formatCurrency(maxRefundable)}).`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      return recordRefund(orderId, payment.id, {
        amount: parseFloat(amount),
        payment_method: paymentMethod,
        transaction_reference: transactionReference.trim() || null,
        notes: notes.trim() || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order-payments', orderId] });
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      onSuccess?.();
      onClose();
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : 'Failed to record refund.';
      setApiError(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) return;
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Backend API Error Banner */}
      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span className="leading-snug">{apiError}</span>
        </div>
      )}

      {/* Payment Reference Summary Box */}
      <div className="rounded-sm bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
        <div className="flex justify-between font-medium">
          <span>Refunding against transaction:</span>
          <span className=" text-slate-800">
            {formatCurrency(payment.amount)} ({payment.payment_method})
          </span>
        </div>
        <p className="text-amber-700">
          Max refundable balance: <span className="font-bold">{formatCurrency(maxRefundable)}</span>
        </p>
      </div>

      {/* Refund Amount */}
      <Input
        id="refund-amount"
        type="number"
        step="0.01"
        min="0.01"
        max={maxRefundable}
        label="Refund Amount (रु) *"
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value);
          if (fieldErrors.amount) {
            setFieldErrors({});
          }
        }}
        error={fieldErrors.amount}
        disabled={mutation.isPending}
        autoFocus
      />

      {/* Payment Method Used for Refund */}
      <Select
        id="refund-method"
        label="Refund Dispatch Method *"
        options={PAYMENT_METHODS}
        value={paymentMethod}
        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
        disabled={mutation.isPending}
      />

      {/* Transaction Reference */}
      <Input
        id="refund-reference"
        label="Transaction Reference / Reversal ID (Optional)"
        placeholder="e.g. Card Refund Ref #, Cash Voucher #991"
        value={transactionReference}
        onChange={(e) => setTransactionReference(e.target.value)}
        disabled={mutation.isPending}
      />

      {/* Notes / Reason */}
      <div className="w-full flex flex-col gap-1.5 text-left">
        <label
          htmlFor="refund-notes"
          className="text-sm font-medium text-slate-700"
        >
          Reason for Refund (Optional)
        </label>
        <textarea
          id="refund-notes"
          rows={2}
          placeholder="e.g. Customer cancelled collar add-on; adjustment refunded in cash..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={mutation.isPending}
          className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger"
          isLoading={mutation.isPending}
          disabled={mutation.isPending}
          leftIcon={<RotateCcw className="h-4 w-4" />}
        >
          Process Refund
        </Button>
      </div>
    </form>
  );
};

export const RecordRefundModal: React.FC<RecordRefundModalProps> = ({
  isOpen,
  onClose,
  orderId,
  payment,
  orderPaidAmount,
  onSuccess,
}) => {
  if (!payment) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Issue Payment Refund"
      description="Record a customer refund against a previous collection transaction."
      size="md"
    >
      <RefundForm
        key={payment.id}
        orderId={orderId}
        payment={payment}
        orderPaidAmount={orderPaidAmount}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
};
