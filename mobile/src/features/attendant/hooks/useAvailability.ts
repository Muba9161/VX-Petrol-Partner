import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendantApi, type AvailabilityChange } from "../api";
import type { ClientAvailabilitySource, OutletAvailability } from "../schemas";

const availabilityKey = (outletId: string | undefined) => ["availability", outletId] as const;

export function useAvailability(outletId: string | undefined) {
  return useQuery({
    queryKey: availabilityKey(outletId),
    queryFn: () => attendantApi.availability(outletId!),
    enabled: outletId !== undefined,
  });
}

export function useSetAvailability(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AvailabilityChange) => attendantApi.setAvailability(outletId, input),
    onSuccess: (data: OutletAvailability) => queryClient.setQueryData(availabilityKey(outletId), data),
  });
}

export function useConfirmAllAvailability(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (source: ClientAvailabilitySource) => attendantApi.confirmAllAvailability(outletId, source),
    onSuccess: (data: OutletAvailability) => queryClient.setQueryData(availabilityKey(outletId), data),
  });
}
