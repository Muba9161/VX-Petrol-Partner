import crypto from "node:crypto";
import type { DbTransaction } from "@/db";
import type { DocumentStatus, EntityType, ReviewDecision } from "@/db/schema/enums";
import { recordAudit } from "@/server/audit/audit.service";
import { invalidateSaarthiCache } from "@/server/availability/saarthi.cache";
import { recordSaarthiSyncForOutlet } from "@/server/availability/saarthi.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { assertOutletPermission } from "@/server/auth/permissions";
import { requireSystemRole } from "@/server/auth/guards";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/server/lib/http";
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteS3Object,
  readS3ObjectBytes,
} from "@/server/lib/s3";
import { findOutletById } from "@/server/outlets/outlet.repository";
import { buildComplianceChecklist } from "./checklist.rules";
import {
  applyReviewerDecisionTx,
  createDocumentVersionTx,
  findOutletDocumentContextById,
  findVersionByStorageKey,
  findVersionForDocument,
  getNextVersionNumber,
  listOutletDocumentsByOutlet,
  listVersionsAndReviewsForDoc,
  persistVerificationResultTx,
  queryAdminReviews,
  syncOutletDocumentsTx,
} from "./document.repository";
import type {
  AdminReviewListQuery,
  ConfirmUploadInput,
  RequestUploadUrlInput,
  ReviewDecisionInput,
} from "./document.validation";
import {
  extensionForMime,
  MAX_DOC_BYTES,
  validateUploadedFileBytes,
} from "./file-validation";
import {
  acquireVerificationLock,
  runVerificationPipeline,
} from "./verification.processor";

export interface SafeDocumentDto {
  id: string;
  organizationId: string;
  businessEntityId: string;
  outletId: string;
  docCode: string;
  title: string;
  category: string;
  requirementLevel: "mandatory" | "conditional" | "optional";
  status: DocumentStatus;
  needsReviewer: boolean;
  activeVersionId: string | null;
  expiresAt: string | null;
  rejectionReason: string | null;
  versionCount: number;
  activeVersion: {
    id: string;
    versionNumber: number;
    originalFilename: string;
    mimeType: string;
    byteSize: number;
    sha256Checksum: string;
    ocrConfidence: number | null;
    ocrExtractedJson: Record<string, unknown> | null;
    mismatchFlags: unknown[];
    createdAt: string;
  } | null;
  updatedAt: string;
}

export async function syncChecklistForOutlet(
  params: {
    organizationId: string;
    businessEntityId: string;
    outletId: string;
    entityType: EntityType;
    omcBrand: string;
    hasGstin: boolean;
  },
  tx?: DbTransaction,
): Promise<void> {
  const rules = buildComplianceChecklist({
    entityType: params.entityType,
    omcBrand: params.omcBrand,
    hasGstin: params.hasGstin,
  });

  await syncOutletDocumentsTx(
    {
      organizationId: params.organizationId,
      businessEntityId: params.businessEntityId,
      outletId: params.outletId,
      rules,
    },
    tx,
  );
}

export async function listOutletDocuments(
  ctx: AuthContext,
  outletId: string,
): Promise<SafeDocumentDto[]> {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "documents:read");

  const { docs, versionsById, countsByDocId } = await listOutletDocumentsByOutlet(
    org.id,
    outlet!.id,
  );

  return docs.map((d) => {
    const v = d.activeVersionId ? versionsById.get(d.activeVersionId) ?? null : null;
    return {
      id: d.id,
      organizationId: d.organizationId,
      businessEntityId: d.businessEntityId,
      outletId: d.outletId,
      docCode: d.docCode,
      title: d.title,
      category: d.category,
      requirementLevel: d.requirementLevel,
      status: d.status,
      needsReviewer: d.needsReviewer,
      activeVersionId: d.activeVersionId,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
      rejectionReason: d.rejectionReason,
      versionCount: countsByDocId.get(d.id) ?? 0,
      activeVersion: v
        ? {
            id: v.id,
            versionNumber: v.versionNumber,
            originalFilename: v.originalFilename,
            mimeType: v.mimeType,
            byteSize: v.byteSize,
            sha256Checksum: v.sha256Checksum,
            ocrConfidence: v.ocrConfidence,
            ocrExtractedJson: (v.ocrExtractedJson as Record<string, unknown> | null) ?? null,
            mismatchFlags: v.mismatchFlags,
            createdAt: v.createdAt.toISOString(),
          }
        : null,
      updatedAt: d.updatedAt.toISOString(),
    };
  });
}

export async function getOutletDocumentDetail(
  ctx: AuthContext,
  outletId: string,
  docId: string,
) {
  const found = await findOutletDocumentContextById(docId);
  if (!found || found.doc.outletId !== outletId) {
    throw new NotFoundError("Document not found.");
  }
  const org = assertOutletPermission(ctx, found.outlet, "documents:read");

  const { versions, reviews } = await listVersionsAndReviewsForDoc(docId, org.id);

  return {
    document: {
      id: found.doc.id,
      outletId: found.doc.outletId,
      docCode: found.doc.docCode,
      title: found.doc.title,
      category: found.doc.category,
      requirementLevel: found.doc.requirementLevel,
      status: found.doc.status,
      needsReviewer: found.doc.needsReviewer,
      activeVersionId: found.doc.activeVersionId,
      expiresAt: found.doc.expiresAt ? found.doc.expiresAt.toISOString() : null,
      rejectionReason: found.doc.rejectionReason,
    },
    versions: versions.map((v) => ({
      id: v.id,
      versionNumber: v.versionNumber,
      originalFilename: v.originalFilename,
      mimeType: v.mimeType,
      byteSize: v.byteSize,
      sha256Checksum: v.sha256Checksum,
      ocrConfidence: v.ocrConfidence,
      ocrExtractedJson: v.ocrExtractedJson,
      mismatchFlags: v.mismatchFlags,
      createdAt: v.createdAt.toISOString(),
    })),
    reviews: reviews.map((r) => ({
      id: r.review.id,
      versionId: r.review.versionId,
      decision: r.review.decision,
      notes: r.review.notes,
      reviewerName: r.reviewerName,
      createdAt: r.review.createdAt.toISOString(),
    })),
  };
}

export async function createDocumentUploadUrl(
  ctx: AuthContext,
  outletId: string,
  docId: string,
  input: RequestUploadUrlInput,
) {
  const found = await findOutletDocumentContextById(docId);
  if (!found || found.doc.outletId !== outletId) {
    throw new NotFoundError("Document not found.");
  }
  const org = assertOutletPermission(ctx, found.outlet, "documents:upload");

  const nextVersion = await getNextVersionNumber(docId);
  const ext = extensionForMime(input.mimeType);
  const storageKey = `tenants/${org.id}/outlets/${outletId}/docs/${docId}/v${nextVersion}-${crypto.randomUUID()}.${ext}`;

  const { uploadUrl } = await createPresignedUploadUrl({
    key: storageKey,
    contentType: input.mimeType,
    contentLength: input.byteSize,
    expiresInSeconds: 300,
  });

  return {
    uploadUrl,
    storageKey,
    expectedVersion: nextVersion,
    expiresInSeconds: 300,
  };
}

export async function confirmDocumentUpload(
  ctx: AuthContext,
  outletId: string,
  docId: string,
  input: ConfirmUploadInput,
  meta: { ipAddress: string | null },
) {
  const found = await findOutletDocumentContextById(docId);
  if (!found || found.doc.outletId !== outletId) {
    throw new NotFoundError("Document not found.");
  }
  const org = assertOutletPermission(ctx, found.outlet, "documents:upload");

  const expectedPrefix = `tenants/${org.id}/outlets/${outletId}/docs/${docId}/`;
  if (!input.storageKey.startsWith(expectedPrefix) || input.storageKey.includes("..")) {
    throw new ValidationError("Storage key does not belong to this document.");
  }

  const alreadyConfirmed = await findVersionByStorageKey(input.storageKey);
  if (alreadyConfirmed) {
    throw new ConflictError(
      "This uploaded storage key has already been confirmed. Request a new upload URL.",
    );
  }

  let bytes: Buffer;
  let validated: ReturnType<typeof validateUploadedFileBytes>;
  try {
    bytes = await readS3ObjectBytes({
      key: input.storageKey,
      maxBytes: MAX_DOC_BYTES + 1,
    });
    validated = validateUploadedFileBytes({
      bytes,
      claimedMime: input.mimeType,
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      try {
        await deleteS3Object({ key: input.storageKey });
      } catch (cleanupErr) {
        console.warn(
          "[storage-cleanup] could not delete invalid upload:",
          cleanupErr instanceof Error ? cleanupErr.message : "unknown error",
        );
      }
    }
    throw err;
  }

  const expiresAt =
    input.expiresAt && input.expiresAt.length > 0 ? new Date(input.expiresAt) : null;

  const created = await createDocumentVersionTx({
    documentId: docId,
    organizationId: org.id,
    outletId,
    storageKey: input.storageKey,
    originalFilename: input.filename,
    mimeType: validated.actualMime,
    byteSize: validated.byteSize,
    sha256Checksum: validated.sha256Checksum,
    uploadedByUserId: ctx.user.id,
    expiresAt,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "document.upload",
    resourceType: "outlet_document",
    resourceId: docId,
    metadata: {
      docCode: found.doc.docCode,
      versionId: created.version.id,
      versionNumber: created.version.versionNumber,
      sha256Checksum: validated.sha256Checksum,
    },
    ipAddress: meta.ipAddress,
  });

  let finalDoc = created.doc;
  let finalOutletStatus = created.outletVerificationStatus;
  let finalVersion = created.version;

  const locked = await acquireVerificationLock(created.version.id);
  if (locked) {
    const outcome = await runVerificationPipeline({
      docId,
      docCode: found.doc.docCode,
      needsReviewer: found.doc.needsReviewer,
      versionId: created.version.id,
      mimeType: validated.actualMime,
      filename: input.filename,
      bytes,
      entity: {
        legalName: found.entity.legalName,
        panEncrypted: found.entity.panEncrypted,
        gstin: found.entity.gstin,
      },
      outlet: {
        id: found.outlet.id,
        address: found.outlet.address,
        pincode: found.outlet.pincode,
      },
    });

    const persisted = await persistVerificationResultTx({
      documentId: docId,
      organizationId: org.id,
      outletId,
      versionId: created.version.id,
      nextStatus: outcome.nextStatus,
      ocrExtractedJson: outcome.ocrExtractedJson,
      ocrConfidence: outcome.ocrConfidence,
      providerVerificationJson: outcome.providerVerificationJson,
      mismatchFlags: outcome.mismatchFlags,
      extractedExpiryDate: outcome.extractedExpiryDate,
    });

    finalDoc = persisted.doc;
    finalVersion = persisted.version;
    finalOutletStatus = persisted.outletVerificationStatus;
  }

  try {
    await recordSaarthiSyncForOutlet({
      outletId,
      syncType: "eligibility_change",
    });
  } catch (err) {
    await invalidateSaarthiCache(outletId);
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        "[saarthi-sync] skipped after document upload:",
        err instanceof Error ? err.message : "unknown error",
      );
    }
  }

  return {
    document: {
      id: finalDoc.id,
      status: finalDoc.status,
      activeVersionId: finalDoc.activeVersionId,
      expiresAt: finalDoc.expiresAt ? finalDoc.expiresAt.toISOString() : null,
      outletVerificationStatus: finalOutletStatus,
    },
    version: {
      id: finalVersion.id,
      versionNumber: finalVersion.versionNumber,
      originalFilename: finalVersion.originalFilename,
      mimeType: finalVersion.mimeType,
      byteSize: finalVersion.byteSize,
      sha256Checksum: finalVersion.sha256Checksum,
      mismatchFlags: finalVersion.mismatchFlags,
      createdAt: finalVersion.createdAt.toISOString(),
    },
  };
}

export async function createDocumentDownloadUrl(
  ctx: AuthContext,
  docId: string,
  versionIdParam: string | null,
  meta: { ipAddress: string | null },
) {
  const found = await findOutletDocumentContextById(docId);
  if (!found) {
    throw new NotFoundError("Document not found.");
  }

  const isPlatformReviewer =
    ctx.user.systemRole === "VORLDX_ADMIN" ||
    ctx.user.systemRole === "COMPLIANCE_REVIEWER";

  if (!isPlatformReviewer) {
    assertOutletPermission(ctx, found.outlet, "documents:read");
  }

  const targetVersionId = versionIdParam ?? found.doc.activeVersionId;
  if (!targetVersionId) {
    throw new NotFoundError("No uploaded file version exists for this document.");
  }

  const version = await findVersionForDocument(targetVersionId, found.doc.id);
  if (!version) {
    throw new NotFoundError("Document version not found.");
  }

  const downloadUrl = await createPresignedDownloadUrl({
    key: version.storageKey,
    filename: version.originalFilename,
    contentType: version.mimeType,
    expiresInSeconds: 60,
  });

  await recordAudit({
    organizationId: found.doc.organizationId,
    actorUserId: ctx.user.id,
    actorRole: isPlatformReviewer
      ? ctx.user.systemRole
      : (ctx.memberships[0]?.role ?? "User"),
    action: "document.download",
    resourceType: "document_version",
    resourceId: version.id,
    metadata: {
      documentId: found.doc.id,
      docCode: found.doc.docCode,
      versionNumber: version.versionNumber,
    },
    ipAddress: meta.ipAddress,
  });

  try {
    await recordSaarthiSyncForOutlet({
      outletId: found.doc.outletId,
      syncType: "eligibility_change",
    });
  } catch (err) {
    await invalidateSaarthiCache(found.doc.outletId);
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        "[saarthi-sync] skipped after document review:",
        err instanceof Error ? err.message : "unknown error",
      );
    }
  }

  return {
    downloadUrl,
    expiresInSeconds: 60,
    filename: version.originalFilename,
    versionNumber: version.versionNumber,
  };
}

export async function listAdminReviewQueue(
  ctx: AuthContext,
  query: AdminReviewListQuery,
) {
  requireSystemRole(ctx, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"]);
  const { rows, total } = await queryAdminReviews(query);

  return {
    items: rows.map((r) => ({
      documentId: r.doc.id,
      docCode: r.doc.docCode,
      title: r.doc.title,
      category: r.doc.category,
      requirementLevel: r.doc.requirementLevel,
      status: r.doc.status,
      needsReviewer: r.doc.needsReviewer,
      expiresAt: r.doc.expiresAt ? r.doc.expiresAt.toISOString() : null,
      rejectionReason: r.doc.rejectionReason,
      updatedAt: r.doc.updatedAt.toISOString(),
      outletId: r.doc.outletId,
      outletName: r.outletName,
      outletCity: r.outletCity,
      omcBrand: r.omcBrand,
      organizationId: r.doc.organizationId,
      organizationName: r.organizationName,
      entityLegalName: r.entityLegalName,
      entityType: r.entityType,
      entityPanMasked: r.entityPanMasked,
      activeVersion: r.version
        ? {
            id: r.version.id,
            versionNumber: r.version.versionNumber,
            originalFilename: r.version.originalFilename,
            mimeType: r.version.mimeType,
            byteSize: r.version.byteSize,
            ocrConfidence: r.version.ocrConfidence,
            ocrExtractedJson: r.version.ocrExtractedJson,
            mismatchFlags: r.version.mismatchFlags,
            createdAt: r.version.createdAt.toISOString(),
          }
        : null,
    })),
    total,
    page: query.page,
    limit: query.limit,
  };
}

function statusForDecision(decision: ReviewDecision): DocumentStatus {
  switch (decision) {
    case "approved":
      return "verified";
    case "rejected":
    case "resubmission_requested":
      return "rejected";
    case "escalated":
      return "manual_review";
  }
}

export async function decideDocumentReview(
  ctx: AuthContext,
  docId: string,
  input: ReviewDecisionInput,
  meta: { ipAddress: string | null },
) {
  requireSystemRole(ctx, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"]);

  const found = await findOutletDocumentContextById(docId);
  if (!found) {
    throw new NotFoundError("Document not found.");
  }
  if (!found.doc.activeVersionId) {
    throw new ValidationError("Cannot review a document with no uploaded file version.");
  }
  if (found.doc.activeVersionId !== input.versionId) {
    throw new ConflictError(
      "A newer version of this document was uploaded. Refresh and review the latest version.",
    );
  }

  if (found.doc.organizationId === ctx.organization?.id && ctx.user.systemRole !== "VORLDX_ADMIN") {
    throw new ForbiddenError("Reviewers cannot review documents belonging to their own organization.");
  }

  const expiresAt =
    input.expiresAt !== undefined
      ? input.expiresAt && input.expiresAt.length > 0
        ? new Date(input.expiresAt)
        : null
      : undefined;

  const nextStatus = statusForDecision(input.decision);
  const result = await applyReviewerDecisionTx({
    documentId: found.doc.id,
    versionId: input.versionId,
    organizationId: found.doc.organizationId,
    outletId: found.doc.outletId,
    reviewerUserId: ctx.user.id,
    decision: input.decision,
    nextStatus,
    notes: input.notes ?? null,
    expiresAt,
  });

  await recordAudit({
    organizationId: found.doc.organizationId,
    actorUserId: ctx.user.id,
    actorRole: ctx.user.systemRole,
    action: "document.review",
    resourceType: "outlet_document",
    resourceId: found.doc.id,
    metadata: {
      decision: input.decision,
      nextStatus,
      versionId: found.doc.activeVersionId,
      outletVerificationStatus: result.outletVerificationStatus,
    },
    ipAddress: meta.ipAddress,
  });

  try {
    await recordSaarthiSyncForOutlet({
      outletId: found.doc.outletId,
      syncType: "eligibility_change",
    });
  } catch (err) {
    await invalidateSaarthiCache(found.doc.outletId);
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        "[saarthi-sync] skipped after document review:",
        err instanceof Error ? err.message : "unknown error",
      );
    }
  }

  return {
    review: {
      id: result.review.id,
      decision: result.review.decision,
      notes: result.review.notes,
      createdAt: result.review.createdAt.toISOString(),
    },
    document: {
      id: result.doc.id,
      status: result.doc.status,
      rejectionReason: result.doc.rejectionReason,
      expiresAt: result.doc.expiresAt ? result.doc.expiresAt.toISOString() : null,
      outletVerificationStatus: result.outletVerificationStatus,
    },
  };
}
