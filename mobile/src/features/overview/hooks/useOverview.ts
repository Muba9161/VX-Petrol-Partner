import { useQuery } from "@tanstack/react-query";
import { overviewApi } from "../api";

export function useTickets(outletId: string | undefined, allowed: boolean) {
  return useQuery({
    queryKey: ["tickets", outletId] as const,
    queryFn: () => overviewApi.tickets(outletId!),
    enabled: allowed && outletId !== undefined,
  });
}

export function useBillingSummary(allowed: boolean) {
  return useQuery({ queryKey: ["billing-summary"], queryFn: overviewApi.billingSummary, enabled: allowed });
}
