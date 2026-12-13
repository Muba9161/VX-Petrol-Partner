import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FuelCode } from "@/features/outlets/fuels";
import { attendantApi } from "../api";
import type { OutletAvailability } from "../schemas";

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
    mutationFn: (input: { fuel: FuelCode; state: "available" | "limited" | "unavailable" }) =>
      attendantApi.setAvailability(outletId, input.fuel, input.state),
    onSuccess: (data: OutletAvailability) => queryClient.setQueryData(availabilityKey(outletId), data),
  });
}

export function useConfirmAllAvailability(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => attendantApi.confirmAllAvailability(outletId),
    onSuccess: (data: OutletAvailability) => queryClient.setQueryData(availabilityKey(outletId), data),
  });
}
