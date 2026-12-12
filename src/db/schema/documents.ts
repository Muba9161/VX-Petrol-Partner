import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { MismatchFlag, OcrExtractedData } from "@/server/integrations/verification.types";
import { users } from "./auth";
import { documentStatusEnum, requirementLevelEnum, reviewDecisionEnum } from "./enums";
import { businessEntities, organizations, outlets } from "./tenants";

export const outletDocuments = pgTable(
  "outlet_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessEntityId: uuid("business_entity_id")
      .notNull()
      .references(() => businessEntities.id, { onDelete: "restrict" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    docCode: varchar("doc_code", { length: 64 }).notNull(),
    title: text("title").notNull(),
    category: varchar("category", { length: 64 }).notNull(),
    requirementLevel: requirementLevelEnum("requirement_level").notNull(),
    status: documentStatusEnum("status").default("missing").notNull(),
    needsReviewer: boolean("needs_reviewer").default(false).notNull(),
    activeVersionId: uuid("active_version_id"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("outlet_documents_outlet_code_uq").on(table.outletId, table.docCode),
    index("outlet_documents_org_id_idx").on(table.organizationId),
    index("outlet_documents_outlet_id_idx").on(table.outletId),
    index("outlet_documents_status_idx").on(table.status),
    index("outlet_documents_expires_at_idx").on(table.expiresAt),
  ],
);

export const documentVersions = pgTable(
  "document_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => outletDocuments.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    storageKey: text("storage_key").notNull(),
    originalFilename: text("original_filename").notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    byteSize: integer("byte_size").notNull(),
    sha256Checksum: varchar("sha256_checksum", { length: 64 }).notNull(),
    uploadedByUserId: uuid("uploaded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    ocrExtractedJson: jsonb("ocr_extracted_json").$type<OcrExtractedData | null>(),
    ocrConfidence: doublePrecision("ocr_confidence"),
    providerVerificationJson: jsonb("provider_verification_json").$type<Record<string, unknown> | null>(),
    mismatchFlags: jsonb("mismatch_flags").$type<MismatchFlag[]>().default([]).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("document_versions_doc_version_uq").on(table.documentId, table.versionNumber),
    uniqueIndex("document_versions_storage_key_uq").on(table.storageKey),
    index("document_versions_org_id_idx").on(table.organizationId),
  ],
);

export const documentReviews = pgTable(
  "document_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => outletDocuments.id, { onDelete: "cascade" }),
    versionId: uuid("version_id")
      .notNull()
      .references(() => documentVersions.id, { onDelete: "restrict" }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    reviewerUserId: uuid("reviewer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    decision: reviewDecisionEnum("decision").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("document_reviews_doc_id_idx").on(table.documentId),
    index("document_reviews_org_id_idx").on(table.organizationId),
  ],
);
