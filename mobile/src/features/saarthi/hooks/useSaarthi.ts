import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";
import { saarthiApi } from "../api";
import type { SaarthiStatus } from "../schemas";

const saarthiKey = (outletId: string | undefined) => ["saarthi-status", outletId] as const;

export function useSaarthiStatus(outletId: string | undefined) {
  return useQuery({
    queryKey: saarthiKey(outletId),
    queryFn: () => saarthiApi.status(outletId!),
    enabled: outletId !== undefined,
  });
}

/**
 * Turns the Saarthi listing on or off. The switch moves at once and moves back if the save
 * fails; afterwards the status is reloaded, because visibility changes whether the outlet is live.
 */
export function useSetSaarthiVisibility(outletId: string) {
  const queryClient = useQueryClient();
  const key = saarthiKey(outletId);
  return useMutation({
    mutationFn: (visible: boolean) => saarthiApi.setVisibility(outletId, visible),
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

/** The visibility switch with the web app's toasts, shared by the Overview and the Saarthi screen. */
export function useSaarthiVisibilitySwitch(outlet: { id: string; label: string }) {
  const toast = useToast();
  const visibility = useSetSaarthiVisibility(outlet.id);

  function toggle(visible: boolean) {
    visibility.mutate(visible, {
      onSuccess: () => toast.show(visible ? "Visibility switched on" : "Visibility switched off", outlet.label),
      onError: (error) =>
        toast.show("Could not update visibility", errorMessage(error, "Please try again."), "error"),
    });
  }

  return { toggle, saving: visibility.isPending };
}
