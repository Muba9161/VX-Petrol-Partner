import type { PendingInvite, Team, TeamMember } from "@/features/team/schemas";

/** A team member as `GET /api/v1/team` returns one, with the given fields changed. */
export function makeMember(fields: Partial<TeamMember> & Pick<TeamMember, "id">): TeamMember {
  return {
    userId: `user-${fields.id}`,
    name: "Vikram J.",
    mobile: "+919822044556",
    role: "Fuel attendant",
    status: "active",
    outletId: "outlet-1",
    outletLabel: "City Outlet",
    ...fields,
  };
}

export function makeInvite(fields: Partial<PendingInvite> & Pick<PendingInvite, "id">): PendingInvite {
  return {
    name: "Rohit V.",
    mobile: "+919833055667",
    role: "Fuel attendant",
    outletId: "outlet-1",
    outletLabel: "City Outlet",
    expiresAt: "2026-12-23T10:00:00.000Z",
    ...fields,
  };
}

export function makeTeam(fields: Partial<Team> = {}): Team {
  return { members: [], pendingInvites: [], invitableRoles: [], ...fields };
}
