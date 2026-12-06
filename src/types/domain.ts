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

/** One fuel's state. Minutes since the report = age + (clock - atClock); age null = never reported. */
export interface FuelEntry {
  status: AvailabilityStatus | null;
  age: number | null;
  atClock: number;
}
export type OutletAvailability = Partial<Record<FuelId, FuelEntry>>;
export interface AvailabilityLogItem {
  id: string;
  outletId: OutletId;
  fuel: FuelId | "all";
  text: string;
  by: string;
  clock: number;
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
export const DOC_STAGES = ["Uploaded", "OCR read", "Registry match", "Reviewer", "Verified"] as const;
export interface OutletDocument {
  id: string;
  outletId: OutletId;
  name: string;
  meta: string;
  status: DocStatus;
  stage: number; // index into DOC_STAGES, used while processing
  /** OMC, PESO and Legal Metrology records are never approved on OCR alone. */
  needsReviewer: boolean;
  expiresInDays: number | null;
  note?: string;
}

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
export interface TeamMember {
  id: string;
  name: string;
  role: Role;
  outletId: OutletId;
  mobile: string; // 10 digits, +91 implied
  state: "on-shift" | "off-shift" | "invited";
  since: string; // e.g. "in 6:02 am"
}

export type TicketStatus = "Open" | "In progress" | "Scheduled" | "Closed";
export interface Ticket {
  id: string;
  outletId: OutletId;
  title: string;
  note: string;
  status: TicketStatus;
}

export type LeaveStatus = "Pending" | "Approved" | "Declined";
export interface LeaveRequest {
  id: string;
  memberId: string;
  dates: string;
  reason: string;
  status: LeaveStatus;
}
export interface ShiftRow {
  id: string;
  memberId: string;
  day: string;
  time: string;
}

export interface Invoice {
  id: string;
  number: string;
  period: string;
  issued: string;
  basePaise: number; // before GST
  status: "Paid" | "Due";
}

export interface Notice {
  id: string;
  title: string;
  note: string;
  read: boolean;
}

export interface ChecklistItem {
  id: string;
  label: string;
  hint: string;
  done: boolean;
}
export interface AttendanceDay {
  day: string;
  in: string;
  out: string;
  hours: string;
}
export interface Toast {
  id: number;
  title: string;
  note?: string;
  tone?: "ok" | "bad";
}
