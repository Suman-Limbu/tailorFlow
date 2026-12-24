import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  UserPlus,
  Edit2,
  ChevronRight,
  X,
  AlertCircle,
  Users,
  ChevronLeft,
  RotateCcw,
} from 'lucide-react';
import { getCustomers } from '@/api/customer.api';
import type { Customer, GenderType } from '@/types/customer';
import { CustomerModal } from '@/components/customers/CustomerModal';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Card } from '@/components/ui/Card';

export const CustomerListPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Determine current portal base path (/admin or /tailor)
  const isTailor = location.pathname.startsWith('/tailor');
  const basePath = isTailor ? '/tailor' : '/admin';

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<GenderType | ''>('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Query customers with search, gender filter, and pagination
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useQuery({
    queryKey: ['customers', { page, limit, search, gender: genderFilter }],
    queryFn: () =>
      getCustomers({
        page,
        limit,
        search: search.trim() || undefined,
        gender: genderFilter || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const customers = data?.customers ?? [];
  const pagination = data?.pagination;

  const handleClearSearch = () => {
    setSearch('');
    setPage(1);
  };

  const handleOpenCreateModal = () => {
    setEditingCustomer(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (customer: Customer, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCustomer(customer);
    setModalOpen(true);
  };

  const handleRowClick = (customerId: string) => {
    navigate(`${basePath}/customers/${customerId}`);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Customer overview
        </h1>

        <div className="flex items-center gap-2">
          {isPlaceholderData && (
            <span role="status" className="text-xs text-slate-400">
              Updating...
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            onClick={handleOpenCreateModal}
            variant="primary"
            size="sm"
            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            className="!bg-orange-600 hover:!bg-orange-700"
          >
            Add Customer
          </Button>
        </div>
      </header>

      {/* Customer Directory */}
      <section aria-label="Customer directory">
        <Card className="p-5 border-slate-200 bg-white shadow-none space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search customers"
                placeholder="Search by name, phone, or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-9 py-2 text-xs rounded-md border border-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500 bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              {[
                { value: '', label: 'All Customers' },
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
                { value: 'other', label: 'Other' },
              ].map((filter) => (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => {
                    setGenderFilter(filter.value as GenderType | '');
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    genderFilter === filter.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

      {/* Main Customers Table Container */}
      <div className="space-y-4">
        {/* Loading Spinner State */}
        {isLoading && (
          <div className="rounded-sm border border-slate-200 bg-white p-12 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="lg" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Loading customer registry...
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && isError && (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-6 flex flex-col items-center justify-center text-center text-rose-800">
            <AlertCircle className="h-8 w-8 text-rose-600 mb-2" />
            <p className="font-semibold text-sm">Failed to load customers</p>
            <p className="text-xs text-rose-700 mt-1 max-w-sm">
              {error instanceof Error ? error.message : 'An error occurred.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="mt-4"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !isError && customers.length === 0 && (
          <div className="rounded-sm border border-slate-200 bg-white p-12 flex flex-col items-center justify-center text-center">
            <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              No customers found
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-sm">
              {search || genderFilter
                ? 'No customer records match your search or gender selection.'
                : 'No customer profiles have been registered yet. Add your first customer to get started.'}
            </p>
            <div className="mt-5 flex gap-2">
              {search || genderFilter ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    handleClearSearch();
                    setGenderFilter('');
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<UserPlus className="h-4 w-4" />}
                  onClick={handleOpenCreateModal}
                >
                  Add Customer
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Table View */}
        {!isLoading && !isError && customers.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-64">Customer Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow
                  key={c.id}
                  onClick={() => handleRowClick(c.id)}
                  className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                >
                  {/* Name & Notes */}
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors">
                        {c.full_name}
                      </p>
                      {c.notes && (
                        <p className="text-xs text-slate-400 truncate max-w-xs mt-0.5">
                          {c.notes}
                        </p>
                      )}
                    </div>
                  </TableCell>

                  {/* Phone */}
                  <TableCell className=" text-xs sm:text-sm text-slate-700 font-medium">
                    {c.phone}
                  </TableCell>

                  {/* Email */}
                  <TableCell className="text-xs sm:text-sm text-slate-600">
                    {c.email || <span className="text-slate-300 italic">—</span>}
                  </TableCell>

                  {/* Gender */}
                  <TableCell>
                    {c.gender ? (
                      <span className="capitalize text-xs text-slate-700 font-medium">
                        {c.gender}
                      </span>
                    ) : (
                      <span className="text-slate-300 italic text-xs">—</span>
                    )}
                  </TableCell>

                  {/* Account Status Badge */}
                  <TableCell>
                    {c.has_account ? (
                      <Badge
                        variant={c.account_is_active ? 'success' : 'danger'}
                        size="sm"
                        dot
                      >
                        {c.account_is_active ? 'Online Account' : 'Deactivated'}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">
                        Walk-in Profile
                      </Badge>
                    )}
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right">
                    <div
                      className="flex items-center justify-end gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleOpenEditModal(c, e)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-sm transition-colors cursor-pointer"
                        title="Edit Profile"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRowClick(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-sm transition-colors cursor-pointer"
                        title="View Customer & Measurements"
                      >
                        <span>View</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && !isError && pagination && pagination.totalPages > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <p>
              Showing{' '}
              <span className="font-semibold text-slate-900">
                {(pagination.page - 1) * pagination.limit + 1}
              </span>{' '}
              to{' '}
              <span className="font-semibold text-slate-900">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>{' '}
              of <span className="font-semibold text-slate-900">{pagination.total}</span> customers
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={pagination.page <= 1 || isPlaceholderData}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Previous
              </Button>

              <span className="text-xs font-medium px-2 text-slate-700">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.min(prev + 1, pagination.totalPages))}
                disabled={pagination.page >= pagination.totalPages || isPlaceholderData}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
        </Card>
      </section>

      {/* Customer Create / Edit Modal */}
      <CustomerModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        customer={editingCustomer}
      />
    </div>
  );
};
