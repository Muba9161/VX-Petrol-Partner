import type { DocStatus, EntityType, VerificationStatus } from "@/types/domain";
import { apiFetch } from "./client";
import type { ApiDocumentVersionDto } from "./portal.api";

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

export interface AdminReviewRow {
  documentId: string;
  docCode: string;
  title: string;
  category: string;
  requirementLevel: "mandatory" | "conditional" | "optional";
  status: DocStatus;
  needsReviewer: boolean;
  expiresAt: string | null;
  rejectionReason: string | null;
  updatedAt: string;
  outletId: string;
  outletName: string;
  outletCity: string;
  omcBrand: string;
  organizationId: string;
  organizationName: string;
  entityLegalName: string;
  entityType: EntityType;
  entityPanMasked: string;
  activeVersion: ApiDocumentVersionDto | null;
}

export function listAdminReviewsApi(params: {
  q: string;
  status: string;
  page: number;
  limit?: number;
}) {
  const qs = new URLSearchParams({
    q: params.q,
    status: params.status,
    page: String(params.page),
    limit: String(params.limit ?? 20),
  });
  return apiFetch<PaginatedResult<AdminReviewRow>>(`/api/v1/admin/reviews?${qs.toString()}`);
}

export function decideAdminReviewApi(
  docId: string,
  input: {
    versionId: string;
    decision: "approved" | "rejected" | "resubmission_requested" | "escalated";
    notes?: string | null;
    expiresAt?: string | null;
  },
) {
  return apiFetch<{
    review: { id: string; decision: string; notes: string | null; createdAt: string };
    document: {
      id: string;
      status: DocStatus;
      rejectionReason: string | null;
      expiresAt: string | null;
      outletVerificationStatus: VerificationStatus;
    };
  }>(`/api/v1/admin/reviews/${encodeURIComponent(docId)}/decide`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
