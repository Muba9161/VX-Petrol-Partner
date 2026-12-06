import type { Role } from "@/types/domain";
import { apiFetch } from "./client";

export interface TeamMemberDto {
  id: string;
  userId: string;
  name: string;
  mobile: string;
  email: string | null;
  role: Role;
  status: "invited" | "active" | "deactivated";
  outletId: string | null;
  outletLabel: string;
  createdAt: string;
}

export interface PendingInviteDto {
  id: string;
  name: string;
  mobile: string;
  role: Role;
  outletId: string | null;
  outletLabel: string;
  expiresAt: string;
  createdAt: string;
}

export interface TeamResponseDto {
  members: TeamMemberDto[];
  pendingInvites: PendingInviteDto[];
  invitableRoles: Role[];
}

export function listTeamApi() {
  return apiFetch<TeamResponseDto>("/api/v1/team");
}

export function inviteStaffApi(input: {
  name: string;
  mobile: string;
  role: Role;
  outletId?: string | null;
}) {
  return apiFetch<{
    invite: {
      id: string;
      name: string;
      mobile: string;
      role: Role;
      outletId: string | null;
      expiresAt: string;
    };
    inviteUrl: string;
  }>("/api/v1/team/invite", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTeamMembershipApi(
  membershipId: string,
  input: { role?: Role; status?: "active" | "deactivated" },
) {
  return apiFetch<{
    id: string;
    userId: string;
    role: Role;
    status: "invited" | "active" | "deactivated";
    outletId: string | null;
  }>(`/api/v1/team/${encodeURIComponent(membershipId)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
