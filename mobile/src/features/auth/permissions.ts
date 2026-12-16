import type { MembershipRole } from "./roles";
import type { Session } from "./types";
import { useAuth } from "./AuthProvider";

/**
 * The permissions the phone app checks to decide which screens and cards to show. This is a copy
 * of the relevant part of `src/server/auth/permissions.ts`; a test fails if the two drift apart.
 * The server still enforces every rule, so this only hides what a role cannot use.
 */
export type MobilePermission =
  | "outlets:read"
  | "outlets:write"
  | "availability:update"
  | "checklists:read"
  | "checklists:submit"
  | "attendance:self"
  | "attendance:read_all"
  | "leave:request_self"
  | "entities:read"
  | "entities:write"
  | "documents:read"
  | "documents:upload"
  | "team:read"
  | "team:invite"
  | "team:manage"
  | "tickets:read"
  | "tickets:create"
  | "tickets:update"
  | "equipment:read"
  | "equipment:write"
  | "shifts:read"
  | "shifts:write"
  | "leave:review"
  | "billing:read";

const FLOOR_STAFF: readonly MobilePermission[] = [
  "outlets:read",
  "availability:update",
  "checklists:read",
  "checklists:submit",
  "attendance:self",
  "leave:request_self",
  "tickets:read",
  "tickets:create",
  "equipment:read",
  "shifts:read",
];

/** See, invite and manage staff, and decide their leave: managers and HR. */
const TEAM_ADMIN: readonly MobilePermission[] = ["team:read", "team:invite", "team:manage", "leave:review"];

/** Change ticket and equipment status, and add equipment: supervisors and up. */
const UPKEEP: readonly MobilePermission[] = ["tickets:update", "equipment:write"];

/** Schedule shifts and see everyone's clock-ins: supervisors, managers and HR. */
const ROSTER: readonly MobilePermission[] = ["shifts:write", "attendance:read_all"];

const MANAGERS: readonly MobilePermission[] = [
  ...FLOOR_STAFF,
  ...UPKEEP,
  ...ROSTER,
  "outlets:write",
  "documents:read",
  "documents:upload",
  ...TEAM_ADMIN,
];

export const ROLE_PERMISSIONS: Record<MembershipRole, ReadonlySet<MobilePermission>> = {
  Owner: new Set<MobilePermission>([...MANAGERS, "billing:read", "entities:read", "entities:write"]),
  "General manager": new Set<MobilePermission>([...MANAGERS, "billing:read", "entities:read", "entities:write"]),
  "Outlet manager": new Set(MANAGERS),
  Supervisor: new Set<MobilePermission>([...FLOOR_STAFF, ...UPKEEP, ...ROSTER]),
  "Fuel attendant": new Set(FLOOR_STAFF),
  HR: new Set<MobilePermission>([
    "outlets:read",
    "attendance:self",
    "leave:request_self",
    "shifts:read",
    ...ROSTER,
    ...TEAM_ADMIN,
  ]),
  Accountant: new Set<MobilePermission>(["outlets:read", "entities:read", "billing:read"]),
};

/** Active roles in the person's active business. Empty when signed out or the business is suspended. */
export function activeRoles(session: Session | null): MembershipRole[] {
  if (!session?.organization || session.organization.status !== "active") return [];
  const organizationId = session.organization.id;
  return session.memberships
    .filter((m) => m.status === "active" && m.organizationId === organizationId)
    .map((m) => m.role);
}

/** True when an active role in the person's active business grants the permission. */
export function can(session: Session | null, permission: MobilePermission): boolean {
  return activeRoles(session).some((role) => ROLE_PERMISSIONS[role].has(permission));
}

export function useCan(permission: MobilePermission): boolean {
  return can(useAuth().session, permission);
}
