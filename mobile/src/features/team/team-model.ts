import type { ChipTone } from "@/components/ui/Chip";
import { activeRoles, can } from "@/features/auth/permissions";
import { MEMBERSHIP_ROLES, type MembershipRole } from "@/features/auth/roles";
import type { Session } from "@/features/auth/types";
import { MOBILE_RE } from "@/lib/format";
import type { InviteInput, MemberStatus, PendingInvite, TeamMember } from "./schemas";

export const STATUS_CHIP: Record<MemberStatus, { label: string; tone: ChipTone }> = {
  active: { label: "Active", tone: "success" },
  invited: { label: "Invited", tone: "attention" },
  deactivated: { label: "Deactivated", tone: "error" },
};

/**
 * Roles that work across every outlet, so an invite for them may leave the outlet empty. Same list
 * as the server's `ORG_WIDE_ROLES` (`src/server/auth/guards.ts`).
 */
export const ORG_WIDE_ROLES: readonly MembershipRole[] = ["Owner", "General manager", "HR", "Accountant"];

/** The outlet filter's value for people with no outlet of their own. */
export const ORG_WIDE = "org";
export const ALL = "all";

export interface TeamFilters {
  query: string;
  /** ALL, ORG_WIDE or an outlet id. */
  outlet: string;
  role: typeof ALL | MembershipRole;
}

export const NO_FILTERS: TeamFilters = { query: "", outlet: ALL, role: ALL };

export function isFiltered(filters: TeamFilters): boolean {
  return filters.query.trim() !== "" || filters.outlet !== ALL || filters.role !== ALL;
}

/** The web Team page's search (name or mobile) with its outlet and role filters. */
export function filterMembers(members: readonly TeamMember[], filters: TeamFilters): TeamMember[] {
  const query = filters.query.trim().toLowerCase();
  return members.filter(
    (m) =>
      (filters.role === ALL || m.role === filters.role) &&
      (filters.outlet === ALL || (m.outletId ?? ORG_WIDE) === filters.outlet) &&
      `${m.name} ${m.mobile}`.toLowerCase().includes(query),
  );
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "3 team members · 1 pending invite." */
export function teamSummary(members: number, invites: number): string {
  return `${plural(members, "team member")} · ${plural(invites, "pending invite")}.`;
}

export interface MemberAccess {
  /** Roles the person may give this member; empty when they cannot change the role. */
  roles: readonly MembershipRole[];
  /** Whether they may deactivate or restore this member. */
  toggle: boolean;
}

const NO_ACCESS: MemberAccess = { roles: [], toggle: false };

/** Only the owner may change an Owner or General manager, or give someone those roles. */
const OWNER_ONLY_ROLES: readonly MembershipRole[] = ["Owner", "General manager"];

/**
 * What the person may change for a member, following `updateTeamMembership` on the server. This
 * only hides controls; the server still checks every change (for example, the last owner).
 */
export function memberAccess(
  session: Session | null,
  member: TeamMember,
  invitableRoles: readonly MembershipRole[],
): MemberAccess {
  if (!session || !can(session, "team:manage")) return NO_ACCESS;
  if (activeRoles(session).includes("Owner")) return { roles: MEMBERSHIP_ROLES, toggle: true };
  if (member.userId === session.user.id || OWNER_ONLY_ROLES.includes(member.role)) return NO_ACCESS;
  return { roles: invitableRoles.filter((r) => !OWNER_ONLY_ROLES.includes(r)), toggle: true };
}

/** Pending invites that match the search, so one search covers the whole page. */
export function filterInvites(invites: readonly PendingInvite[], query: string): PendingInvite[] {
  const q = query.trim().toLowerCase();
  return invites.filter((i) => `${i.name} ${i.mobile}`.toLowerCase().includes(q));
}

export interface InviteValues {
  name: string;
  mobile: string;
  role: MembershipRole;
  /** An outlet id, or ORG_WIDE for every outlet. */
  outlet: string;
}

export type InviteErrors = Partial<Record<"name" | "mobile" | "outletId" | "form", string>>;

/** The web invite form's checks, with its messages. */
export function checkInvite(values: InviteValues): { errors: InviteErrors } | { input: InviteInput } {
  const name = values.name.trim();
  const mobile = values.mobile.trim();
  const orgWide = values.outlet === ORG_WIDE;
  const errors: InviteErrors = {};
  if (name.length < 2) errors.name = "Enter the person's name.";
  if (!MOBILE_RE.test(mobile)) errors.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
  if (orgWide && !ORG_WIDE_ROLES.includes(values.role)) errors.outletId = "Select an outlet for this role.";
  if (Object.keys(errors).length > 0) return { errors };
  return { input: { name, mobile, role: values.role, outletId: orgWide ? null : values.outlet } };
}

/** The role an invite starts with: fuel attendant when allowed, as on the web. */
export function defaultInviteRole(invitableRoles: readonly MembershipRole[]): MembershipRole {
  return invitableRoles.includes("Fuel attendant") ? "Fuel attendant" : (invitableRoles[0] ?? "Fuel attendant");
}
