import { pgEnum } from "drizzle-orm/pg-core";

export const systemRoleEnum = pgEnum("system_role", [
  "USER",
  "VORLDX_ADMIN",
  "COMPLIANCE_REVIEWER",
]);

export const accountStatusEnum = pgEnum("account_status", [
  "active",
  "suspended",
]);

export const entityTypeEnum = pgEnum("entity_type", [
  "proprietorship",
  "partnership",
  "llp",
  "pvt_ltd",
  "public_ltd",
]);

export const membershipRoleEnum = pgEnum("membership_role", [
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "Fuel attendant",
  "HR",
  "Accountant",
]);

export const membershipStatusEnum = pgEnum("membership_status", [
  "invited",
  "active",
  "deactivated",
]);

export const verificationStatusEnum = pgEnum("verification_status", [
  "unverified",
  "in_review",
  "verified",
  "action_required",
]);

export const requirementLevelEnum = pgEnum("requirement_level", [
  "mandatory",
  "conditional",
  "optional",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "missing",
  "uploaded",
  "processing",
  "registry_matched",
  "partially_verified",
  "manual_review",
  "verified",
  "rejected",
  "expired",
]);

export const reviewDecisionEnum = pgEnum("review_decision", [
  "approved",
  "rejected",
  "resubmission_requested",
  "escalated",
]);

export const shiftStatusEnum = pgEnum("shift_status", [
  "scheduled",
  "active",
  "completed",
  "missed",
]);

export const leaveTypeEnum = pgEnum("leave_type", [
  "casual",
  "sick",
  "emergency",
  "unpaid",
]);

export const leaveStatusEnum = pgEnum("leave_status", [
  "pending",
  "approved",
  "declined",
]);

export const equipmentCategoryEnum = pgEnum("equipment_category", [
  "dispenser",
  "nozzle",
  "tank",
  "compressor",
  "generator",
  "pos_terminal",
  "safety",
]);

export const equipmentStatusEnum = pgEnum("equipment_status", [
  "operational",
  "needs_attention",
  "out_of_service",
]);

export const ticketPriorityEnum = pgEnum("ticket_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const ticketStatusEnum = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "resolved",
]);

export const fuelCodeEnum = pgEnum("fuel_code", [
  "petrol",
  "diesel",
  "cng",
  "ev",
  "premium_petrol",
  "premium_diesel",
]);

export const availabilityStateEnum = pgEnum("availability_state", [
  "available",
  "limited",
  "unavailable",
  "unknown",
]);

export const availabilitySourceEnum = pgEnum("availability_source", [
  "owner_portal",
  "attendant_app",
  "system_expiry",
]);

export const saarthiSyncTypeEnum = pgEnum("saarthi_sync_type", [
  "eligibility_change",
  "availability_update",
  "profile_update",
  "outbound_push",
]);

export const saarthiSyncStatusEnum = pgEnum("saarthi_sync_status", [
  "delivered",
  "queued",
  "failed",
  "skipped",
]);

export const billingPlanCodeEnum = pgEnum("billing_plan_code", [
  "founding_100",
  "standard",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "trialing",
  "past_due",
  "canceled",
  "incomplete",
  "expired",
]);

export const billingGatewayEnum = pgEnum("billing_gateway", [
  "cashfree",
  "mock",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "issued",
  "paid",
  "void",
]);

export const foundingClaimStatusEnum = pgEnum("founding_claim_status", [
  "held",
  "paid",
]);

export type SystemRole = (typeof systemRoleEnum.enumValues)[number];
export type AccountStatus = (typeof accountStatusEnum.enumValues)[number];
export type EntityType = (typeof entityTypeEnum.enumValues)[number];
export type MembershipRole = (typeof membershipRoleEnum.enumValues)[number];
export type MembershipStatus = (typeof membershipStatusEnum.enumValues)[number];
export type VerificationStatus = (typeof verificationStatusEnum.enumValues)[number];
export type RequirementLevel = (typeof requirementLevelEnum.enumValues)[number];
export type DocumentStatus = (typeof documentStatusEnum.enumValues)[number];
export type ReviewDecision = (typeof reviewDecisionEnum.enumValues)[number];
export type ShiftStatus = (typeof shiftStatusEnum.enumValues)[number];
export type LeaveType = (typeof leaveTypeEnum.enumValues)[number];
export type LeaveStatus = (typeof leaveStatusEnum.enumValues)[number];
export type EquipmentCategory = (typeof equipmentCategoryEnum.enumValues)[number];
export type EquipmentStatus = (typeof equipmentStatusEnum.enumValues)[number];
export type TicketPriority = (typeof ticketPriorityEnum.enumValues)[number];
export type TicketStatus = (typeof ticketStatusEnum.enumValues)[number];
export type FuelCode = (typeof fuelCodeEnum.enumValues)[number];
export type AvailabilityState = (typeof availabilityStateEnum.enumValues)[number];
export type AvailabilitySource = (typeof availabilitySourceEnum.enumValues)[number];
export type SaarthiSyncType = (typeof saarthiSyncTypeEnum.enumValues)[number];
export type SaarthiSyncStatus = (typeof saarthiSyncStatusEnum.enumValues)[number];
export type BillingPlanCode = (typeof billingPlanCodeEnum.enumValues)[number];
export type SubscriptionStatus = (typeof subscriptionStatusEnum.enumValues)[number];
export type BillingGateway = (typeof billingGatewayEnum.enumValues)[number];
export type InvoiceStatus = (typeof invoiceStatusEnum.enumValues)[number];
export type FoundingClaimStatus = (typeof foundingClaimStatusEnum.enumValues)[number];
