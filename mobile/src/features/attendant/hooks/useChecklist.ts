import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attendantApi } from "../api";
import type { Checklist } from "../schemas";

const checklistKey = (outletId: string | undefined) => ["checklist", outletId] as const;

export function useChecklist(outletId: string | undefined) {
  return useQuery({
    queryKey: checklistKey(outletId),
    queryFn: () => attendantApi.checklist(outletId!),
    enabled: outletId !== undefined,
  });
}

/** Ticks or unticks one item straight away and puts it back if the server refuses. */
export function useToggleChecklistItem(outletId: string) {
  const queryClient = useQueryClient();
  const key = checklistKey(outletId);

  return useMutation({
    mutationFn: (_itemId: string) => {
      const current = queryClient.getQueryData<Checklist>(key);
      if (!current) throw new Error("The checklist is not loaded.");
      return attendantApi.saveChecklist(outletId, current.items, false);
    },
    onMutate: async (itemId: string) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Checklist>(key);
      if (previous) {
        queryClient.setQueryData<Checklist>(key, {
          ...previous,
          items: previous.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  checked: !item.checked,
                  checkedAt: item.checked ? null : new Date().toISOString(),
                }
              : item,
          ),
        });
      }
      return { previous };
    },
    onError: (_error, _itemId, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
  });
}

export function useSubmitChecklist(outletId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      const current = queryClient.getQueryData<Checklist>(checklistKey(outletId));
      if (!current) throw new Error("The checklist is not loaded.");
      return attendantApi.saveChecklist(outletId, current.items, true);
    },
    onSuccess: (data: Checklist) => queryClient.setQueryData(checklistKey(outletId), data),
  });
}
