import { relations } from "drizzle-orm";
import { auditLogs } from "./audit";
import { sessions, users } from "./auth";
import {
  availabilityLogs,
  outletFuelAvailability,
  saarthiSyncLogs,
} from "./availability";
import { invoices, paymentEvents, subscriptions } from "./billing";
import { documentReviews, documentVersions, outletDocuments } from "./documents";
import {
  attendanceLogs,
  leaveRequests,
  maintenanceTickets,
  outletEquipment,
  shiftChecklists,
  staffShifts,
} from "./operations";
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
export * from "./operations";
export * from "./availability";
export * from "./billing";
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

export const staffShiftsRelations = relations(staffShifts, ({ one }) => ({
  organization: one(organizations, {
    fields: [staffShifts.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [staffShifts.outletId], references: [outlets.id] }),
  user: one(users, { fields: [staffShifts.userId], references: [users.id] }),
}));

export const attendanceLogsRelations = relations(attendanceLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [attendanceLogs.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [attendanceLogs.outletId], references: [outlets.id] }),
  user: one(users, { fields: [attendanceLogs.userId], references: [users.id] }),
  shift: one(staffShifts, { fields: [attendanceLogs.shiftId], references: [staffShifts.id] }),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  organization: one(organizations, {
    fields: [leaveRequests.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [leaveRequests.outletId], references: [outlets.id] }),
  user: one(users, { fields: [leaveRequests.userId], references: [users.id] }),
  reviewedBy: one(users, {
    fields: [leaveRequests.reviewedByUserId],
    references: [users.id],
  }),
}));

export const shiftChecklistsRelations = relations(shiftChecklists, ({ one }) => ({
  organization: one(organizations, {
    fields: [shiftChecklists.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [shiftChecklists.outletId], references: [outlets.id] }),
  user: one(users, { fields: [shiftChecklists.userId], references: [users.id] }),
}));

export const outletEquipmentRelations = relations(outletEquipment, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [outletEquipment.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [outletEquipment.outletId], references: [outlets.id] }),
  tickets: many(maintenanceTickets),
}));

export const maintenanceTicketsRelations = relations(maintenanceTickets, ({ one }) => ({
  organization: one(organizations, {
    fields: [maintenanceTickets.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [maintenanceTickets.outletId], references: [outlets.id] }),
  equipment: one(outletEquipment, {
    fields: [maintenanceTickets.equipmentId],
    references: [outletEquipment.id],
  }),
  reportedBy: one(users, {
    fields: [maintenanceTickets.reportedByUserId],
    references: [users.id],
  }),
  assignedTo: one(users, {
    fields: [maintenanceTickets.assignedToUserId],
    references: [users.id],
  }),
}));

export const outletFuelAvailabilityRelations = relations(
  outletFuelAvailability,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [outletFuelAvailability.organizationId],
      references: [organizations.id],
    }),
    outlet: one(outlets, {
      fields: [outletFuelAvailability.outletId],
      references: [outlets.id],
    }),
    updatedBy: one(users, {
      fields: [outletFuelAvailability.updatedByUserId],
      references: [users.id],
    }),
  }),
);

export const availabilityLogsRelations = relations(availabilityLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [availabilityLogs.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [availabilityLogs.outletId], references: [outlets.id] }),
  updatedBy: one(users, {
    fields: [availabilityLogs.updatedByUserId],
    references: [users.id],
  }),
}));

export const saarthiSyncLogsRelations = relations(saarthiSyncLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [saarthiSyncLogs.organizationId],
    references: [organizations.id],
  }),
  outlet: one(outlets, { fields: [saarthiSyncLogs.outletId], references: [outlets.id] }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [subscriptions.organizationId],
    references: [organizations.id],
  }),
  invoices: many(invoices),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [invoices.organizationId],
    references: [organizations.id],
  }),
  subscription: one(subscriptions, {
    fields: [invoices.subscriptionId],
    references: [subscriptions.id],
  }),
  paymentEvents: many(paymentEvents),
}));

export const paymentEventsRelations = relations(paymentEvents, ({ one }) => ({
  organization: one(organizations, {
    fields: [paymentEvents.organizationId],
    references: [organizations.id],
  }),
  invoice: one(invoices, {
    fields: [paymentEvents.invoiceId],
    references: [invoices.id],
  }),
}));
