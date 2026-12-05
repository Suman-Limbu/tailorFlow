import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Plus,
  Trash2,
  AlertCircle,
  UserPlus,
  Ruler,
  Check,
} from 'lucide-react';
import { getCustomers } from '@/api/customer.api';
import { getProfilesByCustomer } from '@/api/measurement.api';
import { createOrder } from '@/api/order.api';
import type { MeasurementProfile, GarmentType } from '@/types/measurement';
import type {
  CreateOrderInput,
  CreateOrderItemInput,
  OrderPriority,
} from '@/types/order';
import { CustomerModal } from '@/components/customers/CustomerModal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/utils/currency';

interface FormItemState {
  id: string; // unique ID for local react keying
  garment_type: string;
  item_name: string;
  quantity: number;
  unit_price: string;
  measurement_profile_id: string;
  fabric_details: string;
  special_instructions: string;
}

const GARMENT_OPTIONS: { value: GarmentType; label: string }[] = [
  { value: 'shirt', label: 'Shirt' },
  { value: 'trouser', label: 'Trouser / Pant' },
  { value: 'suit', label: 'Suit' },
  { value: 'blazer', label: 'Blazer' },
  { value: 'coat', label: 'Coat' },
  { value: 'kurta', label: 'Kurta' },
  { value: 'waistcoat', label: 'Waistcoat' },
  { value: 'other', label: 'Other / Custom' },
];

const PRIORITY_OPTIONS: { value: OrderPriority; label: string }[] = [
  { value: 'normal', label: 'Normal Priority' },
  { value: 'high', label: 'High Priority' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'low', label: 'Low Priority' },
];

export const OrderCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Determine current portal base path (/admin or /tailor)
  const isTailor = location.pathname.startsWith('/tailor');
  const basePath = isTailor ? '/tailor' : '/admin';

  // 1. Customer Selection State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [newCustomerModalOpen, setNewCustomerModalOpen] = useState(false);

  // 2. Items State
  const [items, setItems] = useState<FormItemState[]>([
    {
      id: 'item-1',
      garment_type: 'shirt',
      item_name: '',
      quantity: 1,
      unit_price: '',
      measurement_profile_id: '',
      fabric_details: '',
      special_instructions: '',
    },
  ]);

  // 3. Order Details State
  const [priority, setPriority] = useState<OrderPriority>('normal');
  const [dueDate, setDueDate] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  // 4. Validation & Submission Errors
  const [fieldErrors, setFieldErrors] = useState<{
    customer?: string;
    items?: string;
    discount?: string;
    dueDate?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  // Query: Customers Search (for dropdown)
  const { data: customerData, isLoading: customersLoading } = useQuery({
    queryKey: ['customers', { search: customerSearch, limit: 30 }],
    queryFn: () => getCustomers({ search: customerSearch || undefined, limit: 30 }),
  });
  const customers = customerData?.customers || [];

  // Query: Customer Measurement Profiles (when customer selected)
  const { data: measurementProfiles = [], isLoading: profilesLoading } = useQuery<
    MeasurementProfile[]
  >({
    queryKey: ['measurements', selectedCustomerId],
    queryFn: () => {
      if (!selectedCustomerId) return [];
      return getProfilesByCustomer(selectedCustomerId);
    },
    enabled: Boolean(selectedCustomerId),
  });

  // Calculate live financial totals
  const subtotal = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = parseFloat(item.unit_price) || 0;
    return sum + qty * price;
  }, 0);

  const discountNum = parseFloat(discountAmount) || 0;
  const netPayable = Math.max(0, subtotal - discountNum);

  // Item Manipulation Helpers
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        garment_type: 'shirt',
        item_name: '',
        quantity: 1,
        unit_price: '',
        measurement_profile_id: '',
        fabric_details: '',
        special_instructions: '',
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) {
      setFieldErrors((prev) => ({
        ...prev,
        items: 'An order must contain at least one garment item.',
      }));
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleItemChange = (
    id: string,
    field: keyof FormItemState,
    value: string | number
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        const updated = { ...item, [field]: value };

        // If garment type changes, pre-select default profile for that garment type if available
        if (field === 'garment_type') {
          const matchingDefault = measurementProfiles.find(
            (p) => p.garment_type === value && p.is_default
          );
          if (matchingDefault) {
            updated.measurement_profile_id = matchingDefault.id;
          } else {
            updated.measurement_profile_id = '';
          }
        }

        return updated;
      })
    );

    if (fieldErrors.items) {
      setFieldErrors((prev) => ({ ...prev, items: undefined }));
    }
  };

  // Validation
  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};

    if (!selectedCustomerId) {
      errors.customer = 'Please select a customer for this order.';
    }

    if (items.length === 0) {
      errors.items = 'An order must contain at least one garment item.';
    } else {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.item_name.trim() || item.item_name.trim().length < 2) {
          errors.items = `Item #${i + 1}: Name must be at least 2 characters long.`;
          break;
        }

        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          errors.items = `Item #${i + 1}: Quantity must be at least 1.`;
          break;
        }

        const price = parseFloat(item.unit_price);
        if (item.unit_price.trim() === '' || Number.isNaN(price) || price < 0) {
          errors.items = `Item #${i + 1}: Unit price must be a valid non-negative number.`;
          break;
        }
      }
    }

    if (discountNum < 0) {
      errors.discount = 'Discount cannot be negative.';
    } else if (discountNum > subtotal) {
      errors.discount = `Discount (${formatCurrency(discountNum)}) cannot exceed subtotal (${formatCurrency(subtotal)}).`;
    }

    if (dueDate) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(dueDate)) {
        errors.dueDate = 'Due date must be in YYYY-MM-DD format.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Mutation: Create Order
  const createMutation = useMutation({
    mutationFn: async () => {
      const formattedItems: CreateOrderItemInput[] = items.map((item) => ({
        garment_type: item.garment_type.trim().toLowerCase(),
        item_name: item.item_name.trim(),
        quantity: Math.floor(Number(item.quantity)),
        unit_price: parseFloat(item.unit_price),
        measurement_profile_id: item.measurement_profile_id || null,
        fabric_details: item.fabric_details.trim() || null,
        special_instructions: item.special_instructions.trim() || null,
      }));

      const payload: CreateOrderInput = {
        customer_id: selectedCustomerId,
        due_date: dueDate || null,
        priority,
        discount_amount: discountNum,
        notes: notes.trim() || null,
        items: formattedItems,
      };

      return createOrder(payload);
    },
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`${basePath}/orders/${order.id}`);
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : 'Failed to create order.';
      setApiError(message);
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) {
      return;
    }

    createMutation.mutate();
  };

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`${basePath}/orders`)}
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            Orders
          </Button>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Create Tailoring Order
          </h1>
        </div>
      </div>

      {/* Global API Error Alert */}
      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to create order</p>
            <p className="text-xs text-rose-700 mt-0.5">{apiError}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* =================================================================== */}
        {/* Step 1: Customer Selection Card                                     */}
        {/* =================================================================== */}
        <Card className="p-5 sm:p-6 border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Customer Information *
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select an existing registered customer or add a new walk-in customer profile
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setNewCustomerModalOpen(true)}
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            >
              New Customer
            </Button>
          </div>

          {/* Customer Selection Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label
                htmlFor="customer-select"
                className="text-sm font-medium text-slate-700 block mb-1.5 text-left"
              >
                Select Customer *
              </label>

              {customersLoading ? (
                <div className="flex items-center gap-2 p-2.5 text-xs text-slate-500">
                  <Spinner size="sm" />
                  <span>Loading customer list...</span>
                </div>
              ) : (
                <select
                  id="customer-select"
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    if (fieldErrors.customer) {
                      setFieldErrors((prev) => ({ ...prev, customer: undefined }));
                    }
                  }}
                  className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  <option value="">-- Choose Customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              )}

              {fieldErrors.customer && (
                <p className="text-xs text-rose-600 font-medium mt-1">
                  {fieldErrors.customer}
                </p>
              )}
            </div>

            {/* Quick Customer Search filter if list is long */}
            <div>
              <label
                htmlFor="customer-search-filter"
                className="text-sm font-medium text-slate-700 block mb-1.5 text-left"
              >
                Filter Customer List
              </label>
              <input
                id="customer-search-filter"
                type="text"
                placeholder="Type customer name or phone to filter..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Selected Customer Details Preview */}
          {selectedCustomer && (
            <div className="rounded-sm bg-indigo-50/50 border border-indigo-100 p-3.5 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 mr-2">
                  {selectedCustomer.full_name}
                </span>
                <span className=" text-slate-600 mr-3">
                  {selectedCustomer.phone}
                </span>
                {selectedCustomer.email && (
                  <span className="text-slate-500">
                    &bull; {selectedCustomer.email}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Badge variant={selectedCustomer.has_account ? 'success' : 'neutral'} size="sm">
                  {selectedCustomer.has_account ? 'Online Account' : 'Walk-in Profile'}
                </Badge>
                {selectedCustomer.gender && (
                  <Badge variant="neutral" size="sm">
                    {selectedCustomer.gender}
                  </Badge>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* =================================================================== */}
        {/* Step 2: Garment Items List                                         */}
        {/* =================================================================== */}
        <Card className="p-5 sm:p-6 border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Garment Items *
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add garments to this order and attach saved customer measurement profiles
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddItem}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Another Garment
            </Button>
          </div>

          {/* Item Validation Error Message */}
          {fieldErrors.items && (
            <div className="flex items-center gap-2 rounded-sm bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{fieldErrors.items}</span>
            </div>
          )}

          {/* Items Container */}
          <div className="space-y-4">
            {items.map((item, index) => {
              const itemSubtotal =
                (Number(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);

              // Filter measurement profiles matching this garment type
              const matchingProfiles = measurementProfiles.filter(
                (p) => p.garment_type.toLowerCase() === item.garment_type.toLowerCase()
              );
              const otherProfiles = measurementProfiles.filter(
                (p) => p.garment_type.toLowerCase() !== item.garment_type.toLowerCase()
              );

              return (
                <div
                  key={item.id}
                  className="rounded-sm border border-slate-200 bg-slate-50/40 p-4 sm:p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-sm">
                      Garment #{index + 1}
                    </span>

                    <div className="flex items-center gap-3">
                      <span className="text-xs sm:text-sm font-semibold text-slate-700">
                        Subtotal: <span className=" text-slate-900">{formatCurrency(itemSubtotal)}</span>
                      </span>

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Primary Garment Fields Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {/* Garment Type */}
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Garment Type *
                      </label>
                      <select
                        value={item.garment_type}
                        onChange={(e) =>
                          handleItemChange(item.id, 'garment_type', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                      >
                        {GARMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Item Name */}
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Item Description / Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Slim French Collar Shirt"
                        value={item.item_name}
                        onChange={(e) =>
                          handleItemChange(item.id, 'item_name', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    {/* Quantity */}
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Quantity *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(item.id, 'quantity', parseInt(e.target.value, 10) || 1)
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 "
                      />
                    </div>

                    {/* Unit Price */}
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Unit Price (रु) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={item.unit_price}
                        onChange={(e) =>
                          handleItemChange(item.id, 'unit_price', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 "
                      />
                    </div>
                  </div>

                  {/* Measurement Profile Attachment */}
                  <div className="rounded-sm bg-white p-3.5 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <Ruler className="h-3.5 w-3.5 text-indigo-600" />
                        Attach Measurement Profile
                      </label>

                      {profilesLoading && (
                        <span className="text-xs text-slate-400">Loading customer profiles...</span>
                      )}
                    </div>

                    {!selectedCustomerId ? (
                      <p className="text-xs text-slate-400 italic">
                        Select a customer above to view their saved measurement profiles.
                      </p>
                    ) : measurementProfiles.length === 0 ? (
                      <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                        Customer has no saved measurement profiles. You can add measurements to the customer profile or proceed without attaching a profile.
                      </p>
                    ) : (
                      <select
                        value={item.measurement_profile_id}
                        onChange={(e) =>
                          handleItemChange(item.id, 'measurement_profile_id', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                      >
                        <option value="">-- No Measurement Profile Attached --</option>
                        {matchingProfiles.length > 0 && (
                          <optgroup label={`Profiles for ${item.garment_type}`}>
                            {matchingProfiles.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title} {p.is_default ? '★ (Default)' : ''}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {otherProfiles.length > 0 && (
                          <optgroup label="Other Profiles">
                            {otherProfiles.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title} ({p.garment_type}) {p.is_default ? '★ (Default)' : ''}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    )}
                  </div>

                  {/* Fabric Details & Special Instructions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Fabric Details (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Navy Blue Pure Wool, 3 meters, store fabric..."
                        value={item.fabric_details}
                        onChange={(e) =>
                          handleItemChange(item.id, 'fabric_details', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Special Tailoring Instructions (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Monogram 'RS' on cuff, double-vented jacket..."
                        value={item.special_instructions}
                        onChange={(e) =>
                          handleItemChange(item.id, 'special_instructions', e.target.value)
                        }
                        className="w-full rounded-sm border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* =================================================================== */}
        {/* Step 3: Order Terms & Financial Summary                            */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Terms & Notes (2 Cols) */}
          <Card className="p-5 sm:p-6 border-slate-200 lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
              3. Order Terms & Scheduling
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Priority */}
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Production Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as OrderPriority)}
                  className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Due / Delivery Date (Optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    if (fieldErrors.dueDate) {
                      setFieldErrors((prev) => ({ ...prev, dueDate: undefined }));
                    }
                  }}
                  className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {fieldErrors.dueDate && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {fieldErrors.dueDate}
                  </p>
                )}
              </div>
            </div>

            {/* General Notes */}
            <div className="w-full flex flex-col gap-1.5 text-left pt-2">
              <label htmlFor="order-notes" className="text-sm font-medium text-slate-700">
                General Order Notes / Remarks (Optional)
              </label>
              <textarea
                id="order-notes"
                rows={3}
                placeholder="e.g. Urgent order for wedding ceremony on weekend..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </Card>

          {/* Pricing & Net Payable Box (1 Col) */}
          <Card className="p-5 sm:p-6 border-slate-200 flex flex-col justify-between bg-slate-50/50">
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-200">
                Payment Summary
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Garment Subtotal:</span>
                  <span className=" font-medium text-slate-900">
                    {formatCurrency(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 text-slate-600 pt-1">
                  <span className="shrink-0">Discount (रु):</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={subtotal}
                    value={discountAmount}
                    onChange={(e) => {
                      setDiscountAmount(e.target.value);
                      if (fieldErrors.discount) {
                        setFieldErrors((prev) => ({ ...prev, discount: undefined }));
                      }
                    }}
                    className="w-28 rounded-sm border border-slate-300 bg-white px-2.5 py-1 text-xs sm:text-sm text-right  text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {fieldErrors.discount && (
                  <p className="text-xs text-rose-600 font-medium text-right">
                    {fieldErrors.discount}
                  </p>
                )}

                <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                  <span className="text-base font-bold text-slate-900">Net Payable:</span>
                  <span className="text-xl font-bold  text-indigo-700">
                    {formatCurrency(netPayable)}
                  </span>
                </div>
              </div>
            </div>

            {/* Submit Action */}
            <div className="pt-6 border-t border-slate-200 space-y-3">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={createMutation.isPending}
                disabled={createMutation.isPending}
                leftIcon={<Check className="h-4 w-4" />}
              >
                Place Order
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => navigate(`${basePath}/orders`)}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      </form>

      {/* New Customer Modal */}
      <CustomerModal
        isOpen={newCustomerModalOpen}
        onClose={() => setNewCustomerModalOpen(false)}
        onSuccess={(created) => {
          // Auto-select the newly created customer
          setSelectedCustomerId(created.id);
          queryClient.invalidateQueries({ queryKey: ['customers'] });
        }}
      />
    </div>
  );
};
