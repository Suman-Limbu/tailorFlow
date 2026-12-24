import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Search,
  Users,
  RotateCcw,
  Plus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { createStaff } from '@/api/auth.api';
import { getStaff } from '@/api/staff.api';
import type { CreateStaffInput } from '@/types/auth';
import type { PaginatedStaff } from '@/types/staff';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';

const ROLE_OPTIONS = [
  { value: 'tailor', label: 'Tailor (Stitching & Production Staff)' },
  { value: 'admin', label: 'Admin (Full Management Permissions)' },
];

const ROLE_FILTERS = [
  { value: '', label: 'All Staff' },
  { value: 'tailor', label: 'Tailors' },
  { value: 'admin', label: 'Admins' },
] as const;

const primaryClass = '!bg-orange-600 hover:!bg-orange-700';

export const StaffManagementPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Create form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'tailor' | 'admin'>('tailor');

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    phone?: string;
    password?: string;
    email?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [createdStaffName, setCreatedStaffName] = useState<string | null>(null);

  // Listing state
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'admin' | 'tailor' | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Query staff accounts
  const {
    data: staffData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<PaginatedStaff>({
    queryKey: ['staff', { page, limit, search, role: roleFilter }],
    queryFn: () =>
      getStaff({
        page,
        limit,
        search: search.trim() || undefined,
        role: roleFilter || undefined,
      }),
  });

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!phone.trim() || phone.trim().length < 6) {
      errors.phone = 'Phone number is required (at least 6 digits).';
    }
    if (!password || password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please provide a valid email address.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: async (payload: CreateStaffInput) => createStaff(payload),
    onSuccess: (data) => {
      setCreatedStaffName(`${data.staff.full_name} (${data.staff.role})`);
      setFullName('');
      setPhone('');
      setEmail('');
      setPassword('');
      setFieldErrors({});
      setApiError(null);
      // Refresh staff list
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err: unknown) => {
      setApiError(err instanceof Error ? err.message : 'Failed to provision staff account.');
      setCreatedStaffName(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) return;

    createMutation.mutate({
      full_name: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() ? email.trim().toLowerCase() : undefined,
      password,
      role,
    });
  };

  const clearError = (field: keyof typeof fieldErrors) => {
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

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

  return (
    <div className="space-y-5 pb-12">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Staff overview</h1>

        <div className="flex items-center gap-2">
          {isFetching && (
            <span role="status" className="text-xs text-slate-400">
              Updating...
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant={showCreateForm ? 'outline' : 'primary'}
            size="sm"
            onClick={() => {
              setShowCreateForm(!showCreateForm);
              setCreatedStaffName(null);
              setApiError(null);
            }}
            leftIcon={showCreateForm ? undefined : <Plus className="h-3.5 w-3.5" />}
            className={showCreateForm ? undefined : primaryClass}
          >
            {showCreateForm ? 'Close Form' : 'Add Staff'}
          </Button>
        </div>
      </header>

      {/* Create staff form (collapsible) */}
      {showCreateForm && (
        <section aria-label="New staff account">
          <h2 className="mb-3 text-right text-sm font-semibold text-slate-900">New staff account</h2>
          <Card className="p-5 border-slate-200 bg-white shadow-none space-y-4">
            {createdStaffName && (
              <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <p>
                  Account for <strong>{createdStaffName}</strong> was created.
                </p>
              </div>
            )}

            {apiError && (
              <div role="alert" className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p>{apiError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="staff-name"
                  label="Full Name *"
                  placeholder="e.g. Shyam Sundar"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearError('fullName');
                  }}
                  error={fieldErrors.fullName}
                  disabled={createMutation.isPending}
                />
                <Select
                  id="staff-role"
                  label="Staff Role *"
                  options={ROLE_OPTIONS}
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'tailor' | 'admin')}
                  disabled={createMutation.isPending}
                />
                <Input
                  id="staff-phone"
                  type="tel"
                  label="Phone Number (Used for Login) *"
                  placeholder="e.g. 9812345678"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    clearError('phone');
                  }}
                  error={fieldErrors.phone}
                  disabled={createMutation.isPending}
                />
                <Input
                  id="staff-email"
                  type="email"
                  label="Email Address (Optional)"
                  placeholder="e.g. tailor@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearError('email');
                  }}
                  error={fieldErrors.email}
                  disabled={createMutation.isPending}
                />
                <Input
                  id="staff-password"
                  type="password"
                  label="Initial Password *"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearError('password');
                  }}
                  error={fieldErrors.password}
                  disabled={createMutation.isPending}
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setShowCreateForm(false)}
                  disabled={createMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={createMutation.isPending}
                  disabled={createMutation.isPending}
                  leftIcon={<UserPlus className="h-4 w-4" />}
                  className={primaryClass}
                >
                  Create Staff Account
                </Button>
              </div>
            </form>
          </Card>
        </section>
      )}

      {/* Staff directory */}
      <section aria-label="Staff directory">
        <Card className="p-5 border-slate-200 bg-white shadow-none space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search staff"
                placeholder="Search by name, phone, or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500 bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              {ROLE_FILTERS.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => {
                    setRoleFilter(f.value);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    roleFilter === f.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 flex flex-col items-center">
              <Spinner size="lg" />
              <p className="text-xs text-slate-500 mt-3">Loading staff accounts...</p>
            </div>
          ) : isError ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">Failed to load staff directory</p>
              <p className="text-xs text-rose-600 mt-1">
                {error instanceof Error ? error.message : 'Could not retrieve staff accounts.'}
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
                Retry
              </Button>
            </div>
          ) : !staffData || staffData.staff.length === 0 ? (
            <div className="py-16 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-700">No staff members found</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {search || roleFilter
                  ? 'No staff accounts match your search filter criteria.'
                  : 'Click "Add Staff" above to create tailor or admin accounts.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Contact Info</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffData.staff.map((member) => (
                    <TableRow key={member.id} className="hover:bg-slate-50 transition-colors">
                      <TableCell>
                        <span className="block text-sm font-medium text-slate-900">{member.full_name}</span>
                        <span className="text-2xs text-slate-400 font-mono">ID: {member.id.slice(0, 8)}...</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.role === 'admin' ? 'info' : 'warning'} size="sm">
                          {member.role === 'admin' ? 'Administrator' : 'Master Tailor'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs">
                          {member.phone && <p className="text-slate-700">{member.phone}</p>}
                          {member.email && (
                            <p className="truncate max-w-[180px] text-slate-500">{member.email}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.is_active ? 'success' : 'neutral'} size="sm" dot>
                          {member.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(member.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {staffData && staffData.pagination.totalPages > 1 && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                Showing {staffData.staff.length} of {staffData.pagination.total} staff accounts
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Previous
                </Button>
                <span className="font-medium text-slate-700">
                  Page {staffData.pagination.page} of {staffData.pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(staffData.pagination.totalPages, p + 1))}
                  disabled={page >= staffData.pagination.totalPages}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
};