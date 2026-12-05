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
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<GenderType | ''>('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Query customers with active filters and pagination
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useQuery({
    queryKey: ['customers', { page, limit, search: searchQuery, gender: genderFilter }],
    queryFn: () =>
      getCustomers({
        page,
        limit,
        search: searchQuery || undefined,
        gender: genderFilter || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const customers = data?.customers ?? [];
  const pagination = data?.pagination;

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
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
    <div className="space-y-6">
      {/* Top Header & Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customer Registry
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View, search, and manage customer contact details and measurement profiles
          </p>
        </div>

        <Button
          onClick={handleOpenCreateModal}
          variant="primary"
          size="md"
          leftIcon={<UserPlus className="h-4 w-4" />}
          className="self-start sm:self-auto shrink-0"
        >
          Add Customer
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 border-slate-200">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone, or email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-sm border border-slate-300 bg-white pl-9 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                title="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Gender Filter Dropdown */}
          <div className="sm:w-48 shrink-0">
            <select
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value as GenderType | '');
                setPage(1);
              }}
              className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
            >
              <option value="">All Genders</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* Search Action Button */}
          <Button type="submit" variant="secondary" size="md">
            Filter
          </Button>
        </form>
      </Card>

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
              {searchQuery || genderFilter
                ? 'No customer records match your filter criteria. Try adjusting or clearing your filters.'
                : 'No customer profiles have been registered yet. Add your first customer to get started.'}
            </p>
            <div className="mt-5 flex gap-2">
              {searchQuery || genderFilter ? (
                <Button variant="outline" size="sm" onClick={handleClearSearch}>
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
        )}

        {/* Pagination Bar */}
        {!isLoading && !isError && pagination && pagination.totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 py-1 text-xs sm:text-sm text-slate-600">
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

      {/* Customer Create / Edit Modal */}
      <CustomerModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        customer={editingCustomer}
      />
    </div>
  );
};
