import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Plus, Trash2, RotateCcw } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import {
  createMeasurementProfile,
  updateMeasurementProfile,
} from '@/api/measurement.api';
import type {
  MeasurementProfile,
  CreateMeasurementProfileInput,
  GarmentType,
} from '@/types/measurement';

export interface MeasurementModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  profile?: MeasurementProfile | null;
  onSuccess?: (profile: MeasurementProfile) => void;
}

interface DimensionField {
  id: string;
  name: string;
  value: string;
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

const GARMENT_PRESETS: Record<string, string[]> = {
  shirt: ['length', 'chest', 'waist', 'shoulder', 'sleeve', 'collar'],
  trouser: ['length', 'waist', 'hip', 'thigh', 'inseam', 'bottom'],
  pant: ['length', 'waist', 'hip', 'thigh', 'inseam', 'bottom'],
  suit: ['jacket_length', 'chest', 'waist', 'shoulder', 'sleeve', 'pant_length', 'pant_waist'],
  blazer: ['length', 'chest', 'waist', 'shoulder', 'sleeve'],
  coat: ['length', 'chest', 'waist', 'shoulder', 'sleeve'],
  kurta: ['length', 'chest', 'waist', 'shoulder', 'sleeve', 'neck'],
  waistcoat: ['length', 'chest', 'waist', 'shoulder'],
  other: ['length', 'chest', 'waist'],
};

interface MeasurementFormProps {
  customerId: string;
  profile?: MeasurementProfile | null;
  onClose: () => void;
  onSuccess?: (profile: MeasurementProfile) => void;
}

const MeasurementForm: React.FC<MeasurementFormProps> = ({
  customerId,
  profile,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(profile?.id);

  // Initial values
  const [title, setTitle] = useState(profile?.title || '');
  const [garmentType, setGarmentType] = useState<string>(
    profile?.garment_type || 'shirt'
  );
  const [isDefault, setIsDefault] = useState<boolean>(profile?.is_default || false);
  const [notes, setNotes] = useState(profile?.notes || '');

  // Dimensions state
  const [fields, setFields] = useState<DimensionField[]>(() => {
    if (profile && profile.measurements) {
      return Object.entries(profile.measurements).map(([name, val], idx) => ({
        id: `field-${idx}-${name}`,
        name,
        value: String(val),
      }));
    }
    const initialPreset = GARMENT_PRESETS.shirt || ['length', 'chest', 'waist'];
    return initialPreset.map((name, idx) => ({
      id: `field-${idx}-${name}`,
      name,
      value: '',
    }));
  });

  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    garmentType?: string;
    fields?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  // Field manipulation helpers
  const handleAddField = () => {
    setFields((prev) => [
      ...prev,
      {
        id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        value: '',
      },
    ]);
  };

  const handleRemoveField = (id: string) => {
    if (fields.length <= 1) {
      setFieldErrors((prev) => ({
        ...prev,
        fields: 'Profile must contain at least one measurement dimension.',
      }));
      return;
    }
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleFieldChange = (
    id: string,
    key: 'name' | 'value',
    newVal: string
  ) => {
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, [key]: newVal } : f))
    );
    if (fieldErrors.fields) {
      setFieldErrors((prev) => ({ ...prev, fields: undefined }));
    }
  };

  const handleLoadPreset = (type: string) => {
    const preset = GARMENT_PRESETS[type.toLowerCase()] || GARMENT_PRESETS.other;
    setFields(
      preset.map((name, idx) => ({
        id: `preset-${Date.now()}-${idx}-${name}`,
        name,
        value: '',
      }))
    );
    if (fieldErrors.fields) {
      setFieldErrors((prev) => ({ ...prev, fields: undefined }));
    }
  };

  // Validation
  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};

    if (!title.trim() || title.trim().length < 2) {
      errors.title = 'Profile title must be at least 2 characters long.';
    }

    if (!garmentType.trim() || garmentType.trim().length < 2) {
      errors.garmentType = 'Garment type is required.';
    }

    if (fields.length === 0) {
      errors.fields = 'At least one measurement dimension is required.';
    } else {
      const seenNames = new Set<string>();
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        const trimmedName = field.name.trim().toLowerCase();

        if (!trimmedName) {
          errors.fields = `Dimension name at row #${i + 1} cannot be empty.`;
          break;
        }

        if (seenNames.has(trimmedName)) {
          errors.fields = `Duplicate dimension "${field.name.trim()}" found. Dimension names must be unique.`;
          break;
        }
        seenNames.add(trimmedName);

        const val = parseFloat(field.value);
        if (field.value.trim() === '' || Number.isNaN(val)) {
          errors.fields = `Value for "${field.name || `row #${i + 1}`}" must be a valid number.`;
          break;
        }

        if (val <= 0) {
          errors.fields = `Value for "${field.name}" must be greater than zero.`;
          break;
        }

        if (val > 300) {
          errors.fields = `Value for "${field.name}" cannot exceed 300 inches/cm.`;
          break;
        }
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Mutation
  const mutation = useMutation({
    mutationFn: async () => {
      const measurementsRecord: Record<string, number> = {};
      for (const field of fields) {
        const trimmedName = field.name.trim().toLowerCase();
        const numVal = parseFloat(field.value);
        measurementsRecord[trimmedName] = numVal;
      }

      const payload: CreateMeasurementProfileInput = {
        title: title.trim(),
        garment_type: garmentType.trim().toLowerCase(),
        measurements: measurementsRecord,
        notes: notes.trim() ? notes.trim() : null,
        is_default: isDefault,
      };

      if (profile?.id) {
        return updateMeasurementProfile(customerId, profile.id, payload);
      }
      return createMeasurementProfile(customerId, payload);
    },
    onSuccess: (savedProfile) => {
      queryClient.invalidateQueries({
        queryKey: ['measurements', customerId],
      });
      if (profile?.id) {
        queryClient.invalidateQueries({
          queryKey: ['profile', customerId, profile.id],
        });
      }
      onSuccess?.(savedProfile);
      onClose();
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to save measurement profile.';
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

      {/* Row 1: Profile Title & Garment Type */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Input
          id="measurement-title"
          label="Profile Title *"
          placeholder="e.g. Slim Fit Cotton Shirt, Regular Suit..."
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (fieldErrors.title) {
              setFieldErrors((prev) => ({ ...prev, title: undefined }));
            }
          }}
          error={fieldErrors.title}
          disabled={mutation.isPending}
          autoFocus
        />

        <div className="space-y-1">
          <Select
            id="measurement-garment-type"
            label="Garment Type *"
            options={GARMENT_OPTIONS}
            value={garmentType}
            onChange={(e) => {
              const newType = e.target.value;
              setGarmentType(newType);
              if (fieldErrors.garmentType) {
                setFieldErrors((prev) => ({ ...prev, garmentType: undefined }));
              }
            }}
            disabled={mutation.isPending}
            error={fieldErrors.garmentType}
          />
        </div>
      </div>

      {/* Dynamic Measurements Section */}
      <div className="rounded-sm border border-slate-200 bg-slate-50/50 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <h4 className="text-sm font-semibold text-slate-800">
              Measurement Dimensions (inches / cm)
            </h4>
            <p className="text-xs text-slate-500">
              Provide positive numbers (&gt; 0 and &le; 300)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isEditing && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleLoadPreset(garmentType)}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                title="Populate standard preset fields for this garment"
              >
                Preset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddField}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Field
            </Button>
          </div>
        </div>

        {/* Validation Error on Dimensions */}
        {fieldErrors.fields && (
          <div className="flex items-center gap-2 rounded-sm bg-rose-50 px-3 py-2 text-xs text-rose-700 border border-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{fieldErrors.fields}</span>
          </div>
        )}

        {/* Dynamic Fields List */}
        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {fields.map((field, idx) => (
            <div
              key={field.id}
              className="flex items-center gap-2 bg-white p-2 rounded-sm border border-slate-200 shadow-2xs"
            >
              <span className="text-xs  text-slate-400 w-5 text-center shrink-0">
                {idx + 1}
              </span>

              {/* Dimension Name */}
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="e.g. chest, length, waist..."
                  value={field.name}
                  onChange={(e) =>
                    handleFieldChange(field.id, 'name', e.target.value)
                  }
                  disabled={mutation.isPending}
                  className="w-full rounded-sm border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>

              {/* Dimension Value */}
              <div className="w-24 sm:w-32 shrink-0">
                <input
                  type="number"
                  step="0.25"
                  min="0.1"
                  max="300"
                  placeholder="e.g. 40.5"
                  value={field.value}
                  onChange={(e) =>
                    handleFieldChange(field.id, 'value', e.target.value)
                  }
                  disabled={mutation.isPending}
                  className="w-full rounded-sm border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/20 text-right "
                />
              </div>

              {/* Remove Field Button */}
              <button
                type="button"
                onClick={() => handleRemoveField(field.id)}
                disabled={mutation.isPending || fields.length <= 1}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 cursor-pointer"
                title="Remove dimension"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Notes / Special Instructions */}
      <div className="w-full flex flex-col gap-1.5 text-left">
        <label
          htmlFor="measurement-notes"
          className="text-sm font-medium text-slate-700"
        >
          Fitting & Styling Notes (Optional)
        </label>
        <textarea
          id="measurement-notes"
          rows={2}
          placeholder="e.g. French cuff, slim sleeve, extra 0.5 inch ease around hips..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={mutation.isPending}
          className="w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-400"
        />
      </div>

      {/* Default Profile Checkbox */}
      <div className="flex items-start gap-2.5 pt-1">
        <input
          id="measurement-is-default"
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          disabled={mutation.isPending}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 mt-0.5 cursor-pointer"
        />
        <label
          htmlFor="measurement-is-default"
          className="text-xs sm:text-sm text-slate-700 cursor-pointer select-none"
        >
          <span className="font-medium text-slate-900">
            Set as default profile for {garmentType}
          </span>
          <p className="text-slate-500 text-xs">
            New orders for this garment type will automatically use these
            measurements as the starting preset.
          </p>
        </label>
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
          {isEditing ? 'Save Changes' : 'Create Profile'}
        </Button>
      </div>
    </form>
  );
};

export const MeasurementModal: React.FC<MeasurementModalProps> = ({
  isOpen,
  onClose,
  customerId,
  profile,
  onSuccess,
}) => {
  const isEditing = Boolean(profile?.id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Measurement Profile' : 'New Measurement Profile'}
      description={
        isEditing
          ? `Update custom body dimensions and fitting notes for ${profile?.title || 'profile'}`
          : 'Record custom garment measurements for tailoring orders'
      }
      size="lg"
    >
      <MeasurementForm
        key={profile?.id ?? 'create'}
        customerId={customerId}
        profile={profile}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
};
