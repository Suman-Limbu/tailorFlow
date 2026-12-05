import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Search,
  Users,
  RotateCcw,
  Plus,
  ChevronLeft,
  ChevronRight,
  Phone,
  Mail,
  Calendar,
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

    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        errors.email = 'Please provide a valid email address.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const createMutation = useMutation({
    mutationFn: async (payload: CreateStaffInput) => {
      return createStaff(payload);
    },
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
      const msg = err instanceof Error ? err.message : 'Failed to provision staff account.';
      setApiError(msg);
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
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" />
            Staff Management & Directory
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            View active shop staff, provision tailor accounts, and manage administrative privileges
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            leftIcon={<RotateCcw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />}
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
            leftIcon={showCreateForm ? undefined : <Plus className="h-4 w-4" />}
          >
            {showCreateForm ? 'Close Form' : 'Add Staff Account'}
          </Button>
        </div>
      </div>

      {/* Staff Provisioning Form Card (Collapsible) */}
      {showCreateForm && (
        <Card className="p-6 border-indigo-200 bg-indigo-50/20 space-y-5 animate-in fade-in duration-200">
          <div className="pb-3 border-b border-indigo-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-indigo-600" />
                Provision New Staff Account
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter staff profile details. Staff can log in immediately upon creation.
              </p>
            </div>
            <span className="text-2xs font-semibold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
              Admin Action
            </span>
          </div>

          {/* Success Notification */}
          {createdStaffName && (
            <div className="flex items-start gap-2.5 rounded-sm border border-emerald-200 bg-emerald-50 p-4 text-xs sm:text-sm text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
              <div>
                <p className="font-semibold">Staff Account Created Successfully</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Account for <strong>{createdStaffName}</strong> is active and now visible in the staff directory below.
                </p>
              </div>
            </div>
          )}

          {/* API Error Notification */}
          {apiError && (
            <div className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Failed to Create Staff Account</p>
                <p className="text-xs text-rose-700 mt-0.5">{apiError}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Full Name & Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="staff-name"
                label="Full Name *"
                placeholder="e.g. Shyam Sundar"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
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
            </div>

            {/* Phone & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="staff-phone"
                type="tel"
                label="Phone Number (Used for Login) *"
                placeholder="e.g. 9812345678"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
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
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }}
                error={fieldErrors.email}
                disabled={createMutation.isPending}
              />
            </div>

            {/* Password */}
            <div>
              <Input
                id="staff-password"
                type="password"
                label="Initial Password *"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                error={fieldErrors.password}
                disabled={createMutation.isPending}
              />
              <p className="text-2xs text-slate-400 mt-1">
                Passwords are securely hashed using bcrypt prior to database storage.
              </p>
            </div>

            {/* Submit Button */}
            <div className="pt-2 border-t border-indigo-100 flex items-center justify-end gap-3">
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
              >
                Create Staff Account
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Staff Directory Table Card */}
      <Card className="p-5 border-slate-200 space-y-4">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone, or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-sm border border-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setRoleFilter('');
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                roleFilter === ''
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Staff
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter('tailor');
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                roleFilter === 'tailor'
                  ? 'bg-amber-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tailors
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleFilter('admin');
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                roleFilter === 'admin'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Admins
            </button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="lg" />
            <p className="text-xs text-slate-500 mt-3 font-medium">Loading staff accounts...</p>
          </div>
        ) : isError ? (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
            <p className="text-sm font-semibold">Failed to Load Staff Directory</p>
            <p className="text-xs text-rose-600 mt-1 max-w-sm mx-auto">
              {error instanceof Error ? error.message : 'Could not retrieve staff accounts.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
              Retry
            </Button>
          </div>
        ) : !staffData || staffData.staff.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No staff members found</p>
            <p className="text-xs text-slate-400 mt-0.5 max-w-sm mx-auto">
              {search || roleFilter
                ? 'No staff accounts match your search filter criteria.'
                : 'Click "Add Staff Account" above to provision tailor or admin accounts.'}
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
                  <TableRow key={member.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Name */}
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                          {member.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="font-semibold text-slate-900 block text-xs sm:text-sm">
                            {member.full_name}
                          </span>
                          <span className="text-2xs text-slate-400 font-mono">
                            ID: {member.id.slice(0, 8)}...
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    {/* Role Badge */}
                    <TableCell>
                      <Badge
                        variant={member.role === 'admin' ? 'info' : 'warning'}
                        size="sm"
                      >
                        {member.role === 'admin' ? 'Administrator' : 'Master Tailor'}
                      </Badge>
                    </TableCell>

                    {/* Contact */}
                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        {member.phone && (
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{member.phone}</span>
                          </div>
                        )}
                        {member.email && (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[180px]">{member.email}</span>
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Status Badge */}
                    <TableCell>
                      <Badge
                        variant={member.is_active ? 'success' : 'neutral'}
                        size="sm"
                        dot
                      >
                        {member.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>

                    {/* Created Date */}
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        <span>{formatDate(member.created_at)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination Controls */}
        {staffData && staffData.pagination.totalPages > 1 && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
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
    </div>
  );
};
