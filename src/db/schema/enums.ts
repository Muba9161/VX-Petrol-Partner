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

export type SystemRole = (typeof systemRoleEnum.enumValues)[number];
export type AccountStatus = (typeof accountStatusEnum.enumValues)[number];
export type EntityType = (typeof entityTypeEnum.enumValues)[number];
export type MembershipRole = (typeof membershipRoleEnum.enumValues)[number];
export type MembershipStatus = (typeof membershipStatusEnum.enumValues)[number];
export type VerificationStatus = (typeof verificationStatusEnum.enumValues)[number];
export type RequirementLevel = (typeof requirementLevelEnum.enumValues)[number];
export type DocumentStatus = (typeof documentStatusEnum.enumValues)[number];
export type ReviewDecision = (typeof reviewDecisionEnum.enumValues)[number];
