import { activeRoles, ROLE_PERMISSIONS, type MobilePermission } from "./permissions";
import type { MembershipRole } from "./roles";
import type { Session } from "./types";

/**
 * Roles that see the Overview, the same list as the web portal's navigation
 * (`src/features/portal/nav.ts`); a test fails if the two drift apart.
 */
export const OVERVIEW_ROLES: readonly MembershipRole[] = [
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "HR",
  "Accountant",
];

export function canSeeOverview(session: Session | null): boolean {
  return activeRoles(session).some((role) => OVERVIEW_ROLES.includes(role));
}

/** The web portal shows Outlets to the same roles as the Overview (`src/features/portal/nav.ts`). */
export const OUTLETS_ROLES: readonly MembershipRole[] = OVERVIEW_ROLES;

export function canSeeOutlets(session: Session | null): boolean {
  return activeRoles(session).some((role) => OUTLETS_ROLES.includes(role));
}

/** The web portal shows Team to these roles (`src/features/portal/nav.ts`). */
export const TEAM_ROLES: readonly MembershipRole[] = ["Owner", "General manager", "Outlet manager", "HR"];

export function canSeeTeam(session: Session | null): boolean {
  return activeRoles(session).some((role) => TEAM_ROLES.includes(role));
}

/** The web portal shows Operations to these roles (`src/features/portal/nav.ts`). */
export const OPERATIONS_ROLES: readonly MembershipRole[] = [
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "HR",
];

export function canSeeOperations(session: Session | null): boolean {
  return activeRoles(session).some((role) => OPERATIONS_ROLES.includes(role));
}

/** The web portal shows the Saarthi listing to these roles (`src/features/portal/nav.ts`). */
export const SAARTHI_ROLES: readonly MembershipRole[] = ["Owner", "General manager", "Outlet manager"];

export function canSeeSaarthi(session: Session | null): boolean {
  return activeRoles(session).some((role) => SAARTHI_ROLES.includes(role));
}

/**
 * Roles that use the web owner portal, whose navigation has no personal clock-in or shift checklist
 * (those live only in the separate attendant app). As Sir decided, the app gives these roles neither
 * screen; the server still allows both. Staff attendance is in Operations instead.
 */
const NON_SHIFT_ROLES: readonly MembershipRole[] = OVERVIEW_ROLES;

/** True when one of the person's shift roles grants the permission. */
function shiftRoleCan(session: Session | null, permission: MobilePermission): boolean {
  return activeRoles(session).some(
    (role) => !NON_SHIFT_ROLES.includes(role) && ROLE_PERMISSIONS[role].has(permission),
  );
}

/** Personal Attendance: clock in and out, and request leave. */
export function canClockIn(session: Session | null): boolean {
  return shiftRoleCan(session, "attendance:self");
}

/** The daily shift checklist. */
export function canUseChecklist(session: Session | null): boolean {
  return shiftRoleCan(session, "checklists:read");
}
