import { activeRoles } from "./permissions";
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
