import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Scissors, AlertCircle, CheckCircle2, UserMinus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { getStaff } from '@/api/staff.api';
import { assignItemTailor } from '@/api/order.api';
import type { PaginatedStaff } from '@/types/staff';

interface AssignTailorFormProps {
  onClose: () => void;
  orderId: string;
  itemId: string;
  currentTailorId?: string | null;
  currentTailorName?: string | null;
}

const AssignTailorForm: React.FC<AssignTailorFormProps> = ({
  onClose,
  orderId,
  itemId,
  currentTailorId,
  currentTailorName,
}) => {
  const queryClient = useQueryClient();
  const [selectedTailorId, setSelectedTailorId] = useState<string>(currentTailorId || '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch available active tailors from staff directory
  const { data: staffData, isLoading: staffLoading } = useQuery<PaginatedStaff>({
    queryKey: ['staff', 'tailors-active'],
    queryFn: () => getStaff({ role: 'tailor', is_active: true, limit: 100 }),
  });

  const assignMutation = useMutation({
    mutationFn: async (tailorId: string | null) => {
      return assignItemTailor(orderId, itemId, tailorId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tailor-dashboard'] });
      onClose();
    },
    onError: (err: unknown) => {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to update tailor assignment.'
      );
    },
  });

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTailorId) {
      setErrorMessage('Please select a tailor from the list.');
      return;
    }
    setErrorMessage(null);
    assignMutation.mutate(selectedTailorId);
  };

  const handleUnassign = () => {
    setErrorMessage(null);
    assignMutation.mutate(null);
  };

  const tailorOptions = [
    { value: '', label: '-- Select an active tailor --' },
    ...(staffData?.staff.map((t) => ({
      value: t.id,
      label: `${t.full_name} (${t.phone || t.email || 'Tailor'})`,
    })) || []),
  ];

  return (
    <form onSubmit={handleAssign} className="space-y-4 pt-2">
      {errorMessage && (
        <div className="flex items-start gap-2 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Current Assignment Status */}
      <div className="bg-slate-50 p-3 rounded-sm border border-slate-200 text-xs">
        <span className="font-semibold text-slate-700 block">Current Assignment:</span>
        <span className="text-slate-600 mt-0.5 block">
          {currentTailorName ? (
            <span className="font-medium text-indigo-700">
              {currentTailorName}
            </span>
          ) : (
            <span className="text-slate-400 italic">Unassigned</span>
          )}
        </span>
      </div>

      {/* Tailor Select */}
      <div>
        {staffLoading ? (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Spinner size="sm" />
            <span>Loading tailors from staff directory...</span>
          </div>
        ) : tailorOptions.length <= 1 ? (
          <div className="rounded-sm border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-semibold">No Active Tailors Found</p>
            <p className="mt-0.5">
              No active tailor staff accounts are registered. Please add a tailor in{' '}
              <strong>Staff Accounts</strong> first.
            </p>
          </div>
        ) : (
          <Select
            id="select-tailor"
            label="Select Available Master Tailor *"
            options={tailorOptions}
            value={selectedTailorId}
            onChange={(e) => setSelectedTailorId(e.target.value)}
            disabled={assignMutation.isPending}
          />
        )}
        <p className="text-2xs text-slate-400 mt-1">
          The assigned tailor will receive an instant notification and gain workspace access to this order.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
        {currentTailorId ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUnassign}
            disabled={assignMutation.isPending}
            isLoading={assignMutation.isPending && selectedTailorId === ''}
            leftIcon={<UserMinus className="h-3.5 w-3.5 text-rose-600" />}
            className="text-rose-700 hover:bg-rose-50 border-rose-200"
          >
            Unassign
          </Button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={assignMutation.isPending}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={assignMutation.isPending && selectedTailorId !== ''}
            disabled={assignMutation.isPending || staffLoading || tailorOptions.length <= 1}
            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            Save Assignment
          </Button>
        </div>
      </div>
    </form>
  );
};

export interface AssignTailorModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  itemId: string;
  itemName: string;
  currentTailorId?: string | null;
  currentTailorName?: string | null;
}

export const AssignTailorModal: React.FC<AssignTailorModalProps> = ({
  isOpen,
  onClose,
  orderId,
  itemId,
  itemName,
  currentTailorId,
  currentTailorName,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Scissors className="h-5 w-5 text-indigo-600" />
          <span>Assign Tailor to Garment</span>
        </div>
      }
      description={`Assign or reassign master tailor for: "${itemName}"`}
      size="md"
    >
      <AssignTailorForm
        key={`${itemId}-${currentTailorId || 'unassigned'}`}
        onClose={onClose}
        orderId={orderId}
        itemId={itemId}
        currentTailorId={currentTailorId}
        currentTailorName={currentTailorName}
      />
    </Modal>
  );
};
