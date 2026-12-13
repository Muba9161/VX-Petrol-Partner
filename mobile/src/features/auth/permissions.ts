import type { MembershipRole } from "./roles";
import type { Session } from "./types";
import { useAuth } from "./AuthProvider";

/**
 * The permissions the phone app checks to decide which screens to show. This is a copy of the
 * relevant part of `src/server/auth/permissions.ts`; a test fails if the two drift apart. The
 * server still enforces every rule, so this only hides screens a role cannot use.
 */
export type MobilePermission =
  | "outlets:read"
  | "availability:update"
  | "checklists:read"
  | "checklists:submit"
  | "attendance:self"
  | "leave:request_self";

const FLOOR_STAFF: readonly MobilePermission[] = [
  "outlets:read",
  "availability:update",
  "checklists:read",
  "checklists:submit",
  "attendance:self",
  "leave:request_self",
];

export const ROLE_PERMISSIONS: Record<MembershipRole, ReadonlySet<MobilePermission>> = {
  Owner: new Set(FLOOR_STAFF),
  "General manager": new Set(FLOOR_STAFF),
  "Outlet manager": new Set(FLOOR_STAFF),
  Supervisor: new Set(FLOOR_STAFF),
  "Fuel attendant": new Set(FLOOR_STAFF),
  HR: new Set<MobilePermission>(["outlets:read", "attendance:self", "leave:request_self"]),
  Accountant: new Set<MobilePermission>(["outlets:read"]),
};

/** True when an active role in the person's active business grants the permission. */
export function can(session: Session | null, permission: MobilePermission): boolean {
  if (!session?.organization || session.organization.status !== "active") return false;
  const organizationId = session.organization.id;
  return session.memberships.some(
    (m) =>
      m.status === "active" &&
      m.organizationId === organizationId &&
      ROLE_PERMISSIONS[m.role].has(permission),
  );
}

export function useCan(permission: MobilePermission): boolean {
  return can(useAuth().session, permission);
}
