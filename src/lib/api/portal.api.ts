import type {
  BusinessEntity,
  DocStatus,
  EntityType,
  FuelId,
  VerificationStatus,
} from "@/types/domain";
import { apiFetch } from "./client";

export interface MismatchFlagDto {
  field: "pan" | "gstin" | "legalName" | "address" | "pincode";
  severity: "warning" | "critical";
  expectedMasked: string;
  extractedMasked: string;
  message: string;
}

export interface ApiDocumentVersionDto {
  id: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256Checksum: string;
  ocrConfidence: number | null;
  ocrExtractedJson: Record<string, unknown> | null;
  mismatchFlags: MismatchFlagDto[];
  createdAt: string;
}

export interface ApiDocumentReviewDto {
  id: string;
  versionId: string;
  decision: "approved" | "rejected" | "resubmission_requested" | "escalated";
  notes: string | null;
  reviewerName: string;
  createdAt: string;
}

export interface ApiDocumentDto {
  id: string;
  organizationId: string;
  businessEntityId: string;
  outletId: string;
  docCode: string;
  title: string;
  category: string;
  requirementLevel: "mandatory" | "conditional" | "optional";
  status: DocStatus;
  needsReviewer: boolean;
  activeVersionId: string | null;
  expiresAt: string | null;
  rejectionReason: string | null;
  versionCount: number;
  activeVersion: ApiDocumentVersionDto | null;
  updatedAt: string;
}

export interface ApiDocumentDetailDto {
  document: {
    id: string;
    outletId: string;
    docCode: string;
    title: string;
    category: string;
    requirementLevel: "mandatory" | "conditional" | "optional";
    status: DocStatus;
    needsReviewer: boolean;
    activeVersionId: string | null;
    expiresAt: string | null;
    rejectionReason: string | null;
  };
  versions: ApiDocumentVersionDto[];
  reviews: ApiDocumentReviewDto[];
}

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

export function listOutletDocumentsApi(outletId: string) {
  return apiFetch<ApiDocumentDto[]>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/documents`,
  );
}

export function getOutletDocumentDetailApi(outletId: string, docId: string) {
  return apiFetch<ApiDocumentDetailDto>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/documents/${encodeURIComponent(docId)}`,
  );
}

export function requestDocumentUploadUrlApi(
  outletId: string,
  docId: string,
  input: { filename: string; mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp"; byteSize: number },
) {
  return apiFetch<{
    uploadUrl: string;
    storageKey: string;
    expectedVersion: number;
    expiresInSeconds: number;
  }>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/documents/${encodeURIComponent(docId)}/upload-url`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function confirmDocumentUploadApi(
  outletId: string,
  docId: string,
  input: {
    storageKey: string;
    filename: string;
    mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
    expiresAt?: string | null;
  },
) {
  return apiFetch<{
    document: {
      id: string;
      status: DocStatus;
      activeVersionId: string | null;
      expiresAt: string | null;
      outletVerificationStatus: VerificationStatus;
    };
    version: ApiDocumentVersionDto;
  }>(
    `/api/v1/outlets/${encodeURIComponent(outletId)}/documents/${encodeURIComponent(docId)}/confirm-upload`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function getDocumentDownloadUrlApi(docId: string, versionId?: string) {
  const qs = versionId ? `?versionId=${encodeURIComponent(versionId)}` : "";
  return apiFetch<{
    downloadUrl: string;
    expiresInSeconds: number;
    filename: string;
    versionNumber: number;
  }>(`/api/v1/documents/${encodeURIComponent(docId)}/download-url${qs}`);
}
