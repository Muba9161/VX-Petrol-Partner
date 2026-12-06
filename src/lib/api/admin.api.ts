import type { EntityType, VerificationStatus } from "@/types/domain";
import { apiFetch } from "./client";

export interface AdminOrgRow {
  id: string;
  name: string;
  status: "active" | "suspended";
  foundingOfferClaimed: boolean;
  createdAt: string;
  ownerName: string;
  ownerEmail: string | null;
  ownerMobile: string;
  outletCount: number;
  entityCount: number;
}

export interface AdminOutletRow {
  id: string;
  name: string;
  label: string;
  omcBrand: string;
  city: string;
  state: string;
  pincode: string;
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: VerificationStatus;
  createdAt: string;
  organizationId: string;
  organizationName: string;
  entityLegalName: string;
  entityType: EntityType;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export function listAdminOrganizationsApi(params: { q: string; page: number; limit?: number }) {
  const qs = new URLSearchParams({
    q: params.q,
    page: String(params.page),
    limit: String(params.limit ?? 20),
  });
  return apiFetch<PaginatedResult<AdminOrgRow>>(`/api/v1/admin/organizations?${qs.toString()}`);
}

export function listAdminOutletsApi(params: { q: string; page: number; limit?: number }) {
  const qs = new URLSearchParams({
    q: params.q,
    page: String(params.page),
    limit: String(params.limit ?? 20),
  });
  return apiFetch<PaginatedResult<AdminOutletRow>>(`/api/v1/admin/outlets?${qs.toString()}`);
}
