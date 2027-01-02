export type OutletId = string;
export type FuelId = "petrol" | "diesel" | "cng" | "ev" | "premium_petrol" | "premium_diesel";
export type AvailabilityStatus = "available" | "limited" | "unavailable";
export type EntityType = "proprietorship" | "partnership" | "llp" | "pvt_ltd" | "public_ltd";
export type SystemRole = "USER" | "VORLDX_ADMIN" | "COMPLIANCE_REVIEWER";
export type VerificationStatus = "unverified" | "in_review" | "verified" | "action_required";

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  systemRole: SystemRole;
  emailVerifiedAt: string | null;
  mobileVerifiedAt: string | null;
  status: "active" | "suspended";
}

export interface AuthOrganization {
  id: string;
  ownerUserId: string;
  name: string;
  status: "active" | "suspended";
  foundingOfferClaimed: boolean;
}

export interface AuthMembership {
  id: string;
  organizationId: string;
  userId: string;
  outletId: string | null;
  role: Role;
  status: "invited" | "active" | "deactivated";
}

export interface BusinessEntity {
  id: string;
  organizationId: string;
  legalName: string;
  entityType: EntityType;
  panMasked: string;
  gstin: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Outlet {
  id: OutletId;
  organizationId?: string;
  businessEntityId?: string;
  label: string; // short name used in pills
  name: string; // full display name
  omcBrand?: string;
  address: string;
  city: string;
  state?: string;
  pincode?: string;
  latitude?: number | null;
  longitude?: number | null;
  hours: string;
  open: boolean;
  fuels: FuelId[];
  facilities?: string[];
  saarthiVisibilityEnabled?: boolean;
  verificationStatus?: VerificationStatus;
  summaryLive: string;
}

export type DocStatus =
  | "verified"
  | "manual"
  | "manual_review"
  | "uploaded"
  | "processing"
  | "registry_matched"
  | "partially_verified"
  | "resubmit"
  | "rejected"
  | "expired"
  | "missing";
export type Role =
  | "Owner"
  | "General manager"
  | "Outlet manager"
  | "Supervisor"
  | "Fuel attendant"
  | "HR"
  | "Accountant";
export const ROLES: Role[] = [
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "Fuel attendant",
  "HR",
  "Accountant",
];
export interface Toast {
  id: number;
  title: string;
  note?: string;
  tone?: "ok" | "bad";
}
