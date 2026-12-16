import { api } from "@/lib/api/instance";
import {
  inviteResultSchema,
  membershipSchema,
  teamSchema,
  type InviteInput,
  type MembershipChange,
} from "./schemas";

/** The team calls behind the Team screen. The server checks every role and outlet. */
export const teamApi = {
  list: () => api.request("/api/v1/team", { schema: teamSchema }),

  invite: (input: InviteInput) =>
    api.request("/api/v1/team/invite", { body: input, schema: inviteResultSchema }),

  update: (membershipId: string, change: MembershipChange) =>
    api.request(`/api/v1/team/${encodeURIComponent(membershipId)}`, {
      method: "PATCH",
      body: change,
      schema: membershipSchema,
    }),
};
