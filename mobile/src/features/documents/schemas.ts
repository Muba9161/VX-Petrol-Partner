import { z } from "zod";

/** Server document statuses (`document_status` in the database). */
export const DOCUMENT_STATUSES = [
  "missing",
  "uploaded",
  "processing",
  "registry_matched",
  "partially_verified",
  "manual_review",
  "verified",
  "rejected",
  "expired",
] as const;

export const REQUIREMENT_LEVELS = ["mandatory", "conditional", "optional"] as const;

const mismatchFlagSchema = z.object({
  field: z.string(),
  severity: z.enum(["warning", "critical"]),
  expectedMasked: z.string(),
  extractedMasked: z.string(),
  message: z.string(),
});

/** One row of the outlet checklist. Only the fields the app reads; extra ones are ignored. */
export const documentSchema = z.object({
  id: z.string(),
  docCode: z.string(),
  title: z.string(),
  requirementLevel: z.enum(REQUIREMENT_LEVELS),
  status: z.enum(DOCUMENT_STATUSES),
  needsReviewer: z.boolean(),
  expiresAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  versionCount: z.number().int(),
  activeVersion: z
    .object({
      versionNumber: z.number().int(),
      originalFilename: z.string(),
      mismatchFlags: z.array(mismatchFlagSchema),
    })
    .nullable(),
});

export const documentDetailSchema = z.object({
  document: z.object({
    id: z.string(),
    title: z.string(),
    requirementLevel: z.enum(REQUIREMENT_LEVELS),
    status: z.enum(DOCUMENT_STATUSES),
    needsReviewer: z.boolean(),
    rejectionReason: z.string().nullable(),
  }),
  versions: z.array(
    z.object({
      id: z.string(),
      versionNumber: z.number().int(),
      originalFilename: z.string(),
      byteSize: z.number().int(),
      sha256Checksum: z.string(),
      mismatchFlags: z.array(mismatchFlagSchema),
      createdAt: z.string(),
    }),
  ),
  reviews: z.array(
    z.object({
      id: z.string(),
      decision: z.enum(["approved", "rejected", "resubmission_requested", "escalated"]),
      notes: z.string().nullable(),
      reviewerName: z.string(),
      createdAt: z.string(),
    }),
  ),
});

export const uploadTicketSchema = z.object({ uploadUrl: z.string(), storageKey: z.string() });

export const confirmedUploadSchema = z.object({
  document: z.object({ id: z.string(), status: z.enum(DOCUMENT_STATUSES) }),
});

export const downloadLinkSchema = z.object({ downloadUrl: z.string(), filename: z.string() });

export type OutletDocument = z.infer<typeof documentSchema>;
export type DocumentStatus = OutletDocument["status"];
export type RequirementLevel = OutletDocument["requirementLevel"];
export type DocumentDetail = z.infer<typeof documentDetailSchema>;
export type DocumentVersion = DocumentDetail["versions"][number];
export type DocumentReview = DocumentDetail["reviews"][number];
export type MismatchFlag = z.infer<typeof mismatchFlagSchema>;
