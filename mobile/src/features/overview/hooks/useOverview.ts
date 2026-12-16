import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { overviewApi } from "../api";
import type { SaarthiStatus } from "../schemas";

const saarthiKey = (outletId: string | undefined) => ["saarthi-status", outletId] as const;

/** Runs a query only when the role may load it and there is an outlet to load it for. */
function outletQuery<T>(
  key: string,
  outletId: string | undefined,
  allowed: boolean,
  load: (outletId: string) => Promise<T>,
) {
  return {
    queryKey: [key, outletId] as const,
    queryFn: () => load(outletId!),
    enabled: allowed && outletId !== undefined,
  };
}

export function useSaarthiStatus(outletId: string | undefined) {
  return useQuery(outletQuery("saarthi-status", outletId, true, overviewApi.saarthiStatus));
}

export function useDocuments(outletId: string | undefined, allowed: boolean) {
  return useQuery(outletQuery("documents", outletId, allowed, overviewApi.documents));
}

export function useTickets(outletId: string | undefined, allowed: boolean) {
  return useQuery(outletQuery("tickets", outletId, allowed, overviewApi.tickets));
}

export function useTeam(allowed: boolean) {
  return useQuery({ queryKey: ["team"], queryFn: overviewApi.team, enabled: allowed });
}

export function useBillingSummary(allowed: boolean) {
  return useQuery({ queryKey: ["billing-summary"], queryFn: overviewApi.billingSummary, enabled: allowed });
}

/**
 * Turns the Saarthi listing on or off. The switch moves at once and moves back if the save
 * fails; afterwards the status is reloaded, because visibility changes whether the outlet is live.
 */
export function useSetSaarthiVisibility(outletId: string) {
  const queryClient = useQueryClient();
  const key = saarthiKey(outletId);
  return useMutation({
    mutationFn: (visible: boolean) => overviewApi.setSaarthiVisibility(outletId, visible),
    onMutate: async (visible: boolean) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SaarthiStatus>(key);
      if (previous) queryClient.setQueryData<SaarthiStatus>(key, { ...previous, visible });
      return { previous };
    },
    onError: (_error, _visible, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    // Not awaited: the caller's toast should not wait for the status to reload.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
