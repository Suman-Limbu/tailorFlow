import { apiClient } from './client';
import type { ApiSuccessResponse } from '@/types/api';
import type {
  MeasurementProfile,
  CreateMeasurementProfileInput,
  UpdateMeasurementProfileInput,
  MeasurementProfileListResponse,
  MeasurementProfileResponseData,
} from '@/types/measurement';

/**
 * List all measurement profiles for a given customer, with optional garment_type filter.
 * Backend endpoint: GET /api/customers/:customerId/measurements
 */
export async function getProfilesByCustomer(
  customerId: string,
  garmentType?: string
): Promise<MeasurementProfile[]> {
  const response = await apiClient.get<ApiSuccessResponse<MeasurementProfileListResponse>>(
    `/customers/${customerId}/measurements`,
    { params: garmentType ? { garment_type: garmentType } : undefined }
  );
  return response.data.data.profiles;
}

/**
 * Retrieve a specific measurement profile by ID, scoped to customer.
 * Backend endpoint: GET /api/customers/:customerId/measurements/:profileId
 */
export async function getProfileById(
  customerId: string,
  profileId: string
): Promise<MeasurementProfile> {
  const response = await apiClient.get<ApiSuccessResponse<MeasurementProfileResponseData>>(
    `/customers/${customerId}/measurements/${profileId}`
  );
  return response.data.data.profile;
}

/**
 * Create a new measurement profile with dimensions for a customer.
 * Backend endpoint: POST /api/customers/:customerId/measurements
 */
export async function createMeasurementProfile(
  customerId: string,
  data: CreateMeasurementProfileInput
): Promise<MeasurementProfile> {
  const response = await apiClient.post<ApiSuccessResponse<MeasurementProfileResponseData>>(
    `/customers/${customerId}/measurements`,
    data
  );
  return response.data.data.profile;
}

/**
 * Update an existing measurement profile.
 * Backend endpoint: PUT /api/customers/:customerId/measurements/:profileId
 */
export async function updateMeasurementProfile(
  customerId: string,
  profileId: string,
  data: UpdateMeasurementProfileInput
): Promise<MeasurementProfile> {
  const response = await apiClient.put<ApiSuccessResponse<MeasurementProfileResponseData>>(
    `/customers/${customerId}/measurements/${profileId}`,
    data
  );
  return response.data.data.profile;
}

/**
 * Set a measurement profile as default for its garment type.
 * Backend endpoint: PATCH /api/customers/:customerId/measurements/:profileId/default
 */
export async function setDefaultProfile(
  customerId: string,
  profileId: string
): Promise<MeasurementProfile> {
  const response = await apiClient.patch<ApiSuccessResponse<MeasurementProfileResponseData>>(
    `/customers/${customerId}/measurements/${profileId}/default`
  );
  return response.data.data.profile;
}
