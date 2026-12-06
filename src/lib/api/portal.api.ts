import type { BusinessEntity, EntityType, FuelId, VerificationStatus } from "@/types/domain";
import { apiFetch } from "./client";

export interface ApiOutletDto {
  id: string;
  organizationId: string;
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  fuels: FuelId[];
  facilities: string[];
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export function listEntitiesApi() {
  return apiFetch<BusinessEntity[]>("/api/v1/entities");
}

export function createEntityApi(input: {
  legalName: string;
  entityType: EntityType;
  pan: string;
  gstin?: string | null;
}) {
  return apiFetch<BusinessEntity>("/api/v1/entities", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listOutletsApi() {
  return apiFetch<ApiOutletDto[]>("/api/v1/outlets");
}

export function createOutletApi(input: {
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
  hours: string;
  fuels: FuelId[];
  facilities?: string[];
  isOpen?: boolean;
}) {
  return apiFetch<ApiOutletDto>("/api/v1/outlets", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateOutletApi(
  outletId: string,
  input: Partial<{
    businessEntityId: string;
    name: string;
    label: string;
    omcBrand: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    hours: string;
    fuels: FuelId[];
    facilities: string[];
    isOpen: boolean;
    saarthiVisibilityEnabled: boolean;
  }>,
) {
  return apiFetch<ApiOutletDto>(`/api/v1/outlets/${encodeURIComponent(outletId)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
