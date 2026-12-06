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
}
