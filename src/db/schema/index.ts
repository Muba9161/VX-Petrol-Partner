import { relations } from "drizzle-orm";
import { auditLogs } from "./audit";
import { sessions, users } from "./auth";
import { documentReviews, documentVersions, outletDocuments } from "./documents";
import {
  businessEntities,
  organizations,
  outletMemberships,
  outlets,
  staffInvites,
} from "./tenants";

export * from "./enums";
export * from "./auth";
export * from "./tenants";
export * from "./documents";
export * from "./audit";

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  ownedOrganizations: many(organizations),
  memberships: many(outletMemberships),
  sentInvites: many(staffInvites),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  owner: one(users, { fields: [organizations.ownerUserId], references: [users.id] }),
  entities: many(businessEntities),
  outlets: many(outlets),
  memberships: many(outletMemberships),
  invites: many(staffInvites),
  auditLogs: many(auditLogs),
}));

export const businessEntitiesRelations = relations(businessEntities, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [businessEntities.organizationId],
    references: [organizations.id],
  }),
  outlets: many(outlets),
}));

export const outletsRelations = relations(outlets, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [outlets.organizationId],
    references: [organizations.id],
  }),
  businessEntity: one(businessEntities, {
    fields: [outlets.businessEntityId],
    references: [businessEntities.id],
  }),
  memberships: many(outletMemberships),
  invites: many(staffInvites),
}));

export const outletMembershipsRelations = relations(outletMemberships, ({ one }) => ({
  organization: one(organizations, {
    fields: [outletMemberships.organizationId],
    references: [organizations.id],
  }),
  user: one(users, { fields: [outletMemberships.userId], references: [users.id] }),
  outlet: one(outlets, { fields: [outletMemberships.outletId], references: [outlets.id] }),
}));

export const staffInvitesRelations = relations(staffInvites, ({ one }) => ({
  organization: one(organizations, {
    fields: [staffInvites.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [staffInvites.outletId], references: [outlets.id] }),
  invitedBy: one(users, {
    fields: [staffInvites.invitedByUserId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [auditLogs.organizationId],
    references: [organizations.id],
  }),
  actor: one(users, { fields: [auditLogs.actorUserId], references: [users.id] }),
}));

export const outletDocumentsRelations = relations(outletDocuments, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [outletDocuments.organizationId],
    references: [organizations.id],
  }),
  businessEntity: one(businessEntities, {
    fields: [outletDocuments.businessEntityId],
    references: [businessEntities.id],
  }),
  outlet: one(outlets, {
    fields: [outletDocuments.outletId],
    references: [outlets.id],
  }),
  versions: many(documentVersions),
  reviews: many(documentReviews),
}));

export const documentVersionsRelations = relations(documentVersions, ({ one, many }) => ({
  document: one(outletDocuments, {
    fields: [documentVersions.documentId],
    references: [outletDocuments.id],
  }),
  uploadedBy: one(users, {
    fields: [documentVersions.uploadedByUserId],
    references: [users.id],
  }),
  reviews: many(documentReviews),
}));

export const documentReviewsRelations = relations(documentReviews, ({ one }) => ({
  document: one(outletDocuments, {
    fields: [documentReviews.documentId],
    references: [outletDocuments.id],
  }),
  version: one(documentVersions, {
    fields: [documentReviews.versionId],
    references: [documentVersions.id],
  }),
  reviewer: one(users, {
    fields: [documentReviews.reviewerUserId],
    references: [users.id],
  }),
}));
