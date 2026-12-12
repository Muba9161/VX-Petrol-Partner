import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import {
  businessEntities,
  documentReviews,
  documentVersions,
  organizations,
  outletDocuments,
  outlets,
  users,
} from "@/db/schema";
import type { DocumentStatus, ReviewDecision, VerificationStatus } from "@/db/schema/enums";
import type { MismatchFlag } from "@/server/integrations/verification.types";
import { ConflictError } from "@/server/lib/http";
import type { ChecklistRuleItem } from "./checklist.rules";

export async function syncOutletDocumentsTx(
  params: {
    organizationId: string;
    businessEntityId: string;
    outletId: string;
    rules: ChecklistRuleItem[];
  },
  tx?: DbTransaction,
) {
  const executor = tx ?? getDb();
  const existingRows = await executor
    .select()
    .from(outletDocuments)
    .where(eq(outletDocuments.outletId, params.outletId));

  const byCode = new Map(existingRows.map((r) => [r.docCode, r]));
  const ruleCodes = new Set(params.rules.map((r) => r.docCode));
  const now = new Date();

  for (const rule of params.rules) {
    const existing = byCode.get(rule.docCode);
    if (existing) {
      await executor
        .update(outletDocuments)
        .set({
          businessEntityId: params.businessEntityId,
          title: rule.title,
          category: rule.category,
          requirementLevel: rule.requirementLevel,
          needsReviewer: rule.needsReviewer,
          updatedAt: now,
        })
        .where(eq(outletDocuments.id, existing.id));
    } else {
      await executor
        .insert(outletDocuments)
        .values({
          organizationId: params.organizationId,
          businessEntityId: params.businessEntityId,
          outletId: params.outletId,
          docCode: rule.docCode,
          title: rule.title,
          category: rule.category,
          requirementLevel: rule.requirementLevel,
          status: "missing",
          needsReviewer: rule.needsReviewer,
        })
        .onConflictDoNothing();
    }
  }

  for (const row of existingRows) {
    if (ruleCodes.has(row.docCode)) continue;
    if (!row.activeVersionId && row.status === "missing") {
      await executor.delete(outletDocuments).where(eq(outletDocuments.id, row.id));
    } else {
      await executor
        .update(outletDocuments)
        .set({ requirementLevel: "optional", updatedAt: now })
        .where(eq(outletDocuments.id, row.id));
    }
  }
}

export async function recomputeOutletVerificationStatus(
  outletId: string,
  tx?: DbTransaction,
): Promise<VerificationStatus> {
  const executor = tx ?? getDb();
  const docs = await executor
    .select({
      requirementLevel: outletDocuments.requirementLevel,
      status: outletDocuments.status,
    })
    .from(outletDocuments)
    .where(eq(outletDocuments.outletId, outletId));

  const mandatory = docs.filter((d) => d.requirementLevel === "mandatory");
  let nextStatus: VerificationStatus = "unverified";

  if (mandatory.length > 0) {
    if (mandatory.some((d) => d.status === "rejected" || d.status === "expired")) {
      nextStatus = "action_required";
    } else if (mandatory.every((d) => d.status === "verified")) {
      nextStatus = "verified";
    } else if (mandatory.some((d) => d.status !== "missing")) {
      nextStatus = "in_review";
    }
  }

  await executor
    .update(outlets)
    .set({ verificationStatus: nextStatus, updatedAt: new Date() })
    .where(eq(outlets.id, outletId));

  return nextStatus;
}

export async function listOutletDocumentsByOutlet(organizationId: string, outletId: string) {
  const db = getDb();
  const docs = await db
    .select()
    .from(outletDocuments)
    .where(
      and(
        eq(outletDocuments.organizationId, organizationId),
        eq(outletDocuments.outletId, outletId),
      ),
    )
    .orderBy(asc(outletDocuments.createdAt));

  if (docs.length === 0) return { docs: [], versionsById: new Map<string, typeof documentVersions.$inferSelect>(), countsByDocId: new Map<string, number>() };

  const activeVersionIds = docs
    .map((d) => d.activeVersionId)
    .filter((id): id is string => id !== null);

  const versions =
    activeVersionIds.length > 0
      ? await db
          .select()
          .from(documentVersions)
          .where(inArray(documentVersions.id, activeVersionIds))
      : [];

  const docIds = docs.map((d) => d.id);
  const countRows = await db
    .select({
      documentId: documentVersions.documentId,
      count: sql<number>`count(*)::int`,
    })
    .from(documentVersions)
    .where(inArray(documentVersions.documentId, docIds))
    .groupBy(documentVersions.documentId);

  return {
    docs,
    versionsById: new Map(versions.map((v) => [v.id, v])),
    countsByDocId: new Map(countRows.map((c) => [c.documentId, c.count])),
  };
}

export async function findOutletDocumentContextById(docId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      doc: outletDocuments,
      outlet: outlets,
      entity: businessEntities,
    })
    .from(outletDocuments)
    .innerJoin(outlets, eq(outletDocuments.outletId, outlets.id))
    .innerJoin(businessEntities, eq(outletDocuments.businessEntityId, businessEntities.id))
    .where(eq(outletDocuments.id, docId))
    .limit(1);
  return row ?? null;
}

export async function listVersionsAndReviewsForDoc(documentId: string, organizationId: string) {
  const db = getDb();
  const [versions, reviews] = await Promise.all([
    db
      .select()
      .from(documentVersions)
      .where(
        and(
          eq(documentVersions.documentId, documentId),
          eq(documentVersions.organizationId, organizationId),
        ),
      )
      .orderBy(desc(documentVersions.versionNumber)),
    db
      .select({
        review: documentReviews,
        reviewerName: users.name,
      })
      .from(documentReviews)
      .innerJoin(users, eq(documentReviews.reviewerUserId, users.id))
      .where(
        and(
          eq(documentReviews.documentId, documentId),
          eq(documentReviews.organizationId, organizationId),
        ),
      )
      .orderBy(desc(documentReviews.createdAt)),
  ]);

  return { versions, reviews };
}

export async function getNextVersionNumber(documentId: string): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ maxVer: sql<number>`coalesce(max(${documentVersions.versionNumber}), 0)::int` })
    .from(documentVersions)
    .where(eq(documentVersions.documentId, documentId));
  return (row?.maxVer ?? 0) + 1;
}

export async function createDocumentVersionTx(params: {
  documentId: string;
  organizationId: string;
  outletId: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256Checksum: string;
  uploadedByUserId: string;
  expiresAt: Date | null;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existingByKey] = await tx
      .select({ id: documentVersions.id })
      .from(documentVersions)
      .where(eq(documentVersions.storageKey, params.storageKey))
      .limit(1);
    if (existingByKey) {
      throw new ConflictError("This uploaded storage key has already been confirmed.");
    }

    const [maxRow] = await tx
      .select({ maxVer: sql<number>`coalesce(max(${documentVersions.versionNumber}), 0)::int` })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, params.documentId));

    const versionNumber = (maxRow?.maxVer ?? 0) + 1;
    const [version] = await tx
      .insert(documentVersions)
      .values({
        documentId: params.documentId,
        organizationId: params.organizationId,
        versionNumber,
        storageKey: params.storageKey,
        originalFilename: params.originalFilename,
        mimeType: params.mimeType,
        byteSize: params.byteSize,
        sha256Checksum: params.sha256Checksum,
        uploadedByUserId: params.uploadedByUserId,
        mismatchFlags: [],
      })
      .returning();

    const [updatedDoc] = await tx
      .update(outletDocuments)
      .set({
        activeVersionId: version!.id,
        status: "processing",
        rejectionReason: null,
        ...(params.expiresAt !== null ? { expiresAt: params.expiresAt } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(outletDocuments.id, params.documentId),
          eq(outletDocuments.organizationId, params.organizationId),
        ),
      )
      .returning();

    const outletVerificationStatus = await recomputeOutletVerificationStatus(params.outletId, tx);

    return { version: version!, doc: updatedDoc!, outletVerificationStatus };
  });
}

export async function persistVerificationResultTx(params: {
  documentId: string;
  organizationId: string;
  outletId: string;
  versionId: string;
  nextStatus: DocumentStatus;
  ocrExtractedJson: Record<string, unknown>;
  ocrConfidence: number;
  providerVerificationJson: Record<string, unknown>;
  mismatchFlags: MismatchFlag[];
  extractedExpiryDate: Date | null;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [version] = await tx
      .update(documentVersions)
      .set({
        ocrExtractedJson: params.ocrExtractedJson,
        ocrConfidence: params.ocrConfidence,
        providerVerificationJson: params.providerVerificationJson,
        mismatchFlags: params.mismatchFlags,
      })
      .where(eq(documentVersions.id, params.versionId))
      .returning();

    const [currentDoc] = await tx
      .select({ expiresAt: outletDocuments.expiresAt })
      .from(outletDocuments)
      .where(eq(outletDocuments.id, params.documentId))
      .limit(1);

    const [doc] = await tx
      .update(outletDocuments)
      .set({
        status: params.nextStatus,
        ...(!currentDoc?.expiresAt && params.extractedExpiryDate
          ? { expiresAt: params.extractedExpiryDate }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(outletDocuments.id, params.documentId),
          eq(outletDocuments.organizationId, params.organizationId),
        ),
      )
      .returning();

    const outletVerificationStatus = await recomputeOutletVerificationStatus(params.outletId, tx);
    return { doc: doc!, version: version!, outletVerificationStatus };
  });
}

export async function findVersionForDocument(versionId: string, documentId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(documentVersions)
    .where(
      and(
        eq(documentVersions.id, versionId),
        eq(documentVersions.documentId, documentId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function findVersionByStorageKey(storageKey: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.storageKey, storageKey))
    .limit(1);
  return row ?? null;
}

export async function queryAdminReviews(params: {
  q: string;
  status: string;
  page: number;
  limit: number;
}) {
  const db = getDb();
  const offset = (params.page - 1) * params.limit;
  const search = params.q ? `%${params.q}%` : null;

  const conditions = [];
  if (params.status !== "all") {
    conditions.push(eq(outletDocuments.status, params.status as DocumentStatus));
  } else {
    conditions.push(sql`${outletDocuments.status} <> 'missing'`);
  }

  if (search) {
    conditions.push(
      or(
        ilike(outletDocuments.title, search),
        ilike(outletDocuments.docCode, search),
        ilike(outlets.name, search),
        ilike(outlets.city, search),
        ilike(organizations.name, search),
        ilike(businessEntities.legalName, search),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(outletDocuments)
    .innerJoin(outlets, eq(outletDocuments.outletId, outlets.id))
    .innerJoin(organizations, eq(outletDocuments.organizationId, organizations.id))
    .innerJoin(businessEntities, eq(outletDocuments.businessEntityId, businessEntities.id))
    .where(whereClause);

  const rows = await db
    .select({
      doc: outletDocuments,
      outletName: outlets.name,
      outletCity: outlets.city,
      omcBrand: outlets.omcBrand,
      organizationName: organizations.name,
      entityLegalName: businessEntities.legalName,
      entityType: businessEntities.entityType,
      entityPanMasked: businessEntities.panMasked,
      version: documentVersions,
    })
    .from(outletDocuments)
    .innerJoin(outlets, eq(outletDocuments.outletId, outlets.id))
    .innerJoin(organizations, eq(outletDocuments.organizationId, organizations.id))
    .innerJoin(businessEntities, eq(outletDocuments.businessEntityId, businessEntities.id))
    .leftJoin(documentVersions, eq(outletDocuments.activeVersionId, documentVersions.id))
    .where(whereClause)
    .orderBy(desc(outletDocuments.updatedAt))
    .limit(params.limit)
    .offset(offset);

  return { rows, total: countRow?.total ?? 0 };
}

export async function applyReviewerDecisionTx(params: {
  documentId: string;
  versionId: string;
  organizationId: string;
  outletId: string;
  reviewerUserId: string;
  decision: ReviewDecision;
  nextStatus: DocumentStatus;
  notes: string | null;
  expiresAt?: Date | null;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const rejectionReason =
      params.decision === "rejected" || params.decision === "resubmission_requested"
        ? params.notes
        : null;

    const [doc] = await tx
      .update(outletDocuments)
      .set({
        status: params.nextStatus,
        rejectionReason,
        ...(params.expiresAt !== undefined ? { expiresAt: params.expiresAt } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(outletDocuments.id, params.documentId),
          eq(outletDocuments.organizationId, params.organizationId),
          eq(outletDocuments.activeVersionId, params.versionId),
        ),
      )
      .returning();

    if (!doc) {
      throw new ConflictError(
        "A newer version of this document was uploaded. Refresh and review the latest version.",
      );
    }

    const [review] = await tx
      .insert(documentReviews)
      .values({
        documentId: params.documentId,
        versionId: params.versionId,
        organizationId: params.organizationId,
        reviewerUserId: params.reviewerUserId,
        decision: params.decision,
        notes: params.notes,
      })
      .returning();

    const outletVerificationStatus = await recomputeOutletVerificationStatus(params.outletId, tx);
    return { review: review!, doc, outletVerificationStatus };
  });
}
