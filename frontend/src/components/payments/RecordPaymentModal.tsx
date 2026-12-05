import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, DollarSign, Check } from 'lucide-react';
import { recordPayment } from '@/api/payment.api';
import type { PaymentMethod } from '@/types/payment';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/currency';

export interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  orderNumber: string;
  balanceDue: number;
  currentPaid: number;
  onSuccess?: () => void;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Credit / Debit Card' },
  { value: 'upi_qr', label: 'UPI / QR Code' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'other', label: 'Other' },
];

const PAYMENT_TYPES: {
  value: 'advance' | 'installment' | 'final';
  label: string;
}[] = [
  { value: 'advance', label: 'Advance Payment' },
  { value: 'installment', label: 'Installment' },
  { value: 'final', label: 'Final Settlement' },
];

interface FormProps {
  orderId: string;
  balanceDue: number;
  currentPaid: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const PaymentForm: React.FC<FormProps> = ({
  orderId,
  balanceDue,
  currentPaid,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();

  // Determine initial payment type based on current payments
  const initialType =
    currentPaid === 0 ? 'advance' : balanceDue > 0 ? 'final' : 'installment';

  const [amount, setAmount] = useState<string>(
    balanceDue > 0 ? balanceDue.toFixed(2) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentType, setPaymentType] = useState<
    'advance' | 'installment' | 'final'
  >(initialType);
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState<{ amount?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};
    const parsed = parseFloat(amount);

    if (amount.trim() === '' || Number.isNaN(parsed) || parsed <= 0) {
      errors.amount = 'Payment amount must be a positive number greater than 0.';
    } else if (parsed > balanceDue) {
      errors.amount = `Payment amount (${formatCurrency(parsed)}) cannot exceed the remaining balance (${formatCurrency(balanceDue)}).`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      return recordPayment(orderId, {
        amount: parseFloat(amount),
        payment_method: paymentMethod,
        payment_type: paymentType,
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
        err instanceof Error ? err.message : 'Failed to record payment.';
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

      {/* Balance Due Notice Box */}
      <div className="rounded-sm bg-indigo-50/70 border border-indigo-100 p-3 text-xs flex items-center justify-between">
        <span className="text-indigo-900 font-medium">Remaining Balance Due:</span>
        <span className=" font-bold text-sm text-indigo-700">
          {formatCurrency(balanceDue)}
        </span>
      </div>

      {/* Payment Amount */}
      <div className="space-y-1.5">
        <Input
          id="payment-amount"
          type="number"
          step="0.01"
          min="0.01"
          max={balanceDue}
          label="Amount to Collect (रु) *"
          placeholder="0.00"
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

        {/* Quick Amount Suggestion Buttons */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              setAmount(balanceDue.toFixed(2));
              setFieldErrors({});
            }}
            className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
          >
            Pay Full Balance ({formatCurrency(balanceDue)})
          </button>
          {balanceDue > 20 && (
            <>
              <span className="text-slate-300">&bull;</span>
              <button
                type="button"
                onClick={() => {
                  setAmount((balanceDue / 2).toFixed(2));
                  setFieldErrors({});
                }}
                className="text-xs text-slate-500 hover:text-slate-700 hover:underline cursor-pointer"
              >
                50% ({formatCurrency(balanceDue / 2)})
              </button>
            </>
          )}
        </div>
      </div>

      {/* Method and Type Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Select
          id="payment-method"
          label="Payment Method *"
          options={PAYMENT_METHODS}
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          disabled={mutation.isPending}
        />

        <Select
          id="payment-type"
          label="Payment Classification"
          options={PAYMENT_TYPES}
          value={paymentType}
          onChange={(e) =>
            setPaymentType(
              e.target.value as 'advance' | 'installment' | 'final'
            )
          }
          disabled={mutation.isPending}
        />
      </div>

      {/* Transaction Reference */}
      <Input
        id="payment-reference"
        label="Transaction Reference (Optional)"
        placeholder="e.g. Card Slip #, UPI UTR, Cheque #4928"
        value={transactionReference}
        onChange={(e) => setTransactionReference(e.target.value)}
        disabled={mutation.isPending}
      />

      {/* Internal Notes */}
      <div className="w-full flex flex-col gap-1.5 text-left">
        <label
          htmlFor="payment-notes"
          className="text-sm font-medium text-slate-700"
        >
          Payment Notes / Remarks (Optional)
        </label>
        <textarea
          id="payment-notes"
          rows={2}
          placeholder="e.g. Received cash at main counter..."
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
          variant="primary"
          isLoading={mutation.isPending}
          disabled={mutation.isPending}
          leftIcon={<Check className="h-4 w-4" />}
        >
          Record Payment
        </Button>
      </div>
    </form>
  );
};

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  orderId,
  orderNumber,
  balanceDue,
  currentPaid,
  onSuccess,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-indigo-600" />
          <span>Record Payment for #{orderNumber}</span>
        </div>
      }
      description="Record customer deposit, installment, or final payment into the shop ledger."
      size="md"
    >
      <PaymentForm
        key={`${orderId}-${balanceDue}`}
        orderId={orderId}
        balanceDue={balanceDue}
        currentPaid={currentPaid}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
};
