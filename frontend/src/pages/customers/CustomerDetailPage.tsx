import React, { useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Edit2,
  Plus,
  Ruler,
  Star,
  Phone,
  Mail,
  MapPin,
  FileText,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { getCustomerById } from "@/api/customer.api";
import {
  getProfilesByCustomer,
  setDefaultProfile,
} from "@/api/measurement.api";
import type { Customer } from "@/types/customer";
import type { MeasurementProfile, GarmentType } from "@/types/measurement";
import { CustomerModal } from "@/components/customers/CustomerModal";
import { MeasurementModal } from "@/components/customers/MeasurementModal";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";

const GARMENT_FILTER_TABS: { value: string; label: string }[] = [
  { value: "", label: "All Garments" },
  { value: "shirt", label: "Shirts" },
  { value: "trouser", label: "Trousers" },
  { value: "suit", label: "Suits" },
  { value: "blazer", label: "Blazers" },
  { value: "coat", label: "Coats" },
  { value: "kurta", label: "Kurtas" },
  { value: "waistcoat", label: "Waistcoats" },
  { value: "other", label: "Other" },
];

export const CustomerDetailPage: React.FC = () => {
  const { id: customerId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Determine current portal base path (/admin or /tailor)
  const isTailor = location.pathname.startsWith("/tailor");
  const basePath = isTailor ? "/tailor" : "/admin";

  // Local state for modals and filters
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] =
    useState<MeasurementProfile | null>(null);
  const [selectedGarmentFilter, setSelectedGarmentFilter] =
    useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  // 1. Fetch Customer Profile
  const {
    data: customer,
    isLoading: customerLoading,
    isError: customerError,
    error: customerErrObj,
    refetch: refetchCustomer,
  } = useQuery<Customer>({
    queryKey: ["customer", customerId],
    queryFn: () => {
      if (!customerId) throw new Error("Customer ID is required.");
      return getCustomerById(customerId);
    },
    enabled: Boolean(customerId),
  });

  // 2. Fetch Customer Measurement Profiles
  const {
    data: profiles = [],
    isLoading: profilesLoading,
    isError: profilesError,
    error: profilesErrObj,
    refetch: refetchProfiles,
  } = useQuery<MeasurementProfile[]>({
    queryKey: ["measurements", customerId, selectedGarmentFilter],
    queryFn: () => {
      if (!customerId) return [];
      return getProfilesByCustomer(
        customerId,
        selectedGarmentFilter
          ? (selectedGarmentFilter as GarmentType)
          : undefined,
      );
    },
    enabled: Boolean(customerId),
  });

  // 3. Mutation: Set as Default Profile
  const setDefaultMutation = useMutation({
    mutationFn: (profileId: string) => {
      if (!customerId) throw new Error("Customer ID is required.");
      return setDefaultProfile(customerId, profileId);
    },
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({
        queryKey: ["measurements", customerId],
      });
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to set profile as default.";
      setActionError(message);
    },
  });

  const handleOpenCreateMeasurement = () => {
    setEditingProfile(null);
    setMeasurementModalOpen(true);
  };

  const handleOpenEditMeasurement = (profile: MeasurementProfile) => {
    setEditingProfile(profile);
    setMeasurementModalOpen(true);
  };

  const formatDate = (isoStr?: string) => {
    if (!isoStr) return "—";
    try {
      return new Date(isoStr).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return isoStr;
    }
  };

  // -------------------------------------------------------------------------
  // Render: Loading State
  // -------------------------------------------------------------------------
  if (customerLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-400">
        <Spinner size="lg" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading customer profile...
        </p>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render: Customer Error State
  // -------------------------------------------------------------------------
  if (customerError || !customer) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`${basePath}/customers`)}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Customers
        </Button>
        <div className="rounded-sm border border-rose-200 bg-rose-50 p-8 text-center text-rose-800">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
          <h2 className="text-base font-semibold">Customer Not Found</h2>
          <p className="mt-1 text-xs sm:text-sm text-rose-700 max-w-sm mx-auto">
            {customerErrObj instanceof Error
              ? customerErrObj.message
              : "Could not load details for this customer."}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchCustomer()}
            className="mt-4"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Main Customer Detail View
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`${basePath}/customers`)}
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            title="Return to customer registry"
          >
            Customers
          </Button>
          <div className="h-5 w-px bg-slate-200 hidden sm:block" />
          <span className="text-xs text-slate-400  hidden sm:inline">
            ID: {customer.id.slice(0, 8)}...
          </span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setCustomerModalOpen(true)}
          leftIcon={<Edit2 className="h-3.5 w-3.5" />}
          className="self-start sm:self-auto"
        >
          Edit Profile
        </Button>
      </div>

      {/* Customer Overview Card */}
      <Card className="p-6 border-slate-200">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {customer.full_name}
              </h1>

              {/* Account Status Badge */}
              {customer.has_account ? (
                <Badge
                  variant={customer.account_is_active ? "success" : "danger"}
                  size="sm"
                  dot
                >
                  {customer.account_is_active
                    ? "Online Account"
                    : "Deactivated"}
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  Walk-in Profile
                </Badge>
              )}

              {/* Gender Badge */}
              {customer.gender && (
                <Badge variant="neutral" size="sm">
                  <span className="capitalize">{customer.gender}</span>
                </Badge>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-400 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Customer since {formatDate(customer.created_at)}
            </p>
          </div>
        </div>

        {/* Contact and Fitting Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-5 text-sm">
          {/* Phone */}
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-sm bg-indigo-50 text-indigo-600 shrink-0">
              <Phone className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Phone Number</p>
              <a
                href={`tel:${customer.phone}`}
                className=" font-semibold text-slate-800 hover:text-indigo-600 transition-colors"
              >
                {customer.phone}
              </a>
            </div>
          </div>

          {/* Email */}
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-sm bg-indigo-50 text-indigo-600 shrink-0">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">
                Email Address
              </p>
              {customer.email ? (
                <a
                  href={`mailto:${customer.email}`}
                  className="font-medium text-slate-800 hover:text-indigo-600 transition-colors break-all"
                >
                  {customer.email}
                </a>
              ) : (
                <span className="text-slate-400 italic text-xs">
                  Not provided
                </span>
              )}
            </div>
          </div>

          {/* Address */}
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-sm bg-indigo-50 text-indigo-600 shrink-0">
              <MapPin className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">
                Address / Location
              </p>
              <p className="text-slate-800">
                {customer.address || (
                  <span className="text-slate-400 italic text-xs">
                    Not specified
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Fitting Notes & Preferences */}
          <div className="flex items-start gap-3 sm:col-span-2 lg:col-span-3 pt-2">
            <div className="p-2 rounded-sm bg-amber-50 text-amber-600 shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-400">
                Fitting Preferences & Notes
              </p>
              <p className="text-slate-700 mt-0.5 leading-relaxed bg-slate-50 p-2.5 rounded-sm border border-slate-200/60 text-xs sm:text-sm">
                {customer.notes || (
                  <span className="text-slate-400 italic">
                    No fitting preferences or special instructions recorded.
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* --------------------------------------------------------------------- */}
      {/* Measurement Profiles Section                                          */}
      {/* --------------------------------------------------------------------- */}
      <div className="space-y-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Measurement Profiles
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                {profiles.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Saved garment dimensions and tailor specs for custom fitting
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreateMeasurement}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Profile
          </Button>
        </div>

        {/* Action Error Alert (e.g. Set Default Failure) */}
        {actionError && (
          <div className="flex items-center gap-2 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Garment Type Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {GARMENT_FILTER_TABS.map((tab) => {
            const isActive = selectedGarmentFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSelectedGarmentFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Loading Profiles */}
        {profilesLoading && (
          <div className="rounded-sm border border-slate-200 bg-white p-10 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="md" />
            <p className="mt-2 text-xs font-medium text-slate-600">
              Loading measurement cards...
            </p>
          </div>
        )}

        {/* Error Loading Profiles */}
        {!profilesLoading && profilesError && (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-6 text-center text-rose-800">
            <AlertCircle className="mx-auto h-6 w-6 text-rose-600 mb-1" />
            <p className="text-sm font-semibold">Failed to load measurements</p>
            <p className="text-xs text-rose-600 mt-0.5">
              {profilesErrObj instanceof Error
                ? profilesErrObj.message
                : "Could not fetch measurement profiles."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchProfiles()}
              className="mt-3"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Empty Profiles State */}
        {!profilesLoading && !profilesError && profiles.length === 0 && (
          <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 flex flex-col items-center justify-center text-center">
            <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
              <Ruler className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              No measurement profiles found
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              {selectedGarmentFilter
                ? `No ${selectedGarmentFilter} measurement profiles recorded yet.`
                : "This customer does not have any saved measurement profiles."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenCreateMeasurement}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              className="mt-4"
            >
              Add First Profile
            </Button>
          </div>
        )}

        {/* Profiles Grid */}
        {!profilesLoading && !profilesError && profiles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((profile) => (
              <Card
                key={profile.id}
                className="p-5 border-slate-200 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  {/* Top Header of Card */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-base">
                          {profile.title}
                        </h3>
                        {profile.is_default && (
                          <Badge variant="success" size="sm" dot>
                            Default
                          </Badge>
                        )}
                      </div>
                      <span className="inline-block mt-1 text-xs font-medium uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                        {profile.garment_type}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEditMeasurement(profile)}
                        leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                        title="Edit dimensions"
                      >
                        Edit
                      </Button>
                    </div>
                  </div>

                  {/* Dimensions Metric Chips Grid */}
                  <div className="py-3.5">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Dimensions (in / cm)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Object.entries(profile.measurements || {}).map(
                        ([dimName, val]) => (
                          <div
                            key={dimName}
                            className="bg-slate-50 border border-slate-200/80 rounded-sm p-2 flex flex-col"
                          >
                            <span className="text-xs text-slate-500 capitalize truncate">
                              {dimName.replace(/_/g, " ")}
                            </span>
                            <span className="text-sm font-bold  text-slate-900 mt-0.5">
                              {val}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>

                  {/* Profile Notes if present */}
                  {profile.notes && (
                    <div className="pb-3 text-xs text-slate-600 bg-amber-50/60 border border-amber-200/50 rounded-sm p-2.5">
                      <span className="font-semibold text-amber-800">
                        Note:{" "}
                      </span>
                      {profile.notes}
                    </div>
                  )}
                </div>

                {/* Bottom Footer with Default Toggle and Updated Timestamp */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span>Updated {formatDate(profile.updated_at)}</span>

                  {!profile.is_default && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDefaultMutation.mutate(profile.id)}
                      isLoading={
                        setDefaultMutation.isPending &&
                        setDefaultMutation.variables === profile.id
                      }
                      leftIcon={<Star className="h-3.5 w-3.5 text-amber-500" />}
                    >
                      Set as Default
                    </Button>
                  )}
                  {profile.is_default && (
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active Preset
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Customer Edit Modal */}
      <CustomerModal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        customer={customer}
      />

      {/* Measurement Create / Edit Modal */}
      {customerId && (
        <MeasurementModal
          isOpen={measurementModalOpen}
          onClose={() => setMeasurementModalOpen(false)}
          customerId={customerId}
          profile={editingProfile}
        />
      )}
    </div>
  );
};
