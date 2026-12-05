import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { createCustomer, updateCustomer } from '@/api/customer.api';
import type { Customer, GenderType } from '@/types/customer';

export interface CustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: Customer | null;
  onSuccess?: (customer: Customer) => void;
}

const genderOptions = [
  { value: '', label: 'Not Specified / Optional' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

interface CustomerFormProps {
  customer?: Customer | null;
  onClose: () => void;
  onSuccess?: (customer: Customer) => void;
}

const CustomerForm: React.FC<CustomerFormProps> = ({
  customer,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(customer?.id);

  const [fullName, setFullName] = useState(customer?.full_name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [gender, setGender] = useState<GenderType | ''>(customer?.gender || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters long.';
    }

    if (!phone.trim() || phone.trim().length < 6) {
      errors.phone = 'Phone number is required (at least 6 digits).';
    }

    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        errors.email = 'Please provide a valid email address.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() ? email.trim().toLowerCase() : null,
        gender: gender ? (gender as GenderType) : null,
        address: address.trim() ? address.trim() : null,
        notes: notes.trim() ? notes.trim() : null,
      };

      if (customer?.id) {
        return updateCustomer(customer.id, payload);
      }
      return createCustomer(payload);
    },
    onSuccess: (savedCustomer) => {
      // Invalidate customer queries so lists and details refresh automatically
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      if (customer?.id) {
        queryClient.invalidateQueries({ queryKey: ['customer', customer.id] });
      }
      onSuccess?.(savedCustomer);
      onClose();
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : 'Failed to save customer profile.';
      setApiError(message);
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) {
      return;
    }

    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Error Alert */}
      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <span className="leading-snug">{apiError}</span>
        </div>
      )}

      {/* Full Name */}
      <Input
        id="customer-fullName"
        label="Full Name *"
        placeholder="e.g. Ramesh Shrestha"
        value={fullName}
        onChange={(e) => {
          setFullName(e.target.value);
          if (fieldErrors.fullName) {
            setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
          }
        }}
        error={fieldErrors.fullName}
        disabled={mutation.isPending}
        autoFocus
      />

      {/* Phone & Email (2 columns on sm+) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Input
          id="customer-phone"
          type="tel"
          label="Phone Number *"
          placeholder="e.g. 9801234567"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (fieldErrors.phone) {
              setFieldErrors((prev) => ({ ...prev, phone: undefined }));
            }
          }}
          error={fieldErrors.phone}
          disabled={mutation.isPending}
        />

        <Input
          id="customer-email"
          type="email"
          label="Email Address (Optional)"
          placeholder="e.g. customer@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          error={fieldErrors.email}
          disabled={mutation.isPending}
        />
      </div>

      {/* Gender & Address */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Select
          id="customer-gender"
          label="Gender"
          options={genderOptions}
          value={gender}
          onChange={(e) => setGender(e.target.value as GenderType | '')}
          disabled={mutation.isPending}
        />

        <Input
          id="customer-address"
          type="text"
          label="Address (Optional)"
          placeholder="e.g. New Road, Kathmandu"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          disabled={mutation.isPending}
        />
      </div>

      {/* Notes */}
      <div className="w-full flex flex-col gap-1.5 text-left">
        <label htmlFor="customer-notes" className="text-sm font-medium text-slate-700">
          Notes / Fitting Preferences (Optional)
        </label>
        <textarea
          id="customer-notes"
          rows={3}
          placeholder="e.g. Prefers slim collars, loose armholes, formal trousers..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={mutation.isPending}
          className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-400"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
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
        >
          {isEditing ? 'Save Changes' : 'Create Customer'}
        </Button>
      </div>
    </form>
  );
};

export const CustomerModal: React.FC<CustomerModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSuccess,
}) => {
  const isEditing = Boolean(customer?.id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Customer Profile' : 'Add New Customer'}
      description={
        isEditing
          ? 'Update contact details and customer preferences'
          : 'Create a customer profile for shop walk-ins or order management'
      }
      size="lg"
    >
      <CustomerForm
        key={customer?.id ?? 'create'}
        customer={customer}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
};
