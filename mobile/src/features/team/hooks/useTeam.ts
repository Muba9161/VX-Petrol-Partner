import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { teamApi } from "../api";
import type { InviteInput, MembershipChange, Team } from "../schemas";

export const TEAM_QUERY_KEY = ["team"] as const;

/** Everyone on the team the person can see, pending invites and the roles they may invite. */
export function useTeam(allowed: boolean) {
  return useQuery({ queryKey: TEAM_QUERY_KEY, queryFn: teamApi.list, enabled: allowed });
}

/** Creates an invite. Afterwards the team reloads so it appears under pending invites. */
export function useInviteStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InviteInput) => teamApi.invite(input),
    // Not awaited: the invite link should show without waiting for the list to reload.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: TEAM_QUERY_KEY });
    },
  });
}

/** Changes a member's role or access. The list changes at once and changes back if the save fails. */
export function useUpdateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, change }: { membershipId: string; change: MembershipChange }) =>
      teamApi.update(membershipId, change),
    onMutate: async ({ membershipId, change }) => {
      await queryClient.cancelQueries({ queryKey: TEAM_QUERY_KEY });
      const previous = queryClient.getQueryData<Team>(TEAM_QUERY_KEY);
      if (previous) {
        queryClient.setQueryData<Team>(TEAM_QUERY_KEY, {
          ...previous,
          members: previous.members.map((m) => (m.id === membershipId ? { ...m, ...change } : m)),
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(TEAM_QUERY_KEY, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: TEAM_QUERY_KEY });
    },
  });
}
