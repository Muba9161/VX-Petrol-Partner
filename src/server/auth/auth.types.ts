import type { AccountStatus, MembershipRole, MembershipStatus, SystemRole } from "@/db/schema/enums";

export interface SafeUser {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  systemRole: SystemRole;
  emailVerifiedAt: string | null;
  mobileVerifiedAt: string | null;
  status: AccountStatus;
}

export interface SafeOrganization {
  id: string;
  ownerUserId: string;
  name: string;
  status: AccountStatus;
  foundingOfferClaimed: boolean;
}

export interface SafeMembership {
  id: string;
  organizationId: string;
  userId: string;
  outletId: string | null;
  role: MembershipRole;
  status: MembershipStatus;
}

export interface AuthContext {
  user: SafeUser;
  sessionJti: string;
  organization: SafeOrganization | null;
  memberships: SafeMembership[];
}

export interface AuthSessionResult {
  token: string;
  context: AuthContext;
}

export interface InvitePreview {
  organizationName: string;
  outletName: string | null;
  role: MembershipRole;
  maskedMobile: string;
  inviteeName: string;
  /** The invited mobile already has an account, so accepting needs that account's password. */
  hasExistingAccount: boolean;
}

/** Who accepts an invite: an account whose password was just verified, or a new account. */
export type InviteAcceptAccount =
  | { kind: "existing"; userId: string }
  | { kind: "new"; passwordHash: string };
