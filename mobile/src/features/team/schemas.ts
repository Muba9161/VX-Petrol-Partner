import { z } from "zod";
import { MEMBERSHIP_ROLES, type MembershipRole } from "@/features/auth/roles";

/** Only the fields the app reads; extra fields from the server are ignored. */

const role = z.enum(MEMBERSHIP_ROLES);

export const MEMBER_STATUSES = ["invited", "active", "deactivated"] as const;

export const teamMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  mobile: z.string(),
  role,
  status: z.enum(MEMBER_STATUSES),
  /** Null for business-wide roles, which work across every outlet. */
  outletId: z.string().nullable(),
  outletLabel: z.string(),
});

export const pendingInviteSchema = z.object({
  id: z.string(),
  name: z.string(),
  mobile: z.string(),
  role,
  outletId: z.string().nullable(),
  outletLabel: z.string(),
  expiresAt: z.string(),
});

export const teamSchema = z.object({
  members: z.array(teamMemberSchema),
  pendingInvites: z.array(pendingInviteSchema),
  /** The roles this person may invite; empty when they cannot invite anyone. */
  invitableRoles: z.array(role),
});

export const inviteResultSchema = z.object({
  invite: z.object({ id: z.string(), name: z.string() }),
  inviteUrl: z.string(),
});

export const membershipSchema = z.object({
  id: z.string(),
  role,
  status: z.enum(MEMBER_STATUSES),
});

export type Team = z.infer<typeof teamSchema>;
export type TeamMember = z.infer<typeof teamMemberSchema>;
export type PendingInvite = z.infer<typeof pendingInviteSchema>;
export type MemberStatus = TeamMember["status"];
export type InviteResult = z.infer<typeof inviteResultSchema>;

export interface InviteInput {
  name: string;
  /** 10 digits; the server adds +91. */
  mobile: string;
  role: MembershipRole;
  /** Null gives a business-wide role access to every outlet. */
  outletId: string | null;
}

export type MembershipChange = { role: MembershipRole } | { status: "active" | "deactivated" };
