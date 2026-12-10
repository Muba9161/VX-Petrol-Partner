import type { AvailabilityStatus, FuelId } from "@/types/domain";
import { apiFetch } from "./client";

export type FreshnessBucketDto = "fresh" | "reported_earlier" | "unconfirmed" | "unknown";
export type AvailabilityStateDto = AvailabilityStatus | "unknown";
export type AvailabilitySourceDto = "owner_portal" | "attendant_app" | "system_expiry";

export interface FuelAvailabilityItemDto {
  fuelCode: FuelId;
  state: AvailabilityStateDto;
  freshness: FreshnessBucketDto;
  freshnessLabel: string;
  tone: "ok" | "warn" | "bad" | "unk";
  ageMinutes: number | null;
  reportedAt: string | null;
  updateSource: AvailabilitySourceDto | null;
  note: string | null;
}

export interface AvailabilityLogItemDto {
  id: string;
  fuelCode: FuelId;
  previousState: AvailabilityStateDto | null;
  newState: AvailabilityStateDto;
  updateSource: AvailabilitySourceDto;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface OutletAvailabilityDto {
  outletId: string;
  fuels: FuelAvailabilityItemDto[];
  logs: AvailabilityLogItemDto[];
}

export interface SaarthiConditionDto {
  key:
    | "org_active"
    | "subscription_active"
    | "compliance_verified"
    | "location_verified"
    | "visibility_enabled"
    | "outlet_open";
  label: string;
  detail: string;
  ok: boolean;
}

export interface SaarthiSyncLogDto {
  id: string;
  syncType: "eligibility_change" | "availability_update" | "profile_update" | "outbound_push";
  eligible: boolean;
  status: "delivered" | "queued" | "failed" | "skipped";
  errorMessage: string | null;
  createdAt: string;
}

export interface SaarthiPublicPreviewDto {
  outlet_id: string;
  public_name: string;
  brand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  fuel_types: FuelId[];
  facilities: string[];
  operating_hours: string;
  operational_status: "open" | "closed";
  availability_by_fuel: Record<
    string,
    {
      state: AvailabilityStateDto;
      freshness: FreshnessBucketDto;
      age_minutes: number | null;
      reported_at: string | null;
      source: AvailabilitySourceDto | null;
      note: string | null;
    }
  >;
  saarthi_visibility_eligibility: boolean;
  updated_at: string;
}

export interface OutletSaarthiStatusDto {
  outletId: string;
  eligible: boolean;
  visible: boolean;
  conditions: SaarthiConditionDto[];
  publicPreview: SaarthiPublicPreviewDto;
  syncLogs: SaarthiSyncLogDto[];
}

export async function getOutletAvailabilityApi(
  outletId: string,
): Promise<OutletAvailabilityDto> {
  return apiFetch<OutletAvailabilityDto>(`/api/v1/outlets/${outletId}/availability`);
}

export async function updateOutletAvailabilityApi(
  outletId: string,
  payload: {
    fuelCode: FuelId;
    state: AvailabilityStateDto;
    note?: string | null;
    source?: "owner_portal" | "attendant_app";
  },
): Promise<OutletAvailabilityDto> {
  return apiFetch<OutletAvailabilityDto>(`/api/v1/outlets/${outletId}/availability`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function confirmAllAvailabilityApi(
  outletId: string,
  source: "owner_portal" | "attendant_app",
): Promise<OutletAvailabilityDto> {
  return apiFetch<OutletAvailabilityDto>(`/api/v1/outlets/${outletId}/availability`, {
    method: "POST",
    body: JSON.stringify({ mode: "confirm_all", source }),
  });
}

export async function getSaarthiStatusApi(
  outletId: string,
): Promise<OutletSaarthiStatusDto> {
  return apiFetch<OutletSaarthiStatusDto>(`/api/v1/outlets/${outletId}/saarthi-status`);
}
