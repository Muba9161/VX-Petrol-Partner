import { useQuery } from "@tanstack/react-query";
import { overviewApi } from "../api";

export function useBillingSummary(allowed: boolean) {
  return useQuery({ queryKey: ["billing-summary"], queryFn: overviewApi.billingSummary, enabled: allowed });
}
