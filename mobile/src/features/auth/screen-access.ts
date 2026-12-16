import { activeRoles, ROLE_PERMISSIONS } from "./permissions";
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

/**
 * Roles that run the business rather than work shifts. Like the web portal, they get no personal
 * clock-in; they see the team's attendance instead. The server still allows them to clock in.
 */
const NO_PERSONAL_CLOCK_IN: readonly MembershipRole[] = ["Owner", "General manager"];

/** True when one of the person's roles works shifts and can clock in (personal Attendance). */
export function canClockIn(session: Session | null): boolean {
  return activeRoles(session).some(
    (role) => !NO_PERSONAL_CLOCK_IN.includes(role) && ROLE_PERMISSIONS[role].has("attendance:self"),
  );
}
