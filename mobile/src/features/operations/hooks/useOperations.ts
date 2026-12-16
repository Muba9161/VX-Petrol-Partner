import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { operationsApi } from "../api";
import type { EquipmentInput, EquipmentStatus, TicketInput, TicketStatus } from "../schemas";

export const ticketsKey = (outletId: string) => ["tickets", outletId] as const;
export const equipmentKey = (outletId: string) => ["equipment", outletId] as const;

export function useTickets(outletId: string, allowed: boolean) {
  return useQuery({
    queryKey: ticketsKey(outletId),
    queryFn: () => operationsApi.tickets(outletId),
    enabled: allowed,
  });
}

export function useEquipment(outletId: string, allowed: boolean) {
  return useQuery({
    queryKey: equipmentKey(outletId),
    queryFn: () => operationsApi.equipment(outletId),
    enabled: allowed,
  });
}

/** Opens a ticket. Afterwards the list reloads so it shows with the reporter's name. */
export function useCreateTicket(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TicketInput) => operationsApi.createTicket(outletId, input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ticketsKey(outletId) });
    },
  });
}

/** Adds equipment to the outlet's register. */
export function useAddEquipment(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EquipmentInput) => operationsApi.addEquipment(outletId, input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: equipmentKey(outletId) });
    },
  });
}

/**
 * Changes one item's status in a cached list. The list changes at once and changes back if the
 * save fails; either way it reloads afterwards.
 */
function useStatusChange<S extends string>(key: QueryKey, save: (id: string, status: S) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: S }) => save(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ id: string; status: S }[]>(key);
      if (previous) {
        queryClient.setQueryData(
          key,
          previous.map((item) => (item.id === id ? { ...item, status } : item)),
        );
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useSetTicketStatus(outletId: string) {
  return useStatusChange<TicketStatus>(ticketsKey(outletId), (id, status) =>
    operationsApi.setTicketStatus(outletId, id, status),
  );
}

export function useSetEquipmentStatus(outletId: string) {
  return useStatusChange<EquipmentStatus>(equipmentKey(outletId), (id, status) =>
    operationsApi.setEquipmentStatus(outletId, id, status),
  );
}
